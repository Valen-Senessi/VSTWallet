"""Catálogo de activos, guardado en la base y renovado una vez por día."""

import logging
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import Asset
from app.models.enums import AssetType
from app.services import data912
from app.services.cryptos import CRYPTOS

logger = logging.getLogger(__name__)

MAX_AGE = timedelta(days=1)


def list_assets(db: Session, asset_type: AssetType) -> list[Asset]:
    """Activos de un tipo, por símbolo. Si la fuente falla, los ya conocidos (o lista vacía)."""
    last_seen = db.scalar(select(func.max(Asset.seen_at)).where(Asset.type == asset_type))
    if last_seen is None or datetime.now(UTC) - last_seen > MAX_AGE:
        _refresh(db, asset_type)
    return list(db.scalars(select(Asset).where(Asset.type == asset_type).order_by(Asset.symbol)))


def _refresh(db: Session, asset_type: AssetType) -> None:
    db.commit()  # libera la conexión a la base mientras se espera la respuesta
    found: list[tuple[str, str | None, str | None]]
    if asset_type == AssetType.CRYPTO:
        found = CRYPTOS
    else:
        try:
            # Ordenados: si dos pedidos actualizan a la vez, no se bloquean entre sí
            found = [(symbol, None, None) for symbol in sorted(data912.fetch_prices(asset_type))]
        except data912.Data912Error as exc:
            logger.warning("No se pudo actualizar el catálogo de %s: %s", asset_type, exc)
            return

    now = datetime.now(UTC)
    statement = insert(Asset).values(
        [
            {"id": uuid.uuid4(), "type": asset_type, "symbol": s, "name": name, "external_id": ext, "seen_at": now}
            for s, name, ext in found
        ]
    )
    new = statement.excluded
    db.execute(
        statement.on_conflict_do_update(
            index_elements=[Asset.type, Asset.symbol],
            set_={Asset.name: new.nombre, Asset.external_id: new.id_externo, Asset.seen_at: new.visto_en},
        )
    )
    db.commit()

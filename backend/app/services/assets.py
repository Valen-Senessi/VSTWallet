"""Catálogo de activos y sus precios, guardados en la base y compartidos por todos los usuarios.

La misma consulta a la fuente trae los símbolos y los precios. La lista se renueva una vez por
día; los precios, como mucho cada 15 minutos y solo de los tipos de activo que el usuario tiene.
Si una fuente falla, quedan los últimos datos conocidos.
"""

import logging
import uuid
from collections.abc import Collection
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import case, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import Asset
from app.models.enums import AssetType
from app.services import coingecko, data912
from app.services.cryptos import CRYPTOS

logger = logging.getLogger(__name__)

CATALOG_MAX_AGE = timedelta(days=1)
PRICE_MAX_AGE = timedelta(minutes=15)
RETRY_AFTER_FAILURE = timedelta(minutes=5)

SMALLEST_PRICE = Decimal("0.00000001")  # la columna guarda 8 decimales
LARGEST_PRICE = Decimal(10**12)

# Última falla de cada tipo: se espera un poco antes de insistir. Vive en memoria.
_last_failure: dict[AssetType, datetime] = {}


def list_assets(db: Session, asset_type: AssetType) -> list[Asset]:
    """Activos de un tipo, por símbolo. Si la fuente falla, los ya conocidos (o lista vacía)."""
    last_seen = db.scalar(select(func.max(Asset.seen_at)).where(Asset.type == asset_type))
    if last_seen is None or datetime.now(UTC) - last_seen > CATALOG_MAX_AGE:
        _refresh(db, [asset_type])
    return list(db.scalars(select(Asset).where(Asset.type == asset_type).order_by(Asset.symbol)))


def refresh_prices(db: Session, asset_types: Collection[AssetType]) -> None:
    """Actualiza los precios de esos tipos, si los guardados tienen más de 15 minutos."""
    rows = db.execute(
        select(Asset.type, func.max(Asset.price_at)).where(Asset.type.in_(asset_types)).group_by(Asset.type)
    )
    updated = {asset_type: price_at for asset_type, price_at in rows}
    limit = datetime.now(UTC) - PRICE_MAX_AGE
    stale = [t for t in asset_types if (price_at := updated.get(t)) is None or price_at < limit]
    if stale:
        _refresh(db, stale)


def _fetch(asset_type: AssetType) -> dict[str, Decimal] | None:
    """Precios por símbolo, o None si la fuente falló."""
    try:
        return coingecko.fetch_prices() if asset_type == AssetType.CRYPTO else data912.fetch_prices(asset_type)
    except (coingecko.CoinGeckoError, data912.Data912Error) as exc:
        logger.warning("No se pudieron actualizar los activos de tipo %s: %s", asset_type, exc)
        return None


def _refresh(db: Session, asset_types: Collection[AssetType]) -> None:
    now = datetime.now(UTC)
    pending = [
        t for t in asset_types if t not in _last_failure or now - _last_failure[t] >= RETRY_AFTER_FAILURE
    ]
    if not pending:
        return

    db.commit()  # libera la conexión a la base mientras se esperan las respuestas
    # Todas las fuentes a la vez, en hilos: se espera lo que tarde la más lenta y no la suma
    with ThreadPoolExecutor(max_workers=len(pending)) as pool:
        results = dict(zip(pending, pool.map(_fetch, pending), strict=True))

    for asset_type, prices in sorted(results.items()):
        if prices is None:
            _last_failure[asset_type] = now
        else:
            _last_failure.pop(asset_type, None)
        _save(db, asset_type, prices or {}, now)
    db.commit()


def _save(db: Session, asset_type: AssetType, prices: dict[str, Decimal], now: datetime) -> None:
    # La lista de criptomonedas es fija: se guarda aunque CoinGecko haya fallado
    found = CRYPTOS if asset_type == AssetType.CRYPTO else [(symbol, None, None) for symbol in prices]
    if not found:
        return

    def usable_price(symbol: str) -> Decimal | None:
        price = prices.get(symbol)
        return price if price is not None and SMALLEST_PRICE <= price < LARGEST_PRICE else None

    statement = insert(Asset).values(
        [
            {
                "id": uuid.uuid4(),
                "type": asset_type,
                "symbol": symbol,
                "name": name,
                "external_id": external_id,
                "seen_at": now,
                "price": (price := usable_price(symbol)),
                "price_at": now if price is not None else None,
            }
            # Ordenados: si dos pedidos actualizan a la vez, no se bloquean entre sí
            for symbol, name, external_id in sorted(found, key=lambda item: item[0])
        ]
    )
    new = statement.excluded
    db.execute(
        statement.on_conflict_do_update(
            index_elements=[Asset.type, Asset.symbol],
            set_={
                Asset.name: new.nombre,
                Asset.external_id: new.id_externo,
                Asset.seen_at: new.visto_en,
                # Si esta vez no vino el precio, se conserva el anterior con su fecha
                Asset.price: case((new.precio.is_not(None), new.precio), else_=Asset.price),
                Asset.price_at: case((new.precio.is_not(None), new.precio_en), else_=Asset.price_at),
            },
        )
    )

"""Cotización del dólar, guardada en la base para consultar a DolarApi como mucho una vez por hora.

La copia es compartida por todos los usuarios. Si DolarApi falla, se devuelve la última conocida.
"""

import logging
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import DollarQuote
from app.models.enums import DollarType
from app.services import dolar_api

logger = logging.getLogger(__name__)

MAX_AGE = timedelta(hours=1)
RETRY_AFTER_FAILURE = timedelta(minutes=5)

# Después de una falla se espera un poco antes de insistir, para no demorar cada pedido.
# Vive en memoria: si el servidor se reinicia, simplemente se vuelve a intentar.
_last_failure: datetime | None = None


@dataclass
class DollarQuotes:
    quotes: list[DollarQuote]  # en el orden de DollarType; vacía si nunca se pudo consultar
    outdated: bool  # True si tienen más de una hora y no se pudieron actualizar


def get_dollar_quotes(db: Session) -> DollarQuotes:
    quotes = _read(db)
    if _is_fresh(quotes):
        return DollarQuotes(quotes, outdated=False)
    if not _refresh(db):
        return DollarQuotes(quotes, outdated=True)
    return DollarQuotes(_read(db), outdated=False)


def _read(db: Session) -> list[DollarQuote]:
    # populate_existing: relee los valores aunque la sesión ya tuviera esas filas en memoria
    rows = db.scalars(select(DollarQuote).execution_options(populate_existing=True)).all()
    order = list(DollarType)
    return sorted(rows, key=lambda quote: order.index(quote.type))


def _is_fresh(quotes: list[DollarQuote]) -> bool:
    limit = datetime.now(UTC) - MAX_AGE
    return len(quotes) == len(DollarType) and all(quote.fetched_at > limit for quote in quotes)


def _refresh(db: Session) -> bool:
    global _last_failure
    now = datetime.now(UTC)
    if _last_failure is not None and now - _last_failure < RETRY_AFTER_FAILURE:
        return False

    db.commit()  # libera la conexión a la base mientras se espera a DolarApi
    try:
        fetched = dolar_api.fetch_quotes()
    except dolar_api.DolarApiError as exc:
        logger.warning("No se pudo actualizar la cotización del dólar: %s", exc)
        _last_failure = now
        return False

    _last_failure = None
    statement = insert(DollarQuote).values(
        [
            {"type": q.type, "buy": q.buy, "sell": q.sell, "quoted_at": q.quoted_at, "fetched_at": now}
            for q in fetched
        ]
    )
    # "Upsert": inserta la fila o, si ya existe, la actualiza. Así no choca con otro pedido simultáneo.
    new = statement.excluded
    db.execute(
        statement.on_conflict_do_update(
            index_elements=[DollarQuote.type],
            set_={
                DollarQuote.buy: new.compra,
                DollarQuote.sell: new.venta,
                DollarQuote.quoted_at: new.cotizado_en,
                DollarQuote.fetched_at: new.consultado_en,
            },
        )
    )
    db.commit()
    return True

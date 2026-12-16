"""Precio de venta del dólar MEP en una fecha, para pasar operaciones en pesos a dólares.

El de hoy sale de la cotización que ya se muestra en Inicio; los anteriores, de
ArgentinaDatos (https://argentinadatos.com), gratis y sin clave.
"""

import datetime as dt
from decimal import Decimal
from functools import lru_cache

import httpx
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.dates import today
from app.models.enums import DollarType
from app.services.dollar_quotes import get_dollar_quotes

URL = "https://api.argentinadatos.com/v1/cotizaciones/dolares/bolsa"
TIMEOUT_SECONDS = 4
FIRST_DATE = dt.date(2018, 10, 29)  # el primer día con datos
MAX_DAYS_BACK = 5


class MepRateUnavailable(Exception):
    """No se pudo averiguar la cotización (la fuente falló)."""


class _Rate(BaseModel):
    venta: Decimal = Field(gt=0, lt=10**12, allow_inf_nan=False)


def get_mep_rate(db: Session, date: dt.date) -> Decimal:
    """`date` tiene que estar entre FIRST_DATE y hoy."""
    if date == today():
        for quote in get_dollar_quotes(db).quotes:
            if quote.type == DollarType.MEP:
                return quote.sell
    db.commit()  # libera la conexión a la base mientras se espera la respuesta
    return _fetch_past_rate(date)


@lru_cache(maxsize=1000)  # recuerda los resultados en memoria: una cotización pasada no cambia
def _fetch_past_rate(date: dt.date) -> Decimal:
    # Si falta un día puntual, se usa el anterior más cercano
    for days_back in range(MAX_DAYS_BACK):
        day = date - dt.timedelta(days=days_back)
        try:
            response = httpx.get(f"{URL}/{day:%Y/%m/%d}", timeout=TIMEOUT_SECONDS)
            if response.status_code == 404:
                continue
            response.raise_for_status()
            return round(_Rate.model_validate(response.json()).venta, 2)
        except (httpx.HTTPError, ValueError) as exc:
            raise MepRateUnavailable(str(exc)) from exc
    raise MepRateUnavailable(f"Sin datos para {date}")

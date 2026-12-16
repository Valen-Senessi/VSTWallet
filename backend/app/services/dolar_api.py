"""Cliente de DolarApi (https://dolarapi.com), de donde sale la cotización del dólar.

Es gratis y sin clave. Piden citar la fuente (se hace en la pantalla) y no consultar de más
(por eso se guarda el resultado: ver app/services/dollar_quotes.py).
"""

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

import httpx
from pydantic import AwareDatetime, BaseModel, Field, TypeAdapter

from app.models.enums import DollarType

URL = "https://dolarapi.com/v1/dolares"
TIMEOUT_SECONDS = 4

# Cómo llama DolarApi a cada dólar. El MEP es el dólar "bolsa".
HOUSES = {"oficial": DollarType.OFFICIAL, "blue": DollarType.BLUE, "bolsa": DollarType.MEP}


class DolarApiError(Exception):
    """DolarApi no respondió, o respondió algo que no se puede usar."""


@dataclass
class Quote:
    type: DollarType
    buy: Decimal
    sell: Decimal
    quoted_at: datetime


class _House(BaseModel):
    casa: str


class _Quote(BaseModel):
    compra: Decimal = Field(gt=0, lt=10**12, allow_inf_nan=False)
    venta: Decimal = Field(gt=0, lt=10**12, allow_inf_nan=False)
    fechaActualizacion: AwareDatetime


_houses = TypeAdapter(list[_House])


def fetch_quotes() -> list[Quote]:
    """Consulta los dólares que usamos. Si falta alguno o viene mal, lanza DolarApiError."""
    try:
        response = httpx.get(URL, timeout=TIMEOUT_SECONDS)
        response.raise_for_status()
        items = response.json()
        found = {}
        for house, item in zip(_houses.validate_python(items), items, strict=True):
            if house.casa in HOUSES:
                found[HOUSES[house.casa]] = _Quote.model_validate(item)
    except (httpx.HTTPError, ValueError) as exc:  # ValueError incluye JSON inválido y errores de Pydantic
        raise DolarApiError(str(exc)) from exc

    if missing := set(HOUSES.values()) - found.keys():
        raise DolarApiError(f"Faltan cotizaciones: {sorted(missing)}")
    return [
        Quote(type=kind, buy=round(q.compra, 2), sell=round(q.venta, 2), quoted_at=q.fechaActualizacion)
        for kind, q in found.items()
    ]

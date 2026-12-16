"""Fechas en hora argentina (el servidor de producción trabaja en UTC)."""

import datetime as dt
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import Query

ARGENTINA = ZoneInfo("America/Buenos_Aires")

# Parámetro ?mes=2026-12 de las consultas mensuales
Month = Annotated[str, Query(pattern=r"^20\d{2}-(0[1-9]|1[0-2])$", examples=["2026-12"])]


def today() -> dt.date:
    return dt.datetime.now(ARGENTINA).date()


def month_range(month: str) -> tuple[dt.date, dt.date]:
    """Primer día del mes y primer día del siguiente: "2026-12" → (2026-12-01, 2027-01-01)."""
    start = dt.date.fromisoformat(f"{month}-01")
    return start, (start + dt.timedelta(days=32)).replace(day=1)

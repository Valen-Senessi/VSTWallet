"""Fechas en hora argentina (el servidor de producción trabaja en UTC)."""

import datetime as dt
from zoneinfo import ZoneInfo

ARGENTINA = ZoneInfo("America/Buenos_Aires")


def today() -> dt.date:
    return dt.datetime.now(ARGENTINA).date()

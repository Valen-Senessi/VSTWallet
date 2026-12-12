"""Esquemas Pydantic: definen la forma de lo que entra y sale de la API (como los DTOs en .NET)."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: Literal["ok", "error"]
    database: Literal["ok", "error"]
    server_time: datetime | None = None
    detail: str | None = None

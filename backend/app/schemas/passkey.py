"""Esquemas de passkeys."""

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class PasskeyRegistrationRequest(BaseModel):
    # Respuesta del navegador a navigator.credentials.create(), tal como la arma @simplewebauthn/browser
    credential: dict[str, Any]
    name: str = Field(default="Mi dispositivo", max_length=60)


class PasskeyLoginRequest(BaseModel):
    # Respuesta del navegador a navigator.credentials.get()
    credential: dict[str, Any]


class PasskeyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    backed_up: bool
    created_at: datetime
    last_used_at: datetime | None

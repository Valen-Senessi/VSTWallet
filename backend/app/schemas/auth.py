"""Esquemas de registro, login y usuario."""

import re
import uuid
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, field_validator

PASSWORD_MIN_LENGTH = 8
# Tope: Argon2 con contraseñas enormes se podría usar para sobrecargar el servidor
PASSWORD_MAX_LENGTH = 128


def validate_password_strength(password: str) -> str:
    problems = []
    if len(password) < PASSWORD_MIN_LENGTH:
        problems.append(f"al menos {PASSWORD_MIN_LENGTH} caracteres")
    if not any(c.isupper() for c in password):
        problems.append("una mayúscula")
    if not any(not c.isalnum() and not c.isspace() for c in password):
        problems.append("un símbolo (por ejemplo ! @ # $ % .)")
    if problems:
        raise ValueError("La contraseña necesita " + ", ".join(problems))
    return password


Email = Annotated[EmailStr, AfterValidator(lambda v: v.lower())]


class RegisterRequest(BaseModel):
    email: Email
    name: str = Field(min_length=1, max_length=100)
    password: Annotated[str, Field(max_length=PASSWORD_MAX_LENGTH), AfterValidator(validate_password_strength)]
    dni: str | None = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("El nombre no puede estar vacío")
        return value

    @field_validator("dni")
    @classmethod
    def normalize_dni(cls, value: str | None) -> str | None:
        """Acepta "12.345.678" o "12345678"; vacío equivale a no cargarlo."""
        if value is None:
            return None
        digits = re.sub(r"[.\s]", "", value)
        if not digits:
            return None
        if not re.fullmatch(r"[0-9]{7,8}", digits):
            raise ValueError("El DNI tiene que tener 7 u 8 números")
        return digits


class LoginRequest(BaseModel):
    email: Email
    password: str = Field(min_length=1, max_length=PASSWORD_MAX_LENGTH)


class UserResponse(BaseModel):
    # from_attributes: permite crear el esquema directamente desde el modelo de SQLAlchemy
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    name: str
    dni: str | None

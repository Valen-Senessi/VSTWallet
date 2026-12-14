"""Contraseñas (Argon2) y tokens de sesión (JWT).

- Argon2 es un algoritmo de hash diseñado para ser lento y caro de atacar por fuerza bruta.
  Nunca se guarda la contraseña: solo su hash, que no se puede revertir.
- El JWT es un texto firmado con JWT_SECRET que dice "este es el usuario X, válido hasta tal hora".
  Si alguien lo modifica, la firma deja de coincidir y se rechaza.
"""

import uuid
from datetime import UTC, datetime, timedelta

import jwt
from fastapi import Response
from pwdlib import PasswordHash

from app.config import settings

password_hasher = PasswordHash.recommended()

# Hash de una contraseña cualquiera: se usa para que el login tarde lo mismo
# exista o no el email (si no, midiendo el tiempo se podría saber qué emails están registrados).
DUMMY_HASH = password_hasher.hash("contraseña-de-relleno")


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    if password_hash is None:
        password_hasher.verify(password, DUMMY_HASH)
        return False
    return password_hasher.verify(password, password_hash)


def create_session_token(user_id: uuid.UUID) -> str:
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": now + timedelta(minutes=settings.session_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def read_session_token(token: str) -> uuid.UUID | None:
    """Devuelve el id del usuario si el token es válido y no venció; si no, None."""
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "exp"]},
        )
        return uuid.UUID(payload["sub"])
    except (jwt.InvalidTokenError, ValueError):
        return None


def set_session_cookie(response: Response, user_id: uuid.UUID) -> None:
    """Guarda el token en una cookie httpOnly (JavaScript no puede leerla).

    Sin max_age: es una cookie de sesión, que el navegador descarta al cerrarse.
    Igual el token vence a los SESSION_MINUTES sin uso.
    """
    response.set_cookie(
        key=settings.cookie_name,
        value=create_session_token(user_id),
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/api",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.cookie_name,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/api",
    )

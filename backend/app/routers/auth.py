"""Registro, login, logout y usuario actual."""

import uuid

from fastapi import APIRouter, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.deps import CurrentUser, DbSession
from app.models import User
from app.schemas.auth import LoginRequest, RegisterRequest, UserResponse
from app.security import clear_session_cookie, hash_password, set_session_cookie, verify_password
from app.services.default_categories import add_default_categories

router = APIRouter(prefix="/auth", tags=["auth"])

DUPLICATE_MESSAGES = {
    "uq_usuarios_email": "Ya existe una cuenta con ese email",
    "uq_usuarios_dni": "Ya existe una cuenta con ese DNI",
}


@router.post("/registro", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(data: RegisterRequest, response: Response, db: DbSession) -> User:
    if db.scalar(select(User.id).where(User.email == data.email)) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, DUPLICATE_MESSAGES["uq_usuarios_email"])
    if data.dni and db.scalar(select(User.id).where(User.dni == data.dni)) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, DUPLICATE_MESSAGES["uq_usuarios_dni"])

    user = User(
        id=uuid.uuid4(),
        email=data.email,
        name=data.name,
        dni=data.dni,
        password_hash=hash_password(data.password),
    )

    # Usuario y categorías se guardan en una sola transacción: si algo falla, no se guarda nada
    try:
        db.add(user)
        db.flush()  # inserta el usuario primero, porque las categorías lo referencian
        add_default_categories(db, user)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        # Dos registros simultáneos con el mismo email o DNI; cualquier otro error se propaga
        constraint = getattr(getattr(exc.orig, "diag", None), "constraint_name", None)
        if constraint in DUPLICATE_MESSAGES:
            raise HTTPException(status.HTTP_409_CONFLICT, DUPLICATE_MESSAGES[constraint]) from exc
        raise

    set_session_cookie(response, user.id)
    return user


@router.post("/login", response_model=UserResponse)
def login(data: LoginRequest, response: Response, db: DbSession) -> User:
    user = db.scalar(select(User).where(User.email == data.email))

    # Se verifica siempre (aunque el email no exista) para que la respuesta tarde lo mismo
    password_ok = verify_password(data.password, user.password_hash if user else None)
    if user is None or not password_ok:
        # Mismo mensaje para email inexistente y contraseña incorrecta
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email o contraseña incorrectos")

    set_session_cookie(response, user.id)
    return user


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response) -> None:
    clear_session_cookie(response)


@router.get("/yo", response_model=UserResponse)
def me(user: CurrentUser) -> User:
    return user

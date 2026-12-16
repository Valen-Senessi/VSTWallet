"""Búsqueda de cuentas para usar en movimientos e inversiones."""

import uuid
from collections.abc import Collection

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Account


def get_usable_account(
    db: Session, user_id: uuid.UUID, account_id: uuid.UUID, already_used: Collection[uuid.UUID | None] = ()
) -> Account:
    """La cuenta tiene que ser del usuario y no estar archivada (salvo que el movimiento ya la usara)."""
    account = db.scalar(select(Account).where(Account.id == account_id, Account.user_id == user_id))
    if account is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "No se encontró la cuenta")
    if account.archived and account.id not in already_used:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f'La cuenta "{account.name}" está archivada')
    return account

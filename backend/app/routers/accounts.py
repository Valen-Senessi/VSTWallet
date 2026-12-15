"""Cuentas: listar (con saldo), crear, editar, archivar y borrar."""

import uuid

from fastapi import APIRouter, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.deps import CurrentUser, DbSession
from app.models import Account
from app.schemas.account import AccountCreate, AccountResponse, AccountUpdate
from app.services.balances import AccountWithBalance, get_accounts_with_balance

router = APIRouter(prefix="/cuentas", tags=["cuentas"])


def _to_response(item: AccountWithBalance) -> AccountResponse:
    account = item.account
    return AccountResponse(
        id=account.id,
        name=account.name,
        type=account.type,
        currency=account.currency,
        initial_balance=account.initial_balance,
        archived=account.archived,
        balance=item.balance,
        has_movements=item.has_movements,
    )


def _get_own_account(db: Session, user_id: uuid.UUID, account_id: uuid.UUID) -> AccountWithBalance:
    """Busca la cuenta filtrando por usuario: si es de otro, responde igual que si no existiera."""
    items = get_accounts_with_balance(db, user_id, account_id)
    if not items:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No se encontró la cuenta")
    return items[0]


def _commit_checking_name(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if getattr(getattr(exc.orig, "diag", None), "constraint_name", None) == "uq_cuentas_usuario_id_nombre":
            raise HTTPException(
                status.HTTP_409_CONFLICT, "Ya tenés una cuenta con ese nombre (puede estar archivada)"
            ) from exc
        raise


@router.get("", response_model=list[AccountResponse])
def list_accounts(user: CurrentUser, db: DbSession) -> list[AccountResponse]:
    """Todas las cuentas, con las archivadas al final."""
    return [_to_response(item) for item in get_accounts_with_balance(db, user.id)]


@router.get("/{account_id}", response_model=AccountResponse)
def get_account(account_id: uuid.UUID, user: CurrentUser, db: DbSession) -> AccountResponse:
    return _to_response(_get_own_account(db, user.id, account_id))


@router.post("", response_model=AccountResponse, status_code=status.HTTP_201_CREATED)
def create_account(data: AccountCreate, user: CurrentUser, db: DbSession) -> AccountResponse:
    account = Account(id=uuid.uuid4(), user_id=user.id, **data.model_dump())
    db.add(account)
    _commit_checking_name(db)
    return _to_response(_get_own_account(db, user.id, account.id))


@router.put("/{account_id}", response_model=AccountResponse)
def update_account(
    account_id: uuid.UUID, data: AccountUpdate, user: CurrentUser, db: DbSession
) -> AccountResponse:
    item = _get_own_account(db, user.id, account_id)
    if item.has_movements and data.currency != item.account.currency:
        # Los montos ya cargados quedarían expresados en la moneda equivocada
        raise HTTPException(
            status.HTTP_409_CONFLICT, "No se puede cambiar la moneda de una cuenta que ya tiene movimientos"
        )

    for field, value in data.model_dump().items():
        setattr(item.account, field, value)
    _commit_checking_name(db)
    return _to_response(_get_own_account(db, user.id, account_id))


@router.delete("/{account_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(account_id: uuid.UUID, user: CurrentUser, db: DbSession) -> None:
    item = _get_own_account(db, user.id, account_id)
    has_movements = HTTPException(
        status.HTTP_409_CONFLICT, "La cuenta tiene movimientos: archivala en lugar de borrarla"
    )
    if item.has_movements:
        raise has_movements

    db.delete(item.account)
    try:
        db.commit()
    except IntegrityError as exc:
        # Se cargó un movimiento justo en el medio: la base lo impide (ON DELETE RESTRICT)
        db.rollback()
        raise has_movements from exc

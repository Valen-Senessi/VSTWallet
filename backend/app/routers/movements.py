"""Movimientos: listar por mes, crear, editar y borrar."""

import datetime as dt
import uuid
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import CurrentUser, DbSession
from app.models import Account, Category, Movement
from app.models.enums import MovementType
from app.schemas.movement import MovementInput, MovementResponse
from app.services.movements import find_movements

router = APIRouter(prefix="/movimientos", tags=["movimientos"])


def _invalid(message: str) -> HTTPException:
    return HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, message)


def _get_own_movement(db: Session, user_id: uuid.UUID, movement_id: uuid.UUID) -> Movement:
    movement = db.scalar(select(Movement).where(Movement.id == movement_id, Movement.user_id == user_id))
    if movement is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No se encontró el movimiento")
    return movement


def _get_usable_account(
    db: Session, user_id: uuid.UUID, account_id: uuid.UUID, already_used: set[uuid.UUID | None]
) -> Account:
    """La cuenta tiene que ser del usuario y no estar archivada (salvo que el movimiento ya la usara)."""
    account = db.scalar(select(Account).where(Account.id == account_id, Account.user_id == user_id))
    if account is None:
        raise _invalid("No se encontró la cuenta")
    if account.archived and account.id not in already_used:
        raise _invalid(f'La cuenta "{account.name}" está archivada')
    return account


def _apply(db: Session, user_id: uuid.UUID, movement: Movement, data: MovementInput) -> None:
    """Valida los datos contra la base y los copia al movimiento."""
    used_accounts = {movement.account_id, movement.destination_account_id}
    account = _get_usable_account(db, user_id, data.account_id, used_accounts)
    destination_amount = None

    if data.type == MovementType.TRANSFER:
        assert data.destination_account_id is not None  # ya lo validó el esquema
        destination = _get_usable_account(db, user_id, data.destination_account_id, used_accounts)
        destination_amount = data.destination_amount
        if destination.currency == account.currency:
            # Misma moneda: entra exactamente lo que sale
            if destination_amount not in (None, data.amount):
                raise _invalid("Entre cuentas de la misma moneda, los dos montos tienen que ser iguales")
            destination_amount = data.amount
        elif destination_amount is None:
            raise _invalid("Indicá cuánto entra en la cuenta de destino")
    else:
        category = db.scalar(select(Category).where(Category.id == data.category_id, Category.user_id == user_id))
        if category is None:
            raise _invalid("No se encontró la categoría")
        # CategoryType y MovementType usan los mismos textos: "gasto" e "ingreso"
        if category.type.value != data.type.value:
            raise _invalid(f"La categoría no corresponde a un {data.type.value}")
        if category.archived and category.id != movement.category_id:
            raise _invalid(f'La categoría "{category.name}" está archivada')

    for field, value in data.model_dump(exclude={"destination_amount"}).items():
        setattr(movement, field, value)
    movement.destination_amount = destination_amount


def _month_range(month: str) -> tuple[dt.date, dt.date]:
    """ "2026-12" → (2026-12-01, 2027-01-01) """
    start = dt.date.fromisoformat(f"{month}-01")
    return start, (start + dt.timedelta(days=32)).replace(day=1)


@router.get("", response_model=list[MovementResponse])
def list_movements(
    user: CurrentUser,
    db: DbSession,
    mes: Annotated[str, Query(pattern=r"^20\d{2}-(0[1-9]|1[0-2])$", examples=["2026-12"])],
    cuenta_id: uuid.UUID | None = None,
) -> list[MovementResponse]:
    """Movimientos de un mes. Con cuenta_id, solo los que entran o salen de esa cuenta."""
    start, end = _month_range(mes)
    return find_movements(db, user.id, start=start, end=end, account_id=cuenta_id)


@router.get("/{movement_id}", response_model=MovementResponse)
def get_movement(movement_id: uuid.UUID, user: CurrentUser, db: DbSession) -> MovementResponse:
    _get_own_movement(db, user.id, movement_id)
    return find_movements(db, user.id, movement_id=movement_id)[0]


@router.post("", response_model=MovementResponse, status_code=status.HTTP_201_CREATED)
def create_movement(data: MovementInput, user: CurrentUser, db: DbSession) -> MovementResponse:
    movement = Movement(id=uuid.uuid4(), user_id=user.id)
    _apply(db, user.id, movement, data)
    db.add(movement)
    db.commit()
    return find_movements(db, user.id, movement_id=movement.id)[0]


@router.put("/{movement_id}", response_model=MovementResponse)
def update_movement(
    movement_id: uuid.UUID, data: MovementInput, user: CurrentUser, db: DbSession
) -> MovementResponse:
    movement = _get_own_movement(db, user.id, movement_id)
    if movement.type == MovementType.ADJUSTMENT:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Los ajustes no se editan: borralo y volvé a ajustar el saldo de la cuenta"
        )
    _apply(db, user.id, movement, data)
    db.commit()
    return find_movements(db, user.id, movement_id=movement_id)[0]


@router.delete("/{movement_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_movement(movement_id: uuid.UUID, user: CurrentUser, db: DbSession) -> None:
    db.delete(_get_own_movement(db, user.id, movement_id))
    db.commit()

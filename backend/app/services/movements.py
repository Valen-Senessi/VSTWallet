"""Consulta de movimientos con los nombres de sus cuentas y su categoría."""

import datetime as dt
import uuid

from sqlalchemy import or_, select
from sqlalchemy.orm import Session, aliased

from app.models import Account, Asset, Category, InvestmentOperation, Movement
from app.schemas.movement import AccountRef, CategoryRef, InvestmentRef, MovementResponse


def _account_ref(account: Account) -> AccountRef:
    return AccountRef(id=account.id, name=account.name, currency=account.currency)


def find_movements(
    db: Session,
    user_id: uuid.UUID,
    *,
    movement_id: uuid.UUID | None = None,
    start: dt.date | None = None,
    end: dt.date | None = None,
    account_id: uuid.UUID | None = None,
) -> list[MovementResponse]:
    """Movimientos del usuario, del más nuevo al más viejo. `end` no está incluido en el rango."""
    # La tabla cuentas se usa dos veces (origen y destino): aliased le da otro nombre, como AS en SQL
    destination = aliased(Account)
    query = (
        select(Movement, Account, Category, destination, InvestmentOperation.type, Asset)
        .join(Account, Account.id == Movement.account_id)
        .outerjoin(Category, Category.id == Movement.category_id)
        .outerjoin(destination, destination.id == Movement.destination_account_id)
        .outerjoin(InvestmentOperation, InvestmentOperation.movement_id == Movement.id)
        .outerjoin(Asset, Asset.id == InvestmentOperation.asset_id)
        .where(Movement.user_id == user_id)
        .order_by(Movement.date.desc(), Movement.created_at.desc(), Movement.id)
    )
    if movement_id is not None:
        query = query.where(Movement.id == movement_id)
    if start is not None:
        query = query.where(Movement.date >= start)
    if end is not None:
        query = query.where(Movement.date < end)
    if account_id is not None:
        query = query.where(or_(Movement.account_id == account_id, Movement.destination_account_id == account_id))

    return [
        MovementResponse(
            id=movement.id,
            type=movement.type,
            date=movement.date,
            amount=movement.amount,
            description=movement.description,
            source=movement.source,
            account=_account_ref(account),
            category=CategoryRef(id=category.id, name=category.name) if category else None,
            destination_account=_account_ref(target) if target else None,
            destination_amount=movement.destination_amount,
            investment=InvestmentRef(asset_id=asset.id, symbol=asset.symbol, type=operation_type) if asset else None,
        )
        for movement, account, category, target, operation_type, asset in db.execute(query)
    ]

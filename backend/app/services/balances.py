"""Cálculo de saldos.

El saldo no se guarda en la base: se calcula como
    saldo inicial + ingresos + ajustes - gastos - transferencias enviadas + transferencias recibidas
    + ventas de inversiones - compras de inversiones
Así nunca puede quedar desactualizado respecto de los movimientos.
"""

import uuid
from dataclasses import dataclass
from decimal import Decimal

from sqlalchemy import case, func, select, union_all
from sqlalchemy.orm import Session

from app.models import Account, Movement
from app.models.enums import MovementType


@dataclass
class AccountWithBalance:
    account: Account
    balance: Decimal
    has_movements: bool


def get_accounts_with_balance(
    db: Session, user_id: uuid.UUID, account_id: uuid.UUID | None = None
) -> list[AccountWithBalance]:
    """Cuentas del usuario con su saldo. Si se pasa account_id, solo esa (o lista vacía)."""
    # Lo que cada movimiento suma o resta en la cuenta principal (ajustes e inversiones ya llevan signo)
    own_effect = case(
        (
            Movement.type.in_([MovementType.INCOME, MovementType.ADJUSTMENT, MovementType.INVESTMENT]),
            Movement.amount,
        ),
        else_=-Movement.amount,
    )
    effects = union_all(
        select(Movement.account_id.label("account_id"), own_effect.label("effect")).where(
            Movement.user_id == user_id
        ),
        # Una transferencia además suma en la cuenta de destino
        select(Movement.destination_account_id, Movement.destination_amount).where(
            Movement.user_id == user_id, Movement.type == MovementType.TRANSFER
        ),
    ).subquery()

    totals = (
        select(
            effects.c.account_id,
            func.sum(effects.c.effect).label("total"),
            func.count().label("movement_count"),
        )
        .group_by(effects.c.account_id)
        .subquery()
    )

    query = (
        select(Account, totals.c.total, totals.c.movement_count)
        .outerjoin(totals, totals.c.account_id == Account.id)  # outer: incluye cuentas sin movimientos
        .where(Account.user_id == user_id)
        .order_by(Account.archived, Account.created_at, Account.id)
    )
    if account_id is not None:
        query = query.where(Account.id == account_id)

    return [
        AccountWithBalance(
            account=account,
            balance=account.initial_balance + (total or Decimal("0")),
            has_movements=bool(movement_count),
        )
        for account, total, movement_count in db.execute(query)
    ]

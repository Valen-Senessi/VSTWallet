"""Resumen mensual: ingresos, gastos y gastos por categoría, separados por moneda."""

from decimal import Decimal

from fastapi import APIRouter
from sqlalchemy import func, select

from app.dates import Month, month_range
from app.deps import CurrentUser, DbSession
from app.models import Account, Category, Movement
from app.models.enums import Currency, MovementType
from app.schemas.summary import CategoryTotal, CurrencySummary, MonthlySummary

router = APIRouter(prefix="/resumen", tags=["resumen"])


@router.get("", response_model=MonthlySummary)
def get_summary(mes: Month, user: CurrentUser, db: DbSession) -> MonthlySummary:
    """Las transferencias y los ajustes no cuentan: no son plata ganada ni gastada."""
    start, end = month_range(mes)
    total = func.sum(Movement.amount)
    rows = db.execute(
        select(Account.currency, Movement.type, Category.id, Category.name, total)
        .join(Account, Account.id == Movement.account_id)
        .join(Category, Category.id == Movement.category_id)
        .where(
            Movement.user_id == user.id,
            Movement.type.in_([MovementType.INCOME, MovementType.EXPENSE]),
            Movement.date >= start,
            Movement.date < end,
        )
        .group_by(Account.currency, Movement.type, Category.id, Category.name)
        .order_by(total.desc(), Category.name)
    ).all()

    currencies = []
    for currency in Currency:  # siempre en el mismo orden: ARS, USD
        own_rows = [row for row in rows if row[0] == currency]
        if not own_rows:
            continue
        expenses = [
            CategoryTotal(id=category_id, name=name, total=amount)
            for _, movement_type, category_id, name, amount in own_rows
            if movement_type == MovementType.EXPENSE
        ]
        currencies.append(
            CurrencySummary(
                currency=currency,
                income=sum((row[4] for row in own_rows if row[1] == MovementType.INCOME), Decimal("0")),
                expenses=sum((item.total for item in expenses), Decimal("0")),
                expenses_by_category=expenses,
            )
        )
    return MonthlySummary(month=mes, currencies=currencies)

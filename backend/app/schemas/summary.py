"""Esquemas del resumen mensual."""

import uuid

from pydantic import BaseModel

from app.models.enums import Currency
from app.schemas.account import MoneyOut


class CategoryTotal(BaseModel):
    id: uuid.UUID
    name: str
    total: MoneyOut


class CurrencySummary(BaseModel):
    currency: Currency
    income: MoneyOut
    expenses: MoneyOut
    # Gastos por categoría, de mayor a menor
    expenses_by_category: list[CategoryTotal]


class MonthlySummary(BaseModel):
    month: str
    # Solo las monedas con gastos o ingresos en el mes: pesos y dólares no se suman entre sí
    currencies: list[CurrencySummary]

"""Esquemas de cuentas."""

import uuid
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, Field, PlainSerializer, StringConstraints

from app.models.enums import AccountType, Currency

# Mismos límites que la columna NUMERIC(14,2): 12 dígitos enteros y 2 decimales.
Money = Annotated[Decimal, Field(max_digits=14, decimal_places=2, allow_inf_nan=False)]
# En las respuestas, la plata viaja como texto con 2 decimales ("1234.50"): nunca pasa por float.
MoneyOut = Annotated[Decimal, PlainSerializer(lambda value: f"{value:.2f}", return_type=str)]
AccountName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]


class AccountCreate(BaseModel):
    name: AccountName
    type: AccountType
    currency: Currency
    initial_balance: Money = Decimal("0")


class AccountUpdate(BaseModel):
    """Reemplaza todos los datos editables (PUT): por eso ningún campo es opcional."""

    name: AccountName
    type: AccountType
    currency: Currency
    initial_balance: Money
    archived: bool


class AccountResponse(BaseModel):
    id: uuid.UUID
    name: str
    type: AccountType
    currency: Currency
    initial_balance: MoneyOut
    archived: bool
    # Calculados: no son columnas de la tabla
    balance: MoneyOut
    has_movements: bool

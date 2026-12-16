"""Esquemas de movimientos."""

import datetime as dt
import uuid
from typing import Annotated, Literal, Self

from pydantic import BaseModel, Field, StringConstraints, field_validator, model_validator

from app.dates import today
from app.models.enums import Currency, MovementSource, MovementType, OperationType
from app.schemas.account import Money, MoneyOut

PositiveMoney = Annotated[Money, Field(gt=0)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]

MIN_DATE = dt.date(2000, 1, 1)


class MovementInput(BaseModel):
    """Datos para crear o reemplazar un movimiento.

    Los ajustes no se cargan por acá: los genera "ajustar saldo" en la cuenta.
    """

    type: Literal[MovementType.EXPENSE, MovementType.INCOME, MovementType.TRANSFER]
    date: dt.date
    account_id: uuid.UUID
    amount: PositiveMoney
    description: Description | None = None
    # Solo gastos e ingresos
    category_id: uuid.UUID | None = None
    # Solo transferencias. El monto de destino es obligatorio si las monedas son distintas.
    destination_account_id: uuid.UUID | None = None
    destination_amount: PositiveMoney | None = None

    @field_validator("date")
    @classmethod
    def check_date(cls, value: dt.date) -> dt.date:
        if value > today():
            raise ValueError("La fecha no puede ser futura")
        if value < MIN_DATE:
            raise ValueError("La fecha es demasiado antigua")
        return value

    @field_validator("description")
    @classmethod
    def empty_to_none(cls, value: str | None) -> str | None:
        return value or None

    @model_validator(mode="after")
    def check_fields_by_type(self) -> Self:
        if self.type == MovementType.TRANSFER:
            if self.destination_account_id is None:
                raise ValueError("Elegí la cuenta de destino")
            if self.destination_account_id == self.account_id:
                raise ValueError("La cuenta de destino tiene que ser distinta de la de origen")
            if self.category_id is not None:
                raise ValueError("Las transferencias no llevan categoría")
        else:
            if self.category_id is None:
                raise ValueError("Elegí una categoría")
            if self.destination_account_id is not None or self.destination_amount is not None:
                raise ValueError("Solo las transferencias tienen cuenta de destino")
        return self


class BalanceAdjustment(BaseModel):
    # Cuánto hay de verdad en la cuenta (negativo si se debe)
    real_balance: Money


class AccountRef(BaseModel):
    id: uuid.UUID
    name: str
    currency: Currency


class CategoryRef(BaseModel):
    id: uuid.UUID
    name: str


class InvestmentRef(BaseModel):
    asset_id: uuid.UUID
    symbol: str
    type: OperationType


class MovementResponse(BaseModel):
    id: uuid.UUID
    type: MovementType
    date: dt.date
    amount: MoneyOut
    description: str | None
    source: MovementSource
    account: AccountRef
    category: CategoryRef | None
    destination_account: AccountRef | None
    destination_amount: MoneyOut | None
    # Solo en los movimientos de una compra o venta de inversiones
    investment: InvestmentRef | None

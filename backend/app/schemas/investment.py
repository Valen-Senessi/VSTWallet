"""Esquemas de inversiones."""

import datetime as dt
import uuid
from decimal import Decimal
from typing import Annotated, Self

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, field_validator, model_validator

from app.dates import today
from app.models.enums import AssetType, Currency, OperationType
from app.schemas.account import Money, MoneyOut
from app.schemas.movement import MIN_DATE

# Cantidades y precios: hasta 8 decimales, como NUMERIC(20,8)
Precise = Annotated[Decimal, Field(gt=0, max_digits=20, decimal_places=8, allow_inf_nan=False)]


def _without_trailing_zeros(value: Decimal) -> str:
    return f"{value:.8f}".rstrip("0").rstrip(".")


PreciseOut = Annotated[Decimal, PlainSerializer(_without_trailing_zeros, return_type=str)]


class AssetResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    type: AssetType
    symbol: str
    name: str | None


class AssetPriceResponse(BaseModel):
    price: PreciseOut
    currency: Currency
    price_at: dt.datetime
    outdated: bool


class OperationInput(BaseModel):
    type: OperationType
    asset_id: uuid.UUID
    date: dt.date
    quantity: Precise
    price: Precise
    fee: Annotated[Money, Field(ge=0)] = Decimal("0")
    # De dónde sale (o adónde entra) la plata. Sin cuenta, es algo que ya se tenía: no descuenta nada.
    account_id: uuid.UUID | None = None
    # Solo si no hay cuenta: en qué moneda está el precio
    currency: Currency | None = None

    @field_validator("date")
    @classmethod
    def check_date(cls, value: dt.date) -> dt.date:
        if value > today():
            raise ValueError("La fecha no puede ser futura")
        if value < MIN_DATE:
            raise ValueError("La fecha es demasiado antigua")
        return value

    @model_validator(mode="after")
    def check_account_or_currency(self) -> Self:
        if self.account_id is not None and self.currency is not None:
            raise ValueError("La moneda es la de la cuenta: no hace falta indicarla")
        if self.account_id is None and self.type == OperationType.SELL:
            raise ValueError("Elegí en qué cuenta entra la plata")
        if self.account_id is None and self.currency is None:
            raise ValueError("Indicá en qué moneda está el precio")
        return self


class ValuationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    price: PreciseOut
    currency: Currency
    price_at: dt.datetime
    outdated: bool
    value_ars: MoneyOut | None
    value_usd: MoneyOut | None
    gain_usd: MoneyOut | None
    gain_percent: MoneyOut | None


class PositionResponse(BaseModel):
    asset: AssetResponse
    quantity: PreciseOut
    # Nulo si ya se vendió todo. En bonos, cada 100 nominales.
    average_price_usd: PreciseOut | None
    cost_usd: MoneyOut
    realized_gain_usd: MoneyOut
    # Nulo si ya se vendió todo o no se conoce el precio
    valuation: ValuationResponse | None


class OperationResponse(BaseModel):
    id: uuid.UUID
    type: OperationType
    date: dt.date
    quantity: PreciseOut
    price: PreciseOut
    fee: MoneyOut
    currency: Currency
    total: MoneyOut
    total_usd: MoneyOut
    account_name: str | None


class AssetDetailResponse(BaseModel):
    position: PositionResponse
    operations: list[OperationResponse]

"""Esquemas de cotizaciones."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.enums import DollarType
from app.schemas.account import MoneyOut


class DollarQuoteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    type: DollarType
    buy: MoneyOut
    sell: MoneyOut
    quoted_at: datetime


class DollarQuotesResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    quotes: list[DollarQuoteResponse]
    outdated: bool

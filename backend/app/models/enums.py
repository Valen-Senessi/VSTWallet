"""Valores fijos que usan los modelos (como los enum de C#).

En la base se guardan como texto con una restricción CHECK, no como ENUM de
Postgres: así agregar un valor nuevo es una migración simple.
"""

from enum import StrEnum

from sqlalchemy import Enum


class AccountType(StrEnum):
    CASH = "efectivo"
    BANK = "banco"
    MERCADO_PAGO = "mercado_pago"
    CARD = "tarjeta"


class Currency(StrEnum):
    ARS = "ARS"
    USD = "USD"


class DollarType(StrEnum):
    OFFICIAL = "oficial"
    BLUE = "blue"
    MEP = "mep"


class AssetType(StrEnum):
    STOCK = "accion"
    CEDEAR = "cedear"
    BOND = "bono"
    CRYPTO = "cripto"


class OperationType(StrEnum):
    BUY = "compra"
    SELL = "venta"


class CategoryType(StrEnum):
    EXPENSE = "gasto"
    INCOME = "ingreso"


class MovementType(StrEnum):
    EXPENSE = "gasto"
    INCOME = "ingreso"
    TRANSFER = "transferencia"
    ADJUSTMENT = "ajuste"
    INVESTMENT = "inversion"


class MovementSource(StrEnum):
    MANUAL = "manual"
    ADJUSTMENT = "ajuste"
    IMPORTED = "importado"
    MERCADO_PAGO = "mercado_pago"


class ChallengePurpose(StrEnum):
    REGISTRATION = "registro"
    LOGIN = "login"


def text_enum(enum_class: type[StrEnum], name: str) -> Enum:
    """Columna de texto que solo acepta los valores del enum (guarda el valor, no el nombre)."""
    return Enum(
        enum_class,
        name=name,
        native_enum=False,
        create_constraint=True,
        length=20,
        values_callable=lambda e: [member.value for member in e],
    )

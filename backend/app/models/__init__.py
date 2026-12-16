"""Modelos (tablas) de la base de datos.

Alembic importa este paquete para conocer todas las tablas: cada modelo nuevo
tiene que importarse acá, igual que agregar un DbSet<T> al DbContext en EF.
"""

from app.models.account import Account
from app.models.asset import Asset
from app.models.base import Base
from app.models.category import Category
from app.models.dollar_quote import DollarQuote
from app.models.investment import InvestmentOperation
from app.models.movement import Movement
from app.models.passkey import Passkey, WebAuthnChallenge
from app.models.user import User

__all__ = [
    "Account",
    "Asset",
    "Base",
    "Category",
    "DollarQuote",
    "InvestmentOperation",
    "Movement",
    "Passkey",
    "User",
    "WebAuthnChallenge",
]

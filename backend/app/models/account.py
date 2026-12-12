import uuid
from decimal import Decimal

from sqlalchemy import ForeignKey, Numeric, String, UniqueConstraint, false
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import AccountType, Currency, text_enum


class Account(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "cuentas"
    __table_args__ = (UniqueConstraint("usuario_id", "nombre"),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        "usuario_id", ForeignKey("usuarios.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column("nombre", String(60))
    type: Mapped[AccountType] = mapped_column("tipo", text_enum(AccountType, "tipo_cuenta"))
    currency: Mapped[Currency] = mapped_column("moneda", text_enum(Currency, "moneda"))
    # Plata: siempre Numeric/Decimal, nunca float
    initial_balance: Mapped[Decimal] = mapped_column(
        "saldo_inicial", Numeric(14, 2), default=Decimal("0"), server_default="0"
    )
    # Archivada: no se borra (conserva su historial), pero se oculta de listas y selectores
    archived: Mapped[bool] = mapped_column("archivada", default=False, server_default=false())

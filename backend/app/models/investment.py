import uuid
from datetime import date
from decimal import Decimal

from sqlalchemy import CheckConstraint, Date, ForeignKey, Index, Numeric
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import Currency, OperationType, text_enum


class InvestmentOperation(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Una compra o venta de un activo."""

    __tablename__ = "operaciones_inversion"
    __table_args__ = (
        CheckConstraint("cantidad > 0 AND precio > 0 AND comision >= 0 AND total > 0", name="valores_positivos"),
        # Una operación en pesos siempre guarda a qué MEP se pasó a dólares
        CheckConstraint(
            "(moneda = 'USD' AND cotizacion_mep IS NULL)"
            " OR (moneda = 'ARS' AND cotizacion_mep IS NOT NULL AND cotizacion_mep > 0)",
            name="pesos_con_mep",
        ),
        Index(None, "usuario_id", "activo_id"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column("usuario_id", ForeignKey("usuarios.id", ondelete="CASCADE"))
    asset_id: Mapped[uuid.UUID] = mapped_column("activo_id", ForeignKey("activos.id", ondelete="RESTRICT"))
    type: Mapped[OperationType] = mapped_column("tipo", text_enum(OperationType, "tipo_operacion"))
    date: Mapped[date] = mapped_column("fecha", Date)
    # 8 decimales: alcanza para fracciones de cripto
    quantity: Mapped[Decimal] = mapped_column("cantidad", Numeric(20, 8))
    # Por unidad; en bonos, cada 100 nominales (así cotizan)
    price: Mapped[Decimal] = mapped_column("precio", Numeric(20, 8))
    fee: Mapped[Decimal] = mapped_column("comision", Numeric(14, 2))
    currency: Mapped[Currency] = mapped_column("moneda", text_enum(Currency, "moneda"))
    # Lo que se pagó (con comisión) o se cobró (descontada la comisión)
    total: Mapped[Decimal] = mapped_column("total", Numeric(14, 2))
    # Pesos por dólar MEP (venta) en la fecha de la operación. Nulo si fue en dólares.
    mep_rate: Mapped[Decimal | None] = mapped_column("cotizacion_mep", Numeric(14, 2))
    # El movimiento que descuenta o suma la plata en la cuenta. Nulo si ya se tenía de antes.
    movement_id: Mapped[uuid.UUID | None] = mapped_column(
        "movimiento_id", ForeignKey("movimientos.id", ondelete="CASCADE"), unique=True
    )

    @property
    def total_usd(self) -> Decimal:
        return self.total if self.mep_rate is None else self.total / self.mep_rate

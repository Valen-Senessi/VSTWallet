from datetime import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, DateTime, Numeric
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base
from app.models.enums import DollarType, text_enum


class DollarQuote(Base):
    """Última cotización conocida de cada dólar. Es la misma para todos los usuarios."""

    __tablename__ = "cotizaciones_dolar"
    __table_args__ = (CheckConstraint("compra > 0 AND venta > 0", name="valores_positivos"),)

    type: Mapped[DollarType] = mapped_column("tipo", text_enum(DollarType, "tipo_dolar"), primary_key=True)
    # compra: lo que te pagan por un dólar. venta: lo que te cuesta comprarlo.
    buy: Mapped[Decimal] = mapped_column("compra", Numeric(14, 2))
    sell: Mapped[Decimal] = mapped_column("venta", Numeric(14, 2))
    # Cuándo cambió la cotización, según la fuente
    quoted_at: Mapped[datetime] = mapped_column("cotizado_en", DateTime(timezone=True))
    # Cuándo la consultamos nosotros por última vez
    fetched_at: Mapped[datetime] = mapped_column("consultado_en", DateTime(timezone=True))

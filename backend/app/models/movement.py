import uuid
from datetime import date
from decimal import Decimal

from sqlalchemy import CheckConstraint, Date, ForeignKey, Index, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import MovementSource, MovementType, text_enum

# Qué campos lleva cada tipo de movimiento. Lo controla la base de datos,
# así ningún error de la API puede guardar un movimiento inconsistente.
REGLAS_POR_TIPO = """
(tipo IN ('gasto', 'ingreso')
    AND monto > 0 AND categoria_id IS NOT NULL
    AND cuenta_destino_id IS NULL AND monto_destino IS NULL)
OR (tipo = 'transferencia'
    AND monto > 0 AND categoria_id IS NULL
    AND cuenta_destino_id IS NOT NULL AND cuenta_destino_id <> cuenta_id
    AND monto_destino > 0)
OR (tipo IN ('ajuste', 'inversion')
    AND monto <> 0 AND categoria_id IS NULL
    AND cuenta_destino_id IS NULL AND monto_destino IS NULL)
"""


class Movement(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "movimientos"
    __table_args__ = (
        CheckConstraint(REGLAS_POR_TIPO, name="reglas_por_tipo"),
        # Evita importar dos veces el mismo movimiento de un banco o de Mercado Pago
        UniqueConstraint("usuario_id", "origen", "id_externo"),
        # Para el resumen mensual: "movimientos del usuario X entre tal y tal fecha"
        Index(None, "usuario_id", "fecha"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column("usuario_id", ForeignKey("usuarios.id", ondelete="CASCADE"))
    type: Mapped[MovementType] = mapped_column("tipo", text_enum(MovementType, "tipo_movimiento"))
    # Día del movimiento en hora argentina (sin hora)
    date: Mapped[date] = mapped_column("fecha", Date)

    # RESTRICT: no se puede borrar una cuenta o categoría con movimientos (se archiva)
    account_id: Mapped[uuid.UUID] = mapped_column(
        "cuenta_id", ForeignKey("cuentas.id", ondelete="RESTRICT"), index=True
    )
    # Positivo en gastos, ingresos y transferencias (el tipo dice si entra o sale).
    # En ajustes e inversiones lleva signo: positivo suma al saldo, negativo resta.
    amount: Mapped[Decimal] = mapped_column("monto", Numeric(14, 2))

    category_id: Mapped[uuid.UUID | None] = mapped_column(
        "categoria_id", ForeignKey("categorias.id", ondelete="RESTRICT"), index=True
    )
    description: Mapped[str | None] = mapped_column("descripcion", String(200))

    # Solo en transferencias. El monto de destino puede ser de otra moneda (ej.: compra de dólares).
    destination_account_id: Mapped[uuid.UUID | None] = mapped_column(
        "cuenta_destino_id", ForeignKey("cuentas.id", ondelete="RESTRICT"), index=True
    )
    destination_amount: Mapped[Decimal | None] = mapped_column("monto_destino", Numeric(14, 2))

    source: Mapped[MovementSource] = mapped_column(
        "origen",
        text_enum(MovementSource, "origen_movimiento"),
        default=MovementSource.MANUAL,
        server_default=MovementSource.MANUAL.value,
    )
    external_id: Mapped[str | None] = mapped_column("id_externo", String(100))

from sqlalchemy import CheckConstraint, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class User(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "usuarios"
    __table_args__ = (
        # DNI argentino: 7 u 8 dígitos, sin puntos
        CheckConstraint("dni ~ '^[0-9]{7,8}$'", name="dni_formato"),
    )

    # El email se guarda siempre en minúsculas (lo normaliza la API antes de guardar)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    name: Mapped[str] = mapped_column("nombre", String(100))
    # Opcional; único si se carga. Se guarda como texto para no perder ceros ni formato.
    dni: Mapped[str | None] = mapped_column(String(8), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))

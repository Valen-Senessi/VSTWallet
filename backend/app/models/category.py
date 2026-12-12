import uuid

from sqlalchemy import ForeignKey, String, UniqueConstraint, false
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import CategoryType, text_enum


class Category(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "categorias"
    # El mismo nombre puede existir como gasto y como ingreso (ej.: "Regalos")
    __table_args__ = (UniqueConstraint("usuario_id", "tipo", "nombre"),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        "usuario_id", ForeignKey("usuarios.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column("nombre", String(60))
    type: Mapped[CategoryType] = mapped_column("tipo", text_enum(CategoryType, "tipo_categoria"))
    # Archivada: no se borra (los movimientos viejos la siguen mostrando), pero no se ofrece al cargar
    archived: Mapped[bool] = mapped_column("archivada", default=False, server_default=false())

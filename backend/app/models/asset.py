from datetime import datetime

from sqlalchemy import DateTime, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDPrimaryKeyMixin
from app.models.enums import AssetType, text_enum


class Asset(UUIDPrimaryKeyMixin, Base):
    """Catálogo de activos en los que se puede invertir. Es el mismo para todos los usuarios."""

    __tablename__ = "activos"
    __table_args__ = (UniqueConstraint("tipo", "simbolo"),)

    type: Mapped[AssetType] = mapped_column("tipo", text_enum(AssetType, "tipo_activo"))
    symbol: Mapped[str] = mapped_column("simbolo", String(20))
    name: Mapped[str | None] = mapped_column("nombre", String(100))
    # Cómo lo identifica la fuente de precios, si no es por el símbolo (CoinGecko usa "bitcoin" para BTC)
    external_id: Mapped[str | None] = mapped_column("id_externo", String(100))
    # Última vez que apareció en la fuente
    seen_at: Mapped[datetime] = mapped_column("visto_en", DateTime(timezone=True))

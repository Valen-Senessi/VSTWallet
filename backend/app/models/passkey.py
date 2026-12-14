"""Passkeys (Face ID / Touch ID / Windows Hello) y desafíos de WebAuthn."""

import uuid
from datetime import datetime

from sqlalchemy import JSON, BigInteger, DateTime, ForeignKey, LargeBinary, String, false, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDPrimaryKeyMixin
from app.models.enums import ChallengePurpose, text_enum


class Passkey(UUIDPrimaryKeyMixin, Base):
    """Una llave registrada por un usuario en un dispositivo.

    Solo se guarda la clave PÚBLICA: la privada nunca sale del dispositivo
    (en iPhone vive en el Llavero de iCloud). Con esta tabla sola no se puede entrar.
    """

    __tablename__ = "passkeys"

    user_id: Mapped[uuid.UUID] = mapped_column(
        "usuario_id", ForeignKey("usuarios.id", ondelete="CASCADE"), index=True
    )
    # Identificador que genera el dispositivo; el navegador lo manda al iniciar sesión
    credential_id: Mapped[bytes] = mapped_column("credencial_id", LargeBinary, unique=True)
    public_key: Mapped[bytes] = mapped_column("clave_publica", LargeBinary)
    # Contador de usos que informa el dispositivo (las passkeys de iCloud siempre mandan 0)
    sign_count: Mapped[int] = mapped_column("contador_firmas", BigInteger, default=0, server_default="0")
    transports: Mapped[list[str] | None] = mapped_column("transportes", JSON)
    # Nombre para reconocerla en la lista (ej.: "iPhone")
    name: Mapped[str] = mapped_column("nombre", String(60))
    # true si se sincroniza entre dispositivos (ej.: Llavero de iCloud)
    backed_up: Mapped[bool] = mapped_column("sincronizada", default=False, server_default=false())

    created_at: Mapped[datetime] = mapped_column("creado_en", DateTime(timezone=True), server_default=func.now())
    last_used_at: Mapped[datetime | None] = mapped_column("ultimo_uso_en", DateTime(timezone=True))


class WebAuthnChallenge(UUIDPrimaryKeyMixin, Base):
    """Desafío aleatorio que el dispositivo tiene que firmar.

    Vive 5 minutos y se borra al usarlo: una firma interceptada no sirve dos veces.
    """

    __tablename__ = "desafios_webauthn"

    challenge: Mapped[bytes] = mapped_column("desafio", LargeBinary)
    purpose: Mapped[ChallengePurpose] = mapped_column("proposito", text_enum(ChallengePurpose, "proposito_desafio"))
    # Solo en registro (el usuario ya inició sesión); en login es NULL
    user_id: Mapped[uuid.UUID | None] = mapped_column("usuario_id", ForeignKey("usuarios.id", ondelete="CASCADE"))
    expires_at: Mapped[datetime] = mapped_column("expira_en", DateTime(timezone=True), index=True)

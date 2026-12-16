"""Configuración de la app, leída de variables de entorno (o del archivo backend/.env).

Equivale al appsettings.json + IOptions<T> de .NET: una clase tipada que Pydantic
llena y valida al arrancar. Si falta un valor obligatorio, la app no arranca y avisa.
"""

from pathlib import Path
from zoneinfo import ZoneInfo

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
# Rutas absolutas, para que funcione sin importar desde dónde se ejecute
ENV_FILE = BACKEND_DIR / ".env"
NEON_ENV_FILE = BACKEND_DIR / ".env.neon"


def normalize_postgres_url(url: str) -> str:
    """Neon entrega URLs "postgresql://..."; SQLAlchemy necesita saber que usamos psycopg 3."""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url.removeprefix(prefix)
    return url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8", extra="ignore")

    database_url: str
    serverless: bool = False
    timezone: str = "America/Buenos_Aires"

    # Sesión
    jwt_secret: str = Field(min_length=32)
    jwt_algorithm: str = "HS256"
    session_minutes: int = 15
    cookie_name: str = "vst_session"
    cookie_secure: bool = False

    # Passkeys (WebAuthn). El RP ID es el dominio al que quedan atadas las passkeys.
    webauthn_rp_id: str = "localhost"
    webauthn_rp_name: str = "VSTWallet"
    # Orígenes desde los que se aceptan passkeys, separados por coma
    webauthn_origins: str = "http://localhost:5173"

    # Precios de cripto: clave gratuita de CoinGecko (plan Demo). Opcional.
    coingecko_api_key: str = ""

    @property
    def webauthn_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.webauthn_origins.split(",") if origin.strip()]

    @field_validator("database_url")
    @classmethod
    def _normalize_url(cls, value: str) -> str:
        return normalize_postgres_url(value)

    @property
    def tz(self) -> ZoneInfo:
        return ZoneInfo(self.timezone)


class NeonMigrationSettings(BaseSettings):
    """Solo para correr migraciones contra Neon desde tu PC (alembic -x target=neon ...).

    Lee backend/.env.neon, que no se sube a git. Usa la conexión DIRECTA de Neon
    (sin "-pooler"), porque las migraciones no deben pasar por el pooler.
    """

    model_config = SettingsConfigDict(env_file=NEON_ENV_FILE, env_file_encoding="utf-8", extra="ignore")

    database_url_unpooled: str

    @field_validator("database_url_unpooled")
    @classmethod
    def _normalize_url(cls, value: str) -> str:
        return normalize_postgres_url(value)


settings = Settings()

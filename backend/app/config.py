"""Configuración de la app, leída de variables de entorno (o del archivo backend/.env).

Equivale al appsettings.json + IOptions<T> de .NET: una clase tipada que Pydantic
llena y valida al arrancar. Si falta DATABASE_URL, la app no arranca y avisa.
"""

from pathlib import Path
from zoneinfo import ZoneInfo

from pydantic_settings import BaseSettings, SettingsConfigDict

# Ruta absoluta a backend/.env, para que funcione sin importar desde dónde se ejecute
ENV_FILE = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, env_file_encoding="utf-8", extra="ignore")

    database_url: str
    serverless: bool = False
    timezone: str = "America/Buenos_Aires"

    @property
    def tz(self) -> ZoneInfo:
        return ZoneInfo(self.timezone)


settings = Settings()

"""Conexión a PostgreSQL con SQLAlchemy.

- engine: administra las conexiones (como el connection pool de ADO.NET).
- SessionLocal: fábrica de sesiones; una sesión es como un DbContext de EF por request.
- get_db: dependencia de FastAPI que abre una sesión por request y la cierra al terminar.
"""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import settings

engine_options: dict = {"pool_pre_ping": True}
if settings.serverless:
    # En Vercel cada request puede correr en una instancia nueva: no guardamos conexiones abiertas.
    # El pooling lo hace el pooler de Neon.
    engine_options = {"poolclass": NullPool}

engine = create_engine(settings.database_url, **engine_options)

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

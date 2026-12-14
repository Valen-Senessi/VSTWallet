"""Conexión a PostgreSQL con SQLAlchemy.

- engine: administra las conexiones (como el connection pool de ADO.NET).
- SessionLocal: fábrica de sesiones; una sesión es como un DbContext de EF por request.
- get_db: dependencia de FastAPI que abre una sesión por request y la cierra al terminar.
"""

from collections.abc import Iterator
from typing import Any

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import settings

engine_options: dict[str, Any] = {"pool_pre_ping": True}
if settings.serverless:
    # En Vercel no guardamos conexiones abiertas entre requests: el pooling lo hace
    # el pooler de Neon (PgBouncer en modo transacción). Por el mismo motivo se
    # desactivan los prepared statements automáticos de psycopg.
    engine_options = {
        "poolclass": NullPool,
        "connect_args": {"prepare_threshold": None},
    }

engine = create_engine(settings.database_url, **engine_options)

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

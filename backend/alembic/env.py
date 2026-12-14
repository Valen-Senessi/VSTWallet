"""Entorno de Alembic: le dice a qué base conectarse y qué modelos comparar.

- `alembic upgrade head`                 → tu Postgres local (DATABASE_URL de backend/.env)
- `alembic -x target=neon upgrade head`  → Neon (DATABASE_URL_UNPOOLED de backend/.env.neon)
"""

from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.pool import NullPool

from app.config import NeonMigrationSettings, settings
from app.models import Base  # importa todos los modelos registrados

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata

target = context.get_x_argument(as_dictionary=True).get("target", "local")
if target == "neon":
    database_url = NeonMigrationSettings().database_url_unpooled
elif target == "local":
    database_url = settings.database_url
else:
    raise SystemExit(f"Destino desconocido: {target!r}. Usá -x target=neon o no pases -x.")

# Muestra a qué servidor se va a conectar (sin la contraseña), para no equivocarse de base
_url = make_url(database_url)
print(f">>> Migraciones contra: {target.upper()} ({_url.host}/{_url.database})")


def run_migrations_offline() -> None:
    """Genera el SQL sin conectarse (alembic upgrade head --sql)."""
    context.configure(
        url=database_url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Se conecta a la base y aplica las migraciones."""
    connectable = create_engine(database_url, poolclass=NullPool)
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata, compare_type=True)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()

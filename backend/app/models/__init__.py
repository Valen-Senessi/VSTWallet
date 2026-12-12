"""Modelos (tablas) de la base de datos.

Alembic importa este paquete para conocer todas las tablas: cada modelo nuevo
tiene que importarse acá, igual que agregar un DbSet<T> al DbContext en EF.
"""

from app.models.base import Base

__all__ = ["Base"]

"""Categorías: por ahora solo listarlas (crear, renombrar y archivar llegan en la parte 6c)."""

from collections.abc import Sequence

from fastapi import APIRouter
from sqlalchemy import select

from app.deps import CurrentUser, DbSession
from app.models import Category
from app.schemas.category import CategoryResponse

router = APIRouter(prefix="/categorias", tags=["categorias"])


@router.get("", response_model=list[CategoryResponse])
def list_categories(user: CurrentUser, db: DbSession) -> Sequence[Category]:
    """Todas las categorías, con las archivadas al final."""
    return db.scalars(
        select(Category).where(Category.user_id == user.id).order_by(Category.archived, Category.name, Category.id)
    ).all()

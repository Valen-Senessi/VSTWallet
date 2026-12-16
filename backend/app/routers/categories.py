"""Categorías: listar, crear, renombrar, archivar y borrar."""

import uuid

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import exists, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.deps import CurrentUser, DbSession
from app.models import Category, Movement
from app.schemas.category import CategoryCreate, CategoryResponse, CategoryUpdate
from app.services.commits import commit_or_conflict

router = APIRouter(prefix="/categorias", tags=["categorias"])


def _find_categories(
    db: Session, user_id: uuid.UUID, category_id: uuid.UUID | None = None
) -> list[CategoryResponse]:
    has_movements = exists().where(Movement.category_id == Category.id)
    query = (
        select(Category, has_movements)
        .where(Category.user_id == user_id)
        .order_by(Category.archived, func.lower(Category.name), Category.id)
    )
    if category_id is not None:
        query = query.where(Category.id == category_id)
    return [
        CategoryResponse(
            id=category.id, name=category.name, type=category.type, archived=category.archived, has_movements=used
        )
        for category, used in db.execute(query)
    ]


def _get_own_category(db: Session, user_id: uuid.UUID, category_id: uuid.UUID) -> Category:
    category = db.scalar(select(Category).where(Category.id == category_id, Category.user_id == user_id))
    if category is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No se encontró la categoría")
    return category


def _commit(db: Session, category: Category) -> None:
    commit_or_conflict(
        db,
        "uq_categorias_usuario_id_tipo_nombre",
        f"Ya tenés una categoría de {category.type.value} con ese nombre (puede estar archivada)",
    )


@router.get("", response_model=list[CategoryResponse])
def list_categories(user: CurrentUser, db: DbSession) -> list[CategoryResponse]:
    """Todas las categorías, con las archivadas al final."""
    return _find_categories(db, user.id)


@router.get("/{category_id}", response_model=CategoryResponse)
def get_category(category_id: uuid.UUID, user: CurrentUser, db: DbSession) -> CategoryResponse:
    _get_own_category(db, user.id, category_id)
    return _find_categories(db, user.id, category_id)[0]


@router.post("", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(data: CategoryCreate, user: CurrentUser, db: DbSession) -> CategoryResponse:
    category = Category(id=uuid.uuid4(), user_id=user.id, **data.model_dump())
    db.add(category)
    _commit(db, category)
    return _find_categories(db, user.id, category.id)[0]


@router.put("/{category_id}", response_model=CategoryResponse)
def update_category(
    category_id: uuid.UUID, data: CategoryUpdate, user: CurrentUser, db: DbSession
) -> CategoryResponse:
    category = _get_own_category(db, user.id, category_id)
    category.name = data.name
    category.archived = data.archived
    _commit(db, category)
    return _find_categories(db, user.id, category_id)[0]


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(category_id: uuid.UUID, user: CurrentUser, db: DbSession) -> None:
    db.delete(_get_own_category(db, user.id, category_id))
    try:
        db.commit()
    except IntegrityError as exc:
        # La base impide borrar una categoría con movimientos (ON DELETE RESTRICT)
        db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT, "La categoría tiene movimientos: archivala en lugar de borrarla"
        ) from exc

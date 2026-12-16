"""Esquemas de categorías."""

import uuid
from typing import Annotated

from pydantic import BaseModel, StringConstraints

from app.models.enums import CategoryType

CategoryName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]


class CategoryCreate(BaseModel):
    name: CategoryName
    type: CategoryType


class CategoryUpdate(BaseModel):
    """El tipo no se puede cambiar: los movimientos ya cargados quedarían con una categoría equivocada."""

    name: CategoryName
    archived: bool


class CategoryResponse(BaseModel):
    id: uuid.UUID
    name: str
    type: CategoryType
    archived: bool
    has_movements: bool

"""Esquemas de categorías."""

import uuid

from pydantic import BaseModel, ConfigDict

from app.models.enums import CategoryType


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    type: CategoryType
    archived: bool

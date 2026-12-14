"""Categorías que recibe cada usuario al registrarse (después las puede editar o archivar)."""

from sqlalchemy.orm import Session

from app.models import Category, User
from app.models.enums import CategoryType

DEFAULT_EXPENSE_CATEGORIES = [
    "Supermercado",
    "Comida afuera",
    "Transporte",
    "Servicios",
    "Alquiler",
    "Salud",
    "Educación",
    "Ropa",
    "Entretenimiento",
    "Suscripciones",
    "Regalos",
    "Otros",
]

DEFAULT_INCOME_CATEGORIES = [
    "Sueldo",
    "Freelance",
    "Ventas",
    "Intereses",
    "Regalos",
    "Otros",
]


def add_default_categories(db: Session, user: User) -> None:
    """Agrega las categorías a la sesión; se guardan con el commit de quien la llame."""
    for name in DEFAULT_EXPENSE_CATEGORIES:
        db.add(Category(user_id=user.id, name=name, type=CategoryType.EXPENSE))
    for name in DEFAULT_INCOME_CATEGORIES:
        db.add(Category(user_id=user.id, name=name, type=CategoryType.INCOME))

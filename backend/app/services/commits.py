"""Guardar cambios traduciendo los errores de nombre repetido a un mensaje para el usuario."""

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session


def commit_or_conflict(db: Session, constraint: str, message: str) -> None:
    """Hace commit. Si falla por la restricción indicada responde 409; cualquier otro error sigue su curso."""
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if getattr(getattr(exc.orig, "diag", None), "constraint_name", None) == constraint:
            raise HTTPException(status.HTTP_409_CONFLICT, message) from exc
        raise

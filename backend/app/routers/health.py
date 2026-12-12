"""Endpoint de salud: confirma que la API responde y que llega a la base de datos.

Un router es como un Controller de ASP.NET: agrupa endpoints relacionados.
"""

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health(response: Response, db: Session = Depends(get_db)) -> HealthResponse:
    try:
        db_now = db.execute(text("SELECT now()")).scalar_one()
    except SQLAlchemyError as exc:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return HealthResponse(status="error", database="error", detail=type(exc).__name__)

    # Postgres guarda la hora en UTC; la mostramos en hora de Buenos Aires.
    return HealthResponse(status="ok", database="ok", server_time=db_now.astimezone(settings.tz))

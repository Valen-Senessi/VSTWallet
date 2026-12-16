"""Cotizaciones de mercado."""

from fastapi import APIRouter, HTTPException, status

from app.deps import CurrentUser, DbSession
from app.schemas.quote import DollarQuotesResponse
from app.services.dollar_quotes import DollarQuotes, get_dollar_quotes

router = APIRouter(prefix="/cotizaciones", tags=["cotizaciones"])


@router.get("/dolar", response_model=DollarQuotesResponse)
def dollar_quotes(user: CurrentUser, db: DbSession) -> DollarQuotes:
    """Dólar oficial, blue y MEP. Con `outdated`, son las últimas conocidas."""
    result = get_dollar_quotes(db)
    if not result.quotes:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "No se pudo obtener la cotización. Probá de nuevo en un rato."
        )
    return result

"""Cliente de CoinGecko (https://www.coingecko.com): precio de las criptomonedas en dólares.

Funciona sin clave, pero con un límite bajo compartido por IP (en Vercel, con otras apps). Con la
clave gratuita del plan Demo (COINGECKO_API_KEY) el límite es propio. Piden citar la fuente.
"""

from decimal import Decimal

import httpx
from pydantic import BaseModel, Field, TypeAdapter

from app.config import settings
from app.services.cryptos import CRYPTOS

URL = "https://api.coingecko.com/api/v3/simple/price"
TIMEOUT_SECONDS = 6


class CoinGeckoError(Exception):
    """CoinGecko no respondió, o respondió algo que no se puede usar."""


class _Price(BaseModel):
    usd: Decimal | None = Field(default=None, ge=0, allow_inf_nan=False)


_prices = TypeAdapter(dict[str, _Price])


def fetch_prices() -> dict[str, Decimal]:
    """Precio en dólares de cada símbolo de CRYPTOS (los que no tengan precio no se incluyen)."""
    symbol_by_id = {external_id: symbol for symbol, _, external_id in CRYPTOS}
    headers = {"x-cg-demo-api-key": settings.coingecko_api_key} if settings.coingecko_api_key else {}
    try:
        response = httpx.get(
            URL,
            params={"ids": ",".join(symbol_by_id), "vs_currencies": "usd"},
            headers=headers,
            timeout=TIMEOUT_SECONDS,
        )
        response.raise_for_status()
        items = _prices.validate_python(response.json())
    except (httpx.HTTPError, ValueError) as exc:
        raise CoinGeckoError(str(exc)) from exc
    found = {symbol_by_id[key]: item.usd for key, item in items.items() if key in symbol_by_id and item.usd}
    if not found:
        raise CoinGeckoError("Respuesta sin precios")
    return found

"""Cliente de data912 (https://data912.com): acciones, CEDEARs y bonos que cotizan en Argentina.

Es un proyecto personal, gratis y sin garantías. Todo lo que depende de él está en este archivo,
para poder cambiarlo por otra fuente.
"""

from decimal import Decimal

import httpx
from pydantic import BaseModel, Field, TypeAdapter

from app.models.enums import AssetType

BASE_URL = "https://data912.com/live"
TIMEOUT_SECONDS = 6

PANELS = {
    AssetType.STOCK: ["arg_stocks"],
    AssetType.CEDEAR: ["arg_cedears"],
    AssetType.BOND: ["arg_bonds", "arg_notes", "arg_corp"],  # públicos, letras y obligaciones negociables
}

# Termina en C y vale pocos pesos, pero no es una versión en dólares (es la acción de Carboclor)
KEEP = {"CARC"}


class Data912Error(Exception):
    """data912 no respondió, o respondió algo que no se puede usar."""


class _Item(BaseModel):
    symbol: str = Field(min_length=1, max_length=20)
    c: Decimal = Field(ge=0, allow_inf_nan=False)  # último precio


_items = TypeAdapter(list[_Item])


def fetch_prices(asset_type: AssetType) -> dict[str, Decimal]:
    """Último precio en pesos de cada símbolo, sin las versiones en dólares."""
    prices: dict[str, Decimal] = {}
    try:
        with httpx.Client(timeout=TIMEOUT_SECONDS) as client:
            for panel in PANELS[asset_type]:
                response = client.get(f"{BASE_URL}/{panel}")
                response.raise_for_status()
                prices |= {item.symbol.upper(): item.c for item in _items.validate_python(response.json())}
    except (httpx.HTTPError, ValueError) as exc:
        raise Data912Error(str(exc)) from exc
    if not prices:
        raise Data912Error("Lista vacía")
    return {s: price for s, price in prices.items() if not _is_dollar_version(s, prices, asset_type)}


def _is_dollar_version(symbol: str, prices: dict[str, Decimal], asset_type: AssetType) -> bool:
    """Cada papel cotiza también en dólares, con una D (MEP) o C (cable) al final: AAPL → AAPLD y AAPLC.

    La letra sola no alcanza (AMD o INTC son símbolos reales): también se mira el precio.
    """
    if symbol[-1] not in "DC" or symbol in KEEP:
        return False
    price = prices[symbol]
    if price < (1000 if asset_type == AssetType.BOND else 100):
        return True  # en pesos sería absurdamente barato: está en dólares
    stem = symbol[:-1].rstrip(".")
    # Las obligaciones negociables en pesos terminan en O: AERDO → AERDD y AERDC
    return any(300 < prices[base] / price < 10000 for base in (stem, f"{stem}O") if base in prices)

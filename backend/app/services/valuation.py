"""Valor actual de una tenencia, en pesos y en dólares, y ganancia respecto de lo que costó.

Para comparar con el costo, los pesos se pasan a dólares igual que al comprar: al MEP venta.
Así, si el precio y el dólar no se movieron, la ganancia da cero.
"""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from app.models import Asset, DollarQuote
from app.models.enums import AssetType, Currency
from app.services.positions import Position

# Bastante más que los 15 minutos de renovación: si se supera, es que la fuente está fallando
OUTDATED_AFTER = timedelta(hours=1)


@dataclass
class Valuation:
    price: Decimal
    currency: Currency
    price_at: datetime
    outdated: bool
    # Nulos si hace falta pasar de una moneda a la otra y no hay cotización del MEP
    value_ars: Decimal | None
    value_usd: Decimal | None
    gain_usd: Decimal | None
    gain_percent: Decimal | None


def units_per_price(asset: Asset) -> int:
    """Los bonos cotizan cada 100 nominales; el resto, por unidad."""
    return 100 if asset.type == AssetType.BOND else 1


def price_currency(asset: Asset) -> Currency:
    return Currency.USD if asset.type == AssetType.CRYPTO else Currency.ARS


def is_outdated(price_at: datetime) -> bool:
    return datetime.now(UTC) - price_at > OUTDATED_AFTER


def value_position(asset: Asset, position: Position, mep: DollarQuote | None) -> Valuation | None:
    """None si ya se vendió todo o si no se conoce el precio."""
    if not position.quantity or asset.price is None or asset.price_at is None:
        return None

    value = position.quantity * asset.price / units_per_price(asset)
    currency = price_currency(asset)
    if currency == Currency.USD:
        value_usd, value_ars = value, value * mep.buy if mep else None
    else:
        value_usd, value_ars = value / mep.sell if mep else None, value

    gain_usd = value_usd - position.cost_usd if value_usd is not None else None
    return Valuation(
        price=asset.price,
        currency=currency,
        price_at=asset.price_at,
        outdated=is_outdated(asset.price_at),
        value_ars=value_ars,
        value_usd=value_usd,
        gain_usd=gain_usd,
        gain_percent=gain_usd / position.cost_usd * 100 if gain_usd is not None and position.cost_usd else None,
    )

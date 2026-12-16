"""Cálculo de tenencias a partir de las operaciones, con el método de precio promedio ponderado.

Todo en dólares: las operaciones en pesos se pasan al MEP de su fecha. Al vender, el costo
baja en proporción a lo vendido, y la diferencia con lo cobrado es la ganancia realizada.
"""

from collections.abc import Iterable
from dataclasses import dataclass
from decimal import Decimal

from app.models import InvestmentOperation
from app.models.enums import OperationType

ZERO = Decimal("0")


class OversoldError(Exception):
    """En algún momento se vendió más de lo que se tenía."""


@dataclass
class Position:
    quantity: Decimal = ZERO
    cost_usd: Decimal = ZERO  # lo que costaron las unidades que quedan
    realized_gain_usd: Decimal = ZERO  # ganancia o pérdida de lo ya vendido


def calculate_position(operations: Iterable[InvestmentOperation]) -> Position:
    position = Position()
    # En un mismo día se cuentan primero las compras, sin importar en qué orden se cargaron
    for operation in sorted(operations, key=lambda o: (o.date, o.type == OperationType.SELL, o.created_at)):
        if operation.type == OperationType.BUY:
            position.quantity += operation.quantity
            position.cost_usd += operation.total_usd
            continue
        if operation.quantity > position.quantity:
            raise OversoldError
        sold_cost = position.cost_usd * operation.quantity / position.quantity
        position.quantity -= operation.quantity
        position.realized_gain_usd += operation.total_usd - sold_cost
        # Si se vendió todo, el costo queda en cero exacto (sin restos de redondeo)
        position.cost_usd = position.cost_usd - sold_cost if position.quantity else ZERO
    return position

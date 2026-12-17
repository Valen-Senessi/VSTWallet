"""Inversiones: catálogo de activos, tenencias, y alta y baja de compras y ventas."""

import uuid
from collections.abc import Sequence
from decimal import ROUND_HALF_UP, Decimal

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.deps import CurrentUser, DbSession
from app.models import Account, Asset, DollarQuote, InvestmentOperation, Movement, User
from app.models.enums import AssetType, Currency, DollarType, MovementType, OperationType
from app.schemas.investment import (
    AssetDetailResponse,
    AssetPriceResponse,
    AssetResponse,
    OperationInput,
    OperationResponse,
    PositionResponse,
    ValuationResponse,
)
from app.services.accounts import get_usable_account
from app.services.assets import list_assets, refresh_prices
from app.services.dollar_quotes import get_dollar_quotes
from app.services.mep_rates import FIRST_DATE, MepRateUnavailable, get_mep_rate
from app.services.positions import OversoldError, calculate_position
from app.services.valuation import is_outdated, price_currency, units_per_price, value_position

router = APIRouter(prefix="/inversiones", tags=["inversiones"])

CENT = Decimal("0.01")


def _invalid(message: str) -> HTTPException:
    return HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, message)


def _position_response(
    asset: Asset, operations: Sequence[InvestmentOperation], mep: DollarQuote | None
) -> PositionResponse:
    position = calculate_position(operations)
    average = position.cost_usd / position.quantity * units_per_price(asset) if position.quantity else None
    valuation = value_position(asset, position, mep)
    return PositionResponse(
        asset=AssetResponse.model_validate(asset),
        quantity=position.quantity,
        average_price_usd=average,
        cost_usd=position.cost_usd,
        realized_gain_usd=position.realized_gain_usd,
        valuation=ValuationResponse.model_validate(valuation) if valuation else None,
    )


def _get_mep(db: Session) -> DollarQuote | None:
    return next((quote for quote in get_dollar_quotes(db).quotes if quote.type == DollarType.MEP), None)


def _asset_operations(db: Session, user_id: uuid.UUID, asset_id: uuid.UUID) -> list[InvestmentOperation]:
    return list(
        db.scalars(
            select(InvestmentOperation).where(
                InvestmentOperation.user_id == user_id, InvestmentOperation.asset_id == asset_id
            )
        )
    )


def _lock_user(db: Session, user_id: uuid.UUID) -> None:
    """Hace esperar a otro pedido simultáneo del mismo usuario: dos ventas a la vez podrían vender de más."""
    db.execute(select(User.id).where(User.id == user_id).with_for_update(key_share=True))


@router.get("/activos", response_model=list[AssetResponse])
def get_assets(tipo: AssetType, user: CurrentUser, db: DbSession) -> list[Asset]:
    """Activos que se pueden elegir al cargar una compra."""
    assets = list_assets(db, tipo)
    if not assets:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "No se pudo obtener la lista de activos. Probá de nuevo en un rato."
        )
    return assets


@router.get("/activos/{asset_id}/precio", response_model=AssetPriceResponse)
def get_asset_price(asset_id: uuid.UUID, user: CurrentUser, db: DbSession) -> AssetPriceResponse:
    """Precio actual de cualquier activo del catálogo, se tenga o no. Lo usa la calculadora."""
    asset = db.get(Asset, asset_id)
    if asset is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No se encontró el activo")
    refresh_prices(db, [asset.type])
    db.refresh(asset)
    if asset.price is None or asset.price_at is None:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "No hay un precio disponible para ese activo. Probá de nuevo en un rato."
        )
    return AssetPriceResponse(
        price=asset.price,
        currency=price_currency(asset),
        price_at=asset.price_at,
        outdated=is_outdated(asset.price_at),
    )


@router.get("", response_model=list[PositionResponse])
def list_positions(user: CurrentUser, db: DbSession) -> list[PositionResponse]:
    """Una tenencia por activo con su valor actual, incluidas las que ya se vendieron (cantidad 0)."""
    types = db.scalars(
        select(Asset.type)
        .join(InvestmentOperation, InvestmentOperation.asset_id == Asset.id)
        .where(InvestmentOperation.user_id == user.id)
        .distinct()
    ).all()
    if not types:
        return []
    refresh_prices(db, types)
    mep = _get_mep(db)
    rows = db.execute(
        select(Asset, InvestmentOperation)
        .join(InvestmentOperation, InvestmentOperation.asset_id == Asset.id)
        .where(InvestmentOperation.user_id == user.id)
        .order_by(Asset.type, Asset.symbol)
    )
    by_asset: dict[uuid.UUID, tuple[Asset, list[InvestmentOperation]]] = {}
    for asset, operation in rows:
        by_asset.setdefault(asset.id, (asset, []))[1].append(operation)
    return [_position_response(asset, operations, mep) for asset, operations in by_asset.values()]


@router.get("/{asset_id}", response_model=AssetDetailResponse)
def get_asset_detail(asset_id: uuid.UUID, user: CurrentUser, db: DbSession) -> AssetDetailResponse:
    asset = db.get(Asset, asset_id)
    if asset is not None:
        refresh_prices(db, [asset.type])
        db.refresh(asset)
    rows = db.execute(
        select(InvestmentOperation, Account.name)
        .outerjoin(Movement, Movement.id == InvestmentOperation.movement_id)
        .outerjoin(Account, Account.id == Movement.account_id)
        .where(InvestmentOperation.user_id == user.id, InvestmentOperation.asset_id == asset_id)
        .order_by(InvestmentOperation.date.desc(), InvestmentOperation.created_at.desc())
    ).all()
    if asset is None or not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No tenés operaciones de ese activo")
    return AssetDetailResponse(
        position=_position_response(asset, [operation for operation, _ in rows], _get_mep(db)),
        operations=[
            OperationResponse(
                id=o.id,
                type=o.type,
                date=o.date,
                quantity=o.quantity,
                price=o.price,
                fee=o.fee,
                currency=o.currency,
                total=o.total,
                total_usd=o.total_usd,
                account_name=account_name,
            )
            for o, account_name in rows
        ],
    )


def _mep_rate_for(db: Session, data: OperationInput, currency: Currency) -> Decimal | None:
    if currency == Currency.USD:
        return None
    if data.date < FIRST_DATE:
        raise _invalid(
            "No hay cotización del MEP anterior al 29/10/2018. "
            "Cargala como algo que ya tenías, con el precio en dólares"
        )
    try:
        return get_mep_rate(db, data.date)
    except MepRateUnavailable as exc:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "No se pudo obtener el dólar MEP de esa fecha. Probá de nuevo en un rato.",
        ) from exc


@router.post("/operaciones", response_model=PositionResponse, status_code=status.HTTP_201_CREATED)
def create_operation(data: OperationInput, user: CurrentUser, db: DbSession) -> PositionResponse:
    asset = db.get(Asset, data.asset_id)
    if asset is None:
        raise _invalid("No se encontró el activo")
    account = get_usable_account(db, user.id, data.account_id) if data.account_id else None
    currency = account.currency if account else data.currency
    assert currency is not None  # ya lo validó el esquema

    gross = (data.quantity * data.price / units_per_price(asset)).quantize(CENT, ROUND_HALF_UP)
    total = gross + data.fee if data.type == OperationType.BUY else gross - data.fee
    if gross <= 0 or total <= 0:
        raise _invalid("El total de la operación tiene que ser mayor que cero")
    if total >= 10**12:  # no entra en NUMERIC(14,2)
        raise _invalid("El total de la operación es demasiado grande")
    mep_rate = _mep_rate_for(db, data, currency)

    _lock_user(db, user.id)
    movement = None
    if account:
        movement = Movement(
            id=uuid.uuid4(),
            user_id=user.id,
            type=MovementType.INVESTMENT,
            date=data.date,
            account_id=account.id,
            amount=-total if data.type == OperationType.BUY else total,
        )
        db.add(movement)
        db.flush()  # el movimiento tiene que existir antes que la operación que lo referencia
    db.add(
        InvestmentOperation(
            user_id=user.id,
            asset_id=asset.id,
            type=data.type,
            date=data.date,
            quantity=data.quantity,
            price=data.price,
            fee=data.fee,
            currency=currency,
            total=total,
            mep_rate=mep_rate,
            movement_id=movement.id if movement else None,
        )
    )
    db.flush()

    try:
        # Sin MEP: no se consulta el precio actual con la base bloqueada. La pantalla lo pide después.
        response = _position_response(asset, _asset_operations(db, user.id, asset.id), mep=None)
    except OversoldError as exc:
        db.rollback()
        raise _invalid(f"No podés vender más {asset.symbol} de lo que tenías en esa fecha") from exc
    db.commit()
    return response


@router.delete("/operaciones/{operation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_operation(operation_id: uuid.UUID, user: CurrentUser, db: DbSession) -> None:
    """Borra la operación y su movimiento: el saldo de la cuenta queda como si no hubiera existido."""
    _lock_user(db, user.id)
    operation = db.scalar(
        select(InvestmentOperation).where(
            InvestmentOperation.id == operation_id, InvestmentOperation.user_id == user.id
        )
    )
    if operation is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No se encontró la operación")

    remaining = [o for o in _asset_operations(db, user.id, operation.asset_id) if o.id != operation.id]
    try:
        calculate_position(remaining)
    except OversoldError as exc:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "No se puede borrar: ya vendiste unidades de esta compra. Borrá antes la venta"
        ) from exc

    movement = db.get(Movement, operation.movement_id) if operation.movement_id else None
    db.delete(operation)
    db.flush()
    if movement:
        db.delete(movement)
    db.commit()

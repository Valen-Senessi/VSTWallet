// /inversiones/:id — la tenencia de un activo y todas sus compras y ventas.

import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { errorText } from '../api/client.ts'
import {
  ASSET_TYPE_LABELS,
  deleteOperation,
  getAssetDetail,
  type AssetType,
  type Operation,
  type Position,
} from '../api/investments.ts'
import { Gain } from '../components/Gain.tsx'
import { PriceNote } from '../components/PriceNote.tsx'
import { formatShortDate } from '../utils/dates.ts'
import { formatMoney, formatPrice, formatQuantity, toCents } from '../utils/money.ts'
import { useFetch } from '../utils/useFetch.ts'

export function AssetScreen() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const load = useCallback(() => getAssetDetail(id), [id])
  const { data, error, reload } = useFetch(load)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [working, setWorking] = useState(false)

  async function handleDelete(operation: Operation) {
    const effect = operation.account_name ? ` El saldo de ${operation.account_name} se recalcula.` : ''
    if (!confirm(`¿Borrar esta ${operation.type}?${effect}`)) return
    setDeleteError(null)
    setWorking(true)
    try {
      await deleteOperation(operation.id)
      if (data?.operations.length === 1) navigate('/inversiones', { replace: true })
      else reload()
    } catch (err) {
      setDeleteError(errorText(err))
    } finally {
      setWorking(false)
    }
  }

  return (
    <>
      <Link to="/inversiones" className="link-button">
        ‹ Inversiones
      </Link>

      {error && <p className="notice status-error" role="alert">{error}</p>}
      {data === null && !error && <p className="status">Cargando…</p>}

      {data !== null && (
        <>
          <PositionHeader position={data.position} />

          {deleteError && <p className="notice status-error" role="alert">{deleteError}</p>}

          <h2 className="day">Compras y ventas</h2>
          <ul className="card list">
            {data.operations.map((operation) => (
              <OperationItem
                key={operation.id}
                operation={operation}
                assetType={data.position.asset.type}
                disabled={working}
                onDelete={() => handleDelete(operation)}
              />
            ))}
          </ul>
          <p className="status hint">Para corregir una operación, borrala y cargala de nuevo.</p>
        </>
      )}
    </>
  )
}

function PositionHeader({ position }: { position: Position }) {
  const { asset, quantity, average_price_usd, cost_usd, realized_gain_usd, valuation } = position
  const hasUnits = quantity !== '0'
  const gain = toCents(realized_gain_usd)

  return (
    <>
      <header className="app-header">
        <h1>{asset.symbol}</h1>
        <p className="subtitle">
          {ASSET_TYPE_LABELS[asset.type]}
          {asset.name && ` · ${asset.name}`}
        </p>
      </header>

      <section className="card">
        <dl className="status-list">
          <div>
            <dt>{asset.type === 'bono' ? 'Nominales' : 'Cantidad'}</dt>
            <dd className="amount">{formatQuantity(quantity)}</dd>
          </div>
          {hasUnits && (
            <div>
              <dt>Precio actual{asset.type === 'bono' && ' (cada 100)'}</dt>
              <dd className="amount">
                {valuation !== null ? formatPrice(valuation.price, valuation.currency) : 'Sin precio'}
              </dd>
            </div>
          )}
          {average_price_usd !== null && (
            <div>
              <dt>Precio promedio{asset.type === 'bono' && ' (cada 100)'}</dt>
              <dd className="amount">{formatPrice(average_price_usd, 'USD')}</dd>
            </div>
          )}
          {hasUnits && (
            <div>
              <dt>Invertido</dt>
              <dd className="amount">{formatMoney(cost_usd, 'USD')}</dd>
            </div>
          )}
          {valuation !== null && (
            <div>
              <dt>Valor actual</dt>
              <dd className="amount operation-total">
                {valuation.value_usd !== null && <strong>{formatMoney(valuation.value_usd, 'USD')}</strong>}
                {valuation.value_ars !== null && <small>{formatMoney(valuation.value_ars, 'ARS')}</small>}
              </dd>
            </div>
          )}
          {valuation !== null && valuation.gain_usd !== null && (
            <div>
              <dt>{toCents(valuation.gain_usd) < 0n ? 'Pérdida' : 'Ganancia'}</dt>
              <dd>
                <Gain amount={valuation.gain_usd} percent={valuation.gain_percent} />
              </dd>
            </div>
          )}
          {gain !== 0n && (
            <div>
              <dt>{gain > 0n ? 'Ganancia' : 'Pérdida'} de lo vendido</dt>
              <dd>
                <Gain amount={realized_gain_usd} />
              </dd>
            </div>
          )}
        </dl>
        <div className="button-row">
          {/* state le pasa el activo al formulario para que ya venga elegido */}
          <Link to="/inversiones/nueva" state={{ type: 'compra', asset }} className="button">
            Comprar
          </Link>
          {hasUnits && (
            <Link to="/inversiones/nueva" state={{ type: 'venta', asset }} className="button button-secondary">
              Vender
            </Link>
          )}
        </div>
      </section>
      <PriceNote positions={[position]} />
    </>
  )
}

type OperationItemProps = {
  operation: Operation
  assetType: AssetType
  disabled: boolean
  onDelete: () => void
}

function OperationItem({ operation, assetType, disabled, onDelete }: OperationItemProps) {
  const { type, date, quantity, price, fee, currency, total, total_usd, account_name } = operation
  return (
    <li className="operation">
      <div className="list-item">
        <span className="list-item-text">
          <strong>
            {type === 'compra' ? 'Compra' : 'Venta'} de {formatQuantity(quantity)}
          </strong>
          <small>
            {formatShortDate(date)} · a {formatPrice(price, currency)}
            {assetType === 'bono' && ' cada 100'}
            {toCents(fee) !== 0n && ` · comisión ${formatMoney(fee, currency)}`}
          </small>
          <small>{account_name ?? 'Ya la tenías (no descontó de ninguna cuenta)'}</small>
        </span>
        <span className="amount operation-total">
          <strong>{formatMoney(total, currency)}</strong>
          {currency === 'ARS' && <small>{formatMoney(total_usd, 'USD')} MEP</small>}
        </span>
      </div>
      <button type="button" className="link-button danger" onClick={onDelete} disabled={disabled}>
        Borrar
      </button>
    </li>
  )
}

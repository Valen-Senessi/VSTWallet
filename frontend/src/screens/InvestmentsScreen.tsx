// Pestaña Inversiones: cuánto vale hoy lo que se tiene y cuánto se ganó o perdió.

import { useState } from 'react'
import { Link } from 'react-router'
import { ASSET_TYPE_LABELS, listPositions, type Position } from '../api/investments.ts'
import { Gain } from '../components/Gain.tsx'
import { PriceNote } from '../components/PriceNote.tsx'
import { formatMoney, formatQuantity, percentOf, sumAmounts, toCents } from '../utils/money.ts'
import { useFetch } from '../utils/useFetch.ts'

export function InvestmentsScreen() {
  const { data: positions, error, reload } = useFetch(listPositions)
  const [showSold, setShowSold] = useState(false)

  const open = (positions ?? []).filter((position) => position.quantity !== '0')
  const sold = (positions ?? []).filter((position) => position.quantity === '0')

  return (
    <>
      <header className="app-header screen-header">
        <h1>Inversiones</h1>
        <Link to="/inversiones/nueva" className="link-button">
          + Nueva
        </Link>
      </header>

      {error && (
        <section className="card">
          <p className="status status-error" role="alert">{error}</p>
          <button type="button" className="button-secondary" onClick={reload}>
            Reintentar
          </button>
        </section>
      )}

      {positions === null && !error && <p className="status">Cargando…</p>}

      {positions !== null && open.length === 0 && (
        <section className="card">
          <h2>{sold.length > 0 ? 'No tenés inversiones en este momento' : 'Todavía no cargaste inversiones'}</h2>
          <p className="status">Registrá tus acciones, CEDEARs, bonos y cripto, aunque las hayas comprado antes.</p>
          <Link to="/inversiones/nueva" className="button">
            Cargar una compra
          </Link>
        </section>
      )}

      {open.length > 0 && (
        <>
          <PortfolioCard positions={open} />
          <PositionList positions={open} />
          <PriceNote positions={open} />
        </>
      )}

      {positions !== null && (
        <Link to="/inversiones/calculadora" className="button button-secondary calculator-link">
          Calcular cuánto puedo comprar
        </Link>
      )}

      {sold.length > 0 && (
        <>
          <button type="button" className="link-button" onClick={() => setShowSold(!showSold)}>
            {showSold ? 'Ocultar vendidas' : `Ver vendidas (${sold.length})`}
          </button>
          {showSold && <PositionList positions={sold} />}
        </>
      )}
    </>
  )
}

function PortfolioCard({ positions }: { positions: Position[] }) {
  // flatMap filtra y transforma a la vez: [] descarta el elemento
  const valued = positions.flatMap(({ cost_usd, valuation }) =>
    valuation !== null && valuation.value_usd !== null && valuation.gain_usd !== null
      ? [{ cost: cost_usd, usd: valuation.value_usd, ars: valuation.value_ars, gain: valuation.gain_usd }]
      : [],
  )
  const invested = sumAmounts(positions.map((p) => p.cost_usd))
  const missing = positions.length - valued.length

  if (valued.length === 0) {
    return (
      <section className="card portfolio">
        <span className="status">Invertido</span>
        <p className="total-amount amount">{formatMoney(invested, 'USD')}</p>
        <small>No se pudieron consultar los precios actuales. Probá de nuevo en unos minutos.</small>
      </section>
    )
  }

  const pesos = valued.flatMap((v) => (v.ars !== null ? [v.ars] : []))
  const gain = sumAmounts(valued.map((v) => v.gain))
  const cost = sumAmounts(valued.map((v) => v.cost))

  return (
    <section className="card portfolio">
      <span className="status">Valor actual</span>
      <p className="total-amount amount">{formatMoney(sumAmounts(valued.map((v) => v.usd)), 'USD')}</p>
      {pesos.length === valued.length && (
        <small className="amount">≈ {formatMoney(sumAmounts(pesos), 'ARS')}</small>
      )}
      <dl className="status-list">
        <div>
          <dt>{toCents(gain) < 0n ? 'Pérdida' : 'Ganancia'}</dt>
          <dd>
            <Gain amount={gain} percent={toCents(cost) !== 0n ? percentOf(gain, cost) : null} />
          </dd>
        </div>
        <div>
          <dt>Invertido</dt>
          <dd className="amount">{formatMoney(cost, 'USD')}</dd>
        </div>
      </dl>
      {missing > 0 && (
        <small>
          {missing === 1 ? 'Falta 1 activo sin precio' : `Faltan ${missing} activos sin precio`}: no se{' '}
          {missing === 1 ? 'cuenta' : 'cuentan'} en estos totales.
        </small>
      )}
    </section>
  )
}

function PositionList({ positions }: { positions: Position[] }) {
  return (
    <ul className="card list">
      {positions.map(({ asset, quantity, cost_usd, realized_gain_usd, valuation }) => (
        <li key={asset.id}>
          <Link to={`/inversiones/${asset.id}`} className="list-item">
            <span className="list-item-text">
              <strong>{asset.symbol}</strong>
              <small>
                {ASSET_TYPE_LABELS[asset.type]} · {formatQuantity(quantity)}
              </small>
            </span>
            <span className="amount operation-total">
              {quantity === '0' ? (
                <Gain amount={realized_gain_usd} />
              ) : valuation !== null && valuation.value_usd !== null && valuation.gain_usd !== null ? (
                <>
                  <strong>{formatMoney(valuation.value_usd, 'USD')}</strong>
                  <small>
                    <Gain amount={valuation.gain_usd} percent={valuation.gain_percent} />
                  </small>
                </>
              ) : (
                <>
                  <strong>Sin precio</strong>
                  <small>Costó {formatMoney(cost_usd, 'USD')}</small>
                </>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

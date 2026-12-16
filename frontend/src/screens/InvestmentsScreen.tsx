// Pestaña Inversiones: lo que se tiene de cada activo y cuánto costó.

import { useState } from 'react'
import { Link } from 'react-router'
import { ASSET_TYPE_LABELS, listPositions, type Position } from '../api/investments.ts'
import { formatMoney, formatQuantity, sumAmounts } from '../utils/money.ts'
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
          <section className="totals">
            <div className="card">
              <span className="status">Total invertido</span>
              <strong className="amount">{formatMoney(sumAmounts(open.map((p) => p.cost_usd)), 'USD')}</strong>
              <br />
              <small>Lo que te costó, en dólares al MEP de cada compra.</small>
            </div>
          </section>
          <PositionList positions={open} />
        </>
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

function PositionList({ positions }: { positions: Position[] }) {
  return (
    <ul className="card list">
      {positions.map(({ asset, quantity, cost_usd }) => (
        <li key={asset.id}>
          <Link to={`/inversiones/${asset.id}`} className="list-item">
            <span className="list-item-text">
              <strong>{asset.symbol}</strong>
              <small>
                {ASSET_TYPE_LABELS[asset.type]} · {formatQuantity(quantity)}
              </small>
            </span>
            <strong className="amount">{formatMoney(cost_usd, 'USD')}</strong>
          </Link>
        </li>
      ))}
    </ul>
  )
}

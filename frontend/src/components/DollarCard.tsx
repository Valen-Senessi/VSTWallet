// Tarjeta con la cotización del dólar: oficial, blue y MEP.

import { Link } from 'react-router'
import { DOLLAR_LABELS, type DollarQuotes } from '../api/quotes.ts'
import { formatMoney } from '../utils/money.ts'
import type { FetchResult } from '../utils/useFetch.ts'

const dateFormatter = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/Buenos_Aires',
})

export function DollarCard({ quotes: { data, error } }: { quotes: FetchResult<DollarQuotes> }) {
  return (
    <section className="card">
      <div className="total-header">
        <h2>Dólar hoy</h2>
        <Link to="/conversor" className="link-button">
          Convertir
        </Link>
      </div>
      {error && <p className="status">{error}</p>}
      {data === null && !error && <p className="status">Cargando…</p>}
      {data !== null && (
        <>
          <table className="quotes">
            <thead>
              <tr>
                {/* Encabezado solo para lectores de pantalla: a la vista es obvio */}
                <th scope="col" aria-label="Tipo de dólar" />
                <th scope="col">Compra</th>
                <th scope="col">Venta</th>
              </tr>
            </thead>
            <tbody>
              {data.quotes.map((quote) => (
                <tr key={quote.type}>
                  <th scope="row">
                    {DOLLAR_LABELS[quote.type]}
                    <small>{dateFormatter.format(new Date(quote.quoted_at))}</small>
                  </th>
                  <td className="amount">{formatMoney(quote.buy, 'ARS')}</td>
                  <td className="amount">{formatMoney(quote.sell, 'ARS')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.outdated && <p className="form-error">No se pudo actualizar: son los últimos valores conocidos.</p>}
          <small>
            Valores de referencia. Fuente:{' '}
            <a href="https://dolarapi.com" target="_blank" rel="noreferrer">
              DolarApi
            </a>
          </small>
        </>
      )}
    </section>
  )
}

// Tarjeta con la cotización del dólar: oficial, blue y MEP.

import { useEffect, useState } from 'react'
import { errorText } from '../api/client.ts'
import { getDollarQuotes, type DollarQuotes, type DollarType } from '../api/quotes.ts'
import { formatMoney } from '../utils/money.ts'

const LABELS: Record<DollarType, string> = { oficial: 'Oficial', blue: 'Blue', mep: 'MEP' }

const dateFormatter = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/Buenos_Aires',
})

export function DollarCard() {
  const [data, setData] = useState<DollarQuotes | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getDollarQuotes()
      .then((quotes) => {
        if (!cancelled) setData(quotes)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorText(err))
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section className="card">
      <h2>Dólar hoy</h2>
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
                    {LABELS[quote.type]}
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

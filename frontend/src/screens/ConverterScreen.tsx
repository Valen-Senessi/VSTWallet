// /conversor — pasar de dólares a pesos y al revés, con el dólar que se elija.

import { useState } from 'react'
import { Link } from 'react-router'
import type { Currency } from '../api/accounts.ts'
import { DOLLAR_LABELS, getDollarQuotes, type DollarType } from '../api/quotes.ts'
import { formatMoney, parseAmount, toDollars, toPesos } from '../utils/money.ts'
import { useFetch } from '../utils/useFetch.ts'

export function ConverterScreen() {
  const { data, error } = useFetch(getDollarQuotes)
  const [type, setType] = useState<DollarType>('mep')
  const [currency, setCurrency] = useState<Currency>('USD')
  const [text, setText] = useState('')

  const quote = data?.quotes.find((item) => item.type === type)
  const amount = parseAmount(text) // null mientras no sea un monto válido

  return (
    <>
      <Link to="/" className="link-button">
        ‹ Inicio
      </Link>
      <header className="app-header screen-header">
        <h1>Conversor</h1>
      </header>

      {error && <p className="notice status-error" role="alert">{error}</p>}
      {data === null && !error && <p className="status">Cargando…</p>}

      {data !== null && (
        <section className="card form">
          <div className="segmented" role="group" aria-label="Tipo de dólar">
            {data.quotes.map((item) => (
              <button key={item.type} type="button" aria-pressed={item.type === type} onClick={() => setType(item.type)}>
                {DOLLAR_LABELS[item.type]}
              </button>
            ))}
          </div>

          <div className="segmented" role="group" aria-label="Moneda del monto">
            <button type="button" aria-pressed={currency === 'USD'} onClick={() => setCurrency('USD')}>
              Dólares
            </button>
            <button type="button" aria-pressed={currency === 'ARS'} onClick={() => setCurrency('ARS')}>
              Pesos
            </button>
          </div>

          <label className="field">
            <span>Monto en {currency === 'USD' ? 'dólares' : 'pesos'}</span>
            <input
              className="amount-input"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>

          {text.trim() !== '' && amount === null && (
            <p className="form-error">Escribí un monto válido. Ejemplo: 1.234,56</p>
          )}

          {quote && amount !== null && (
            <dl className="status-list conversion" aria-live="polite">
              {currency === 'USD' ? (
                <>
                  <Result label="Si los vendés, recibís" value={formatMoney(toPesos(amount, quote.buy), 'ARS')} />
                  <Result label="Si los comprás, pagás" value={formatMoney(toPesos(amount, quote.sell), 'ARS')} />
                </>
              ) : (
                <>
                  <Result label="Con esos pesos comprás" value={formatMoney(toDollars(amount, quote.sell), 'USD')} />
                  <Result label="Para juntarlos, vendés" value={formatMoney(toDollars(amount, quote.buy), 'USD')} />
                </>
              )}
            </dl>
          )}

          {quote && (
            <small>
              {DOLLAR_LABELS[type]}: compra {formatMoney(quote.buy, 'ARS')} · venta {formatMoney(quote.sell, 'ARS')}.
              {data.outdated && ' No se pudo actualizar: son los últimos valores conocidos.'} No incluye comisiones ni
              impuestos. Fuente:{' '}
              <a href="https://dolarapi.com" target="_blank" rel="noreferrer">
                DolarApi
              </a>
            </small>
          )}
        </section>
      )}
    </>
  )
}

function Result({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <strong className="amount">{value}</strong>
      </dd>
    </div>
  )
}

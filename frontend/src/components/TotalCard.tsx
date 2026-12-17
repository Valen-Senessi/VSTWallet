// Tarjeta "Total estimado": las cuentas más las inversiones, en una sola moneda, al dólar MEP.

import { useState } from 'react'
import { Link } from 'react-router'
import type { Account, Currency } from '../api/accounts.ts'
import type { Position } from '../api/investments.ts'
import type { DollarQuote, DollarQuotes } from '../api/quotes.ts'
import { formatMoney, isNegative, sumAmounts, toCents, toDollars, toPesos } from '../utils/money.ts'
import type { FetchResult } from '../utils/useFetch.ts'
import { Balance } from './AccountList.tsx'

// Solo recuerda qué moneda se eligió en este dispositivo: no guarda montos
const STORAGE_KEY = 'vst.totalCurrency'

type Props = {
  accounts: Account[] // sin las archivadas
  quotes: FetchResult<DollarQuotes>
  positions: FetchResult<Position[]>
}

export function TotalCard({ accounts, quotes, positions }: Props) {
  const [currency, setCurrency] = useState<Currency>(() =>
    localStorage.getItem(STORAGE_KEY) === 'USD' ? 'USD' : 'ARS',
  )

  function handleChange(newCurrency: Currency) {
    setCurrency(newCurrency)
    localStorage.setItem(STORAGE_KEY, newCurrency)
  }

  const mep = quotes.data?.quotes.find((quote) => quote.type === 'mep')
  const total = calculateTotal(accounts, currency, mep)
  const investments = valueInvestments(positions.data ?? [], currency)
  // Se espera a las dos respuestas para no mostrar por un momento un total incompleto
  const loading = (quotes.data === null && !quotes.error) || (positions.data === null && !positions.error)

  return (
    <section className="card">
      <div className="total-header">
        <h2 className="total-label">Total estimado</h2>
        <div className="segmented small" role="group" aria-label="Moneda del total">
          <button type="button" aria-pressed={currency === 'ARS'} onClick={() => handleChange('ARS')}>
            Pesos
          </button>
          <button type="button" aria-pressed={currency === 'USD'} onClick={() => handleChange('USD')}>
            Dólares
          </button>
        </div>
      </div>

      {total !== null && !loading ? (
        <>
          <p className="total-amount">
            <Balance amount={sumAmounts([total.amount, investments.amount])} currency={currency} />
          </p>
          {investments.count > 0 && (
            <dl className="status-list total-parts">
              <div>
                <dt>Cuentas</dt>
                <dd>
                  <Balance amount={total.amount} currency={currency} />
                </dd>
              </div>
              <div>
                <dt>
                  <Link to="/inversiones">Inversiones</Link>
                </dt>
                <dd className="amount">
                  {investments.missing < investments.count ? formatMoney(investments.amount, currency) : 'Sin precio'}
                </dd>
              </div>
            </dl>
          )}
          {positions.error && <p className="form-error">No se pudieron sumar tus inversiones: {positions.error}</p>}
          {investments.missing > 0 && (
            <p className="form-error">
              {investments.missing === 1
                ? 'Falta sumar 1 inversión sin precio.'
                : `Falta sumar ${investments.missing} inversiones sin precio.`}
            </p>
          )}
          {investments.outdated && <p className="form-error">Algunos precios de tus inversiones no están actualizados.</p>}
          {total.converted && (
            <small>
              {investments.count > 0 ? 'Las cuentas incluyen' : 'Incluye'} {formatMoney(total.converted.amount, total.converted.currency)} a{' '}
              {formatMoney(total.converted.rate, 'ARS')} por dólar (MEP {total.converted.side}).
            </small>
          )}
        </>
      ) : (
        <p className="status">
          {loading ? 'Calculando…' : 'No se puede calcular sin la cotización del dólar.'}
        </p>
      )}
    </section>
  )
}

type Total = {
  amount: string
  // La parte que estaba en la otra moneda, y a qué precio se pasó
  converted: { amount: string; currency: Currency; rate: string; side: 'compra' | 'venta' } | null
}

/** Valor actual de lo que se tiene. El backend ya lo manda en las dos monedas, con el mismo criterio que las cuentas. */
function valueInvestments(positions: Position[], currency: Currency) {
  const held = positions.filter((position) => position.quantity !== '0')
  const values = held.flatMap(({ valuation }) => {
    // ?. da undefined si valuation es null, como en C#
    const value = currency === 'ARS' ? valuation?.value_ars : valuation?.value_usd
    return value ? [value] : []
  })
  return {
    amount: sumAmounts(values),
    count: held.length,
    missing: held.length - values.length,
    outdated: held.some((position) => position.valuation?.outdated),
  }
}

/** Total de las cuentas. Devuelve null si hace falta convertir y no hay cotización. */
function calculateTotal(accounts: Account[], currency: Currency, mep: DollarQuote | undefined): Total | null {
  const other: Currency = currency === 'ARS' ? 'USD' : 'ARS'
  const balanceIn = (c: Currency) => sumAmounts(accounts.filter((a) => a.currency === c).map((a) => a.balance))
  const own = balanceIn(currency)
  const foreign = balanceIn(other)
  if (toCents(foreign) === 0n) return { amount: own, converted: null }
  if (!mep) return null

  // Los dólares que se tienen valen lo que pagan por ellos (compra); los que se deben, lo que
  // cuesta conseguirlos (venta). Con los pesos es al revés: se usan para comprar dólares (venta).
  const sellsDollars = (other === 'USD') !== isNegative(foreign)
  const side = sellsDollars ? 'compra' : 'venta'
  const rate = sellsDollars ? mep.buy : mep.sell
  const converted = currency === 'ARS' ? toPesos(foreign, rate) : toDollars(foreign, rate)
  return { amount: sumAmounts([own, converted]), converted: { amount: foreign, currency: other, rate, side } }
}

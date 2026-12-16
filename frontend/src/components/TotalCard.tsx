// Tarjeta "Total estimado": todo lo que hay en las cuentas, en una sola moneda, al dólar MEP.

import { useState } from 'react'
import type { Account, Currency } from '../api/accounts.ts'
import type { DollarQuote, DollarQuotes } from '../api/quotes.ts'
import { formatMoney, isNegative, sumAmounts, toCents, toDollars, toPesos } from '../utils/money.ts'
import type { FetchResult } from '../utils/useFetch.ts'
import { Balance } from './AccountList.tsx'

// Solo recuerda qué moneda se eligió en este dispositivo: no guarda montos
const STORAGE_KEY = 'vst.totalCurrency'

type Props = {
  accounts: Account[] // sin las archivadas
  quotes: FetchResult<DollarQuotes>
}

export function TotalCard({ accounts, quotes }: Props) {
  const [currency, setCurrency] = useState<Currency>(() =>
    localStorage.getItem(STORAGE_KEY) === 'USD' ? 'USD' : 'ARS',
  )

  function handleChange(newCurrency: Currency) {
    setCurrency(newCurrency)
    localStorage.setItem(STORAGE_KEY, newCurrency)
  }

  const mep = quotes.data?.quotes.find((quote) => quote.type === 'mep')
  const total = calculateTotal(accounts, currency, mep)

  return (
    <section className="card">
      <div className="total-header">
        <h2>Total estimado</h2>
        <div className="segmented small" role="group" aria-label="Moneda del total">
          <button type="button" aria-pressed={currency === 'ARS'} onClick={() => handleChange('ARS')}>
            Pesos
          </button>
          <button type="button" aria-pressed={currency === 'USD'} onClick={() => handleChange('USD')}>
            Dólares
          </button>
        </div>
      </div>

      {total !== null ? (
        <>
          <p className="total-amount">
            <Balance amount={total.amount} currency={currency} />
          </p>
          {total.converted && (
            <small>
              Incluye {formatMoney(total.converted.amount, total.converted.currency)} a{' '}
              {formatMoney(total.converted.rate, 'ARS')} por dólar (MEP {total.converted.side}).
            </small>
          )}
        </>
      ) : (
        <p className="status">
          {quotes.data === null && !quotes.error ? 'Calculando…' : 'No se puede calcular sin la cotización del dólar.'}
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

/** Devuelve null si hace falta convertir y no hay cotización. */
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

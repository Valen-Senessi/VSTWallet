// Pestaña Inicio: resumen del mes (ingresos, gastos y gráfico por categoría), total, dólar y saldo de las cuentas.

import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CURRENCY_LABELS, listAccounts, type Account } from '../api/accounts.ts'
import { listPositions } from '../api/investments.ts'
import { getDollarQuotes } from '../api/quotes.ts'
import type { User } from '../api/auth.ts'
import { errorText } from '../api/client.ts'
import { getSummary, type CurrencySummary, type MonthlySummary } from '../api/summary.ts'
import { AccountList, Balance } from '../components/AccountList.tsx'
import { CategoryChart } from '../components/CategoryChart.tsx'
import { DollarCard } from '../components/DollarCard.tsx'
import { Icon } from '../components/Icon.tsx'
import { Logo } from '../components/Logo.tsx'
import { MonthNav } from '../components/MonthNav.tsx'
import { PasskeyOffer } from '../components/PasskeyOffer.tsx'
import { TotalCard } from '../components/TotalCard.tsx'
import { isMonth, monthOf, today } from '../utils/dates.ts'
import { formatMoney, subtractAmounts } from '../utils/money.ts'
import { useFetch } from '../utils/useFetch.ts'

export function HomeScreen({ user }: { user: User }) {
  const [params, setParams] = useSearchParams()
  const monthParam = params.get('mes')
  const month = isMonth(monthParam) ? monthParam : monthOf(today())

  // Se piden acá una sola vez y se pasan a las tarjetas que los necesitan
  const accounts = useFetch(listAccounts)
  const quotes = useFetch(getDollarQuotes)
  const positions = useFetch(listPositions)
  const activeAccounts = accounts.data?.filter((account) => !account.archived)
  const hasInvestments = positions.data?.some((position) => position.quantity !== '0')

  return (
    <>
      <header className="app-header screen-header">
        <h1>Hola, {user.name}</h1>
        <Logo size={48} />
      </header>

      <PasskeyOffer userId={user.id} />

      {activeAccounts && (activeAccounts.length > 0 || hasInvestments) && (
        <TotalCard accounts={activeAccounts} quotes={quotes} positions={positions} />
      )}

      <MonthNav month={month} onChange={(newMonth) => setParams({ mes: newMonth }, { replace: true })} />
      <MonthSummary month={month} />
      <DollarCard quotes={quotes} />
      <AccountBalances accounts={activeAccounts} error={accounts.error} />
    </>
  )
}

function MonthSummary({ month }: { month: string }) {
  const [summary, setSummary] = useState<MonthlySummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0) // se incrementa para reintentar

  useEffect(() => {
    let cancelled = false // si se cambia de mes rápido, se ignora la respuesta vieja
    setSummary(null)
    setError(null)
    getSummary(month)
      .then((data) => {
        if (!cancelled) setSummary(data)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorText(err))
      })
    return () => {
      cancelled = true
    }
  }, [month, attempt])

  if (error) {
    return (
      <section className="card">
        <p className="status status-error" role="alert">{error}</p>
        <button type="button" className="button-secondary" onClick={() => setAttempt(attempt + 1)}>
          Reintentar
        </button>
      </section>
    )
  }
  if (summary === null) return <p className="status">Cargando…</p>
  if (summary.currencies.length === 0) {
    return (
      <section className="card empty-card">
        <span className="tile">
          <Icon name="receipt" />
        </span>
        <div>
          <h2>Sin gastos ni ingresos</h2>
          <p>No hay nada cargado en este mes. Tocá + para agregar un movimiento.</p>
        </div>
      </section>
    )
  }
  return summary.currencies.map((item) => <CurrencyCard key={item.currency} summary={item} />)
}

function CurrencyCard({ summary }: { summary: CurrencySummary }) {
  const { currency, income, expenses, expenses_by_category: categories } = summary
  return (
    <section className="card">
      <h2>{CURRENCY_LABELS[currency]}</h2>
      <dl className="status-list">
        <div>
          <dt>Ingresos</dt>
          <dd className="amount">{formatMoney(income, currency)}</dd>
        </div>
        <div>
          <dt>Gastos</dt>
          <dd className="amount">{formatMoney(expenses, currency)}</dd>
        </div>
        <div className="summary-result">
          <dt>Diferencia</dt>
          <dd>
            <Balance amount={subtractAmounts(income, expenses)} currency={currency} />
          </dd>
        </div>
      </dl>

      {categories.length > 0 && (
        <>
          <h3>Gastos por categoría</h3>
          <CategoryChart categories={categories} total={expenses} currency={currency} />
        </>
      )}
    </section>
  )
}

// Los saldos son los de hoy: no cambian con el mes elegido
function AccountBalances({ accounts, error }: { accounts: Account[] | undefined; error: string | null }) {
  if (error) return <p className="notice status-error" role="alert">{error}</p>
  if (accounts === undefined) return null

  if (accounts.length === 0) {
    return (
      <section className="card">
        <h2>Empezá por tus cuentas</h2>
        <p className="status">Cargá dónde tenés tu plata: efectivo, banco, Mercado Pago o tarjeta.</p>
        <Link to="/cuentas/nueva" className="button">
          Crear una cuenta
        </Link>
      </section>
    )
  }
  return (
    <section>
      <h2 className="day">Saldo actual de tus cuentas</h2>
      <AccountList accounts={accounts} />
    </section>
  )
}

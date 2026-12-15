// Pestaña Cuentas: totales por moneda y lista de cuentas con su saldo.

import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ACCOUNT_TYPE_LABELS, listAccounts, type Account, type Currency } from '../api/accounts.ts'
import { ApiError } from '../api/client.ts'
import { formatMoney, isNegative, sumAmounts } from '../utils/money.ts'

const CURRENCIES: Currency[] = ['ARS', 'USD']

export function AccountsScreen() {
  const [accounts, setAccounts] = useState<Account[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showArchived, setShowArchived] = useState(false)

  const load = useCallback(async () => {
    setError(null)
    try {
      setAccounts(await listAccounts())
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar las cuentas.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const active = (accounts ?? []).filter((account) => !account.archived)
  const archived = (accounts ?? []).filter((account) => account.archived)

  return (
    <>
      <header className="app-header screen-header">
        <h1>Cuentas</h1>
        <Link to="/cuentas/nueva" className="link-button">
          + Nueva
        </Link>
      </header>

      {error && (
        <section className="card">
          <p className="status status-error" role="alert">{error}</p>
          <button type="button" className="button-secondary" onClick={load}>
            Reintentar
          </button>
        </section>
      )}

      {accounts === null && !error && <p className="status">Cargando…</p>}

      {accounts !== null && active.length === 0 && (
        <section className="card">
          <h2>{archived.length > 0 ? 'No tenés cuentas activas' : 'Todavía no tenés cuentas'}</h2>
          <p className="status">Creá una por cada lugar donde tenés plata: efectivo, banco, Mercado Pago o tarjeta.</p>
          <Link to="/cuentas/nueva" className="button">
            Crear una cuenta
          </Link>
        </section>
      )}

      {active.length > 0 && (
        <>
          <Totals accounts={active} />
          <AccountList accounts={active} />
        </>
      )}

      {archived.length > 0 && (
        <>
          <button type="button" className="link-button" onClick={() => setShowArchived(!showArchived)}>
            {showArchived ? 'Ocultar archivadas' : `Ver archivadas (${archived.length})`}
          </button>
          {showArchived && <AccountList accounts={archived} />}
        </>
      )}
    </>
  )
}

// Un total por moneda: pesos y dólares no se suman entre sí
function Totals({ accounts }: { accounts: Account[] }) {
  return (
    <section className="totals" aria-label="Total por moneda">
      {CURRENCIES.map((currency) => {
        const balances = accounts.filter((a) => a.currency === currency).map((a) => a.balance)
        if (balances.length === 0) return null
        return (
          <div key={currency} className="card">
            <span className="status">Total en {currency === 'ARS' ? 'pesos' : 'dólares'}</span>
            <Balance amount={sumAmounts(balances)} currency={currency} />
          </div>
        )
      })}
    </section>
  )
}

function AccountList({ accounts }: { accounts: Account[] }) {
  return (
    <ul className="card list">
      {accounts.map((account) => (
        <li key={account.id}>
          <Link to={`/cuentas/${account.id}`} className="list-item">
            <span className="list-item-text">
              <strong>{account.name}</strong>
              <small>{ACCOUNT_TYPE_LABELS[account.type]}</small>
            </span>
            <Balance amount={account.balance} currency={account.currency} />
          </Link>
        </li>
      ))}
    </ul>
  )
}

function Balance({ amount, currency }: { amount: string; currency: Currency }) {
  return <strong className={isNegative(amount) ? 'amount bad' : 'amount'}>{formatMoney(amount, currency)}</strong>
}

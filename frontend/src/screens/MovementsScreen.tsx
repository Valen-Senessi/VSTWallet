// Pestaña Movimientos: los de un mes, agrupados por día, con filtro por cuenta.
//
// El mes y la cuenta elegidos se guardan en la URL (/movimientos?mes=2026-12&cuenta=...)
// y no en useState: así se conservan al volver de editar un movimiento.

import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { listAccounts, type Account } from '../api/accounts.ts'
import { errorText } from '../api/client.ts'
import { listMovements, type Movement } from '../api/movements.ts'
import { formatDay, formatMonth, isMonth, monthOf, shiftMonth, today } from '../utils/dates.ts'
import { formatMoney, isNegative } from '../utils/money.ts'

export function MovementsScreen() {
  const [params, setParams] = useSearchParams()
  const currentMonth = monthOf(today())
  const monthParam = params.get('mes')
  const month = isMonth(monthParam) ? monthParam : currentMonth
  const accountId = params.get('cuenta')

  const [accounts, setAccounts] = useState<Account[]>([])
  const [movements, setMovements] = useState<Movement[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0) // se incrementa para reintentar

  // Las cuentas solo alimentan el filtro: si fallan, la lista igual sirve
  useEffect(() => {
    listAccounts().then(setAccounts, () => {})
  }, [])

  useEffect(() => {
    let cancelled = false // si se cambia de mes rápido, se ignora la respuesta vieja
    setMovements(null)
    setError(null)
    listMovements(month, accountId)
      .then((data) => {
        if (!cancelled) setMovements(data)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorText(err))
      })
    return () => {
      cancelled = true
    }
  }, [month, accountId, attempt])

  const update = useCallback(
    (newMonth: string, newAccountId: string | null) => {
      const next = new URLSearchParams({ mes: newMonth })
      if (newAccountId) next.set('cuenta', newAccountId)
      setParams(next, { replace: true })
    },
    [setParams],
  )

  return (
    <>
      <header className="app-header screen-header">
        <h1>Movimientos</h1>
      </header>

      <div className="month-nav">
        <button
          type="button"
          className="button-secondary"
          aria-label="Mes anterior"
          onClick={() => update(shiftMonth(month, -1), accountId)}
          disabled={month <= '2000-01'}
        >
          ‹
        </button>
        <strong>{formatMonth(month)}</strong>
        <button
          type="button"
          className="button-secondary"
          aria-label="Mes siguiente"
          onClick={() => update(shiftMonth(month, 1), accountId)}
          disabled={month >= currentMonth}
        >
          ›
        </button>
      </div>

      {accounts.length > 0 && (
        <select
          className="account-filter"
          aria-label="Filtrar por cuenta"
          value={accountId ?? ''}
          onChange={(e) => update(month, e.target.value || null)}
        >
          <option value="">Todas las cuentas</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
              {account.archived ? ' (archivada)' : ''}
            </option>
          ))}
        </select>
      )}

      {error && (
        <section className="card">
          <p className="status status-error" role="alert">{error}</p>
          <button type="button" className="button-secondary" onClick={() => setAttempt(attempt + 1)}>
            Reintentar
          </button>
        </section>
      )}

      {movements === null && !error && <p className="status">Cargando…</p>}

      {movements !== null && movements.length === 0 && (
        <section className="card">
          <h2>Sin movimientos</h2>
          <p className="status">No hay nada cargado en este mes. Tocá + para agregar un gasto, ingreso o transferencia.</p>
        </section>
      )}

      {groupByDay(movements ?? []).map(([day, items]) => (
        <section key={day}>
          <h2 className="day">{formatDay(day)}</h2>
          <ul className="card list">
            {items.map((movement) => (
              <MovementItem key={movement.id} movement={movement} accountId={accountId} />
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

/** Ya vienen ordenados por fecha: alcanza con juntar los seguidos del mismo día. */
function groupByDay(movements: Movement[]): [string, Movement[]][] {
  const groups = new Map<string, Movement[]>()
  for (const movement of movements) {
    const items = groups.get(movement.date)
    if (items) items.push(movement)
    else groups.set(movement.date, [movement])
  }
  return [...groups]
}

function MovementItem({ movement, accountId }: { movement: Movement; accountId: string | null }) {
  const { search } = useLocation()
  const { title, detail } = describe(movement)
  const { text, className } = displayAmount(movement, accountId)

  return (
    <li>
      {/* state viaja con la navegación sin aparecer en la URL: sirve para volver al mismo filtro */}
      <Link to={`/movimientos/${movement.id}`} state={{ search }} className="list-item">
        <span className="list-item-text">
          <strong>{title}</strong>
          <small>{detail}</small>
        </span>
        <strong className={`amount ${className}`}>{text}</strong>
      </Link>
    </li>
  )
}

function describe(movement: Movement): { title: string; detail: string } {
  const { account, category, destination_account: destination, description } = movement
  const note = description ? ` · ${description}` : ''
  switch (movement.type) {
    case 'transferencia': {
      // Con cambio de moneda se aclara cuánto entró
      const received =
        destination && movement.destination_amount && destination.currency !== account.currency
          ? ` (${formatMoney(movement.destination_amount, destination.currency)})`
          : ''
      return { title: 'Transferencia', detail: `${account.name} → ${destination?.name}${received}${note}` }
    }
    case 'ajuste':
      return { title: 'Ajuste de saldo', detail: `${account.name}${note}` }
    default:
      return { title: category?.name ?? '', detail: `${account.name}${note}` }
  }
}

/** Con una cuenta filtrada, las transferencias se muestran como entrada o salida de esa cuenta. */
function displayAmount(movement: Movement, accountId: string | null): { text: string; className: string } {
  const { account, amount, destination_account: destination, destination_amount: received } = movement
  const outgoing = { text: `-${formatMoney(amount, account.currency)}`, className: '' }
  const incoming = (value: string, currency: typeof account.currency) => ({
    text: `+${formatMoney(value, currency)}`,
    className: 'ok',
  })

  switch (movement.type) {
    case 'gasto':
      return outgoing
    case 'ingreso':
      return incoming(amount, account.currency)
    case 'ajuste':
      return isNegative(amount)
        ? { text: formatMoney(amount, account.currency), className: '' }
        : incoming(amount, account.currency)
    case 'transferencia':
      if (destination && received && accountId === destination.id) return incoming(received, destination.currency)
      if (accountId === account.id) return outgoing
      return { text: formatMoney(amount, account.currency), className: 'neutral' }
  }
}

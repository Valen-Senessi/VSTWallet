// Formulario de gasto, ingreso o transferencia, compartido por "Nuevo" y "Editar".

import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { listAccounts, type Account } from '../api/accounts.ts'
import { listCategories, type Category } from '../api/categories.ts'
import { errorText } from '../api/client.ts'
import type { EditableMovementType, Movement, MovementData } from '../api/movements.ts'
import { today } from '../utils/dates.ts'
import { formatAmount, parseAmount, toCents } from '../utils/money.ts'

const TYPES: { value: EditableMovementType; label: string }[] = [
  { value: 'gasto', label: 'Gasto' },
  { value: 'ingreso', label: 'Ingreso' },
  { value: 'transferencia', label: 'Transferir' },
]

type Props = {
  movement?: Movement // si viene, se está editando
  submitLabel: string
  onSubmit: (data: MovementData) => Promise<void>
}

/** Carga las cuentas y categorías, y recién entonces dibuja el formulario. */
export function MovementForm(props: Props) {
  const [options, setOptions] = useState<{ accounts: Account[]; categories: Category[] } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    // Promise.all espera las dos llamadas a la vez, como asyncio.gather o Task.WhenAll
    Promise.all([listAccounts(), listCategories()])
      .then(([accounts, categories]) => {
        if (!cancelled) setOptions({ accounts, categories })
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorText(err))
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (error) return <p className="notice status-error" role="alert">{error}</p>
  if (options === null) return <p className="status">Cargando…</p>

  // Las archivadas no se ofrecen, salvo que el movimiento que se edita ya las use
  const { movement } = props
  const used = [movement?.account.id, movement?.destination_account?.id, movement?.category?.id]
  const accounts = options.accounts.filter((a) => !a.archived || used.includes(a.id))
  const categories = options.categories.filter((c) => !c.archived || used.includes(c.id))

  if (accounts.length === 0) {
    return (
      <section className="card">
        <h2>Primero necesitás una cuenta</h2>
        <p className="status">Cada movimiento entra o sale de una cuenta.</p>
        <Link to="/cuentas/nueva" className="button">
          Crear una cuenta
        </Link>
      </section>
    )
  }
  return <Fields {...props} accounts={accounts} categories={categories} />
}

function Fields({
  movement,
  submitLabel,
  onSubmit,
  accounts,
  categories,
}: Props & { accounts: Account[]; categories: Category[] }) {
  const [type, setType] = useState<EditableMovementType>(
    movement && movement.type !== 'ajuste' && movement.type !== 'inversion' ? movement.type : 'gasto',
  )
  const [amount, setAmount] = useState(movement ? formatAmount(movement.amount) : '')
  const [accountId, setAccountId] = useState(movement?.account.id ?? accounts[0].id)
  const [categoryId, setCategoryId] = useState(movement?.category?.id ?? '')
  const [destinationId, setDestinationId] = useState(movement?.destination_account?.id ?? '')
  const [destinationAmount, setDestinationAmount] = useState(
    movement?.destination_amount ? formatAmount(movement.destination_amount) : '',
  )
  const [date, setDate] = useState(movement?.date ?? today())
  const [description, setDescription] = useState(movement?.description ?? '')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Valores que se deducen del estado: no hace falta guardarlos aparte
  const isTransfer = type === 'transferencia'
  const account = accounts.find((a) => a.id === accountId)
  const destinations = accounts.filter((a) => a.id !== accountId)
  const destination = destinations.find((a) => a.id === destinationId)
  const changesCurrency = isTransfer && destination !== undefined && destination.currency !== account?.currency

  function handleTypeChange(newType: EditableMovementType) {
    setType(newType)
    setCategoryId('') // las categorías de gasto y de ingreso son distintas
    setError(null)
  }

  /** Devuelve los datos listos para enviar, o un texto con lo que falta corregir. */
  function readForm(): MovementData | string {
    const parsedAmount = parseAmount(amount)
    if (parsedAmount === null || toCents(parsedAmount) === 0n) return 'Escribí un monto válido. Ejemplo: 1.234,56'
    if (!date) return 'Elegí la fecha'
    if (date > today()) return 'La fecha no puede ser futura'

    const common = {
      type,
      date,
      account_id: accountId,
      amount: parsedAmount,
      description: description.trim() || null,
    }
    if (!isTransfer) {
      if (!categoryId) return 'Elegí una categoría'
      return { ...common, category_id: categoryId, destination_account_id: null, destination_amount: null }
    }

    if (!destination) return 'Elegí la cuenta de destino'
    let received: string | null = null
    if (changesCurrency) {
      received = parseAmount(destinationAmount)
      if (received === null || toCents(received) === 0n) return 'Escribí cuánto entra en la cuenta de destino'
    }
    return { ...common, category_id: null, destination_account_id: destination.id, destination_amount: received }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = readForm()
    if (typeof data === 'string') {
      setError(data)
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await onSubmit(data)
    } catch (err) {
      setError(errorText(err))
      setSubmitting(false)
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <div className="segmented" role="group" aria-label="Tipo de movimiento">
        {TYPES.map(({ value, label }) => (
          <button key={value} type="button" aria-pressed={type === value} onClick={() => handleTypeChange(value)}>
            {label}
          </button>
        ))}
      </div>

      <label className="field">
        <span>
          {changesCurrency ? 'Monto que sale' : 'Monto'} ({account?.currency})
        </span>
        <input
          className="amount-input"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>

      <label className="field">
        <span>{isTransfer ? 'Desde' : 'Cuenta'}</span>
        <AccountSelect accounts={accounts} value={accountId} onChange={setAccountId} />
      </label>

      {isTransfer && destinations.length === 0 && (
        <p className="form-error">
          Para transferir necesitás dos cuentas. <Link to="/cuentas/nueva">Creá otra</Link>
        </p>
      )}

      {isTransfer && destinations.length > 0 && (
        <label className="field">
          <span>Hacia</span>
          <AccountSelect
            accounts={destinations}
            value={destination?.id ?? ''}
            onChange={setDestinationId}
            placeholder="Elegí la cuenta"
          />
        </label>
      )}

      {changesCurrency && (
        <label className="field">
          <span>Monto que entra ({destination.currency})</span>
          <input
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            value={destinationAmount}
            onChange={(e) => setDestinationAmount(e.target.value)}
          />
        </label>
      )}

      {!isTransfer && (
        <label className="field">
          <span>Categoría</span>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="" disabled>
              Elegí una categoría
            </option>
            {categories
              .filter((category) => category.type === type)
              .map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
          </select>
        </label>
      )}

      <label className="field">
        <span>Fecha</span>
        <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
      </label>

      <label className="field">
        <span>
          Descripción <span className="optional">(opcional)</span>
        </span>
        <input value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} />
      </label>

      {error && <p className="form-error" role="alert">{error}</p>}

      <button type="submit" disabled={submitting}>
        {submitting ? 'Guardando…' : submitLabel}
      </button>
    </form>
  )
}

type AccountSelectProps = {
  accounts: Account[]
  value: string
  onChange: (id: string) => void
  placeholder?: string
}

function AccountSelect({ accounts, value, onChange, placeholder }: AccountSelectProps) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {placeholder && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {accounts.map((account) => (
        <option key={account.id} value={account.id}>
          {account.name} ({account.currency})
        </option>
      ))}
    </select>
  )
}

// Formulario de cuenta, compartido por "Nueva cuenta" y "Editar cuenta".

import { useState, type FormEvent } from 'react'
import {
  ACCOUNT_TYPE_LABELS,
  CURRENCY_LABELS,
  type Account,
  type AccountData,
  type AccountType,
  type Currency,
} from '../api/accounts.ts'
import { ApiError } from '../api/client.ts'
import { formatAmount, isNegative, parseAmount, toCents } from '../utils/money.ts'

type Props = {
  account?: Account // si viene, se está editando
  submitLabel: string
  onSubmit: (data: AccountData) => Promise<void>
}

export function AccountForm({ account, submitLabel, onSubmit }: Props) {
  const [name, setName] = useState(account?.name ?? '')
  const [type, setType] = useState<AccountType>(account?.type ?? 'banco')
  const [currency, setCurrency] = useState<Currency>(account?.currency ?? 'ARS')
  // El teclado numérico del iPhone no tiene signo menos: el signo se elige con "Tengo / Debo"
  const [owes, setOwes] = useState(account ? isNegative(account.initial_balance) : false)
  const [amount, setAmount] = useState(account ? formatAmount(account.initial_balance).replace('-', '') : '')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function handleTypeChange(newType: AccountType) {
    setType(newType)
    // En una cuenta nueva, lo habitual es que en la tarjeta se deba y en el resto se tenga
    if (!account) setOwes(newType === 'tarjeta')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = amount.trim() === '' ? '0.00' : parseAmount(amount)
    if (parsed === null) {
      setError('El saldo inicial no es válido. Ejemplo: 1.234,56')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await onSubmit({
        name: name.trim(),
        type,
        currency,
        initial_balance: owes && toCents(parsed) !== 0n ? `-${parsed}` : parsed,
      })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.')
      setSubmitting(false)
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <label className="field">
        <span>Nombre</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Ej.: Banco Nación" />
      </label>

      <label className="field">
        <span>Tipo</span>
        <select value={type} onChange={(e) => handleTypeChange(e.target.value as AccountType)}>
          {Object.entries(ACCOUNT_TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Moneda</span>
        <select
          value={currency}
          onChange={(e) => setCurrency(e.target.value as Currency)}
          disabled={account?.has_movements}
        >
          {Object.entries(CURRENCY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label} ({value})
            </option>
          ))}
        </select>
        {account?.has_movements && <small>No se puede cambiar porque la cuenta ya tiene movimientos.</small>}
      </label>

      <fieldset className="field">
        <legend>Saldo inicial</legend>
        <div className="segmented">
          <button type="button" aria-pressed={!owes} onClick={() => setOwes(false)}>
            Tengo
          </button>
          <button type="button" aria-pressed={owes} onClick={() => setOwes(true)}>
            Debo
          </button>
        </div>
        {/* inputMode="decimal" abre el teclado numérico con coma */}
        <input
          inputMode="decimal"
          autoComplete="off"
          aria-label="Monto del saldo inicial"
          placeholder="0,00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <small>Cuánto había en la cuenta antes del primer movimiento que cargues.</small>
      </fieldset>

      {error && <p className="form-error" role="alert">{error}</p>}

      <button type="submit" disabled={submitting || name.trim() === ''}>
        {submitting ? 'Guardando…' : submitLabel}
      </button>
    </form>
  )
}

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
import { errorText } from '../api/client.ts'
import { formatAmount, isNegative, parseAmount, withSign } from '../utils/money.ts'
import { SignedAmountInput } from './SignedAmountInput.tsx'

type Props = {
  account?: Account // si viene, se está editando
  submitLabel: string
  onSubmit: (data: AccountData) => Promise<void>
}

export function AccountForm({ account, submitLabel, onSubmit }: Props) {
  const [name, setName] = useState(account?.name ?? '')
  const [type, setType] = useState<AccountType>(account?.type ?? 'banco')
  const [currency, setCurrency] = useState<Currency>(account?.currency ?? 'ARS')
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
        initial_balance: withSign(parsed, owes),
      })
    } catch (err) {
      setError(errorText(err))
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

      <SignedAmountInput
        legend="Saldo inicial"
        hint="Cuánto había en la cuenta antes del primer movimiento que cargues."
        owes={owes}
        amount={amount}
        onOwesChange={setOwes}
        onAmountChange={setAmount}
      />

      {error && <p className="form-error" role="alert">{error}</p>}

      <button type="submit" disabled={submitting || name.trim() === ''}>
        {submitting ? 'Guardando…' : submitLabel}
      </button>
    </form>
  )
}

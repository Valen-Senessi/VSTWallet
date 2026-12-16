// Tarjeta "Ajustar saldo": el usuario escribe cuánto hay de verdad y el backend
// registra un movimiento de ajuste por la diferencia.

import { useState, type FormEvent } from 'react'
import { adjustBalance, type Account } from '../api/accounts.ts'
import { errorText } from '../api/client.ts'
import { isNegative, parseAmount, withSign } from '../utils/money.ts'
import { SignedAmountInput } from './SignedAmountInput.tsx'

type Props = {
  account: Account
  onAdjusted: (account: Account) => void
}

export function AdjustBalanceCard({ account, onAdjusted }: Props) {
  const [owes, setOwes] = useState(isNegative(account.balance))
  const [amount, setAmount] = useState('')
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [working, setWorking] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = parseAmount(amount)
    if (parsed === null) {
      setMessage({ kind: 'error', text: 'El saldo no es válido. Ejemplo: 1.234,56' })
      return
    }
    setMessage(null)
    setWorking(true)
    try {
      onAdjusted(await adjustBalance(account.id, withSign(parsed, owes)))
      setAmount('')
      setMessage({ kind: 'ok', text: 'Saldo ajustado.' })
    } catch (err) {
      setMessage({ kind: 'error', text: errorText(err) })
    } finally {
      setWorking(false)
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <h2>Ajustar saldo</h2>
      <SignedAmountInput
        legend="Saldo real"
        hint="Si no coincide con el de la app, escribí cuánto hay de verdad. Se registra un ajuste por la diferencia."
        owes={owes}
        amount={amount}
        onOwesChange={setOwes}
        onAmountChange={setAmount}
      />
      {message && (
        <p className={message.kind === 'ok' ? 'form-ok' : 'form-error'} role="status">
          {message.text}
        </p>
      )}
      <button type="submit" className="button-secondary" disabled={working || amount.trim() === ''}>
        {working ? 'Ajustando…' : 'Ajustar'}
      </button>
    </form>
  )
}

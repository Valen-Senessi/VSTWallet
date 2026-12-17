// Lista de cuentas con su saldo, usada en Inicio y en Cuentas.

import { Link } from 'react-router'
import { ACCOUNT_TYPE_LABELS, type Account, type Currency } from '../api/accounts.ts'
import { formatMoney, isNegative } from '../utils/money.ts'

export function AccountList({ accounts }: { accounts: Account[] }) {
  return (
    <ul className="account-cards">
      {accounts.map((account) => (
        <li key={account.id}>
          <Link to={`/cuentas/${account.id}`} className="card list-item">
            <span className="tile" aria-hidden="true">
              {initials(account.name)}
            </span>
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

/** "Mercado Pago" → "MP"; "Banco" → "BA" */
function initials(name: string): string {
  const words = name.trim().split(/\s+/)
  // Array.from separa por caracteres completos: un emoji no queda cortado a la mitad
  const letters = words.length > 1 ? words.slice(0, 2).map((word) => Array.from(word)[0]) : Array.from(words[0]).slice(0, 2)
  return letters.join('').toUpperCase()
}

/** Un monto, en rojo si es negativo. */
export function Balance({ amount, currency }: { amount: string; currency: Currency }) {
  return <strong className={isNegative(amount) ? 'amount bad' : 'amount'}>{formatMoney(amount, currency)}</strong>
}

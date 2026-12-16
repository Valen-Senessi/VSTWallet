// Lista de cuentas con su saldo, usada en Inicio y en Cuentas.

import { Link } from 'react-router'
import { ACCOUNT_TYPE_LABELS, type Account, type Currency } from '../api/accounts.ts'
import { formatMoney, isNegative } from '../utils/money.ts'

export function AccountList({ accounts }: { accounts: Account[] }) {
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

/** Un monto, en rojo si es negativo. */
export function Balance({ amount, currency }: { amount: string; currency: Currency }) {
  return <strong className={isNegative(amount) ? 'amount bad' : 'amount'}>{formatMoney(amount, currency)}</strong>
}

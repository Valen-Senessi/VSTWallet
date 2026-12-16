// Ganancia o pérdida en dólares, con signo y color: "+US$ 15,00 (+12,50 %)".

import { formatAmount, formatMoney, toCents } from '../utils/money.ts'

type GainProps = {
  amount: string
  percent?: string | null
}

export function Gain({ amount, percent = null }: GainProps) {
  const cents = toCents(amount)
  const color = cents > 0n ? 'ok' : cents < 0n ? 'bad' : ''
  return (
    <span className={`amount ${color}`}>
      {withPlus(amount, formatMoney(amount, 'USD'))}
      {percent !== null && ` (${withPlus(percent, formatAmount(percent))}\u00a0%)`}
    </span>
  )
}

/** El signo menos ya viene en el texto; el más hay que agregarlo. */
function withPlus(value: string, text: string): string {
  return toCents(value) > 0n ? `+${text}` : text
}

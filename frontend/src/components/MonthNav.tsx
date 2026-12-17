// Selector de mes con flechas, usado en Inicio y en Movimientos. No deja pasar del mes actual.

import { Icon } from './Icon.tsx'
import { formatMonth, monthOf, shiftMonth, today } from '../utils/dates.ts'

type Props = {
  month: string // "2026-12"
  onChange: (month: string) => void
}

export function MonthNav({ month, onChange }: Props) {
  return (
    <div className="month-nav">
      <button
        type="button"
        className="button-secondary"
        aria-label="Mes anterior"
        onClick={() => onChange(shiftMonth(month, -1))}
        disabled={month <= '2000-01'}
      >
        <Icon name="left" />
      </button>
      <strong>{formatMonth(month)}</strong>
      <button
        type="button"
        className="button-secondary"
        aria-label="Mes siguiente"
        onClick={() => onChange(shiftMonth(month, 1))}
        disabled={month >= monthOf(today())}
      >
        <Icon name="right" />
      </button>
    </div>
  )
}

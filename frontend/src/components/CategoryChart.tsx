// Gráfico de gastos por categoría: barras horizontales hechas con CSS, sin librería.
//
// Todas las barras llevan el mismo color porque miden lo mismo (plata): el largo ya dice
// cuál es mayor. El monto siempre está escrito, así que no depende del color ni de tocar.

import type { Currency } from '../api/accounts.ts'
import type { CategoryTotal } from '../api/summary.ts'
import { formatMoney, ratio } from '../utils/money.ts'

type Props = {
  categories: CategoryTotal[] // de mayor a menor
  total: string
  currency: Currency
}

export function CategoryChart({ categories, total, currency }: Props) {
  const largest = categories[0].total

  return (
    <ul className="category-chart">
      {categories.map((category) => (
        <li key={category.id}>
          <div className="category-chart-label">
            <span>
              {category.name} <small>{formatPercent(ratio(category.total, total))}</small>
            </span>
            <span className="amount">{formatMoney(category.total, currency)}</span>
          </div>
          {/* La más grande ocupa todo el ancho y el resto es proporcional a ella */}
          <div className="category-chart-bar" style={{ width: `${ratio(category.total, largest) * 100}%` }} />
        </li>
      ))}
    </ul>
  )
}

function formatPercent(value: number): string {
  const percent = Math.round(value * 100)
  return percent === 0 ? '<1 %' : `${percent} %`
}

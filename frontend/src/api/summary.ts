// Endpoint /api/resumen. Los tipos replican app/schemas/summary.py.

import type { Currency } from './accounts.ts'
import { apiFetch } from './client.ts'

export type CategoryTotal = { id: string; name: string; total: string }

export type CurrencySummary = {
  currency: Currency
  income: string
  expenses: string
  expenses_by_category: CategoryTotal[] // de mayor a menor
}

export type MonthlySummary = {
  month: string
  currencies: CurrencySummary[]
}

export function getSummary(month: string): Promise<MonthlySummary> {
  return apiFetch<MonthlySummary>(`/resumen?${new URLSearchParams({ mes: month })}`)
}

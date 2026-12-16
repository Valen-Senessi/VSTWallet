// Endpoints de /api/cotizaciones. Los tipos replican app/schemas/quote.py.

import { apiFetch } from './client.ts'

export type DollarType = 'oficial' | 'blue' | 'mep'

export const DOLLAR_LABELS: Record<DollarType, string> = { oficial: 'Oficial', blue: 'Blue', mep: 'MEP' }

export type DollarQuote = {
  type: DollarType
  buy: string // lo que te pagan por un dólar
  sell: string // lo que te cuesta comprarlo
  quoted_at: string // fecha y hora ISO
}

export type DollarQuotes = {
  quotes: DollarQuote[]
  outdated: boolean // true: no se pudieron actualizar, son las últimas conocidas
}

export function getDollarQuotes(): Promise<DollarQuotes> {
  return apiFetch<DollarQuotes>('/cotizaciones/dolar')
}

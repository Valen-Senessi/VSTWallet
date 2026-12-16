// Endpoints de /api/movimientos. Los tipos replican app/schemas/movement.py.

import type { Currency } from './accounts.ts'
import { apiFetch } from './client.ts'
import type { OperationType } from './investments.ts'

/** Los tipos que se cargan desde Movimientos. Los demás salen de "ajustar saldo" y de Inversiones. */
export type EditableMovementType = 'gasto' | 'ingreso' | 'transferencia'

type AccountRef = { id: string; name: string; currency: Currency }

export type Movement = {
  id: string
  type: EditableMovementType | 'ajuste' | 'inversion'
  date: string // "2026-12-15"
  amount: string // positivo, salvo en ajustes e inversiones (llevan signo)
  description: string | null
  account: AccountRef
  category: { id: string; name: string } | null
  destination_account: AccountRef | null
  destination_amount: string | null
  investment: { asset_id: string; symbol: string; type: OperationType } | null
}

export type MovementData = {
  type: EditableMovementType
  date: string
  account_id: string
  amount: string
  description: string | null
  category_id: string | null
  destination_account_id: string | null
  destination_amount: string | null
}

/** Movimientos de un mes ("2026-12"), opcionalmente de una sola cuenta. */
export function listMovements(month: string, accountId: string | null): Promise<Movement[]> {
  // URLSearchParams arma "mes=...&cuenta_id=..." escapando los caracteres especiales
  const params = new URLSearchParams({ mes: month })
  if (accountId) params.set('cuenta_id', accountId)
  return apiFetch<Movement[]>(`/movimientos?${params}`)
}

export function getMovement(id: string): Promise<Movement> {
  return apiFetch<Movement>(`/movimientos/${encodeURIComponent(id)}`)
}

export function createMovement(data: MovementData): Promise<Movement> {
  return apiFetch<Movement>('/movimientos', { method: 'POST', body: data })
}

export function updateMovement(id: string, data: MovementData): Promise<Movement> {
  return apiFetch<Movement>(`/movimientos/${encodeURIComponent(id)}`, { method: 'PUT', body: data })
}

export function deleteMovement(id: string): Promise<void> {
  return apiFetch<void>(`/movimientos/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

// Endpoints de /api/inversiones. Los tipos replican app/schemas/investment.py.

import type { Currency } from './accounts.ts'
import { apiFetch } from './client.ts'

export type AssetType = 'accion' | 'cedear' | 'bono' | 'cripto'
export type OperationType = 'compra' | 'venta'

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  accion: 'Acción',
  cedear: 'CEDEAR',
  bono: 'Bono',
  cripto: 'Cripto',
}

export type Asset = {
  id: string
  type: AssetType
  symbol: string
  name: string | null
}

/** Lo que se tiene de un activo. Los costos están en dólares (al MEP de cada compra). */
export type Position = {
  asset: Asset
  quantity: string // hasta 8 decimales; "0" si ya se vendió todo
  average_price_usd: string | null
  cost_usd: string
  realized_gain_usd: string // ganancia o pérdida de lo ya vendido
}

export type Operation = {
  id: string
  type: OperationType
  date: string
  quantity: string
  price: string
  fee: string
  currency: Currency
  total: string
  total_usd: string
  account_name: string | null // null: ya se tenía de antes
}

export type OperationData = {
  type: OperationType
  asset_id: string
  date: string
  quantity: string
  price: string
  fee: string
  account_id: string | null
  currency: Currency | null // solo cuando no hay cuenta
}

export function listAssets(type: AssetType): Promise<Asset[]> {
  return apiFetch<Asset[]>(`/inversiones/activos?${new URLSearchParams({ tipo: type })}`)
}

export function listPositions(): Promise<Position[]> {
  return apiFetch<Position[]>('/inversiones')
}

export function getAssetDetail(assetId: string): Promise<{ position: Position; operations: Operation[] }> {
  return apiFetch(`/inversiones/${encodeURIComponent(assetId)}`)
}

export function createOperation(data: OperationData): Promise<Position> {
  return apiFetch<Position>('/inversiones/operaciones', { method: 'POST', body: data })
}

export function deleteOperation(id: string): Promise<void> {
  return apiFetch<void>(`/inversiones/operaciones/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

/** Los bonos cotizan cada 100 nominales; el resto, por unidad. */
export function unitsPerPrice(type: AssetType): bigint {
  return type === 'bono' ? 100n : 1n
}

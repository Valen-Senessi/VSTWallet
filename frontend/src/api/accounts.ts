// Endpoints de /api/cuentas. Los tipos replican los esquemas de app/schemas/account.py.

import { apiFetch } from './client.ts'

export type AccountType = 'efectivo' | 'banco' | 'mercado_pago' | 'tarjeta'
export type Currency = 'ARS' | 'USD'

export type Account = {
  id: string
  name: string
  type: AccountType
  currency: Currency
  // La plata llega como texto ("1234.50") para no perder precisión: ver utils/money.ts
  initial_balance: string
  balance: string
  archived: boolean
  has_movements: boolean
}

export type AccountData = Pick<Account, 'name' | 'type' | 'currency' | 'initial_balance'>

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  efectivo: 'Efectivo',
  banco: 'Banco',
  mercado_pago: 'Mercado Pago',
  tarjeta: 'Tarjeta de crédito',
}

export const CURRENCY_LABELS: Record<Currency, string> = {
  ARS: 'Pesos',
  USD: 'Dólares',
}

export function listAccounts(): Promise<Account[]> {
  return apiFetch<Account[]>('/cuentas')
}

export function getAccount(id: string): Promise<Account> {
  return apiFetch<Account>(`/cuentas/${encodeURIComponent(id)}`)
}

export function createAccount(data: AccountData): Promise<Account> {
  return apiFetch<Account>('/cuentas', { method: 'POST', body: data })
}

export function updateAccount(id: string, data: AccountData & { archived: boolean }): Promise<Account> {
  return apiFetch<Account>(`/cuentas/${encodeURIComponent(id)}`, { method: 'PUT', body: data })
}

/** Lleva el saldo al valor real: el backend registra un ajuste por la diferencia. */
export function adjustBalance(id: string, realBalance: string): Promise<Account> {
  return apiFetch<Account>(`/cuentas/${encodeURIComponent(id)}/ajuste`, {
    method: 'POST',
    body: { real_balance: realBalance },
  })
}

export function deleteAccount(id: string): Promise<void> {
  return apiFetch<void>(`/cuentas/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

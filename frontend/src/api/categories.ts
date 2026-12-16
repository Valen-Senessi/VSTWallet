// Endpoints de /api/categorias. Los tipos replican app/schemas/category.py.

import { apiFetch } from './client.ts'

export type CategoryType = 'gasto' | 'ingreso'

export type Category = {
  id: string
  name: string
  type: CategoryType
  archived: boolean
  has_movements: boolean
}

export function listCategories(): Promise<Category[]> {
  return apiFetch<Category[]>('/categorias')
}

export function getCategory(id: string): Promise<Category> {
  return apiFetch<Category>(`/categorias/${encodeURIComponent(id)}`)
}

export function createCategory(data: { name: string; type: CategoryType }): Promise<Category> {
  return apiFetch<Category>('/categorias', { method: 'POST', body: data })
}

export function updateCategory(id: string, data: { name: string; archived: boolean }): Promise<Category> {
  return apiFetch<Category>(`/categorias/${encodeURIComponent(id)}`, { method: 'PUT', body: data })
}

export function deleteCategory(id: string): Promise<void> {
  return apiFetch<void>(`/categorias/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

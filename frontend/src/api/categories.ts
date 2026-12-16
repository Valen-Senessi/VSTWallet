// Endpoints de /api/categorias. Los tipos replican app/schemas/category.py.

import { apiFetch } from './client.ts'

export type Category = {
  id: string
  name: string
  type: 'gasto' | 'ingreso'
  archived: boolean
}

export function listCategories(): Promise<Category[]> {
  return apiFetch<Category[]>('/categorias')
}

// Endpoints de /api/auth. Los tipos replican los esquemas Pydantic de app/schemas/auth.py.

import { apiFetch } from './client.ts'

export type User = {
  id: string
  email: string
  name: string
  dni: string | null
}

export type RegisterData = {
  email: string
  name: string
  password: string
  dni: string | null
}

export function register(data: RegisterData): Promise<User> {
  return apiFetch<User>('/auth/registro', { method: 'POST', body: data, skipUnauthorizedHandler: true })
}

export function login(email: string, password: string): Promise<User> {
  return apiFetch<User>('/auth/login', {
    method: 'POST',
    body: { email, password },
    skipUnauthorizedHandler: true,
  })
}

export function logout(): Promise<void> {
  return apiFetch<void>('/auth/logout', { method: 'POST', skipUnauthorizedHandler: true })
}

export function getMe(): Promise<User> {
  return apiFetch<User>('/auth/yo')
}

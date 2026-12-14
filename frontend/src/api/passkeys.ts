// Passkeys (Face ID). La librería @simplewebauthn/browser hace el trabajo pesado:
// convierte las opciones del servidor y llama a la API WebAuthn del navegador,
// que es la que muestra Face ID / Touch ID / Windows Hello.

import {
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser'
import type { User } from './auth.ts'
import { apiFetch } from './client.ts'

export type Passkey = {
  id: string
  name: string
  backed_up: boolean
  created_at: string
  last_used_at: string | null
}

/** Activa Face ID para el usuario logueado en este dispositivo. */
export async function registerPasskey(name: string): Promise<Passkey> {
  // 1. El servidor genera el desafío
  const optionsJSON = await apiFetch<PublicKeyCredentialCreationOptionsJSON>('/auth/passkeys/registro/opciones', {
    method: 'POST',
  })
  // 2. El dispositivo pide Face ID y crea la llave (acá aparece el cartel del sistema)
  const credential = await startRegistration({ optionsJSON })
  // 3. El servidor verifica y guarda la clave pública
  return apiFetch<Passkey>('/auth/passkeys/registro/verificar', { method: 'POST', body: { credential, name } })
}

/** Inicia sesión con Face ID. */
export async function loginWithPasskey(): Promise<User> {
  const optionsJSON = await apiFetch<PublicKeyCredentialRequestOptionsJSON>('/auth/passkeys/login/opciones', {
    method: 'POST',
    skipUnauthorizedHandler: true,
  })
  const credential = await startAuthentication({ optionsJSON })
  return apiFetch<User>('/auth/passkeys/login/verificar', {
    method: 'POST',
    body: { credential },
    skipUnauthorizedHandler: true,
  })
}

export function listPasskeys(): Promise<Passkey[]> {
  return apiFetch<Passkey[]>('/auth/passkeys')
}

export function deletePasskey(id: string): Promise<void> {
  return apiFetch<void>(`/auth/passkeys/${id}`, { method: 'DELETE' })
}

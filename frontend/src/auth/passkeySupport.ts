// Utilidades de passkeys para la interfaz: nombres según el dispositivo,
// mensajes de error y lo que se recuerda en este dispositivo (localStorage).

import { WebAuthnError } from '@simplewebauthn/browser'
import { ApiError } from '../api/client.ts'

const userAgent = navigator.userAgent
const isIPhoneOrIPad = /iPhone|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && navigator.maxTouchPoints > 1)

/** Nombre del método biométrico, para los textos de los botones. */
export const biometricName = isIPhoneOrIPad
  ? 'Face ID'
  : /Macintosh/.test(userAgent)
    ? 'Touch ID'
    : /Windows/.test(userAgent)
      ? 'Windows Hello'
      : 'huella o rostro'

/** Nombre con el que se guarda la passkey, para reconocerla en la lista. */
export function deviceName(): string {
  if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && navigator.maxTouchPoints > 1)) return 'iPad'
  if (/iPhone/.test(userAgent)) return 'iPhone'
  if (/Macintosh/.test(userAgent)) return 'Mac'
  if (/Android/.test(userAgent)) return 'Android'
  if (/Windows/.test(userAgent)) return 'PC con Windows'
  return 'Este dispositivo'
}

/**
 * Mensaje para mostrar cuando falla una operación con passkeys.
 * Devuelve null si el usuario canceló a propósito (no hace falta mostrar nada).
 */
export function passkeyErrorMessage(error: unknown): string | null {
  if (error instanceof ApiError) return error.message
  if (error instanceof WebAuthnError && error.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') {
    return `${biometricName} ya está activado en este dispositivo.`
  }
  // NotAllowedError: el usuario canceló, o no había passkeys para este sitio
  if (error instanceof Error && error.name === 'NotAllowedError') return null
  return `No se pudo usar ${biometricName}. Ingresá con tu contraseña.`
}

// ---------- Lo que recuerda este dispositivo ----------
// No es información sensible: solo sirve para decidir qué botones mostrar.

const DEVICE_KEY = 'vst.passkey.usuario'
const DISMISSED_KEY = 'vst.passkey.rechazado.'

// Migración: hasta el 2026-12 las claves empezaban con "vtm." (nombre anterior del proyecto).
// Se pasan a "vst." una sola vez, para no perder lo que ya recordaba el dispositivo.
for (const oldKey of Object.keys(localStorage)) {
  if (oldKey.startsWith('vtm.passkey.')) {
    const newKey = 'vst' + oldKey.slice('vtm'.length)
    if (localStorage.getItem(newKey) === null) {
      localStorage.setItem(newKey, localStorage.getItem(oldKey) ?? '')
    }
    localStorage.removeItem(oldKey)
  }
}

/** Marca que este dispositivo tiene Face ID activado para ese usuario. */
export function rememberPasskeyOnDevice(userId: string): void {
  localStorage.setItem(DEVICE_KEY, userId)
}

export function forgetPasskeyOnDevice(): void {
  localStorage.removeItem(DEVICE_KEY)
}

export function hasPasskeyOnDevice(userId?: string): boolean {
  const stored = localStorage.getItem(DEVICE_KEY)
  return userId === undefined ? stored !== null : stored === userId
}

/** El usuario tocó "Ahora no" en la oferta de activar Face ID. */
export function dismissPasskeyOffer(userId: string): void {
  localStorage.setItem(DISMISSED_KEY + userId, '1')
}

export function isPasskeyOfferDismissed(userId: string): boolean {
  return localStorage.getItem(DISMISSED_KEY + userId) === '1'
}

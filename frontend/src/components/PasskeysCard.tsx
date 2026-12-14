// Tarjeta "Seguridad": lista los dispositivos con Face ID activado y permite quitarlos.

import { browserSupportsWebAuthn } from '@simplewebauthn/browser'
import { useCallback, useEffect, useState } from 'react'
import { deletePasskey, listPasskeys, registerPasskey, type Passkey } from '../api/passkeys.ts'
import {
  biometricName,
  deviceName,
  forgetPasskeyOnDevice,
  passkeyErrorMessage,
  rememberPasskeyOnDevice,
} from '../auth/passkeySupport.ts'

const dateFormatter = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Buenos_Aires',
})

type Props = {
  userId: string
  // Cambia cuando se activa Face ID desde otra tarjeta, para recargar la lista
  refreshKey: number
}

export function PasskeysCard({ userId, refreshKey }: Props) {
  const [passkeys, setPasskeys] = useState<Passkey[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [working, setWorking] = useState(false)

  const load = useCallback(async () => {
    try {
      setPasskeys(await listPasskeys())
    } catch {
      setError('No se pudo cargar la lista.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  async function handleAdd() {
    setError(null)
    setWorking(true)
    try {
      await registerPasskey(deviceName())
      rememberPasskeyOnDevice(userId)
      await load()
    } catch (err) {
      setError(passkeyErrorMessage(err))
    } finally {
      setWorking(false)
    }
  }

  async function handleDelete(passkey: Passkey) {
    // confirm(): el cuadro de diálogo nativo del navegador (como MessageBox en .NET)
    if (!confirm(`¿Quitar "${passkey.name}"? Ese dispositivo ya no va a poder entrar con ${biometricName}.`)) return
    setError(null)
    setWorking(true)
    try {
      await deletePasskey(passkey.id)
      const remaining = (passkeys ?? []).filter((p) => p.id !== passkey.id)
      setPasskeys(remaining)
      if (remaining.length === 0) forgetPasskeyOnDevice()
    } catch (err) {
      setError(passkeyErrorMessage(err))
    } finally {
      setWorking(false)
    }
  }

  return (
    <section className="card">
      <h2>Seguridad</h2>

      {passkeys === null && !error && <p className="status">Cargando…</p>}

      {passkeys !== null && passkeys.length === 0 && (
        <p className="status">No tenés {biometricName} activado en ningún dispositivo.</p>
      )}

      {passkeys !== null && passkeys.length > 0 && (
        <ul className="passkey-list">
          {passkeys.map((passkey) => (
            <li key={passkey.id}>
              <div>
                <strong>{passkey.name}</strong>
                <span className="status">
                  {passkey.last_used_at
                    ? `Último uso: ${dateFormatter.format(new Date(passkey.last_used_at))}`
                    : `Activado: ${dateFormatter.format(new Date(passkey.created_at))}`}
                </span>
              </div>
              <button type="button" className="link-button danger" onClick={() => handleDelete(passkey)} disabled={working}>
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}

      {browserSupportsWebAuthn() && (
        <button type="button" className="button-secondary" onClick={handleAdd} disabled={working}>
          Activar {biometricName} en este dispositivo
        </button>
      )}
    </section>
  )
}

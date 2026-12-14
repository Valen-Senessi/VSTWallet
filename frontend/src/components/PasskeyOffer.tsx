// Tarjeta "Activá Face ID": aparece después de ingresar con contraseña, si el dispositivo
// tiene biometría y todavía no se activó (ni se eligió "Ahora no").

import { platformAuthenticatorIsAvailable } from '@simplewebauthn/browser'
import { useEffect, useState } from 'react'
import { registerPasskey } from '../api/passkeys.ts'
import {
  biometricName,
  deviceName,
  dismissPasskeyOffer,
  hasPasskeyOnDevice,
  isPasskeyOfferDismissed,
  passkeyErrorMessage,
  rememberPasskeyOnDevice,
} from '../auth/passkeySupport.ts'

type Props = {
  userId: string
  onActivated: () => void
}

export function PasskeyOffer({ userId, onActivated }: Props) {
  const [visible, setVisible] = useState(false)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Pregunta (de forma asíncrona) si el dispositivo tiene Face ID / huella / Windows Hello
  useEffect(() => {
    if (hasPasskeyOnDevice(userId) || isPasskeyOfferDismissed(userId)) return
    let cancelled = false
    platformAuthenticatorIsAvailable().then((available) => {
      if (!cancelled) setVisible(available)
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  if (!visible) return null

  async function handleActivate() {
    setError(null)
    setWorking(true)
    try {
      await registerPasskey(deviceName())
      rememberPasskeyOnDevice(userId)
      setVisible(false)
      onActivated()
    } catch (err) {
      setError(passkeyErrorMessage(err))
    } finally {
      setWorking(false)
    }
  }

  function handleDismiss() {
    dismissPasskeyOffer(userId)
    setVisible(false)
  }

  return (
    <section className="card highlight">
      <h2>Activá {biometricName}</h2>
      <p className="status">La próxima vez vas a poder entrar con {biometricName}, sin escribir tu contraseña.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="button-row">
        <button type="button" onClick={handleActivate} disabled={working}>
          {working ? 'Activando…' : 'Activar'}
        </button>
        <button type="button" className="button-secondary" onClick={handleDismiss} disabled={working}>
          Ahora no
        </button>
      </div>
    </section>
  )
}

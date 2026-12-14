// Pantalla de ingreso: con Face ID (si está activado en este dispositivo) o con contraseña.
//
// Formularios en React: cada campo guarda su valor en un useState ("componente controlado"),
// parecido al data binding de un formulario en Blazor o WPF.

import { browserSupportsWebAuthn } from '@simplewebauthn/browser'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../api/client.ts'
import { useAuth, type LockReason } from '../auth/AuthContext.ts'
import { biometricName, hasPasskeyOnDevice, passkeyErrorMessage } from '../auth/passkeySupport.ts'

const NOTICES: Partial<Record<LockReason, string>> = {
  background: 'La app se bloqueó porque estuvo un rato en segundo plano.',
  expired: 'Tu sesión venció por inactividad.',
}

type Props = {
  reason: LockReason
  onGoToRegister: () => void
}

export function LoginScreen({ reason, onGoToRegister }: Props) {
  const { login, loginWithPasskey } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const supportsPasskeys = browserSupportsWebAuthn()
  // Si este dispositivo ya tiene Face ID activado, se muestra como opción principal
  const passkeyFirst = supportsPasskeys && hasPasskeyOnDevice()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault() // evita que el navegador recargue la página al enviar el form
    setError(null)
    setSubmitting(true)
    try {
      await login(email, password)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.')
      setSubmitting(false)
    }
  }

  async function handlePasskey() {
    setError(null)
    setSubmitting(true)
    try {
      await loginWithPasskey()
    } catch (err) {
      setError(passkeyErrorMessage(err))
      setSubmitting(false)
    }
  }

  // Face ID automático: si este dispositivo ya lo tiene activado, se pide apenas aparece
  // la pantalla (al abrir la app, al volver de segundo plano o si venció la sesión).
  // No se pide después de tocar "Salir": ahí el usuario eligió irse.
  // Si cancela, o el navegador no lo permite sin un toque, queda el botón como alternativa.
  const autoPromptDone = useRef(false)
  useEffect(() => {
    // useRef evita pedirlo dos veces (en desarrollo, React ejecuta los efectos dos veces)
    if (autoPromptDone.current || !passkeyFirst || reason === 'logout') return
    autoPromptDone.current = true
    void handlePasskey()
    // Solo al aparecer la pantalla: por eso la lista de dependencias está vacía
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const notice = NOTICES[reason]

  const passkeyButton = supportsPasskeys && (
    <button
      type="button"
      className={passkeyFirst ? undefined : 'button-secondary'}
      onClick={handlePasskey}
      disabled={submitting}
    >
      Entrar con {biometricName}
    </button>
  )

  return (
    <main className="app auth-screen">
      <header className="app-header">
        <h1>VSTWallet</h1>
        <p className="subtitle">Ingresá para ver tus finanzas</p>
      </header>

      {notice && <p className="notice">{notice}</p>}

      {passkeyFirst && (
        <>
          {passkeyButton}
          <p className="divider">o con tu contraseña</p>
        </>
      )}

      <form className="card form" onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span>Email</span>
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>

        <label className="field">
          <span>Contraseña</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        {error && <p className="form-error" role="alert">{error}</p>}

        <button type="submit" className={passkeyFirst ? 'button-secondary' : undefined} disabled={submitting || !email || !password}>
          {submitting ? 'Ingresando…' : 'Ingresar'}
        </button>

        {!passkeyFirst && passkeyButton}
      </form>

      <p className="switch-screen">
        ¿No tenés cuenta?{' '}
        <button type="button" className="link-button" onClick={onGoToRegister}>
          Creá una
        </button>
      </p>
    </main>
  )
}

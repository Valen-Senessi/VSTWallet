// Pantalla de ingreso: con Face ID (si está activado en este dispositivo) o con contraseña.
//
// Formularios en React: cada campo guarda su valor en un useState ("componente controlado"),
// parecido al data binding de un formulario en Blazor o WPF.

import { browserSupportsWebAuthn } from '@simplewebauthn/browser'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../api/client.ts'
import { useAuth, type LockReason } from '../auth/AuthContext.ts'
import { biometricName, hasPasskeyOnDevice, passkeyErrorMessage } from '../auth/passkeySupport.ts'
import { Icon } from '../components/Icon.tsx'
import { Logo } from '../components/Logo.tsx'
import { TextField } from '../components/TextField.tsx'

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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault() // evita que el navegador recargue la página al enviar el form
    if (!email.trim() || !password) {
      setError('Escribí tu email y tu contraseña.')
      return
    }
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
    if (autoPromptDone.current || !supportsPasskeys || !hasPasskeyOnDevice() || reason === 'logout') return
    autoPromptDone.current = true
    void handlePasskey()
    // Solo al aparecer la pantalla: por eso la lista de dependencias está vacía
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const notice = NOTICES[reason]

  return (
    <main className="app auth-screen">
      <header className="auth-header">
        <Logo size={96} />
        <p>Ingresá para ver tus finanzas</p>
      </header>

      {notice && <p className="notice">{notice}</p>}

      <form className="card form" onSubmit={handleSubmit} noValidate>
        <TextField
          label="Email"
          icon="mail"
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          placeholder="tu@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <TextField
          label="Contraseña"
          icon="lock"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {error && <p className="form-error" role="alert">{error}</p>}

        <div className="button-stack">
          <button type="submit" disabled={submitting}>
            {submitting ? 'Ingresando…' : 'Ingresar'}
          </button>
          {supportsPasskeys && (
            <button type="button" className="button-secondary" onClick={handlePasskey} disabled={submitting}>
              <Icon name={biometricName === 'Face ID' ? 'face' : 'fingerprint'} />
              Entrar con {biometricName}
            </button>
          )}
        </div>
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

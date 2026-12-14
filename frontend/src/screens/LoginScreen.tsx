// Pantalla de ingreso.
//
// Formularios en React: cada campo guarda su valor en un useState ("componente controlado"),
// parecido al data binding de un formulario en Blazor o WPF.

import { useState, type FormEvent } from 'react'
import { ApiError } from '../api/client.ts'
import { useAuth, type LockReason } from '../auth/AuthContext.ts'

const NOTICES: Partial<Record<LockReason, string>> = {
  background: 'La app se bloqueó porque estuvo un rato en segundo plano.',
  expired: 'Tu sesión venció por inactividad.',
}

type Props = {
  reason: LockReason
  onGoToRegister: () => void
}

export function LoginScreen({ reason, onGoToRegister }: Props) {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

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

  const notice = NOTICES[reason]

  return (
    <main className="app auth-screen">
      <header className="app-header">
        <h1>VTMWallet</h1>
        <p className="subtitle">Ingresá para ver tus finanzas</p>
      </header>

      {notice && <p className="notice">{notice}</p>}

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

        <button type="submit" disabled={submitting || !email || !password}>
          {submitting ? 'Ingresando…' : 'Ingresar'}
        </button>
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

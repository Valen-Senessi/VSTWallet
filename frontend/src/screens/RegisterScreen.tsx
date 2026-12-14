// Pantalla de registro.

import { useState, type FormEvent } from 'react'
import { ApiError } from '../api/client.ts'
import { useAuth } from '../auth/AuthContext.ts'
import { PASSWORD_RULES, isPasswordValid } from '../auth/passwordRules.ts'

type Props = {
  onGoToLogin: () => void
}

export function RegisterScreen({ onGoToLogin }: Props) {
  const { register } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [dni, setDni] = useState('')
  const [password, setPassword] = useState('')
  const [passwordRepeat, setPasswordRepeat] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const passwordsMatch = password === passwordRepeat
  const canSubmit = name.trim() !== '' && email !== '' && isPasswordValid(password) && passwordsMatch

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) return
    setError(null)
    setSubmitting(true)
    try {
      await register({ name, email, password, dni: dni.trim() === '' ? null : dni })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.')
      setSubmitting(false)
    }
  }

  return (
    <main className="app auth-screen">
      <header className="app-header">
        <h1>Crear cuenta</h1>
        <p className="subtitle">Tus datos solo los ves vos</p>
      </header>

      <form className="card form" onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span>Nombre</span>
          <input type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>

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
          <span>
            DNI <span className="optional">(opcional)</span>
          </span>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="12345678"
            value={dni}
            onChange={(e) => setDni(e.target.value)}
          />
        </label>

        <label className="field">
          <span>Contraseña</span>
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        {/* Lista que se actualiza mientras se escribe: cada render vuelve a evaluar las reglas */}
        <ul className="password-rules">
          {PASSWORD_RULES.map((rule) => {
            const ok = rule.test(password)
            return (
              <li key={rule.label} className={ok ? 'ok' : undefined}>
                {ok ? '✓' : '○'} {rule.label}
              </li>
            )
          })}
        </ul>

        <label className="field">
          <span>Repetir contraseña</span>
          <input
            type="password"
            autoComplete="new-password"
            value={passwordRepeat}
            onChange={(e) => setPasswordRepeat(e.target.value)}
            required
          />
        </label>
        {passwordRepeat !== '' && !passwordsMatch && <p className="form-error">Las contraseñas no coinciden.</p>}

        {error && <p className="form-error" role="alert">{error}</p>}

        <button type="submit" disabled={submitting || !canSubmit}>
          {submitting ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
      </form>

      <p className="switch-screen">
        ¿Ya tenés cuenta?{' '}
        <button type="button" className="link-button" onClick={onGoToLogin}>
          Ingresá
        </button>
      </p>
    </main>
  )
}

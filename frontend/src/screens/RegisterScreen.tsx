// Pantalla de registro.

import { useState, type FormEvent } from 'react'
import { ApiError } from '../api/client.ts'
import { useAuth } from '../auth/AuthContext.ts'
import { PASSWORD_RULES, isPasswordValid } from '../auth/passwordRules.ts'
import { Logo } from '../components/Logo.tsx'
import { TextField } from '../components/TextField.tsx'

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
      <header className="auth-header">
        <Logo size={72} />
        <h1>Crear cuenta</h1>
        <p>Tus datos solo los ves vos</p>
      </header>

      <form className="card form" onSubmit={handleSubmit} noValidate>
        <TextField
          label="Nombre"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <TextField
          label="Email"
          icon="mail"
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <TextField
          label={<>DNI <span className="optional">(opcional)</span></>}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="12345678"
          value={dni}
          onChange={(e) => setDni(e.target.value)}
        />

        <TextField
          label="Contraseña"
          icon="lock"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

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

        <TextField
          label="Repetir contraseña"
          icon="lock"
          type="password"
          autoComplete="new-password"
          value={passwordRepeat}
          onChange={(e) => setPasswordRepeat(e.target.value)}
          required
        />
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

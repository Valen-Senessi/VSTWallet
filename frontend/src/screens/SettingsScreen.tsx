// Pestaña Ajustes: datos del usuario, seguridad, estado del sistema y salir.

import { useNavigate } from 'react-router'
import type { User } from '../api/auth.ts'
import { useAuth } from '../auth/AuthContext.ts'
import { HealthCard } from '../components/HealthCard.tsx'
import { PasskeysCard } from '../components/PasskeysCard.tsx'

export function SettingsScreen({ user }: { user: User }) {
  const { logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    // Al salir a propósito, la próxima vez se arranca en Inicio.
    // (Si la app se bloquea sola, en cambio, se vuelve a la pantalla donde estabas.)
    navigate('/', { replace: true })
    void logout()
  }

  return (
    <>
      <header className="app-header">
        <h1>Ajustes</h1>
        <p className="subtitle">{user.email}</p>
      </header>

      <PasskeysCard userId={user.id} />
      <HealthCard />

      <section className="card">
        <button type="button" className="button-secondary" onClick={handleLogout}>
          Salir
        </button>
      </section>
    </>
  )
}

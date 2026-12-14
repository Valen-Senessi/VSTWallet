// Pantalla principal (por ahora: saludo, estado del sistema y cerrar sesión).

import type { User } from '../api/auth.ts'
import { useAuth } from '../auth/AuthContext.ts'
import { HealthCard } from '../components/HealthCard.tsx'

export function HomeScreen({ user }: { user: User }) {
  const { logout } = useAuth()

  return (
    <main className="app">
      <header className="app-header home-header">
        <div>
          <h1>Hola, {user.name}</h1>
          <p className="subtitle">{user.email}</p>
        </div>
        <button type="button" className="link-button" onClick={logout}>
          Salir
        </button>
      </header>

      <section className="card">
        <h2>Próximamente</h2>
        <p className="status">Cuentas, movimientos, categorías y resumen mensual.</p>
      </section>

      <HealthCard />
    </main>
  )
}

// Pantalla principal (por ahora: saludo, Face ID, estado del sistema y cerrar sesión).

import { useState } from 'react'
import type { User } from '../api/auth.ts'
import { useAuth } from '../auth/AuthContext.ts'
import { HealthCard } from '../components/HealthCard.tsx'
import { PasskeyOffer } from '../components/PasskeyOffer.tsx'
import { PasskeysCard } from '../components/PasskeysCard.tsx'

export function HomeScreen({ user }: { user: User }) {
  const { logout } = useAuth()
  // Se incrementa al activar Face ID desde la oferta, para que la lista se recargue
  const [passkeysVersion, setPasskeysVersion] = useState(0)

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

      <PasskeyOffer userId={user.id} onActivated={() => setPasskeysVersion((v) => v + 1)} />

      <section className="card">
        <h2>Próximamente</h2>
        <p className="status">Cuentas, movimientos, categorías y resumen mensual.</p>
      </section>

      <PasskeysCard userId={user.id} refreshKey={passkeysVersion} />

      <HealthCard />
    </main>
  )
}

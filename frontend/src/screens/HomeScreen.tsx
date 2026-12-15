// Pestaña Inicio. En la parte 6d va a mostrar el resumen mensual.

import { Link } from 'react-router'
import type { User } from '../api/auth.ts'
import { PasskeyOffer } from '../components/PasskeyOffer.tsx'

export function HomeScreen({ user }: { user: User }) {
  return (
    <>
      <header className="app-header screen-header">
        <h1>Hola, {user.name}</h1>
      </header>

      <PasskeyOffer userId={user.id} />

      <section className="card">
        <h2>Tus cuentas</h2>
        <p className="status">Cargá dónde tenés tu plata y mirá el saldo de cada cuenta.</p>
        <Link to="/cuentas" className="button">
          Ver cuentas
        </Link>
      </section>
    </>
  )
}

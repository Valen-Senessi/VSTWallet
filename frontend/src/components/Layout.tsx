// Marco común de las pantallas con sesión iniciada: el contenido y la barra de pestañas.
//
// <Outlet /> es el hueco donde React Router dibuja la pantalla de la ruta actual,
// como @Body en un layout de Blazor o @RenderBody() en Razor.

import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { Icon, type IconName } from './Icon.tsx'

// Pantallas donde aparece el botón "+" (en los formularios molestaría)
const SCREENS_WITH_ADD_BUTTON = ['/', '/movimientos', '/cuentas']

export function Layout() {
  const { pathname } = useLocation()

  // Al cambiar de pantalla, volver arriba de todo
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
      <main className="app with-tab-bar">
        <Outlet />
      </main>
      {SCREENS_WITH_ADD_BUTTON.includes(pathname) && (
        <Link to="/movimientos/nuevo" className="add-button" aria-label="Nuevo movimiento">
          <Icon name="add" />
        </Link>
      )}
      <nav className="tab-bar" aria-label="Secciones">
        <Tab to="/" label="Inicio" icon="home" />
        <Tab to="/movimientos" label="Movimientos" icon="movements" />
        <Tab to="/cuentas" label="Cuentas" icon="accounts" />
        <Tab to="/inversiones" label="Inversiones" icon="investments" />
        <Tab to="/ajustes" label="Ajustes" icon="settings" />
      </nav>
    </>
  )
}

// NavLink es un enlace que sabe si su ruta es la actual: agrega solo la clase "active".
// `end` hace que "/" se marque únicamente en el inicio y no en todas las rutas.
function Tab({ to, label, icon }: { to: string; label: string; icon: IconName }) {
  return (
    <NavLink to={to} end={to === '/'} className="tab">
      <Icon name={icon} />
      {label}
    </NavLink>
  )
}

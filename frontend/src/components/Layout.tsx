// Marco común de las pantallas con sesión iniciada: el contenido y la barra de pestañas.
//
// <Outlet /> es el hueco donde React Router dibuja la pantalla de la ruta actual,
// como @Body en un layout de Blazor o @RenderBody() en Razor.

import { useEffect, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'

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
          +
        </Link>
      )}
      <nav className="tab-bar" aria-label="Secciones">
        <Tab to="/" label="Inicio">
          <path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5" />
        </Tab>
        <Tab to="/movimientos" label="Movimientos">
          <path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4" />
        </Tab>
        <Tab to="/cuentas" label="Cuentas">
          <path d="M3 6.5h18v12H3zM3 10.5h18M7 15h3" />
        </Tab>
        <Tab to="/inversiones" label="Inversiones">
          <path d="M4 19h16M5 15l4.5-5 3.5 3 6-7m-4.5 0H19v4.5" />
        </Tab>
        <Tab to="/ajustes" label="Ajustes">
          <path d="M4 7h9m4 0h3M4 17h3m4 0h9M15 4.5v5M9 14.5v5" />
        </Tab>
      </nav>
    </>
  )
}

// NavLink es un enlace que sabe si su ruta es la actual: agrega solo la clase "active".
// `end` hace que "/" se marque únicamente en el inicio y no en todas las rutas.
function Tab({ to, label, children }: { to: string; label: string; children: ReactNode }) {
  return (
    <NavLink to={to} end={to === '/'} className="tab">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {children}
      </svg>
      {label}
    </NavLink>
  )
}

// /cuentas/nueva

import { Link, useNavigate } from 'react-router'
import { createAccount } from '../api/accounts.ts'
import { AccountForm } from '../components/AccountForm.tsx'

export function NewAccountScreen() {
  const navigate = useNavigate() // para cambiar de pantalla desde el código (como un Redirect)

  return (
    <>
      <Link to="/cuentas" className="link-button">
        ‹ Cuentas
      </Link>
      <header className="app-header screen-header">
        <h1>Nueva cuenta</h1>
      </header>
      <AccountForm
        submitLabel="Crear cuenta"
        onSubmit={async (data) => {
          await createAccount(data)
          // replace: "atrás" no vuelve al formulario ya enviado
          navigate('/cuentas', { replace: true })
        }}
      />
    </>
  )
}

// /movimientos/nuevo (se abre con el botón "+")

import { Link, useNavigate } from 'react-router'
import { createMovement } from '../api/movements.ts'
import { MovementForm } from '../components/MovementForm.tsx'
import { monthOf } from '../utils/dates.ts'

export function NewMovementScreen() {
  const navigate = useNavigate()

  return (
    <>
      <Link to="/movimientos" className="link-button">
        ‹ Movimientos
      </Link>
      <header className="app-header screen-header">
        <h1>Nuevo movimiento</h1>
      </header>
      <MovementForm
        submitLabel="Guardar"
        onSubmit={async (data) => {
          await createMovement(data)
          // Muestra el mes del movimiento recién cargado, que puede no ser el actual
          navigate(`/movimientos?mes=${monthOf(data.date)}`, { replace: true })
        }}
      />
    </>
  )
}

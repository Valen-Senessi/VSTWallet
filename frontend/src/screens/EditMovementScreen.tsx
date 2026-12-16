// /movimientos/:id — editar o borrar un movimiento.

import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { errorText } from '../api/client.ts'
import { deleteMovement, getMovement, updateMovement, type Movement } from '../api/movements.ts'
import { MovementForm } from '../components/MovementForm.tsx'
import { formatDay } from '../utils/dates.ts'
import { formatMoney } from '../utils/money.ts'

export function EditMovementScreen() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  // La lista manda en `state` su mes y su filtro, para volver al mismo lugar
  const location = useLocation()
  const backTo = `/movimientos${(location.state as { search?: string } | null)?.search ?? ''}`

  const [movement, setMovement] = useState<Movement | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [working, setWorking] = useState(false)

  useEffect(() => {
    let cancelled = false
    getMovement(id)
      .then((data) => {
        if (!cancelled) setMovement(data)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorText(err))
      })
    return () => {
      cancelled = true
    }
  }, [id])

  async function handleDelete() {
    if (!confirm('¿Borrar este movimiento? El saldo de la cuenta se recalcula.')) return
    setError(null)
    setWorking(true)
    try {
      await deleteMovement(id)
      navigate(backTo, { replace: true })
    } catch (err) {
      setError(errorText(err))
      setWorking(false)
    }
  }

  // Las compras y ventas se ven y se borran desde su activo
  if (movement?.investment) return <Navigate to={`/inversiones/${movement.investment.asset_id}`} replace />

  return (
    <>
      <Link to={backTo} className="link-button">
        ‹ Movimientos
      </Link>
      <header className="app-header screen-header">
        <h1>{movement?.type === 'ajuste' ? 'Ajuste de saldo' : 'Editar movimiento'}</h1>
      </header>

      {movement === null && !error && <p className="status">Cargando…</p>}

      {movement?.type === 'ajuste' && (
        <section className="card">
          <h2>{formatMoney(movement.amount, movement.account.currency)}</h2>
          <p className="status">
            {movement.account.name} · {formatDay(movement.date)}
          </p>
          <p className="status">
            Los ajustes no se editan. Si te equivocaste, borralo y volvé a ajustar el saldo desde la cuenta.
          </p>
        </section>
      )}

      {movement !== null && movement.type !== 'ajuste' && (
        <MovementForm
          movement={movement}
          submitLabel="Guardar cambios"
          onSubmit={async (data) => {
            await updateMovement(movement.id, data)
            navigate(backTo, { replace: true })
          }}
        />
      )}

      {error && <p className="notice status-error" role="alert">{error}</p>}

      {movement !== null && (
        <button type="button" className="link-button danger" onClick={handleDelete} disabled={working}>
          Borrar movimiento
        </button>
      )}
    </>
  )
}

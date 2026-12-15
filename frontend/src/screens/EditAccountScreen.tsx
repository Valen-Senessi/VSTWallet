// /cuentas/:id — ver el saldo, editar, archivar o borrar una cuenta.

import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { deleteAccount, getAccount, updateAccount, type Account } from '../api/accounts.ts'
import { ApiError } from '../api/client.ts'
import { AccountForm } from '../components/AccountForm.tsx'
import { formatMoney, isNegative } from '../utils/money.ts'

function messageFrom(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.'
}

export function EditAccountScreen() {
  // Lee el :id de la URL, como un parámetro de ruta {id} en FastAPI
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [account, setAccount] = useState<Account | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [working, setWorking] = useState(false)

  useEffect(() => {
    let cancelled = false
    getAccount(id)
      .then((data) => {
        if (!cancelled) setAccount(data)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(messageFrom(err))
      })
    return () => {
      cancelled = true
    }
  }, [id])

  function goToList() {
    navigate('/cuentas', { replace: true })
  }

  // Ejecuta una acción y vuelve a la lista; si falla, muestra el error
  async function run(action: () => Promise<unknown>) {
    setError(null)
    setWorking(true)
    try {
      await action()
      goToList()
    } catch (err) {
      setError(messageFrom(err))
      setWorking(false)
    }
  }

  function handleArchive(current: Account) {
    const { name, type, currency, initial_balance } = current
    void run(() => updateAccount(current.id, { name, type, currency, initial_balance, archived: !current.archived }))
  }

  function handleDelete(current: Account) {
    if (!confirm(`¿Borrar "${current.name}"? No se puede deshacer.`)) return
    void run(() => deleteAccount(current.id))
  }

  return (
    <>
      <Link to="/cuentas" className="link-button">
        ‹ Cuentas
      </Link>

      {account === null && !error && <p className="status">Cargando…</p>}

      {account !== null && (
        <>
          <header className="app-header">
            <h1>{account.name}</h1>
            <p className="subtitle">
              Saldo actual:{' '}
              <strong className={isNegative(account.balance) ? 'bad' : undefined}>
                {formatMoney(account.balance, account.currency)}
              </strong>
              {account.archived && ' · Archivada'}
            </p>
          </header>

          <AccountForm
            account={account}
            submitLabel="Guardar cambios"
            onSubmit={async (data) => {
              await updateAccount(account.id, { ...data, archived: account.archived })
              goToList()
            }}
          />

          <section className="card">
            <h2>{account.archived ? 'Cuenta archivada' : 'Archivar'}</h2>
            <p className="status">
              {account.archived
                ? 'No aparece en la lista principal ni suma en los totales.'
                : 'Si ya no la usás, archivala: deja de sumar en los totales, pero se conserva su historial.'}
            </p>
            <button type="button" className="button-secondary" onClick={() => handleArchive(account)} disabled={working}>
              {account.archived ? 'Volver a activar' : 'Archivar cuenta'}
            </button>
            {!account.has_movements && (
              <button
                type="button"
                className="link-button danger"
                onClick={() => handleDelete(account)}
                disabled={working}
              >
                Borrar cuenta
              </button>
            )}
          </section>
        </>
      )}

      {error && <p className="notice status-error" role="alert">{error}</p>}
    </>
  )
}

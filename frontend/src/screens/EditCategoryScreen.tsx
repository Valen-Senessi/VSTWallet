// /ajustes/categorias/:id — renombrar, archivar o borrar una categoría.

import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { deleteCategory, getCategory, updateCategory, type Category } from '../api/categories.ts'
import { errorText } from '../api/client.ts'

export function EditCategoryScreen() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [category, setCategory] = useState<Category | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [working, setWorking] = useState(false)

  useEffect(() => {
    let cancelled = false
    getCategory(id)
      .then((data) => {
        if (cancelled) return
        setCategory(data)
        setName(data.name)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorText(err))
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const backTo = category?.type === 'ingreso' ? '/ajustes/categorias?tipo=ingreso' : '/ajustes/categorias'

  // Ejecuta una acción y vuelve a la lista; si falla, muestra el error
  async function run(action: () => Promise<unknown>) {
    setError(null)
    setWorking(true)
    try {
      await action()
      navigate(backTo, { replace: true })
    } catch (err) {
      setError(errorText(err))
      setWorking(false)
    }
  }

  function handleRename(event: FormEvent<HTMLFormElement>, current: Category) {
    event.preventDefault()
    void run(() => updateCategory(current.id, { name: name.trim(), archived: current.archived }))
  }

  function handleArchive(current: Category) {
    void run(() => updateCategory(current.id, { name: current.name, archived: !current.archived }))
  }

  function handleDelete(current: Category) {
    if (!confirm(`¿Borrar "${current.name}"? No se puede deshacer.`)) return
    void run(() => deleteCategory(current.id))
  }

  return (
    <>
      <Link to={backTo} className="link-button">
        ‹ Categorías
      </Link>

      {category === null && !error && <p className="status">Cargando…</p>}

      {category !== null && (
        <>
          <header className="app-header">
            <h1>{category.name}</h1>
            <p className="subtitle">
              Categoría de {category.type}
              {category.archived && ' · Archivada'}
            </p>
          </header>

          <form className="card form" onSubmit={(event) => handleRename(event, category)} noValidate>
            <label className="field">
              <span>Nombre</span>
              <input value={name} maxLength={60} autoComplete="off" onChange={(e) => setName(e.target.value)} />
              <small>El cambio también se ve en los movimientos ya cargados.</small>
            </label>
            <button type="submit" disabled={working || name.trim() === '' || name.trim() === category.name}>
              Guardar nombre
            </button>
          </form>

          <section className="card">
            <h2>{category.archived ? 'Categoría archivada' : 'Archivar'}</h2>
            <p className="status">
              {category.archived
                ? 'No se ofrece al cargar movimientos. Los que ya la usan la conservan.'
                : 'Deja de ofrecerse al cargar movimientos. Los que ya la usan la conservan.'}
            </p>
            <button
              type="button"
              className="button-secondary"
              onClick={() => handleArchive(category)}
              disabled={working}
            >
              {category.archived ? 'Volver a activar' : 'Archivar categoría'}
            </button>
            {!category.has_movements && (
              <button
                type="button"
                className="link-button danger"
                onClick={() => handleDelete(category)}
                disabled={working}
              >
                Borrar categoría
              </button>
            )}
          </section>
        </>
      )}

      {error && <p className="notice status-error" role="alert">{error}</p>}
    </>
  )
}

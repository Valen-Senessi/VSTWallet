// /ajustes/categorias — ver las categorías de gasto o de ingreso y crear nuevas.

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { createCategory, listCategories, type Category, type CategoryType } from '../api/categories.ts'
import { errorText } from '../api/client.ts'

export function CategoriesScreen() {
  // Igual que el mes en Movimientos: el tipo va en la URL para conservarlo al volver de editar
  const [params, setParams] = useSearchParams()
  const type: CategoryType = params.get('tipo') === 'ingreso' ? 'ingreso' : 'gasto'

  const [categories, setCategories] = useState<Category[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [showArchived, setShowArchived] = useState(false)

  const load = useCallback(async () => {
    setLoadError(null)
    try {
      setCategories(await listCategories())
    } catch (err) {
      setLoadError(errorText(err))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const ofType = (categories ?? []).filter((category) => category.type === type)
  const active = ofType.filter((category) => !category.archived)
  const archived = ofType.filter((category) => category.archived)

  return (
    <>
      <Link to="/ajustes" className="link-button">
        ‹ Ajustes
      </Link>
      <header className="app-header screen-header">
        <h1>Categorías</h1>
      </header>

      <div className="segmented" role="group" aria-label="Tipo de categoría">
        <button type="button" aria-pressed={type === 'gasto'} onClick={() => setParams({}, { replace: true })}>
          Gastos
        </button>
        <button
          type="button"
          aria-pressed={type === 'ingreso'}
          onClick={() => setParams({ tipo: 'ingreso' }, { replace: true })}
        >
          Ingresos
        </button>
      </div>

      {/* key: al cambiar de tipo, React crea un formulario nuevo y vacío en lugar de reutilizar el anterior */}
      <NewCategoryForm key={type} type={type} onCreated={load} />

      {loadError && (
        <section className="card">
          <p className="status status-error" role="alert">{loadError}</p>
          <button type="button" className="button-secondary" onClick={load}>
            Reintentar
          </button>
        </section>
      )}

      {categories === null && !loadError && <p className="status">Cargando…</p>}

      {active.length > 0 && <CategoryList categories={active} />}

      {archived.length > 0 && (
        <>
          <button type="button" className="link-button" onClick={() => setShowArchived(!showArchived)}>
            {showArchived ? 'Ocultar archivadas' : `Ver archivadas (${archived.length})`}
          </button>
          {showArchived && <CategoryList categories={archived} />}
        </>
      )}
    </>
  )
}

function NewCategoryForm({ type, onCreated }: { type: CategoryType; onCreated: () => Promise<void> }) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await createCategory({ name: name.trim(), type })
      setName('')
      await onCreated()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="new-category" onSubmit={handleSubmit} noValidate>
      <input
        aria-label={`Nueva categoría de ${type}`}
        placeholder={`Nueva categoría de ${type}`}
        autoComplete="off"
        maxLength={60}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button type="submit" disabled={submitting || name.trim() === ''}>
        Agregar
      </button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  )
}

function CategoryList({ categories }: { categories: Category[] }) {
  return (
    <ul className="card list">
      {categories.map((category) => (
        <li key={category.id}>
          <Link to={`/ajustes/categorias/${category.id}`} className="list-item">
            <strong className="list-item-text">{category.name}</strong>
            <span className="neutral" aria-hidden="true">
              ›
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

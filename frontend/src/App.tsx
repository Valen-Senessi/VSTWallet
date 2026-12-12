// Componente principal. Un componente de React es una función que devuelve
// lo que se ve en pantalla (JSX: HTML dentro de TypeScript).

import { useCallback, useEffect, useState } from 'react'
import { getHealth, type HealthResponse } from './api.ts'

// Los tres estados posibles de la pantalla. TypeScript obliga a manejar cada uno
// y solo deja leer `data` cuando kind es 'ok' (como un switch sobre subclases en C#).
type HealthState =
  | { kind: 'loading' }
  | { kind: 'ok'; data: HealthResponse }
  | { kind: 'error'; message: string }

const dateFormatter = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'America/Buenos_Aires',
})

function App() {
  // useState: una variable que, al cambiar, hace que React vuelva a dibujar el componente.
  const [health, setHealth] = useState<HealthState>({ kind: 'loading' })

  const checkHealth = useCallback(async () => {
    setHealth({ kind: 'loading' })
    try {
      const data = await getHealth()
      setHealth({ kind: 'ok', data })
    } catch {
      setHealth({ kind: 'error', message: 'No se pudo conectar con la API. ¿Está corriendo uvicorn?' })
    }
  }, [])

  // useEffect: código que corre después de dibujar. Con [checkHealth] como dependencia,
  // corre una vez al abrir la pantalla (como un OnInitialized en Blazor).
  useEffect(() => {
    void checkHealth()
  }, [checkHealth])

  return (
    <main className="app">
      <header className="app-header">
        <h1>VTMWallet</h1>
        <p className="subtitle">Tus finanzas, en un solo lugar</p>
      </header>

      <section className="card">
        <h2>Estado del sistema</h2>
        <HealthStatus health={health} />
        <button type="button" onClick={checkHealth} disabled={health.kind === 'loading'}>
          {health.kind === 'loading' ? 'Consultando…' : 'Volver a consultar'}
        </button>
      </section>
    </main>
  )
}

// Componente chico que recibe datos por "props" (como parámetros de un método).
function HealthStatus({ health }: { health: HealthState }) {
  switch (health.kind) {
    case 'loading':
      return <p className="status">Consultando la API…</p>

    case 'error':
      return <p className="status status-error">{health.message}</p>

    case 'ok': {
      const { data } = health
      const allGood = data.status === 'ok' && data.database === 'ok'
      return (
        <dl className="status-list">
          <div>
            <dt>API</dt>
            <dd className={data.status === 'ok' ? 'ok' : 'bad'}>{data.status === 'ok' ? 'Funcionando' : 'Con errores'}</dd>
          </div>
          <div>
            <dt>Base de datos</dt>
            <dd className={data.database === 'ok' ? 'ok' : 'bad'}>
              {data.database === 'ok' ? 'Conectada' : `Sin conexión${data.detail ? ` (${data.detail})` : ''}`}
            </dd>
          </div>
          {allGood && data.server_time && (
            <div>
              <dt>Hora del servidor</dt>
              <dd>{dateFormatter.format(new Date(data.server_time))}</dd>
            </div>
          )}
        </dl>
      )
    }
  }
}

export default App

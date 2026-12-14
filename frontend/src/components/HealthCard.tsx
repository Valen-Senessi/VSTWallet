// Tarjeta con el estado de la API y la base de datos (lo que antes estaba en App.tsx).

import { useCallback, useEffect, useState } from 'react'
import { getHealth, type HealthResponse } from '../api/health.ts'

// Los tres estados posibles. TypeScript solo deja leer `data` cuando kind es 'ok'.
type HealthState =
  | { kind: 'loading' }
  | { kind: 'ok'; data: HealthResponse }
  | { kind: 'error'; message: string }

const dateFormatter = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'America/Buenos_Aires',
})

export function HealthCard() {
  const [health, setHealth] = useState<HealthState>({ kind: 'loading' })

  const checkHealth = useCallback(async () => {
    setHealth({ kind: 'loading' })
    try {
      setHealth({ kind: 'ok', data: await getHealth() })
    } catch {
      setHealth({ kind: 'error', message: 'No se pudo conectar con la API.' })
    }
  }, [])

  useEffect(() => {
    void checkHealth()
  }, [checkHealth])

  return (
    <section className="card">
      <h2>Estado del sistema</h2>
      <HealthStatus health={health} />
      <button type="button" className="button-secondary" onClick={checkHealth} disabled={health.kind === 'loading'}>
        {health.kind === 'loading' ? 'Consultando…' : 'Volver a consultar'}
      </button>
    </section>
  )
}

function HealthStatus({ health }: { health: HealthState }) {
  switch (health.kind) {
    case 'loading':
      return <p className="status">Consultando la API…</p>

    case 'error':
      return <p className="status status-error">{health.message}</p>

    case 'ok': {
      const { data } = health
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
          {data.server_time && (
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

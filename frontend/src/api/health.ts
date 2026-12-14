// GET /api/health. Mismo formato que HealthResponse en Python.

export type HealthResponse = {
  status: 'ok' | 'error'
  database: 'ok' | 'error'
  server_time: string | null // las fechas llegan como texto ISO en el JSON
  detail: string | null
}

export async function getHealth(): Promise<HealthResponse> {
  // No usa apiFetch: si la base falla, FastAPI responde 503 pero igual manda el JSON
  // con el detalle, y acá lo queremos mostrar en lugar de tratarlo como error.
  // Si el backend está apagado no hay JSON, y response.json() tira un error.
  const response = await fetch('/api/health')
  return (await response.json()) as HealthResponse
}

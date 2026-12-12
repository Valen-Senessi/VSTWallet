// Funciones para hablar con el backend.
// Los tipos replican los esquemas Pydantic de FastAPI (app/schemas).

/** Respuesta de GET /api/health. Mismo formato que HealthResponse en Python. */
export type HealthResponse = {
  status: 'ok' | 'error'
  database: 'ok' | 'error'
  server_time: string | null // las fechas llegan como texto ISO en el JSON
  detail: string | null
}

export async function getHealth(): Promise<HealthResponse> {
  // La ruta es relativa: en local la atiende el proxy de Vite y en Vercel el mismo dominio.
  const response = await fetch('/api/health')

  // Si la base falla, FastAPI responde 503 pero igual manda el JSON con el detalle.
  // Si el backend está apagado no hay JSON, y response.json() tira un error.
  return (await response.json()) as HealthResponse
}

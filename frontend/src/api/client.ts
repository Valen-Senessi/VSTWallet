// Cliente HTTP común para hablar con FastAPI.
// Centraliza: armado del JSON, mensajes de error en español y la sesión vencida (401).

/** Error con el código HTTP y un mensaje listo para mostrar al usuario. */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/** Mensaje para mostrar a partir de cualquier error atrapado en un catch. */
export function errorText(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.'
}

// Función que se llama cuando el backend responde 401 (sesión vencida).
// La registra el AuthProvider para volver a la pantalla de login.
let onUnauthorized: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler
}

// Forma de los errores de FastAPI: un texto, o una lista de errores de validación (422)
type FastApiErrorBody = {
  detail?: string | { msg: string }[]
}

function errorMessage(body: unknown, status: number): string {
  const detail = (body as FastApiErrorBody | null)?.detail
  if (typeof detail === 'string') {
    return detail
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((error) => error.msg.replace(/^Value error, /, '')).join('. ')
  }
  return status >= 500 ? 'Error del servidor. Probá de nuevo en un rato.' : `Error ${status}`
}

type ApiOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  /** true en login/logout: un 401 ahí es un error normal, no una sesión vencida */
  skipUnauthorizedHandler?: boolean
}

/**
 * Llama a /api{path} y devuelve el JSON con el tipo T.
 * Es una función genérica, como un método Get<T>() en C#.
 */
export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const hasBody = options.body !== undefined

  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      credentials: 'same-origin', // manda la cookie de sesión
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor. Revisá tu conexión.')
  }

  if (response.status === 204) {
    return undefined as T
  }

  const body: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401 && !options.skipUnauthorizedHandler) {
      onUnauthorized?.()
    }
    throw new ApiError(response.status, errorMessage(body, response.status))
  }

  return body as T
}

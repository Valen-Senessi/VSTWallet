// Hook propio: pide datos al aparecer la pantalla y devuelve el resultado o el error.
//
// Un hook propio es una función que usa otros hooks (useState, useEffect) para reutilizar
// esa lógica en varios componentes. Por convención, su nombre empieza con "use".

import { useCallback, useEffect, useState } from 'react'
import { errorText } from '../api/client.ts'

export type FetchResult<T> = {
  data: T | null // null mientras carga, o si falló
  error: string | null
}

/**
 * `load` tiene que ser siempre la misma función (por ejemplo, listAccounts): si se escribiera
 * una nueva en cada render, el pedido se repetiría sin parar.
 */
export function useFetch<T>(load: () => Promise<T>): FetchResult<T> & { reload: () => void } {
  const [result, setResult] = useState<FetchResult<T>>({ data: null, error: null })
  const [attempt, setAttempt] = useState(0) // se incrementa para volver a pedir

  useEffect(() => {
    let cancelled = false
    load()
      .then((data) => {
        if (!cancelled) setResult({ data, error: null })
      })
      .catch((err: unknown) => {
        if (!cancelled) setResult({ data: null, error: errorText(err) })
      })
    return () => {
      cancelled = true
    }
  }, [load, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  return { ...result, reload }
}

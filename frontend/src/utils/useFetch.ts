// Hook propio: pide datos al aparecer la pantalla y devuelve el resultado o el error.
//
// Un hook propio es una función que usa otros hooks (useState, useEffect) para reutilizar
// esa lógica en varios componentes. Por convención, su nombre empieza con "use".

import { useEffect, useState } from 'react'
import { errorText } from '../api/client.ts'

export type FetchResult<T> = {
  data: T | null // null mientras carga, o si falló
  error: string | null
}

/**
 * `load` tiene que ser siempre la misma función (por ejemplo, listAccounts): si se escribiera
 * una nueva en cada render, el pedido se repetiría sin parar.
 */
export function useFetch<T>(load: () => Promise<T>): FetchResult<T> {
  const [result, setResult] = useState<FetchResult<T>>({ data: null, error: null })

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
  }, [load])

  return result
}

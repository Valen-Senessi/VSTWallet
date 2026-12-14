// Componente que maneja la sesión y la comparte con toda la app mediante AuthContext.
//
// Reglas de seguridad:
// 1. Al abrir la app siempre se cierra la sesión anterior: hay que identificarse cada vez.
// 2. Si la app pasa más de LOCK_AFTER_MS en segundo plano, se bloquea.
// 3. Si el backend responde 401 (la sesión venció tras 15 minutos sin uso), se bloquea.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as authApi from '../api/auth.ts'
import { setUnauthorizedHandler } from '../api/client.ts'
import * as passkeysApi from '../api/passkeys.ts'
import { AuthContext, type AuthContextValue, type AuthState, type LockReason } from './AuthContext.ts'
import { rememberPasskeyOnDevice } from './passkeySupport.ts'

const LOCK_AFTER_MS = 60_000 // 1 minuto en segundo plano

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'checking' })

  // useRef guarda un valor que sobrevive entre renders sin redibujar al cambiar.
  // Lo usamos para que los listeners de eventos lean el estado actual.
  const isAuthenticated = useRef(false)
  useEffect(() => {
    isAuthenticated.current = state.status === 'authenticated'
  }, [state.status])

  const lock = useCallback(async (reason: LockReason) => {
    // 1. Se ocultan los datos al instante (pantalla de carga)
    setState({ status: 'checking' })
    // 2. Se cierra la sesión en el backend
    try {
      await authApi.logout()
    } catch {
      // Si falla (por ejemplo, sin conexión), la cookie igual vence sola
    }
    // 3. Recién ahora aparece el login (que puede pedir Face ID enseguida):
    //    así el logout no puede pisar la sesión nueva
    setState({ status: 'locked', reason })
  }, [])

  // 1. Al abrir la app: cerrar cualquier sesión que haya quedado
  useEffect(() => {
    let cancelled = false
    authApi
      .logout()
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setState({ status: 'locked', reason: 'start' })
      })
    // Función de limpieza: React la llama si el componente se desmonta antes de terminar
    return () => {
      cancelled = true
    }
  }, [])

  // 2. Bloqueo al volver de segundo plano
  useEffect(() => {
    let hiddenAt: number | null = null

    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now()
        return
      }
      const elapsed = hiddenAt === null ? 0 : Date.now() - hiddenAt
      hiddenAt = null
      if (isAuthenticated.current && elapsed > LOCK_AFTER_MS) {
        void lock('background')
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [lock])

  // 3. Sesión vencida en el backend
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (isAuthenticated.current) {
        setState({ status: 'locked', reason: 'expired' })
      }
    })
    return () => setUnauthorizedHandler(null)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const user = await authApi.login(email, password)
    setState({ status: 'authenticated', user })
  }, [])

  const loginWithPasskey = useCallback(async () => {
    const user = await passkeysApi.loginWithPasskey()
    rememberPasskeyOnDevice(user.id)
    setState({ status: 'authenticated', user })
  }, [])

  const register = useCallback(async (data: authApi.RegisterData) => {
    const user = await authApi.register(data)
    setState({ status: 'authenticated', user })
  }, [])

  const logout = useCallback(() => lock('logout'), [lock])

  // useMemo evita crear un objeto nuevo en cada render (y redibujar a todos los que usan useAuth)
  const value = useMemo<AuthContextValue>(
    () => ({ state, login, loginWithPasskey, register, logout }),
    [state, login, loginWithPasskey, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

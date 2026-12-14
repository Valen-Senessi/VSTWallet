// Estado de la sesión, compartido por toda la app.
//
// Un "Context" de React es una forma de compartir datos con todos los componentes
// sin pasarlos de padre a hijo uno por uno. Se parece a registrar un servicio en la
// inyección de dependencias de .NET y pedirlo donde haga falta: acá se pide con useAuth().

import { createContext, useContext } from 'react'
import type { RegisterData, User } from '../api/auth.ts'

/** Por qué se muestra la pantalla de login (para avisarle al usuario si corresponde). */
export type LockReason = 'start' | 'logout' | 'background' | 'expired'

export type AuthState =
  | { status: 'checking' } // cerrando cualquier sesión anterior al abrir la app
  | { status: 'locked'; reason: LockReason }
  | { status: 'authenticated'; user: User }

export type AuthContextValue = {
  state: AuthState
  login: (email: string, password: string) => Promise<void>
  loginWithPasskey: () => Promise<void>
  register: (data: RegisterData) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

/** Hook para leer la sesión desde cualquier componente. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (context === null) {
    throw new Error('useAuth tiene que usarse dentro de <AuthProvider>')
  }
  return context
}

// Componente raíz: decide qué pantalla mostrar según el estado de la sesión.
// (Cuando haya más pantallas vamos a sumar un router; por ahora alcanza con esto.)

import { useState } from 'react'
import { useAuth, type LockReason } from './auth/AuthContext.ts'
import { HomeScreen } from './screens/HomeScreen.tsx'
import { LoginScreen } from './screens/LoginScreen.tsx'
import { RegisterScreen } from './screens/RegisterScreen.tsx'

function App() {
  const { state } = useAuth()

  switch (state.status) {
    case 'checking':
      return <main className="app splash">VTMWallet</main>

    case 'authenticated':
      return <HomeScreen user={state.user} />

    case 'locked':
      return <AuthScreens reason={state.reason} />
  }
}

// Alterna entre login y registro. Al bloquearse la app, este componente se vuelve
// a crear desde cero, así que siempre arranca en login.
function AuthScreens({ reason }: { reason: LockReason }) {
  const [screen, setScreen] = useState<'login' | 'register'>('login')

  return screen === 'login' ? (
    <LoginScreen reason={reason} onGoToRegister={() => setScreen('register')} />
  ) : (
    <RegisterScreen onGoToLogin={() => setScreen('login')} />
  )
}

export default App

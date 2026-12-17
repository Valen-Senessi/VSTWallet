// Componente raíz: decide qué pantalla mostrar según el estado de la sesión.
// Con la sesión iniciada, la pantalla la elige React Router según la URL.

import { useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import type { User } from './api/auth.ts'
import { useAuth, type LockReason } from './auth/AuthContext.ts'
import { Layout } from './components/Layout.tsx'
import { Logo } from './components/Logo.tsx'
import { AccountsScreen } from './screens/AccountsScreen.tsx'
import { AssetScreen } from './screens/AssetScreen.tsx'
import { CalculatorScreen } from './screens/CalculatorScreen.tsx'
import { CategoriesScreen } from './screens/CategoriesScreen.tsx'
import { ConverterScreen } from './screens/ConverterScreen.tsx'
import { EditAccountScreen } from './screens/EditAccountScreen.tsx'
import { EditCategoryScreen } from './screens/EditCategoryScreen.tsx'
import { EditMovementScreen } from './screens/EditMovementScreen.tsx'
import { HomeScreen } from './screens/HomeScreen.tsx'
import { InvestmentsScreen } from './screens/InvestmentsScreen.tsx'
import { LoginScreen } from './screens/LoginScreen.tsx'
import { MovementsScreen } from './screens/MovementsScreen.tsx'
import { NewAccountScreen } from './screens/NewAccountScreen.tsx'
import { NewMovementScreen } from './screens/NewMovementScreen.tsx'
import { NewOperationScreen } from './screens/NewOperationScreen.tsx'
import { RegisterScreen } from './screens/RegisterScreen.tsx'
import { SettingsScreen } from './screens/SettingsScreen.tsx'

function App() {
  const { state } = useAuth()

  switch (state.status) {
    case 'checking':
      return (
        <main className="app splash">
          <Logo size={96} />
        </main>
      )

    case 'authenticated':
      return <AppRoutes user={state.user} />

    case 'locked':
      return <AuthScreens reason={state.reason} />
  }
}

// Tabla de rutas: qué pantalla corresponde a cada URL, como los @router.get("/...") de FastAPI.
// Todas van dentro de <Layout>, que agrega la barra de pestañas.
function AppRoutes({ user }: { user: User }) {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomeScreen user={user} />} />
        <Route path="/movimientos" element={<MovementsScreen />} />
        <Route path="/movimientos/nuevo" element={<NewMovementScreen />} />
        <Route path="/movimientos/:id" element={<EditMovementScreen />} />
        <Route path="/cuentas" element={<AccountsScreen />} />
        <Route path="/cuentas/nueva" element={<NewAccountScreen />} />
        <Route path="/cuentas/:id" element={<EditAccountScreen />} />
        <Route path="/inversiones" element={<InvestmentsScreen />} />
        <Route path="/inversiones/nueva" element={<NewOperationScreen />} />
        <Route path="/inversiones/calculadora" element={<CalculatorScreen />} />
        <Route path="/inversiones/:id" element={<AssetScreen />} />
        <Route path="/conversor" element={<ConverterScreen />} />
        <Route path="/ajustes" element={<SettingsScreen user={user} />} />
        <Route path="/ajustes/categorias" element={<CategoriesScreen />} />
        <Route path="/ajustes/categorias/:id" element={<EditCategoryScreen />} />
        {/* Cualquier otra URL vuelve al inicio */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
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

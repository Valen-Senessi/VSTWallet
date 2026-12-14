// Punto de entrada del frontend (como Program.cs, pero en el navegador).
// Busca el <div id="root"> de index.html y dibuja adentro el componente <App />,
// envuelto en <AuthProvider> para que toda la app pueda leer la sesión.

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './auth/AuthProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
)

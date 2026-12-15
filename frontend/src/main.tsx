// Punto de entrada del frontend (como Program.cs, pero en el navegador).
// Busca el <div id="root"> de index.html y dibuja adentro el componente <App />,
// envuelto en <BrowserRouter> (la URL decide la pantalla) y en <AuthProvider>
// (toda la app puede leer la sesión).

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './auth/AuthProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)

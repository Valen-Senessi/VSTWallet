// Punto de entrada del frontend (como Program.cs, pero en el navegador).
// Busca el <div id="root"> de index.html y dibuja adentro el componente <App />,
// envuelto en <BrowserRouter> (la URL decide la pantalla) y en <AuthProvider>
// (toda la app puede leer la sesión).

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
// Tipografías del diseño, incluidas en la app: Manrope para títulos y montos, Lato para el resto
import '@fontsource/lato/latin-400.css'
import '@fontsource/lato/latin-700.css'
import '@fontsource/manrope/latin-600.css'
import '@fontsource/manrope/latin-700.css'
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

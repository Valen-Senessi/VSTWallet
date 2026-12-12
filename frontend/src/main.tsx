// Punto de entrada del frontend (como Program.cs, pero en el navegador).
// Busca el <div id="root"> de index.html y dibuja adentro el componente <App />.

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const THEME_COLOR = '#131316'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // El service worker se actualiza solo cuando publicamos una versión nueva
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.png', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'VSTWallet',
        short_name: 'VSTWallet',
        description: 'Finanzas personales: cuentas, movimientos y resumen mensual.',
        lang: 'es-AR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: THEME_COLOR,
        theme_color: THEME_COLOR,
        icons: [
          { src: '/icons/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Además del código, guarda las tipografías y el logo para usarlos sin conexión
        globPatterns: ['**/*.{js,css,html,woff2,webp}'],
        // Las rutas /api/* siempre van al backend: el service worker no las intercepta
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: {
    // En desarrollo, Vite reenvía /api/* a FastAPI. Así el navegador ve un solo
    // dominio, igual que en Vercel, y no hay problemas de CORS.
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
  preview: {
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
})

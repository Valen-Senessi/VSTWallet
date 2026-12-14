# VTMWallet
Este repositorio cuenta con una billetera virtual creada por mí para uso personal y con el objetivo de que algún día todos puedan hacer uso y disfrute de ella. La idea central es que el usuario se familiarice con la economía mundial y reorganice la suya.

No maneja dinero real: registra cuentas, movimientos e inversiones para llevar el control de las finanzas personales y estar informado del mercado. Es una PWA pensada para usarse desde el iPhone ("Agregar a pantalla de inicio").

## Stack
- **Backend:** Python + FastAPI, SQLAlchemy 2, Alembic, PostgreSQL
- **Frontend:** React + Vite + TypeScript, vite-plugin-pwa
- **Producción:** Vercel + Neon

## Estructura
```
VTMWallet/
├── backend/    API FastAPI (todas las rutas bajo /api)
└── frontend/   React + Vite + TS + PWA
```

## Cómo levantarlo en local

Requisitos: Python 3.13, Node 20.19+ (o 22.12+), PostgreSQL corriendo.

### Primera vez

**Backend** (terminal de PowerShell en VS Code):
```powershell
cd backend
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env        # completar la contraseña de Postgres
& "C:\Program Files\PostgreSQL\16\bin\createdb.exe" -U postgres -h localhost vtmwallet
alembic upgrade head
```

**Frontend** (otra terminal):
```powershell
cd frontend
npm install
```

### Día a día

Se necesitan dos terminales abiertas a la vez:

| Terminal | Comandos | Dirección |
|---|---|---|
| Backend | `cd backend` → `.\.venv\Scripts\Activate.ps1` → `uvicorn main:app --reload` | http://localhost:8000/api/docs |
| Frontend | `cd frontend` → `npm run dev` | http://localhost:5173 |

En desarrollo, Vite reenvía las llamadas a `/api/*` hacia FastAPI (puerto 8000), así que el frontend y la API se ven como un solo sitio, igual que en Vercel.

### Probar en el iPhone (misma red Wi-Fi)

1. Con el backend corriendo, en la terminal del frontend: `npm run dev:lan`
2. Vite muestra una dirección `Network: http://192.168.x.x:5173`. Abrirla en Safari del iPhone.
3. Compartir → **Agregar a pantalla de inicio**.

Por red local la app se abre con ícono propio y a pantalla completa, pero el modo sin conexión (service worker) solo funciona con HTTPS, es decir, una vez publicada en Vercel.

## Producción

- **Hosting:** Vercel, con [Services](https://vercel.com/docs/services) (`vercel.json`): `/api/*` → `backend/`, el resto → `frontend/`. Cada `git push` a `main` publica una versión nueva.
- **Base de datos:** Neon (región São Paulo).
- **Variables de entorno en Vercel:** `DATABASE_URL` (conexión con pooler de Neon), `SERVERLESS=true`, `JWT_SECRET`, `COOKIE_SECURE=true`, `SESSION_MINUTES=15`.

### Migraciones en producción

Se corren a mano desde la PC, antes de publicar código que las necesite:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
alembic -x target=neon upgrade head
```

Usa la conexión directa de Neon guardada en `backend/.env.neon` (ver `backend/.env.neon.example`).

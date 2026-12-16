"""Punto de entrada de la API (como Program.cs en ASP.NET).

Todas las rutas van bajo /api, porque en producción Vercel manda /api/* al backend
y el resto al frontend.
"""

from fastapi import FastAPI

from app.routers import accounts, auth, categories, health, investments, movements, passkeys, quotes, summary

app = FastAPI(
    title="VSTWallet API",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
)

app.include_router(health.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(passkeys.router, prefix="/api")
app.include_router(accounts.router, prefix="/api")
app.include_router(categories.router, prefix="/api")
app.include_router(movements.router, prefix="/api")
app.include_router(summary.router, prefix="/api")
app.include_router(quotes.router, prefix="/api")
app.include_router(investments.router, prefix="/api")

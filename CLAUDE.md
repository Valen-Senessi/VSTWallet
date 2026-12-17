# VSTWallet — App de finanzas personales (PWA para iPhone)

> Documento base del proyecto. Combina el prompt original del usuario con los módulos propuestos.
> Las decisiones marcadas como **[PENDIENTE]** todavía no están confirmadas.

## Contexto sobre el usuario
- Sabe Python y .NET. Está acostumbrado a sistemas web: frontend que consume APIs.
- Nunca usó React, Vite ni TypeScript. Quiere aprenderlos mientras construimos la app.
- Programa en VS Code, en Windows.

## Cómo trabajar
- Paso a paso, en etapas chicas que se puedan probar en local antes de seguir.
- Explicar los conceptos de React, Vite y TypeScript la primera vez que aparecen, comparándolos
  con lo que ya conoce (C#, Python, APIs) cuando sirva.
- Dar archivos completos e indicar en qué ruta va cada uno.
- Explicar cada comando de terminal antes de pedirle que lo ejecute.
- Antes de tomar una decisión importante de diseño, consultar.
- Responder en español (rioplatense).

## Objetivo
App de finanzas personales para usar desde el iPhone como una app más: una PWA que se agrega desde
Safari con "Agregar a pantalla de inicio" (ícono propio, pantalla completa). No se mueve dinero real:
sirve para llevar el control de gastos, cuentas e inversiones y estar informado del mercado.
Al principio la usa solo el autor, pero se va a compartir con amigos y familia, así que es
**multiusuario desde el principio**: cada usuario ve solo sus datos.

## Stack definido (no cambiar sin consultar)
- **Backend:** Python + FastAPI
  - SQLAlchemy 2.x (ORM) + Alembic (migraciones) + psycopg (driver de Postgres)
  - Pydantic para validar datos
  - Login con JWT y contraseñas hasheadas con Argon2; token en cookie httpOnly (`SameSite=Lax`, `Secure` en producción)
- **Frontend:** React + Vite + TypeScript + vite-plugin-pwa
  - Mobile-first
  - Manifest con nombre, colores e íconos (incluido `apple-touch-icon`), `display: standalone`
- **Base de datos:** PostgreSQL. Local para desarrollo; Neon (plan gratuito) en producción.
- **Hosting:** Vercel (plan gratuito)
  - Frontend como sitio estático; backend FastAPI con el runtime de Python de Vercel
  - Mismo dominio: `/api/*` → backend, el resto → frontend (sin CORS)
  - Revisar la documentación actual de Vercel antes de configurarlo

### Producción (Vercel + Neon), según la documentación revisada el 2026-12-13
- Vercel **Services** (beta, disponible en Hobby): `vercel.json` en la raíz declara los servicios `frontend/`
  (Vite, `dist`) y `backend/` (`entrypoint: main:app`), y rewrites `/api/(.*)` → backend, `/(.*)` → frontend.
  El backend recibe la ruta completa (`/api/...`). Python fijado en `backend/.python-version` (3.13).
- Región: Vercel `gru1` y Neon `aws-sa-east-1` (ambas São Paulo).
- App en Vercel: `DATABASE_URL` = conexión **con pooler** de Neon (`-pooler` en el host), `SERVERLESS=true`
  (NullPool + `prepare_threshold=None`, porque el pooler es PgBouncer en modo transacción), `COOKIE_SECURE=true`,
  `JWT_SECRET` propio de producción, `SESSION_MINUTES=15`.
- Las URLs `postgresql://` de Neon se convierten solas a `postgresql+psycopg://` (`app/config.py`).
- Migraciones: siempre a mano desde la PC, con la conexión **directa** de Neon guardada en `backend/.env.neon`:
  `alembic -x target=neon upgrade head`. Nunca al arrancar la app.
- Neon Free: 1 GB de almacenamiento y 100 CU-horas/mes por proyecto, 5 GB/mes de transferencia. Se suspende
  tras 5 min sin uso (el primer request después tarda unos cientos de ms más). Si se pasan los límites, la base
  queda suspendida hasta el mes siguiente.
- **Dominio de producción: https://vstwallet.vercel.app** (proyecto `vstwallet` en el team VST / `vst15` de Vercel).
  Variables de entorno: Settings → Environments → Production (no hay sección aparte en el menú).
  Las passkeys quedan atadas a este dominio: no cambiarlo sin consultar.
- Neon: proyecto en `aws-sa-east-1`, base `neondb`. Migración inicial aplicada el 2026-12-14.
- `/api/docs` (Swagger) queda público en producción. El servicio frontend tiene un rewrite a
  `/index.html` para que las rutas de React Router (ej.: `/cuentas`) funcionen al recargar (verificado en producción el 2026-12-15).

### Passkeys / Face ID (paso 5)
- Backend: librería `webauthn` (py_webauthn 3.x). Frontend: `@simplewebauthn/browser` 14.x.
- Passkeys descubribles (`residentKey: required`) y `userVerification: required` (exige biometría o PIN).
- Desafíos en la tabla `desafios_webauthn`: duran 5 minutos y se borran al usarlos (`DELETE … RETURNING`).
  El navegador guarda solo el id del desafío en la cookie `vst_webauthn` (path `/api/auth/passkeys`).
- Tabla `passkeys`: solo clave pública, contador, nombre del dispositivo, `sincronizada`, último uso.
- Activar Face ID requiere sesión iniciada. Se ofrece tras ingresar con contraseña; se administra en "Seguridad".
- Variables: `WEBAUTHN_RP_ID` y `WEBAUTHN_ORIGINS` (local: `localhost` y `http://localhost:5173`;
  producción: `vstwallet.vercel.app` y `https://vstwallet.vercel.app`). En la PC se prueba con Windows Hello
  en `localhost` (no en `127.0.0.1` ni en la IP de la red).
- El frontend recuerda en `localStorage` si el dispositivo tiene Face ID activado (solo para elegir botones).
- Si el dispositivo tiene Face ID activado, el login lo pide **automáticamente** al aparecer (al abrir la app,
  al volver de segundo plano, al vencer la sesión), como las apps de bancos. No después de tocar "Salir".
  Safari lo permite sin toque desde iOS 17.4 (con límite interno); si falla o se cancela, queda el botón.
- iOS siempre muestra el cartel "¿Iniciar sesión con tu llave de acceso…?" antes de Face ID: una web no puede
  saltearlo. Face ID directo (como Naranja X) solo con app nativa (ej.: Capacitor + LocalAuthentication; requiere
  Apple Developer y compilar en Mac). Decisión 2026-12-14: dejarlo así; evaluar app nativa más adelante.
- Al bloquear, primero se muestra la pantalla de carga, se espera el logout y recién después el login,
  para que el logout no pise la sesión nueva creada con Face ID.

## Paso 4 (terminado el 2026-12-14)
Publicado en Vercel + Neon. Verificado: API y base desde gru1, PWA (manifest, service worker, íconos),
cookie con `Secure`.

## Estructura del repositorio
```
VSTWallet/
├── backend/    → FastAPI (app/models, app/schemas, app/routers, main.py, alembic/)
├── frontend/   → React + Vite + TS + PWA
└── vercel.json
```

## Reglas técnicas
- La plata se guarda como `NUMERIC`/`Decimal`, nunca como float.
- Cada cuenta tiene su moneda: ARS o USD.
- Fechas en la zona horaria `America/Buenos_Aires`.
- Todas las consultas filtran por el usuario logueado.
- Configuración (cadena de conexión, clave secreta del JWT) en variables de entorno (`.env`), nunca en el código.
- Si cambia `frontend/package.json`, correr `npm install` y commitear también `package-lock.json`:
  Vercel instala con `npm ci` y el deploy falla si no coinciden (pasó en el paso 5).
- Antes de un push que necesite tablas nuevas: `alembic -x target=neon upgrade head`.

## Decisiones de diseño
- **IDs:** UUID en lugar de enteros (confirmado; permite crear registros sin conexión desde el celular).
- **Sin dinero real:** la app solo registra números para saber cuánta plata hay. Nada se transfiere ni se cobra de verdad.
- **Saldo de cada cuenta:** saldo inicial + movimientos (calculado), más un "ajustar saldo" que genera un
  movimiento de ajuste por la diferencia con el valor real que carga el usuario.
- **Transferencias entre cuentas propias:** son solo registros. Guardan monto de salida y monto de entrada
  (pueden ser monedas distintas); el tipo de cambio queda implícito.
- **Resumen mensual:** totales separados por moneda (ARS y USD) hasta tener cotización automática.
- **Movimientos con `origen` (manual, ajuste, importado, Mercado Pago) e `id_externo`:** para evitar duplicados al importar.
- **Raíz del repo:** `VSTWallet/`.
- **Nombre del proyecto: VSTWallet en todos lados** (app, GitHub, Vercel, base local `vstwallet`, cookies `vst_*`,
  claves `vst.*`). "VTMWallet"/"vtm" fue un error de tipeo: no volver a usarlo.
  La carpeta en la PC del autor sigue siendo `VTMWallet/`: decidió dejarla así (2026-12-15), no insistir.

### Modelo de datos v1 (confirmado)
- Tablas y columnas en español; código (clases, atributos) en inglés.
- `usuarios`: email único (en minúsculas), nombre, DNI opcional y único (7-8 dígitos, texto), password_hash.
- `cuentas` y `categorias` se **archivan** en lugar de borrarse si tienen movimientos.
- Categorías por defecto: se copian a cada usuario al registrarse.
  Gastos: Supermercado, Comida afuera, Transporte, Servicios, Alquiler, Salud, Educación, Ropa,
  Entretenimiento, Suscripciones, Regalos, Otros. Ingresos: Sueldo, Freelance, Ventas, Intereses, Regalos, Otros.
- `movimientos`: transferencia en una sola fila (cuenta/monto de origen y de destino). Montos positivos salvo
  en ajustes, que llevan signo. Los ajustes no cuentan como ingreso ni gasto en el resumen mensual.
  Las reglas por tipo las valida un CHECK en la base.
- Plata en `NUMERIC(14,2)`. Inversiones (más decimales) irán en tablas propias.
- Tarjeta de crédito en v1: una cuenta más, con saldo normalmente negativo (lo que se debe).
- Enums guardados como texto + CHECK (no ENUM nativo de Postgres).

### Autenticación (paso 3)
- Contraseñas con Argon2 (`pwdlib`), JWT con `PyJWT` en cookie httpOnly.
- Contraseña: mínimo 8 caracteres, al menos una mayúscula y un símbolo (validar en backend y frontend).
- Login con error genérico: "Email o contraseña incorrectos".
- Sin verificación de email ni recuperación de contraseña por ahora (más adelante).
- El usuario debe identificarse siempre al abrir la app (es información sensible) y quiere **Face ID**.
- Sesión: JWT de 15 minutos que se renueva con cada request (vence tras 15 min sin uso). Cookie de sesión
  (sin Max-Age), httpOnly, `SameSite=Lax`, `Secure` en producción.
- Bloqueo en el frontend: al abrir la app y al volver tras más de 1 minuto en segundo plano, pide identificarse.
- Face ID con passkeys (WebAuthn): se implementa después de publicar en Vercel (requiere HTTPS y dominio fijo).
  En la PC se puede probar con Windows Hello sobre localhost.
- Dominio: el gratuito de Vercel (`*.vercel.app`). Cambiarlo después invalida las passkeys.
- Rutas en español: `/api/auth/registro`, `/login`, `/logout`, `/yo`.

## Orden de los próximos pasos
3. Registro y login con contraseña + bloqueo de la app (3a backend, 3b frontend)
4. Publicar en Vercel + Neon
5. Face ID con passkeys
6. Resto de la v1:
   - 6a navegación + cuentas (publicado el 2026-12-15)
   - 6b movimientos (alta, edición, borrado, lista, ajustar saldo) + botón flotante "+" (publicado, probado en el iPhone)
   - 6c categorías (ver, crear, renombrar, archivar, borrar) en Ajustes → Categorías (publicado)
   - 6d resumen mensual en Inicio (publicado). Con esto se completa la versión 1.
7. Cotización del dólar:
   - 7a oficial, blue y MEP en Inicio (publicado)
   - 7b total estimado en una sola moneda (pesos o dólares) en Inicio + conversor en `/conversor` (publicado)
8. Inversiones (acciones, CEDEARs, bonos y cripto):
   - 8a registrar compras y ventas, pestaña Inversiones (publicado)
   - 8b precios actuales, valor de la cartera, ganancia o pérdida en plata y en % (publicado)
   - 8c sumar las inversiones al total de Inicio (publicado)
9. Calculadora de compra de inversiones en `/inversiones/calculadora`, sin IA (código terminado el 2026-12-16)

### Decisiones de los pasos 7 y 8 (confirmadas por el usuario el 2026-12-15)
- El total en una sola moneda se calcula con el dólar **MEP** (la idea es que se pueda cambiar en Ajustes).
- Conversión: los dólares que se tienen se valúan al precio de compra (lo que pagan por ellos) y los que se deben,
  al de venta. Con los pesos, al revés. Por eso el total en pesos y en dólares no coinciden por una única cotización.
- El total se calcula en el frontend (`TotalCard.tsx`): cuentas no archivadas + valor actual de las inversiones. Si los
  precios fallan o falta alguno, se muestra igual con un aviso. La moneda elegida se recuerda en
  `localStorage` (`vst.totalCurrency`). Elegir otro dólar en Ajustes todavía no está hecho.
- Comprar una inversión **descuenta de la cuenta** con la que se paga, sin contar como gasto. Lo que ya se tenía de
  antes se carga sin descontar.
- Cotización del dólar: DolarApi (gratis, sin clave; hay que citar la fuente). La consulta el backend, como mucho una
  vez por hora, y guarda la última en `cotizaciones_dolar` (compartida por todos). Si falla, se muestra la última
  conocida con aviso, y no se reintenta por 5 minutos.
- **Ganancia en dólares** con precio promedio ponderado (`services/positions.py`), comisiones incluidas. Las operaciones
  en pesos se pasan a dólares al MEP venta de su fecha, que se guarda en la operación. MEP histórico: ArgentinaDatos
  (desde el 29/10/2018; para compras en pesos anteriores, cargarlas como tenencia previa en dólares).
- Tabla `operaciones_inversion`: cantidad y precio `NUMERIC(20,8)`. Los bonos cotizan cada 100 nominales. No se editan:
  se borran y se cargan de nuevo. Nunca se puede haber vendido más de lo que se tenía en esa fecha.
- Cada operación con cuenta genera un movimiento de tipo `inversion` (con signo, como los ajustes); no cuenta en el
  resumen y se borra solo desde Inversiones.
- Tabla `activos`: catálogo compartido, renovado una vez por día. data912 lista también las versiones en dólares de cada
  papel (AAPLD, AAPLC): se filtran por letra final y precio en `services/data912.py`. Cripto: lista fija en
  `services/cryptos.py`.
- Alembic no detecta cambios en los CHECK: si se agrega un valor a un enum, escribir esa parte de la migración a mano
  (ver la migración `inversiones`).
- Precios (probados el 2026-12-15, sin clave): data912 para acciones, CEDEARs y bonos (proyecto personal, sin
  garantías: aislarlo para poder reemplazarlo); CoinGecko para cripto (citar la fuente; sin clave, límite bajo
  compartido por IP). `COINGECKO_API_KEY` es opcional: clave gratuita del plan Demo.
- Los precios se guardan en `activos` (`precio`, `precio_en`), compartidos por todos. Cripto en dólares, el resto en pesos.
  Se renuevan al abrir Inicio o Inversiones si tienen más de 15 minutos, solo de los tipos que el usuario tiene
  (`services/assets.py`). Si la fuente falla queda el último precio (con aviso después de 1 hora) y no se reintenta por
  5 minutos.
- Valor actual (`services/valuation.py`): pesos → dólares al MEP **venta**, igual que el costo, para que la ganancia dé
  cero si nada se movió; dólares → pesos al MEP compra. Sin comisiones de venta.
- Calculadora: cuántas unidades alcanzan con un monto y cuánto sobra. No guarda nada. La cuenta se hace en el frontend
  (`src/utils/purchase.ts`); el precio sale de `GET /api/inversiones/activos/{id}/precio`. Acciones, CEDEARs y bonos de a
  una unidad entera; cripto en fracciones. Si la moneda no coincide: dólares → pesos al MEP compra, pesos → dólares al
  MEP venta. La comisión es un porcentaje opcional.
- Los activos sin precio se muestran como "Sin precio" y no se cuentan en los totales de la cartera.

### Diseño visual "Obsidian & Gold" (2026-12-16)
- Pedido por el usuario a partir de un diseño de Google Stitch (pantallas de ingreso e inicio + sistema de diseño). El
  original está en la PC, fuera del repo: `../diseno/`. Las demás pantallas siguen el mismo sistema.
- Colores en variables CSS al principio de `src/index.css`. Dorado = acciones, pestaña activa y saldos; verde = ganancias e
  ingresos; rojo claro = deudas, pérdidas y errores. El diseño no traía verde: se agregó para no confundir.
- Tipografías Manrope (títulos y montos) y Lato (resto), incluidas con `@fontsource`. Íconos de Material Symbols como
  SVG en `src/components/Icon.tsx`. No se pide nada a servidores de Google.
- Logo: `src/assets/logo.webp` (en la app), `public/icons/` (pantalla de inicio) y `public/favicon.png` (solo la billetera).
- Los campos usan letra de 16px aunque el diseño pida 14: con menos, Safari hace zoom al tocarlos.

### Decisiones del paso 6
- React Router (`react-router` 8, requiere Node 22.22+). Barra de pestañas: Inicio / Movimientos / Cuentas / Ajustes.
- Al bloquearse la app se conserva la URL; al tocar "Salir" se vuelve a Inicio.
- La plata viaja como texto con 2 decimales; en el frontend se opera en centavos con BigInt (`src/utils/money.ts`).
- Formato `$ 1.234,56` / `US$ 1.234,56`, negativos en rojo. Signo con "Tengo / Debo" (el teclado del iPhone no tiene menos).
- Cuentas: los totales son por moneda y no incluyen archivadas. No se puede cambiar la moneda ni borrar si hay movimientos.
- Movimientos editables y borrables; fecha por defecto hoy (Argentina). No se aceptan fechas futuras (el saldo las sumaría antes de tiempo).
- Los ajustes se generan con `POST /api/cuentas/{id}/ajuste` (saldo real) y no se editan: se borran y se vuelve a ajustar.
- Transferencias en la misma moneda: entra lo mismo que sale. Entre monedas distintas, el monto que entra es obligatorio.
- La lista se pide por mes (`GET /api/movimientos?mes=AAAA-MM&cuenta_id=`); el mes y el filtro viven en la URL.
- Cuentas y categorías archivadas no se pueden usar en movimientos nuevos, pero sí se conservan al editar uno que ya las tenía.
- Categorías: el tipo (gasto/ingreso) no se puede cambiar. Con movimientos se archivan; sin movimientos se pueden borrar.
- Resumen: `GET /api/resumen?mes=AAAA-MM`, por moneda. No cuenta transferencias ni ajustes. Los saldos que se
  muestran debajo son los actuales, no los del mes elegido.
- Gráfico por categoría: barras horizontales en CSS, sin librería. Un solo color (`--chart`, dorado), porque el verde
  y el rojo ya significan ingreso y deuda.

## Versión 1 (alcance acordado)
1. Registro y login.
2. Cuentas: efectivo, banco, Mercado Pago, tarjeta. Cada una en ARS o USD.
3. Movimientos: gasto, ingreso y transferencia entre cuentas propias.
4. Categorías: algunas por defecto, más las que cree el usuario.
5. Resumen mensual: total de ingresos y gastos, saldo por cuenta y gráfico de gastos por categoría.

## Próximas versiones (no hacer todavía, pero que el diseño no las impida)
**Finanzas personales**
- Presupuesto mensual por categoría
- Compras en cuotas con tarjeta
- Importar resúmenes de banco y tarjeta (PDF/Excel/CSV) y movimientos de Mercado Pago
- Carga sin conexión con sincronización posterior

**Mercado e información**
- Cotización del dólar automática (oficial, blue, MEP)
- Mercado: cripto, acciones, CEDEARs, con variación diaria; más adelante inflación y tasas

**Inversiones**
- Cartera: activo, cantidad, precio de compra → valor actual, ganancia o pérdida en % y en dinero

**Calculadoras**
- Simulador de inversiones (pedido el 2026-12-15): con la plata que hay en las cuentas, simular compras (ej.: cuántos
  CEDEARs alcanzan): hecho en el paso 9. Proyectar resultados con IA: diseño [PENDIENTE]
- Conversor de monedas con cotización en vivo
- Interés compuesto y plazo fijo
- Cuotas vs. contado, considerando la inflación
- "Según compras": cuántos meses de ahorro para comprar algo, cuánto se gastó en X

**Lista de deseos**
- Producto, precio, prioridad y link; cuánto falta y su precio en ARS/USD

**Dashboard**
- Gasto del mes vs. presupuesto, valor de inversiones, cotizaciones clave y próxima compra deseada

## Primer paso (terminado el 2026-12-12)
Esqueleto funcionando en local:
1. Backend FastAPI con endpoint `/api/health`, conectado al Postgres local, con Alembic configurado.
2. Frontend React + Vite + TS que llame a ese endpoint y muestre el resultado.
3. PWA básica (manifest e íconos de ejemplo) para probar "Agregar a pantalla de inicio".
4. Instrucciones para levantar ambos en VS Code.

## Paso 2 (terminado el 2026-12-12)
Modelo de datos de la versión 1 y migración inicial aplicada.

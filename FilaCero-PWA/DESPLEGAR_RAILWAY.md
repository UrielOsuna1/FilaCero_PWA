# FilaCero PWA — despliegue en Railway

Esta carpeta contiene el frontend PWA y el adaptador Node.js. **No necesita otra base de datos**:

```
Navegador / PWA (HTTPS)
    ↓ /api/*, mismo dominio (cookie HttpOnly)
Servicio Railway de PWA (Node.js, Dockerfile)
    ↓ HTTPS con API_BASE_URL
https://filacero-api-production.up.railway.app (API .NET)
    ↓
PostgreSQL existente de la API
```

## 1. Preparar el repositorio

- Sube los archivos de **esta carpeta** a GitHub. Mantén juntos `Dockerfile`, `package.json`, `server/`, `web/` y `package-lock.json`.
- No subas `.env` ni archivos con claves: está excluido con `.gitignore` y `.dockerignore`.
- Si subes la carpeta `FilaCero-PWA` dentro de un repositorio superior, en Railway configura la **Root Directory** como `/FilaCero-PWA`. Si los archivos están directamente en la raíz del repositorio, deja Root Directory en `/`.

## 2. Crear el servicio de la PWA (independiente de la API)

1. Abre Railway → **New Project** o añade **New Service** al proyecto existente → **GitHub Repo**.
2. Selecciona el repositorio y rama que contienen esta carpeta. Railway construirá la PWA con el `Dockerfile` y Node 22.
3. En **Variables** del servicio de la PWA agrega:

   | Variable | Valor |
   |---|---|
   | `API_BASE_URL` | `https://filacero-api-production.up.railway.app` |
   | `NODE_ENV` | `production` |
   | `GOOGLE_PLACES_API_KEY` | Clave de servidor de Google Cloud con Places API (New) habilitada y facturación activa |

   No agregues `/api` al final de `API_BASE_URL`; los endpoints se agregan automáticamente. La PWA ya usa esa API por defecto en producción, pero configurar la variable en Railway facilita cambiarla luego.

4. No fijes `PORT`: Railway lo inyecta automáticamente y el servidor lo utiliza. El servidor escucha en `0.0.0.0`. Si configuras `HOST` manualmente, usa `0.0.0.0`.
5. En **Settings → Deploy → Healthcheck Path**, puedes indicar `/healthz` para comprobar que el servicio Node arrancó. Opcional pero recomendado.
6. En **Settings → Networking → Public Networking → Generate Domain**, genera un dominio HTTPS **para la PWA** (distinto del dominio de la API).
7. Ejecuta **Deploy**. Abre el dominio que generó Railway; no abras `web/index.html` directamente.

## 3. Verificar conexión

Prueba estas direcciones desde el dominio de la **PWA** (sustituye `TU-PWA.up.railway.app`):

- `https://TU-PWA.up.railway.app/` → carga la interfaz FilaCero.
- `https://TU-PWA.up.railway.app/healthz` → `{"ok":true,"service":"filacero-pwa"}`: Node está activo.
- `https://TU-PWA.up.railway.app/api/health` → comprueba la API y la base de datos .NET (`"storage":"postgresql"`, `"database":"FilaCeroDB"`).
- `https://TU-PWA.up.railway.app/api/branches` → debe obtener sucursales de la API real.

Si `/healthz` funciona pero `/api/health` falla, la PWA sí está desplegada y el problema es la URL, accesibilidad, endpoints o base de datos de la **API .NET**. Revisa los logs del servicio PWA y los de la API.

## 4. Funcionalidad existente

Registro, login, sucursales, horarios, citas, cancelar, triaje, administración y consulta de folio/QR utilizan los adaptadores existentes en `server/index.mjs` y `server/api-client.mjs`. El navegador no accede directamente a otro dominio, así que **no hace falta cambiar CORS de la API por el dominio de la PWA**. El servidor Node consulta la API .NET, que ya consulta PostgreSQL. La sesión se mantiene en una cookie segura `HttpOnly` sobre HTTPS.

**Importante**: El ZIP quedó preparado y configurado, pero no se ha publicado automáticamente desde esta conversación en tu cuenta de Railway. También es necesario que la API esté operativa y que su esquema de PostgreSQL contenga sucursales/horarios para que aparezcan citas disponibles.

## 5. Uso local

Puedes ejecutar `npm.cmd start` (Windows PowerShell) desde esta carpeta. El `.env` incluido enlaza la PWA local con la misma API HTTPS de Railway. Visita `http://localhost:3000`. Si tu API local usa otro puerto, cambia `API_BASE_URL` en el `.env` local.

## 6. Pruebas antes de subir

```bash
npm run check
npm test
```

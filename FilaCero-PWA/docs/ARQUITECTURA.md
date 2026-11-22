# Arquitectura actual — FilaCero

`Navegador / PWA (web/app.js)` → `Node.js (server/index.mjs :3000)` →
`adaptador (server/api-client.mjs)` → `FilaCero.Api ASP.NET Core (:5138)` →
`PostgreSQL FilaCeroDB`.

El frontend conserva sus rutas internas y la API local `/api/...`. Node expone esos
endpoints de compatibilidad, transforma las solicitudes/respuestas a las rutas actuales
de .NET y entrega un JWT en una cookie HttpOnly. No conserva usuarios ni citas en RAM.

Las autorizaciones y las escrituras a BD se realizan en .NET. Para los endpoints
protegidos, Node consulta `/api/auth/yo` y adjunta `Authorization: Bearer JWT`.
La PWA registra el triaje, pero no emite diagnósticos. El administrador solo lee.

Se conservan los módulos antiguos de memoria en `server/accounts.mjs`,
`server/appointments.mjs`, `server/triage.mjs`, para compatibilidad con las pruebas
académicas existentes; **no forman parte del flujo de almacenamiento actual**.

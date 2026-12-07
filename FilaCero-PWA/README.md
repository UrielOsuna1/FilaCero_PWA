# FilaCero — PWA conectada con la API .NET y PostgreSQL

> **Despliegue Railway:** consulta [DESPLEGAR_RAILWAY.md](DESPLEGAR_RAILWAY.md). El proyecto incluye Dockerfile, healthcheck y la URL de la API pública de FilaCero para producción.

Esta es **la misma estructura de carpetas y la misma interfaz de la PWA**, pero ahora registro,
login, sucursales, horarios, citas, cancelación, triaje y panel de administración se conectan
con `FilaCero-Api/FilaCero.Api` y con **FilaCeroDB en PostgreSQL**.

## Ejecución local en Windows

1. **Solo si quieres ejecutar la API .NET localmente**, configúrala e iníciala desde Visual Studio con el perfil **http**, o desde una terminal en `FilaCero.Api` ejecuta:
   ```powershell
   dotnet run --launch-profile http
   ```
2. Si usas la API local, comprueba `http://localhost:5138/api/salud/bd`.
   Si usas Railway, comprueba `https://filacero-api-production.up.railway.app/api/salud/bd`. Debe responder con la base de datos configurada; si falla, revisa la API .NET.
3. Abre la carpeta **FilaCero-PWA**. El `.env` viene apuntando a
   `https://filacero-api-production.up.railway.app`, por lo que **no necesitas iniciar la API local** si la API pública está operativa. Para usar tu API local, cambia `API_BASE_URL` a `http://localhost:5138`.
4. Haz doble clic en `INICIAR_WINDOWS.bat` o abre PowerShell en esta carpeta y ejecuta:
   ```powershell
   node server/index.mjs
   ```
   También puedes usar `npm.cmd start` si PowerShell bloquea `npm.ps1`.
5. Ingresa a `http://localhost:3000`. No abras `web/index.html` como archivo local.

**Solo debes mantener encendido el servidor Node local si usas la API ya publicada**. El navegador se conecta a Node.js en `localhost:3000`, el servidor Node.js se comunica con la API .NET indicada en `API_BASE_URL`, y .NET se conecta a PostgreSQL. El token JWT llega al navegador solo como cookie HttpOnly;
no se guarda en localStorage. No se usa CORS para el frontend porque la PWA pide a su
servidor del mismo origen.

## Qué se guarda en PostgreSQL

| Acción PWA | Endpoint de la API .NET | Tabla(s) |
|---|---|---|
| Crear cuenta | `POST /api/auth/registro` | `usuarios`, `roles` |
| Iniciar sesión | `POST /api/auth/login` | `usuarios`, `roles` |
| Ver sucursales | `GET /api/sucursales` | `sucursales` |
| Ver espacios disponibles | `GET /api/sucursales/{id}/disponibilidad` | `horarios_sucursal`, `citas` |
| Crear cita | `POST /api/citas` | `citas` |
| Consultar mis citas | `GET /api/citas/mias` | `citas`, `triajes` |
| Cancelar cita | `PATCH /api/citas/{id}/cancelar` | `citas` |
| Completar/actualizar triaje | `PUT /api/citas/{id}/triaje` | `triajes` |
| Panel administrativo | `GET /api/admin/citas`, `GET /api/admin/citas/{id}` | `citas`, `usuarios`, `triajes` |
| Clínicas cercanas (opcional) | `GET /api/places/nearby` de la PWA | Google Places API (New) |

Para activar el listado de clínicas dentro de la PWA, configura `GOOGLE_PLACES_API_KEY`
en el `.env` local o en las variables del servicio de la PWA en Railway. Usa una clave de
servidor restringida a Places API (New), con facturación activa en Google Cloud.

El panel administrador es **solo lectura**. Para crear un administrador, primero registra
una cuenta de usuario y cambia su rol desde pgAdmin, tal como indica el README de la API.
No hay contraseña admin predeterminada. El triaje almacena respuestas, pero **no emite
una clasificación médica automática**. La PWA muestra las citas como **En proceso**
desde la hora agendada y como **Finalizada** 30 minutos después, según la hora de
Sonora. El servidor de la PWA calcula estos estados al consultar las citas.

**Importante:** La lista de sucursales proviene de la BD. Si está vacía, debes crear
sucursales y horarios en PostgreSQL; para pruebas puedes ejecutar el archivo existente
`FilaCero-Api/bd/03_sucursales_ejemplo.sql` desde pgAdmin (no es un establecimiento real).

## Comprobación rápida

En `FilaCero` ejecuta:
```powershell
npm.cmd run check
npm.cmd test
```
Las pruebas de integración simulan las respuestas de .NET para comprobar la compatibilidad
de la PWA. Las pruebas unitarias originales de almacenamiento en memoria se conservaron,
pero esos módulos ya no se usan para guardar datos en la PWA. **Todavía debes probar con
tu API .NET y tu PostgreSQL reales en tu equipo**.

Tras crear una cita, comprueba en pgAdmin:
```sql
SELECT id, usuario_id, sucursal_id, fecha, hora, estado_registro FROM citas ORDER BY creada_en DESC;
SELECT * FROM triajes;
```
No utilices datos personales de pacientes reales ni publiques esta solución como sistema
clínico sin auditoría, protección de información y validación institucional.


## Consultar número de folio y QR (pacientes)

Se añadió la opción **Consultar folio** en el menú de pacientes. En **Mis citas**,
cada cita tiene un botón **Consultar folio y QR** que abre la pantalla `#/folio/<id>`.
La pantalla permite buscar cualquiera de los folios asociados a la sesión actual,
mostrar el folio en grande, el QR generado localmente y los datos de la cita.

El QR contiene únicamente el **número de folio**; no es un enlace público ni
un mecanismo de verificación de identidad. Para verificar citas, consulta los
registros desde una cuenta autenticada y autorizada en la API.

Archivos involucrados: `web/app.js`, `web/folio.js` (nuevo), `web/style.css`,
`web/sw.js` (caché PWA `v7`) y `web/qr.js` (sin cambios).
No se requieren modificaciones de tablas, endpoints de .NET ni permisos del administrador.

Después de actualizar, recarga la PWA con Ctrl+Shift+R.

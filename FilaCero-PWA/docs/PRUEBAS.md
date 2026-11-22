# Pruebas

- `npm run check` verifica sintaxis del servidor, adaptador y PWA.
- `npm test` incluye la prueba de integración del adaptador Node con un servidor
  que **simula** las respuestas de la API .NET.
- Las demás pruebas se conservaron y cubren los módulos anteriores (en memoria);
  no validan los datos de PostgreSQL.
- Para validar la conexión real, inicia .NET y PostgreSQL, consulta
  `/api/salud/bd` y prueba registro, citas y triaje desde la PWA.
- En pgAdmin verifica las nuevas filas en `usuarios`, `citas` y `triajes`.
- Valida que usuario no pueda acceder a `/api/admin/citas`, y que admin no pueda
  reservar, cancelar ni editar desde el navegador.

# Privacidad, seguridad y límites actuales

El JWT se recibe desde la API y la PWA solo lo conserva en una cookie HttpOnly,
SameSite=Strict. La firma y caducidad se validan en .NET. En producción debe usarse
HTTPS tanto para la PWA como para la API, y la cookie lleva Secure con NODE_ENV=production.

Usuarios, citas y triajes se guardan en `FilaCeroDB`, NO en la memoria del servidor Node.
No existen cuentas administrativas predeterminadas; un administrador autorizado
promueve roles mediante la BD. Google Places es opcional y usa la configuración .NET.

No introduzcas información sanitaria real ni publiques la aplicación como servicio
médico sin controles institucionales, auditoría, consentimiento, cifrado, seguridad,
retención de datos y revisión clínica. El triaje guarda respuestas; no clasifica
urgencias automáticamente. El personal administrativo es solo de consulta.

# Notas actuales · Estudio Trilogía 0.2

Se amplió la versión inicial de cliente con administración de los tres estudios. Una persona responsable por estudio: Verónica Andrade (Marcel), Angie Buendía (Gini), Andrea Buendía (Azura). No hay empleados adicionales ni más de una cita simultánea por estudio.

Estado detallado: [ALCANCE-Y-ESTADO.md](ALCANCE-Y-ESTADO.md).
Activación del servidor y límites reales: [ACTIVACION-SUPABASE.md](ACTIVACION-SUPABASE.md).
Inicio, pruebas y compilación: [README.md](README.md).

- Se conserva el estilo rosado, fuentes y recursos originales de Figma. Las pantallas administrativas completan el boceto con el mismo lenguaje visual.
- El panel permite servicios, duración/precio, fotos, galería, portadas, horarios, feriados, agenda compartida, solicitudes, aceptación/rechazo, reprogramación, cancelación, cobros, CSV y avisos.
- Cada responsable solo edita su área; puede solicitar una cita para otra. La solicitud ocupa el horario hasta resolverse. Solo la destinataria puede resolverla. Cada estudio mantiene sus ingresos privados.
- Incluidos código de Supabase Auth/Storage/Realtime, migraciones SQL, políticas RLS, bloqueo transaccional y restricción de exclusión, auditoría, asignación de responsables y recordatorios programados.
- No se ha creado ni conectado un proyecto Supabase: la app/APK siguen siendo demostraciones locales. No se ha verificado SMTP, Realtime ni dispositivos físicos contra un servidor real.
- Los servicios y duraciones iniciales son de referencia; las responsables deben confirmar los valores. Los precios empiezan sin importe comercial confirmado. «Gini» sigue la aclaración del usuario; confirmar la grafía antes de publicar.
- Node 26.13.1. Se mantiene TypeScript 6 compatible con las herramientas de lint; moduleResolution Bundler resuelve el error inicial de tsconfig. Se agregó el cliente Supabase y el plugin nativo de notificaciones.
- APK Android 0.2.1 preparada para actualización sobre la demostración anterior. Respaldo Android deshabilitado y tráfico HTTP sin cifrar deshabilitado. La seguridad real depende también de activar el servidor y probar los equipos.
- Validación automatizada: 19 pruebas de dominio/estado, 26 comprobaciones PostgreSQL y 5 recorridos de navegador. Pantallas administrativas revisadas a 320 y 393 px. Dependencias de producción: 0 vulnerabilidades conocidas en npm audit; quedan avisos moderados en herramientas de desarrollo que no se resolvieron con cambios incompatibles forzados.
- No existe integración de WhatsApp Business ni push remoto FCM/APNs. El contacto abre WhatsApp con texto sugerido; los recordatorios nativos se programan en el teléfono con permiso. Ver los límites de app cerrada en la guía de activación.

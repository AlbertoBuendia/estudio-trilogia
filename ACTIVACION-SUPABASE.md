# Activación de Supabase y alcance de la versión 0.2

La aplicación funciona hoy como demostración local. No existe todavía un proyecto Supabase del usuario. El código de conexión, las migraciones y las políticas están preparados y probados en PostgreSQL embebido; no se han desplegado ni probado contra un proyecto Supabase real.

## Activación

1. Crear un proyecto Supabase. Conservar las claves privadas exclusivamente en el servidor/gestor del proyecto.
2. Ejecutar, por orden, `supabase/migrations/202611140001_initial.sql`, `supabase/migrations/202611140002_reminders.sql`, `supabase/migrations/202611140003_checkout.sql` y `supabase/seed.sql` en el editor SQL del proyecto nuevo. La migración inicial no es idempotente: no ejecutarla repetidamente sobre el mismo esquema.
3. Configurar en Authentication la URL HTTPS pública de la aplicación web y los redirects `/acceso` y `/recuperar`. Mantener confirmación de correo, configurar SMTP de producción y los límites de autenticación. Comprobar confirmación, recuperación y expiración de sesión con correos reales antes de entregar a clientes.
4. Copiar `.env.example` a `.env.local` y completar `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` y `VITE_PUBLIC_APP_URL`. Usar la clave pública publishable/anon; NUNCA service_role ni secret. El archivo `.env.local` está excluido de Git. Reiniciar Vite y recompilar la APK para incluir esta configuración.
5. Registrar y confirmar las cuentas de las tres responsables. Reemplazar los correos en `supabase/assign-admins.sql`, ejecutar como operador y verificar que devuelve las tres asignaciones correctas. No se crean administradoras desde el registro ni se confía en roles enviados por el cliente. Una única responsable por estudio.
6. El bucket público `studio-images` se crea en la migración. Solo la responsable puede subir o borrar objetos bajo la carpeta de su estudio. Los nombres son aleatorios; se recodifican las fotos a JPEG y se limita su tamaño. Las imágenes públicas no deben contener documentos privados. Quitar una foto del catálogo deja de mostrarla; los objetos subidos que ya no se utilizan requieren limpieza del bucket (no se borra automáticamente una imagen que pueda estar referenciada).
7. Habilitar `pg_cron` y ejecutar una vez `supabase/enable-reminders.sql`. Genera recordatorios internos cada 15 minutos, para citas de las próximas 24 horas, sin duplicarlos. No envía WhatsApp ni push remoto.
8. Verificar Realtime con dos cuentas y dispositivos: alta de cita, conflicto de horario, aceptación/rechazo, reprogramación y cancelación. La ocupación compartida no expone nombres ni teléfonos a otros clientes.
9. Confirmar con cada responsable horarios, servicios, duraciones, precios y número de WhatsApp. El catálogo original usa duraciones de referencia y no contiene precios comerciales confirmados.
10. Hacer respaldo y una prueba piloto con las responsables antes de habilitar reservas reales. Las pruebas locales no sustituyen la validación multiusuario y nativa en los equipos del negocio.

## Permisos y reglas

- Cliente: registro, acceso, recuperación por correo, perfil propio, servicios/galería, creación y consulta de citas propias y cancelación. No puede gestionar el catálogo ni asignarse roles.
- Administradora: consulta las agendas de las tres áreas; solo modifica citas, catálogo, fotos y horarios de su propio estudio. Los ingresos son privados por estudio.
- Cita registrada para otro estudio: pendiente, bloquea el horario y notifica a la destinataria. Solo esta acepta o rechaza. La remitente recibe la respuesta. No se envían mensajes de WhatsApp automáticamente.
- Una cita a la vez por estudio. Se usan intervalos de inicio incluido y final excluido: una cita puede empezar justo cuando termina la anterior. La duración y el precio se toman del catálogo del servidor y se guardan como histórico en la cita.
- Reservas y cambios de horario se serializan por estudio con bloqueos de transacción. Una restricción de exclusión PostgreSQL impide solapamientos incluso al competir varias solicitudes.
- Semanas con varios intervalos y excepciones por fecha. Una excepción vacía significa cerrado. Se impide cerrar un horario que tenga citas futuras vigentes.
- Eliminar un servicio no elimina su historial. Rechazar/cancelar libera el intervalo. Los cobros se registran únicamente después de marcar la cita atendida; una cita no puede cobrarse dos veces. Exportación mensual CSV; no es facturación electrónica ni contabilidad tributaria.
- Las escrituras pasan por funciones del servidor; RLS y privilegios impiden escrituras directas. Se registra quién ejecutó cada operación. Los datos de demostración no se migran automáticamente a producción.

## Notificaciones y uso móvil

- Avisos internos en la app; con Supabase conectado se actualizan por Realtime mientras la aplicación mantiene conexión.
- Recordatorios nativos: en Avisos, activar el permiso del dispositivo. Se programan hasta las próximas 60 citas confirmadas una hora antes; no se programa retroactivamente un aviso cuya hora ya pasó. Al cambiar datos/sesión se recalculan los avisos en el dispositivo. La puntualidad depende del sistema operativo y su ahorro de batería.
- Si una cita cambia cuando la app está cerrada, el recordatorio local solo se actualizará al volver a abrir y sincronizar. Para actualización remota con la app cerrada queda pendiente FCM/APNs y un proveedor servidor.
- Web: descarga un evento `.ics` con alarma de una hora; hay que importarlo al calendario. No se afirma que el navegador haya creado el evento automáticamente.
- WhatsApp: cada responsable configura su número internacional y el botón abre una conversación con texto sugerido. Enviar queda a cargo de la persona. WhatsApp Business automático no está conectado.
- Recuperación de cuentas en móvil: el correo abre la URL web pública configurada. Después de cambiar la contraseña se puede volver a iniciar sesión en la APK. La URL local de Capacitor no debe usarse en correos de producción.
- iOS requiere compilar y firmar en macOS/Xcode. Una APK solo corresponde a Android.

## Validación y límites

`npm run test:unit`: reglas de agenda y catálogo. `npm run test:backend`: migraciones reales en PGlite/PostgreSQL, roles autenticado/anónimo, RLS, almacenamiento, reservas, aceptación, rechazo, reprogramación, ingresos y recordatorios. Se simulan únicamente las tablas/procedimientos externos de Auth/Storage de Supabase, no sus servicios HTTP ni Realtime. PGlite tiene una sola conexión: se prueba el rechazo de solapamientos, no carga concurrente multiconexión.

`npm run test:e2e`: cliente completo y administradoras, persistencia, cambios de fotos/servicios/horarios e ingresos. `node scripts/visual-check.mjs`: capturas y revisión responsive.

Pendiente de entorno real: despliegue Supabase/SMTP, pruebas con dos teléfonos, recepción nativa de alarmas, push con app cerrada, recuperación desde correo real, firma de distribución Android y compilación iOS. Google/Facebook/Apple no forman parte de la propuesta y siguen sin conectarse. No se presenta la demostración local como seguridad de producción.

Referencias oficiales utilizadas: https://supabase.com/docs/guides/database/postgres/row-level-security · https://supabase.com/docs/guides/storage/security/access-control · https://supabase.com/docs/reference/javascript/auth-signinwithpassword · https://next.capacitorjs.com/docs/apis/local-notifications

Actualización 0.2.1: ejecutar la migración 003 si el esquema anterior ya está instalado. El cierre con cobro utiliza `complete_and_charge`, que revierte toda la operación si no se puede registrar el ingreso.

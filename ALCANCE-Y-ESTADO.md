# Cobertura de la propuesta de titulación

| Requisito de la propuesta y aclaraciones | Implementación 0.2.1 | Activación/validación pendiente |
|---|---|---|
| Clientes y administradoras | Registro, acceso, perfil, recuperación, pertenencia por estudio | Cuenta Supabase, SMTP y asignación de las tres responsables |
| Servicios e imágenes | Catálogo y galería Figma; administración de servicios, duración, precio, fotos y portadas | Confirmar catálogo comercial; Storage real |
| Citas del cliente | Calendario, horarios disponibles, reserva, consulta e historial, cancelación | Prueba multiusuario en teléfonos |
| Duraciones y bloqueos | Intervalo completo, una cita por estudio, liberación al cancelar/rechazar/mover | Prueba concurrente contra Supabase alojado |
| Agenda compartida | Las responsables ven las tres áreas; solo editan la suya | Asignar cuentas reales |
| Agendar para otra área | Solicitud pendiente, aceptación/rechazo por destinataria y aviso a remitente | Realtime alojado; WhatsApp automático no conectado |
| Horarios | Semana con varios intervalos, feriados, cierre total o parcial, protección de citas existentes | Confirmación de horarios por responsables |
| Notificaciones internas | Bandeja, leídas/no leídas y eventos al crear/cambiar citas | Servidor Realtime |
| Recordatorios | Alarmas locales nativas, descarga .ics, función y tarea programada de recordatorios internos | Permisos y recepción en teléfonos; activar cron |
| Contacto WhatsApp | Número administrable y apertura de conversación | Números oficiales; servicio Business solo si se requiere automatización |
| Ingresos por departamento | Atención y cobro juntos, importe real y medio de pago, cobro único, efectivo/transferencia/tarjeta, total mensual y CSV privado | Validación con las responsables; no incluye pasarela de pagos |
| Validación en negocio | Pruebas automáticas y visuales locales | Piloto real con responsables y clientes |

Decisiones: no hay empleados adicionales ni selector de trabajador; cada estudio atiende una sola cita simultánea. Las solicitudes para otra área bloquean el horario hasta resolución. Sin conexión Supabase, la demostración comparte datos únicamente dentro del mismo navegador; nunca se anuncian como reservas reales.


## Revisión de campos · 14 de noviembre de 2026

La propuesta define módulos y comportamientos; no contiene un listado exhaustivo de campos. Estos son los campos operativos implementados:

| Pantalla | Campos disponibles |
|---|---|
| Registro | Nombre, correo, teléfono, contraseña y mostrar/ocultar contraseña |
| Acceso y recuperación | Correo, contraseña; recuperación por correo y nueva contraseña con repetición |
| Perfil | Nombre y teléfono editables; correo de la cuenta visible |
| Reserva cliente | Estudio, servicio, fecha, hora disponible, nombre de la sesión, detalles opcionales; fin calculado automáticamente |
| Reserva administrativa | Área destinataria, servicio, fecha, hora, nombre y teléfono del cliente, nota |
| Servicios | Nombre, duración en minutos, precio de referencia, foto |
| Estudio | Descripción, frase, número WhatsApp, portadas y galería |
| Horarios | Día de semana, intervalos de apertura/cierre, fecha excepcional, cierre completo o parcial |
| Reprogramación | Nueva fecha y nueva hora, con comprobación de disponibilidad |
| Atención y cobro | Valor realmente cobrado en USD y medio (efectivo, transferencia o tarjeta); la fecha, cita y estudio se registran automáticamente |
| Ingresos | Mes del informe, total, cobros y exportación CSV; formulario adicional para citas antiguas atendidas sin cobro |
| Avisos | Estado leído/no leído, permiso de recordatorios nativos y exportación al calendario |

Al marcar atendida se solicita explícitamente el cobro; no se supone que el precio del catálogo sea lo recibido. Volver sin guardar conserva la cita confirmada. Confirmar guarda atención, ingreso y avisos como una sola operación, y rechaza duplicados. Si falla el guardado no se completa parcialmente la atención. La tarjeta muestra cliente, servicio y estado por separado.

No se puede declarar terminado todo el alcance en entorno real: faltan crear/conectar Supabase, activar correo y recordatorios del servidor, asignar cuentas reales, confirmar los datos comerciales y validar con las responsables y varios teléfonos. La APK no sustituye la compilación iOS. WhatsApp automático y acceso social no están exigidos por la propuesta; el requisito escrito es contacto por WhatsApp.

# Estudio Trilogía · versión 0.2

Aplicación Vue + Ionic + Capacitor para Marcel Peluquería, Gini Studio y Azura Estética. Incluye experiencia de cliente y panel de las tres responsables.

## Probar ahora

```powershell
npm ci
npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

Abrir http://127.0.0.1:5174. Cliente: «Explorar sin registrarme» o registrar una cuenta local con datos ficticios. Administradora: en la pantalla de acceso desplegar «Probar como administradora (demostración)» y elegir la responsable. No hay contraseñas maestras ni cuentas reales precargadas.

Sin variables Supabase, los datos se guardan en ese navegador. La demostración no ofrece seguridad multiusuario y no debe utilizarse con información real de clientes. Al conectar Supabase desaparecen los accesos simulados y las responsables se identifican mediante su cuenta asignada en servidor.

## Funciones

Calendario con bloqueo por duración, citas e historial; solicitudes para otra área con aceptación/rechazo; edición de servicios, precios, fotos y portadas; horarios semanales y excepciones; reprogramación y cancelación; citas atendidas y cobros por estudio; informe mensual CSV; avisos internos; recordatorios nativos y exportación de calendario; contacto WhatsApp configurable.

La cobertura exacta y sus pendientes están en [ALCANCE-Y-ESTADO.md](ALCANCE-Y-ESTADO.md). La activación de cuentas reales, base de datos, permisos, almacenamiento, correo y Realtime está en [ACTIVACION-SUPABASE.md](ACTIVACION-SUPABASE.md).

## Verificación

```powershell
npm run lint
npm run build
npm run test:unit
npm run test:backend
npm run test:e2e
node scripts/visual-check.mjs
```

El script de capturas espera la app en el puerto 5174. El test de PostgreSQL usa una instancia PGlite aislada en memoria, sin credenciales ni servicios externos.

## Android

```powershell
npm run build
npx cap sync android
$env:JAVA_HOME='C:/Program Files/Android/Android Studio/jbr'
$env:ANDROID_HOME='C:/Users/esteb/AppData/Local/Android/Sdk'
Set-Location android
.\gradlew.bat assembleDebug --no-daemon
```

APK de prueba entregada en `entregables/Estudio-Trilogia-demo.apk`. Versión 0.2.1, código Android 3. No es una firma de distribución de tienda. iOS requiere macOS/Xcode y volver a sincronizar los plugins en ese equipo.

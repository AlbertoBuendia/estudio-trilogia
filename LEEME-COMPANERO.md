# Abrir y editar Estudio Trilogía

Este paquete contiene el código fuente editable. La APK sirve para instalar y probar en Android; para modificar la aplicación hay que abrir esta carpeta en Visual Studio Code.

1. Descomprimir el ZIP completo en una carpeta propia. No abrir archivos directamente dentro del ZIP.
2. Instalar Node.js 26 LTS (el proyecto fue comprobado con 26.13.1) y Visual Studio Code. Git es necesario si van a colaborar mediante GitHub.
3. En VS Code: Archivo > Abrir carpeta > seleccionar `estudio-trilogia`, la carpeta que contiene `package.json`.
4. Abrir Terminal > Nueva terminal y ejecutar:

```powershell
npm ci
npm run dev
```

Abrir la dirección que muestre Vite. Para probar no hace falta instalar Android Studio ni crear Supabase. En Acceso pueden explorar como cliente o seleccionar una administradora de demostración. Las cuentas y citas de un navegador no se incluyen en el código ni se comparten automáticamente con otro equipo.

Si PowerShell bloquea `npm.ps1`, usar `npm.cmd ci` y `npm.cmd run dev`, o una terminal de Símbolo del sistema. No hace falta desactivar la protección de scripts.

## Qué incluye

`src`: pantallas, lógica, estilos y datos iniciales. `public/figma`: imágenes originales. `android` e `ios`: proyectos nativos. `supabase`: migraciones, permisos y catálogo inicial. `tests`: pruebas. `package-lock.json`: versiones reproducibles.

No incluye `node_modules`, APK, compilaciones, cachés, SDK de Android, claves ni datos personales guardados en el navegador. `npm ci` descarga las dependencias nuevamente; necesita Internet y espacio en disco. Las fotos originales sí están incluidas, por eso el ZIP sigue ocupando varios megabytes.

## Colaborar con GitHub

Crear un repositorio PRIVADO llamado `estudio-trilogia` y compartirlo mediante Settings > Collaborators > Add people. El compañero debe aceptar la invitación. No hace falta que el repositorio sea público.

Con el repositorio publicado, el compañero puede usar VS Code > Git: Clone, pegar la URL y abrir la carpeta descargada. Luego ejecutar `npm ci` y `npm run dev`.

Antes de empezar cambios:

```powershell
git switch main
git pull --ff-only
git switch -c mejora/nombre-del-cambio
```

Después de revisar y probar:

```powershell
git add .
git commit -m "Describe el cambio"
git push -u origin mejora/nombre-del-cambio
```

Crear un Pull Request en GitHub para revisar y combinar el cambio. Cada persona debe usar su propia cuenta. No subir `.env.local`, contraseñas ni claves secretas. Si cambian las dependencias, compartir también `package-lock.json`.

El ZIP es una fotografía de esta versión: los cambios que hagan en copias separadas no se sincronizan. Para trabajo continuo usar GitHub.

## Compilar Android

Instalar Android Studio, SDK y Java compatibles. Ejecutar `npm run build`, `npx cap sync android` y `npx cap open android`. Configurar el SDK local en el equipo del compañero; no copiar rutas de otro PC. Para iOS se requiere un Mac con Xcode.

Activación de cuentas reales y servidor: leer `ACTIVACION-SUPABASE.md`. Alcance y estado: `ALCANCE-Y-ESTADO.md`.

Referencia: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/inviting-collaborators-to-a-personal-repository

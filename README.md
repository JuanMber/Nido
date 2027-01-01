# Nido para Android

Panel doméstico en español con control directo y Home Assistant opcional, con interfaz integrada en el APK y actualizaciones desde GitHub Releases. Requiere Android 9 o posterior y un Android System WebView actualizado. Los aparatos y las habitaciones de la demo son ejemplos.

[Descargar Nido.apk](https://github.com/JuanMber/Nido/releases/latest/download/Nido.apk) · [Ver las versiones y sus sumas de comprobación](https://github.com/JuanMber/Nido/releases)

La huella SHA-256 del certificado de firma de esta distribución es `9618baa02ad19d59640b72cefe3ca602e98e3b53a18224eeb52eb12770765e08`. Puedes comprobarla con `apksigner verify --print-certs Nido.apk`. La suma del archivo cambia con cada versión.

## Instalar y conectar

1. Descarga **Nido.apk** de la versión estable del proyecto. Comprueba que procede de tu distribución de confianza. Ábrelo en Android y confirma la instalación. Si hace falta, Android te pedirá permiso para instalar desde el navegador o el gestor de archivos. Puedes retirar ese permiso después.
2. Enciende el aparato, conecta el teléfono a la misma red wifi y pulsa **Buscar en mi wifi**. Selecciona solo dispositivos que reconozcas. Si la detección falla, usa **Conectar por IP**. En redes de invitados el router puede aislar los equipos.
3. Si aparece **Nueva versión de Nido**, toca **Instalar actualización** o **Más tarde**. Si la pospones, el aviso se oculta durante esa sesión y puedes recuperarlo en la campana de **Notificaciones**. También puedes buscar versiones en **Ajustes → Actualizaciones → Buscar ahora**.
4. Si Android solicita permiso para instalar aplicaciones desde Nido, pulsa **Abrir ajustes**, concede el permiso y vuelve a Nido. Puede aparecer una segunda confirmación de Android.

## Control directo en Android

- **Samsung Smart TV**. Con la televisión encendida, selecciona el equipo y autoriza Nido en su pantalla. Si pide la IP, consulta Red → Estado de red → Configuración IP. Requiere el mando WebSocket seguro de Samsung en el puerto 8002. El televisor puede dejar de escuchar al apagarlo. Para encenderlo desde reposo puede hacer falta el mando original. Si cambia la IP o el certificado, elimina el mando y empareja de nuevo.
- **Govee LAN**. Activa Control LAN en los ajustes de cada luz compatible y vuelve a buscar. [Protocolo de Govee](https://app-h5.govee.com/user-manual/wlan-guide). Los mandos manuales por IP no comprueban que el aparato exista. Las órdenes UDP son locales, sin cifrar ni confirmar. La intensidad y el color del panel son los valores que se quieren aplicar.
- **Govee por Internet**. Usa la opción Govee Home e introduce en el diálogo de Android una clave API de Govee. Se importan las [luces compatibles](https://developer.govee.com/reference/get-you-devices) y sus [funciones disponibles](https://developer.govee.com/reference/control-you-devices). La compatibilidad depende del modelo y de la cuenta. Para eliminar el acceso local usa Ajustes → Govee Home → Desvincular Govee.
- **Otras marcas**. Usa Añadir acceso a una app para abrir un mando instalado. El control sigue a cargo de la aplicación elegida. Nido no copia sus cuentas ni extrae su inventario.
- **Opcional**. Ajustes → Home Assistant permite conectar un servidor existente mediante su URL y un token de larga duración. Usa una cuenta dedicada con permisos limitados. Vincula primero los equipos en el servidor. Selecciona individualmente los termostatos y revisa las acciones de las escenas antes de activarlas. La casa de ejemplo usa dispositivos ficticios.

## Privacidad

- La búsqueda manual envía solicitudes multicast SSDP y Govee en la red local. No solicita contraseñas wifi. Usa solo redes de confianza. Las direcciones, los nombres, los identificadores y los accesos elegidos se almacenan en el móvil. El selector de aplicaciones consulta las aplicaciones con lanzador, muestra sus nombres en el propio teléfono y solo guarda tu selección.
- El mando de TV confía en el certificado presentado durante el primer emparejamiento local y exige el mismo certificado al reconectar. La clave API de Govee y la autorización del televisor se guardan mediante AES-GCM con Android Keystore. Solo se envían a su servicio o televisor correspondiente. Puedes borrar todos los datos desde los ajustes de almacenamiento de Android.

- El panel se incluye en el APK. La aplicación no descarga código de interfaz desde GitHub al abrirse.
- En modo Home Assistant, los estados y las órdenes viajan directamente entre el móvil y el servidor de Home Assistant por WebSocket. Usa HTTPS con un certificado válido. Una conexión HTTP local permite que otras personas con acceso al tráfico de red puedan leer el token.
- El token se mantiene en memoria durante la sesión. Al cerrar el proceso hay que introducirlo de nuevo. Los favoritos, nombres, ajustes, dirección del servidor y datos de prueba se guardan en la aplicación. Puedes borrarlos desde los ajustes de almacenamiento de Android.
- El actualizador solo contacta con GitHub y sus servidores de descarga. En esas solicitudes GitHub recibe datos de conexión como la IP pública, la versión de Nido y la ruta de descarga. No se envían el inventario, las habitaciones, el nombre de la red, el token de Home Assistant ni los comandos domésticos. No se incluyen SDK de analítica ni publicidad.
- Un repositorio público permite descargar el código y los archivos publicados. Mantén fuera de él cualquier configuración doméstica, captura, copia de seguridad o clave de firma.

## Actualizaciones

La app consulta la [última versión estable de GitHub Releases](https://docs.github.com/en/rest/releases/releases#get-the-latest-release) al abrirse o volver al primer plano y cada cinco minutos mientras esté activa. Deja un margen de cinco minutos tras una consulta satisfactoria. Una tarea periódica de Android también puede comprobar la disponibilidad en segundo plano cada 24 horas aproximadamente. El sistema puede aplazarla por red, batería o restricciones en segundo plano. Los cambios de código sin una nueva publicación no disparan una actualización.

Desde Nido 1.1.0, las comprobaciones automáticas solo consultan la disponibilidad. El aviso aparece dentro de la app cuando hay una versión estable superior con un APK publicado. La descarga comienza al pulsar **Instalar actualización** y puede consumir datos móviles. Si la versión cambia entre el aviso y la descarga, Nido solicita que aceptes la versión nueva. Puedes desactivar la búsqueda automática en Ajustes y seguir realizando consultas manuales.

Se verifica la etiqueta, el tamaño, el resumen SHA-256 cuando GitHub lo proporciona, el identificador de aplicación, el número de versión y el certificado de firma. La instalación usa PackageInstaller y nunca acepta un certificado distinto al que ya está instalado. Tras pulsar Instalar actualización, Android 12 o superior puede completar la instalación sin confirmación adicional si se cumplen [las condiciones de Android](https://developer.android.com/reference/android/content/pm/PackageInstaller.SessionParams#setRequireUserAction(int)). Si se requiere interacción, abre Nido y confirma la instalación. En Android 9–11 se requiere confirmación. Conserva una copia segura de la clave de firma para mantener la continuidad de las versiones.

## Desarrollo

El proyecto usa Java, las herramientas estándar del SDK de Android e interfaz React compilada con Vite. El empaquetado usa aapt2, javac, d8, zipalign y apksigner. No requiere Gradle. Se descargan Java-WebSocket y SLF4J desde Maven Central con sumas verificadas. Véase android/NOTICE.md. Se recomienda Linux con Node.js 24, JDK 21, zip y el SDK de Android 35 con Build Tools 35.0.0.

```sh
npm ci
npm test
npm run build
bash android/test.sh
# Ajusta CHROMIUM si Chromium no se encuentra en /usr/bin/chromium
npm run e2e
node tests/direct.mjs
```

Para compilar una distribución local usa el almacén PKCS12 de esa distribución con el alias nido. Define ANDROID_HOME, NIDO_KEYSTORE (ruta absoluta), NIDO_STORE_PASSWORD y GITHUB_REPOSITORY (propietario/repositorio). Ejecuta `bash android/build.sh 1.0.0`. La salida se genera en build/. Si creas una distribución independiente, usa tu propio identificador de paquete y tu propia clave. Una clave nueva no actualiza una instalación existente.

## Publicación

El flujo de GitHub Actions admite etiquetas estables como v1.0.1 y ejecución manual desde main con una versión como 1.0.1. Cada componente admite hasta tres dígitos. El primer componente debe ser mayor que cero. El código de Android es mayor × 1 000 000 + menor × 1 000 + parche.

La firma en GitHub Actions es opcional. Para habilitarla, configura los secretos de Actions NIDO_KEYSTORE_BASE64 (archivo PKCS12 en Base64) y NIDO_STORE_PASSWORD (contraseña de ese archivo), concede permisos de escritura en Contents para publicar y establece la variable de Actions NIDO_AUTOMATED_SIGNING en `true`. No añadas los secretos a archivos del repositorio. Revisa los cambios del flujo antes de firmar y limita los permisos de escritura y creación de etiquetas a personas de confianza.

También puedes compilar en un entorno de confianza con la clave local y publicar los archivos ya firmados en una versión estable. Adjunta **Nido.apk** y **Nido.apk.sha256** con esos nombres exactos. El actualizador utiliza la API pública sin credenciales de GitHub, por lo que requiere que las versiones estén disponibles públicamente.

Con el código de la versión ya subido a la rama principal y los archivos firmados localmente, puedes publicar desde la raíz del proyecto con GitHub CLI. Por ejemplo, para la versión 1.0.1 ejecuta lo siguiente.

```sh
gh release create v1.0.1 build/Nido.apk build/Nido.apk.sha256 \
  --target "$(git rev-parse HEAD)" --title "Nido 1.0.1" --latest --generate-notes
```

## Publicar mediante Actions con firma local

Este repositorio también permite que GitHub Actions publique binarios firmados fuera de GitHub. Con NIDO_AUTOMATED_SIGNING desactivada, crea primero una rama independiente llamada `signed/v1.0.1` con solo los archivos públicos `Nido.apk` y `Nido.apk.sha256` en la raíz. Después sube la etiqueta `v1.0.1` sobre el código fuente correspondiente de main. Sustituye la versión del ejemplo en ambos nombres. El flujo comprueba la suma, la identidad de la aplicación, la huella del certificado y la versión antes de crear la publicación. No necesita acceso a la clave privada. Si distribuyes una aplicación propia, ajusta los identificadores y la huella esperada en el flujo.

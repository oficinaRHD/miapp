# Registro de sesión 50: M6 paso 6c v3 (firma con tu llave propia)

Fecha: 03/12/2026

## Corrección (v3)
La v2 escribía `versionCode (x).toInteger()`, que Groovy lee como `versionCode(x)` y falla con "Value is null" (línea de `versionCode`). Ahora escribe `versionCode Integer.parseInt(System.getenv("VERSION_CODE") ?: "1")`. Si tu `build.gradle` ya tiene la forma rota, el script la arregla (`FIXED`). Probado en copias: limpio, repetición y estado roto. Gradle real no lo he podido ejecutar aquí.

## Qué cambia
Reemplaza `m6-paso6c.zip` y `m6-paso6c-v2.zip`. Usa los secretos que ya tienes en el repositorio: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` y, si existe, `ANDROID_KEY_PASSWORD` (si no, se usa la contraseña del keystore). No hace falta el workflow `make-keystore.yml` de 6b ni el secreto `DEBUG_KEYSTORE_BASE64`.

## Creado
`scripts/patch-stable-install.mjs` (idempotente; no escribe nada si algo no encaja):
- `build-apk.yml`: paso nuevo "Restore signing keystore" antes de "Build debug APK". Decodifica la llave, exporta `KEYSTORE_*`, `KEY_*` y `VERSION_CODE = run_number`. Falla si falta un secreto obligatorio.
- `android/app/build.gradle`: `signingConfigs.stable` (solo con `KEYSTORE_PATH`), usada por el build type `debug`; `versionCode` lee `VERSION_CODE`. Las compilaciones locales no cambian.
Sin cambios en `src/`.

## Aplicar
```bash
cd ~/miapp && git pull
unzip -o ~/storage/downloads/m6-paso6c-v3.zip
node scripts/patch-stable-install.mjs
git diff --stat
git add . && git commit -m "ci: sign APK with the shared keystore and derive versionCode from run number" && git push
```
Ambas líneas deben decir `PATCHED` o `ALREADY`. Si dice `ERROR`, pega `android/app/build.gradle`.

## Primera vez
El APK anterior está firmado con otra llave: exporta respaldo, desinstala, instala el APK nuevo, importa. Desde ahí cada versión se instala encima conservando los datos.

## Verificado / no verificado
- Verificado: el script en copias de prueba (YAML válido, shell válido, idempotente, sin escribir si hay un `debug` previo).
- No verificado: la compilación real en GitHub, que el alias y las contraseñas coincidan con el keystore, y la instalación en el teléfono. Si el log dice `Keystore was tampered with, or password was incorrect` o `Cannot recover key`, revisa `ANDROID_KEYSTORE_PASSWORD` y, si la llave tiene otra, crea `ANDROID_KEY_PASSWORD`.

## Límites
- El APK sigue siendo de depuración (`debuggable`), firmado con tu llave: válido para beta. Para una tienda hará falta un build `release` (AAB); es un paso aparte.
- Si cambias o pierdes la llave, o el `versionCode` baja, deja de instalarse encima.
- Una llave compartida entre apps: si se filtra, afecta a todas.

## Actualizar en el proyecto
`02` sección 11: firma con `ANDROID_KEYSTORE_*` y `versionCode = run_number`. `05`: 6c aplicado, prueba A2 válida.

# Registro de sesión 52: M6 paso 8 (build release para la tienda)

Fecha: 04/12/2026

## Creado
- `.github/workflows/release-aab.yml`: workflow **manual** (Run workflow). Instala, corre `npm test`, compila la web, `cap sync`, restaura la llave (secretos `ANDROID_KEYSTORE_*`) y ejecuta `./gradlew bundleRelease assembleRelease`. Guarda como artefacto privado (14 días) `Asistente-TCP-ONAT-N.aab` y `...-N-release.apk`, e imprime las huellas SHA1/SHA256. `versionCode = run_number + 1000`.
- `scripts/patch-release-signing.mjs`: añade `signingConfig signingConfigs.stable` al build type `release` de `android/app/build.gradle` (necesita 6c v3 aplicado). Idempotente.
- `docs/publicar-en-tienda.md`: guía con requisitos verificados (con fuentes) y pasos de Play Console.
Sin cambios en `src/`.

## Aplicar (Termux)
Primero compara con tu workflow actual las versiones de Node y Java:
```bash
cd ~/miapp && git pull
grep -n "node-version\|java-version\|distribution" .github/workflows/build-apk.yml
```
Si no son 22 y 21 (Temurin), edita esas líneas en `release-aab.yml` para que coincidan.
```bash
unzip -o ~/storage/downloads/m6-paso8.zip
node scripts/patch-release-signing.mjs
git add .
git commit -m "ci: add manual signed release AAB workflow"
git push
```
Luego en GitHub: Actions, "Release AAB", Run workflow.

## Probar
1. El workflow termina en verde y el artefacto trae el `.aab`.
2. El log del paso "Signing fingerprints" muestra `SHA1` y `SHA256`.
3. Instala el `-release.apk` encima de la beta (misma llave y `versionCode` mayor): debe conservar los datos.

## Límites
- Verificado: el script en una copia de prueba y el YAML (sintaxis). No he ejecutado Gradle ni el workflow.
- Posibles fallos: versión de Node o Java distinta; `npm test` rojo; el nombre del script `test`/`build` en `package.json`. Pega el log del paso que falle.
- El release usa `minifyEnabled false` (el de tu plantilla), así que no hay ofuscación.

## Decisión pendiente (importante)
Logo y siglas de la ONAT en el icono y el nombre: riesgo de rechazo y de confusión con una app oficial. Ver `docs/publicar-en-tienda.md`, sección 0.

## Actualizar en el proyecto
`02` sección 11: workflow `release-aab.yml` y firma de release. `05`: M6 paso 8 y la lista de requisitos de tienda.

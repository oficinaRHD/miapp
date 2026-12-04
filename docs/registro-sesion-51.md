# Registro de sesión 51: M6 paso 7a (icono y nombre de la app)

Fecha: 04/12/2026

## Creado
- Iconos de Android, generados desde tu imagen (sin dependencias nuevas):
  - `android/app/src/main/res/mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher.png`, `ic_launcher_round.png` y `ic_launcher_fg.png` (primer plano del icono adaptable).
  - `android/app/src/main/res/drawable-nodpi/ic_launcher_bg.png`: fondo azul degradado del icono adaptable.
  - `android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml` y `ic_launcher_round.xml`: apuntan a `ic_launcher_bg` y `ic_launcher_fg` (nombres nuevos, sin choque con los de la plantilla).
- Web: `public/output-image.ico` (16 a 256 px) y `public/icon-512.png`.
- `scripts/apply-app-identity.mjs` (idempotente): nombre "Asistente TCP-ONAT" en `strings.xml` y `capacitor.config.*`; el APK pasa a llamarse `Asistente-TCP-ONAT-N.apk` en el workflow; enlace del icono en `index.html`; borra los `.webp` viejos del icono para que no choquen.
Sin cambios en `src/`. El identificador del paquete NO cambia: las actualizaciones siguen instalándose encima.

## Aplicar (Termux)
```bash
cd ~/miapp && git pull
unzip -o ~/storage/downloads/m6-paso7a.zip
node scripts/apply-app-identity.mjs
git status --short | head -30
git add .
git commit -m "feat: app icon and rename to Asistente TCP-ONAT"
git push
```

## Probar en el teléfono
1. Espera el APK de Actions y descárgalo. El archivo se llama `Asistente-TCP-ONAT-N.apk`.
2. Instálalo encima. Debe conservar los datos.
3. Mira el cajón de apps: nombre "Asistente TCP-ONAT" (si el lanzador lo corta con "...", es del teléfono) e icono nuevo.
4. Mantén pulsado el icono: forma redonda o cuadrada según tu teléfono; el dibujo no debe quedar cortado.

## Límites
- Verificado: el script en copias de prueba; los iconos los revisé en una vista previa (cuadrado, redondo y adaptable).
- No verificado: el aspecto real en tu lanzador. En el icono cuadrado puede quedar un borde oscuro muy fino en los lados, porque tu imagen trae un fondo oscuro fuera del cuadrado redondeado. Si lo ves, mándame una captura o una imagen con fondo transparente.
- El nombre dentro de la app (pantallas y "Acerca de") sigue siendo "Asistente TCP". Dime si también quieres cambiarlo.

## Aviso sobre el logo de ONAT
El icono y el nombre usan el logo y las siglas de la ONAT. Si la app se reparte a otras personas, puede parecer una app oficial de la ONAT, y el logo es una marca de esa entidad. Recomendación: que la pantalla "Acerca de" diga claramente "aplicación independiente, no oficial; no está afiliada a la ONAT" (ya dice que los cálculos son orientativos), y valorar un icono sin su logo antes de publicar en una tienda. Las tiendas suelen rechazar apps que usan marcas de terceros sin permiso. Si quieres, preparo ese aviso en `Acerca` y una versión del icono sin el logo.

## Actualizar en el proyecto
`02`: icono y nombre; APK `Asistente-TCP-ONAT-N.apk`. `05`: M6 paso 7a hecho.

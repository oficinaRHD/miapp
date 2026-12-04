# Publicar en Google Play (guía para Asistente TCP-ONAT)

Estado: borrador del 04/12/2026. Las reglas de la tienda cambian: confirma cada punto en Play Console.

## 0. Antes de subir nada
- [ ] **Logo y nombre de la ONAT.** Google Play exige que las apps no afiliadas a un gobierno que comunican información gubernamental (a) muestren fuentes de información visibles en la descripción y la ficha, y (b) dejen claro que la app no representa a una entidad gubernamental. Además hay una declaración de "apps de gobierno" en Play Console. Usar el logo y las siglas de la ONAT sin permiso puede hacer que la rechacen. Recomendado: icono y nombre sin su logo, y "aplicación independiente, no oficial, sin afiliación con la ONAT" en la ficha y en "Acerca de".
- [ ] Fuentes: indica en la descripción de dónde salen las reglas (la normativa que recoge `01-reglas-fiscales-tcp.md`).
- [ ] Aviso "los cálculos son orientativos" visible en la ficha.

## 1. Requisitos que comprobé
- Nivel de API: las apps nuevas y las actualizaciones deben apuntar a Android 16 (API 36) o superior (plazo 31/08/2026, prórroga posible hasta 01/11/2026). Compruébalo: `grep -n "targetSdkVersion\|compileSdkVersion" android/variables.gradle` debe dar 36 o más.
- Cuenta personal nueva (creada tras el 13/11/2023): prueba cerrada con **al menos 12 testers durante 14 días seguidos** antes de pedir acceso a producción. Una cuenta de organización no lo exige.
- Formato: la tienda pide **AAB**, no APK.

## 2. Generar el AAB
1. Aplica `scripts/patch-release-signing.mjs` y sube `.github/workflows/release-aab.yml`.
2. GitHub, Actions, "Release AAB", Run workflow.
3. Al terminar, descarga el artefacto `Asistente-TCP-ONAT-release-N`: trae el `.aab` y un APK release firmado.
4. El log muestra `SHA1` y `SHA256` de la llave de firma: son las huellas que piden las tiendas y servicios (son públicas).

## 3. Play Console (una sola vez)
1. Crear la app: nombre, idioma (español), "App", gratuita.
2. Play App Signing: acepta; tu llave pasa a ser la llave de **subida** y Google guarda la de firma final.
3. Ficha: descripción corta y larga, icono 512 x 512 (`public/icon-512.png`), gráfico de funciones 1024 x 500 y capturas de teléfono.
4. Política de privacidad (URL pública; la app no usa red ni recoge datos, dilo así) y formulario "Seguridad de los datos".
5. Clasificación de contenido, público objetivo y declaración de apps de gobierno.
6. Prueba cerrada: sube el AAB, añade 12 o más testers y espera 14 días. Luego solicita producción.

## 4. Efecto en quienes ya tienen la beta
Con Play App Signing, la app que instala Play lleva la firma de Google, distinta a la de tu APK beta. Quienes tengan la beta deben exportar respaldo, desinstalar, instalar desde Play e importar.

## Fuentes
- Pruebas para cuentas personales nuevas: https://support.google.com/googleplay/android-developer/answer/14151465
- Nivel de API de destino: https://support.google.com/googleplay/android-developer/answer/11926878
- Apps que comunican información gubernamental: https://support.google.com/googleplay/android-developer/answer/9514050

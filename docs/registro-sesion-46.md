# Registro de sesión 46: tema visual de Stitch (pasos 1 a 7)

Fecha: 05/12/2026

Este zip **sustituye al del paso 5** (`tema-paso5.zip`) e incluye sus archivos más los pasos 6 y 7. Si ya aplicaste el paso 5, aplica este encima. Sustituye también el `registro-sesion-46.md` anterior.

## Contexto
Rolando generó 27 vistas HTML y un design system en Stitch (están en el proyecto: `asistente_tcp_design_system.md` y los `.html`). El HTML de Stitch usa Tailwind por CDN y Material Symbols desde Google Fonts: **no se copia** (la app no usa red). Solo se toma el diseño, pasado a CSS propio y a SVG locales. Los códigos y montos de ejemplo de Stitch no son reglas fiscales y no se usan.

## Creado / modificado
Sin dependencias nuevas, sin lógica fiscal nueva, sin cambios en `src/app/`, `src/domain/`, `src/stores/` ni `src/i18n/`. En las vistas migradas el bloque `<script>` se conserva igual; solo cambian el marcado, los estilos y los imports de `src/ui/`.

| Paso | Ruta | Contenido |
|---|---|---|
| 1 | `src/app/stitch-tokens.css` | Tokens claro/oscuro. Se carga después de `shell.css` (import en `src/main.ts`): cambia los valores de `--bg`, `--surface`, `--primary`, `--ok`, `--warn`, `--danger`… y añade `--*-bg/-fg` de estado, radios `--r-*`, espaciado `--sp-*`, `--touch-min`, transiciones y la clase `.num` |
| 2 | `src/ui/types.ts`, `Icon.svelte`, `Chip.svelte`, `Card.svelte` | Componentes base. Icon con 6 SVG locales (clock, warning, error, check, omit, info). Chip por tono (`ok`, `warn`, `danger`, `paid`, `omitted`, `neutral`). Card con `href`, `highlight` y `tone="danger"` |
| 3 | `src/views/inicio/Inicio.svelte` | V02 |
| 4 | `src/views/calendario/Calendario.svelte` | V03 |
| 5 | `src/views/obligaciones/Obligaciones.svelte` | V04, lista con filtros y generar el año siguiente |
| 6 | `src/views/obligaciones/EditarFechas.svelte` | V04, pantalla "Editar fechas del año" |
| 7 | `src/views/obligaciones/ObligacionDetalle.svelte` | V05, detalle, ficha de pago, estimación, edición, pagar y omitir |

## Decisiones
- La lógica de cada vista se conserva idéntica; cada vista traduce su estado a un tono (`Record<DayStatus, {tone, icon}>`), de modo que `svelte-check` avisa si aparece un estado nuevo.
- Los tokens existentes conservan su nombre, para no tocar vistas que aún no se han migrado.
- Calendario: el filtro sigue siendo un `<select>` nativo (con forma de píldora) y los días de la semana son los de `i18n/calendario.ts` ("Lu Ma Mi…").
- Inicio: no se copiaron los botones de cerrar alertas ni el subtítulo (no existen en la lógica ni en `i18n`).
- V05: "Marcar como pagada" y "Omitir" siguen en la misma pantalla, como tarjeta (no como hoja inferior como en Stitch), para no cambiar el flujo ni el estado de `mode`.
- V05: la sección "Editar datos" sigue siendo un `<details>` plegable.
- EditarFechas: la barra de "Cancelar / Guardar cambios" es fija abajo (`position: sticky`).

## Pendiente
- Vistas por migrar: Registro, Movimiento, Calculadora, Ajustes y subpantallas (Perfil, Notificaciones, Respaldo, Feriados, Apariencia, Acerca de), Onboarding y el Menú [☰].
- Colores escritos a mano en vistas aún sin migrar siguen con sus valores antiguos.
- Prueba visual en el teléfono, en claro y oscuro, de todo lo migrado.
- Comprobar que la barra fija de EditarFechas se comporta bien con el teclado abierto.
- `npx svelte-check` muestra 2 errores que vienen de `node_modules` (falta `esrap`, dependencia de `svelte`) y avisos de `tsconfig.json`; ninguno es de `src/`.

## Qué se verificó y qué no
- Verificado en Termux: el build con los tokens (paso 1).
- Verificado al escribirlos: los bloques `{#if}`, `{#each}` y `{#snippet}` de los archivos de este zip quedan balanceados.
- **No verificado**: la compilación de los pasos 3 a 7 y el aspecto en el teléfono, hasta que se apliquen.

## Actualizar en el proyecto
- `02-arquitectura-y-stack.md`: sección de estilos. Tokens en `src/app/stitch-tokens.css` y componentes base en `src/ui/`.
- `03-vistas-y-flujos.md`, sección 5 (componentes): Chip de estado, Tarjeta e Icono ya existen como componentes Svelte.
- `05-plan-de-desarrollo.md`: añadir el hito de restilizado con Stitch y su avance.
- Los archivos `EditarFechas.svelte` y `ObligacionDetalle.svelte` que se subieron sueltos al proyecto son los antiguos; sustituirlos por los de este zip si se quieren conservar como referencia.

## Pasos para aplicar (Termux)
```bash
cd ~/miapp && git pull
unzip -o ~/storage/downloads/tema-paso7.zip
npx svelte-check 2>&1 | grep -i "obligaciones\|src/ui"
npm test
npm run build
```
Esperado: `svelte-check` sin líneas de `obligaciones` ni `src/ui`, `471 passed` y el build sin errores.

```bash
git add .
git commit -m "feat: restyle Obligaciones, EditarFechas and ObligacionDetalle with Stitch design (theme steps 5-7)"
git push
```

## Cómo probar
1. Menú [☰], Obligaciones: botón "Editar fechas del año" con borde; si falta el año siguiente, el botón de generar en tono teal claro; chips de filtro con contador; tarjetas por mes (las vencidas con borde y fecha en rojo).
2. "Editar fechas del año": una tarjeta por tributo con la fecha actual y la del patrón en gris; cambia una fecha, el contador dice "1 cambio" y "Guardar cambios" se activa. Guarda y vuelve a la lista con el aviso verde.
3. Toca una obligación pendiente: tarjeta "Datos" con filas separadas, tarjeta "Ficha de pago" con filas de copiar (pulsa "Copiar": el botón cambia a "Copiado"), tarjeta de estimación con el recargo en rojo si hay mora.
4. Marca "Pago por canal electrónico": sale el descuento y el total en teal.
5. "Editar datos": se despliega; cambia fecha, código de barras o importe oficial y guarda.
6. "Marcar como pagada": tarjeta con fecha, canal, importes y notas; prueba un error (importe vacío) y luego confirma. La obligación pasa a pagada y se ve la tarjeta de pago con "Volver a pendiente".
7. "Omitir": tarjeta con motivo; confirma y revisa el estado omitida.
8. Ajustes, Apariencia, Oscuro: repasa las tres pantallas.

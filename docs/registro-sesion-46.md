# Registro de sesión 46: tema visual de Stitch (pasos 1 a 5)

Fecha: 04/12/2026

## Contexto
Rolando generó 27 vistas HTML y un design system en Stitch (están en el proyecto, `asistente_tcp_design_system.md` y los `.html`). El HTML de Stitch usa Tailwind por CDN y Material Symbols desde Google Fonts: **no se copia** (la app no usa red). Solo se toma el diseño, pasado a CSS propio y a SVG locales. Los códigos y montos de ejemplo de Stitch no son reglas fiscales y no se usan.

## Creado / modificado
Sin dependencias nuevas, sin lógica fiscal nueva, sin cambios en `src/app/`, `src/domain/` ni `src/i18n/`.

| Paso | Ruta | Contenido |
|---|---|---|
| 1 | `src/app/stitch-tokens.css` | Tokens claro/oscuro. Se carga después de `shell.css` (import en `src/main.ts`): cambia los valores de `--bg`, `--surface`, `--primary`, `--ok`, `--warn`, `--danger`… y añade `--*-bg/-fg` de estado, radios `--r-*`, espaciado `--sp-*`, `--touch-min`, transiciones y la clase `.num` |
| 2 | `src/ui/types.ts`, `Icon.svelte`, `Chip.svelte`, `Card.svelte` | Componentes base. Icon con 6 SVG locales (clock, warning, error, check, omit, info). Chip por tono (`ok`, `warn`, `danger`, `paid`, `omitted`, `neutral`). Card con `href`, `highlight` y `tone="danger"` |
| 3 | `src/views/inicio/Inicio.svelte` | V02 con el diseño de Stitch |
| 4 | `src/views/calendario/Calendario.svelte` | V03 con el diseño de Stitch |
| 5 | `src/views/obligaciones/Obligaciones.svelte` | V04 (lista) con el diseño de Stitch |

## Decisiones
- La lógica de cada vista se conserva idéntica; cada vista traduce su estado a un tono (`Record<DayStatus, {tone, icon}>`), de modo que `svelte-check` avisa si aparece un estado nuevo.
- Los tokens existentes conservan su nombre, para no tocar vistas que aún no se han migrado.
- El filtro del Calendario sigue siendo un `<select>` nativo (con forma de píldora).
- No se copiaron los botones de cerrar alertas ni el subtítulo de Inicio (no existen en la lógica ni en `i18n`).
- Los días de la semana del Calendario siguen siendo los de `i18n/calendario.ts` ("Lu Ma Mi…"), no "L M X…".

## Pendiente
- Vistas por migrar: `EditarFechas.svelte`, `ObligacionDetalle.svelte` (V05, 652 líneas; se hará en dos partes), Registro, Movimiento, Calculadora, Ajustes y subpantallas, Onboarding, Menú.
- Colores escritos a mano en vistas aún sin migrar siguen con sus valores antiguos.
- Prueba visual en el teléfono, en claro y oscuro, de Inicio, Calendario y Obligaciones.
- `npx svelte-check` muestra 2 errores que vienen de `node_modules` (falta `esrap`, dependencia de `svelte`) y avisos de `tsconfig.json`; ninguno es de `src/`.

## Qué se verificó y qué no
- Verificado en Termux: el build con los tokens (paso 1).
- **No verificado**: el aspecto en el teléfono y la compilación de los pasos 3 a 5 hasta que se apliquen.

## Actualizar en el proyecto
- `02-arquitectura-y-stack.md`: sección de estilos. Tokens en `src/app/stitch-tokens.css` y componentes base en `src/ui/`.
- `03-vistas-y-flujos.md`, sección 5 (componentes): Chip de estado, Tarjeta e Icono ya existen como componentes Svelte.
- `05-plan-de-desarrollo.md`: añadir el hito de restilizado con Stitch y su avance.

## Pasos para aplicar (Termux)
```bash
cd ~/miapp && git pull
unzip -o ~/storage/downloads/tema-paso5.zip
npx svelte-check 2>&1 | grep -i "obligaciones\|src/ui"
npm test
npm run build
```
Esperado: `svelte-check` sin líneas de `obligaciones` ni `src/ui`, `471 passed` y el build sin errores.

```bash
git add .
git commit -m "feat: restyle Obligaciones with Stitch design (theme step 5)"
git push
```

## Cómo probar
1. Menú [☰], Obligaciones: botón "Editar fechas del año" con borde y, si falta el año siguiente, el botón de generar en tono teal claro.
2. Chips de filtro con el contador entre paréntesis; el activo va relleno.
3. Tarjetas por mes con chip de estado, fecha y monto. Las vencidas llevan borde rojo y la fecha en rojo.
4. "Generar obligaciones de AAAA": el panel se abre en teal claro con el resumen; Cancelar y Crear funcionan.
5. Filtro vacío (por ejemplo Omitidas sin datos): tarjeta con icono y mensaje.
6. Ajustes, Apariencia, Oscuro: todo se lee.

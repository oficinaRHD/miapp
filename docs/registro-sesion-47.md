# Registro de sesión 47: tema visual de Stitch (pasos 8 y 9: Registro y Movimiento)

Fecha: 05/12/2026

Continúa el `registro-sesion-46.md` (pasos 1 a 7). Requiere los tokens y los componentes de `src/ui/` de esos pasos.

## Creado / modificado
Sin dependencias nuevas, sin lógica fiscal nueva. El bloque `<script>` de las dos vistas se conserva igual; solo cambian el marcado, los estilos y los imports de `src/ui/`.

| Paso | Ruta | Contenido |
|---|---|---|
| 8 | `src/views/registro/Registro.svelte` | V06: selector de mes, tarjeta de totales, filtro Todos / Ingresos / Gastos, filas por día, estados vacíos y botón "+" |
| 9 | `src/views/registro/Movimiento.svelte` | V07: formulario en una tarjeta, interruptor Ingreso / Gasto, monto grande, errores en línea y botones |

## Decisiones
- El signo "+" o "-" y las etiquetas dicen el tipo; el verde y el rojo de los montos son un refuerzo, no lo único que informa.
- Se quitó el borde de color a la izquierda de las filas; la marca "Con comprobante" es ahora un Chip con icono.
- El botón "+" flotante usa el color primario y respeta las barras del teléfono (`--sab`, `--sar`). La página deja 80 px abajo para que no tape la última fila.
- Movimiento: los botones van apilados al final del formulario (no fijos abajo), para que el teclado no los tape. "Eliminar" lleva borde rojo.
- Un campo con error lleva borde rojo grueso y el mensaje debajo.

## Pendiente
- Vistas por migrar: Calculadora, Ajustes y subpantallas (Perfil, Notificaciones, Respaldo, Feriados, Apariencia, Acerca de), Onboarding y el Menú [☰].
- Prueba visual en el teléfono, en claro y oscuro.

## Qué se verificó y qué no
- Verificado al escribirlos: los bloques `{#if}`, `{#each}` y `{#snippet}` quedan balanceados.
- **No verificado**: compilación y aspecto, hasta que se apliquen.

## Actualizar en el proyecto
- `05-plan-de-desarrollo.md`: avance del hito de restilizado con Stitch (V06 y V07 hechas).
- Los `Registro.svelte` y `Movimiento.svelte` subidos sueltos al proyecto son los antiguos; sustituirlos si se quieren conservar como referencia.

## Pasos para aplicar (Termux)
```bash
cd ~/miapp && git pull
unzip -o ~/storage/downloads/tema-paso9.zip
npx svelte-check 2>&1 | grep -i "registro\|src/ui"
npm test
npm run build
```
Esperado: `svelte-check` sin líneas de `registro` ni `src/ui`, `471 passed` y el build sin errores.

```bash
git add .
git commit -m "feat: restyle Registro and Movimiento with Stitch design (theme steps 8-9)"
git push
```

## Cómo probar
1. Menú [☰], Registro: selector de mes con flechas; tarjeta con Ingresos, Gastos y Neto; el filtro activo va relleno en teal.
2. Cambia de filtro: los totales no cambian, solo la lista.
3. Cada fila muestra descripción, monto con signo, categoría y contraparte; los gastos justificados llevan el chip "Con comprobante".
4. Mes sin movimientos: tarjeta con el mensaje y el botón "Registrar el primer ingreso".
5. Botón "+" abajo a la derecha: abre un movimiento nuevo (de gasto si el filtro es Gastos).
6. Movimiento nuevo: cambia entre Ingreso y Gasto, escribe `1,250.50` (se ve la vista previa del monto), guarda con campos vacíos para ver los errores en rojo y luego completa y guarda.
7. "Guardar y añadir otro" conserva tipo, fecha, categoría y método.
8. Edita un movimiento, elimínalo y usa "Deshacer".
9. Ajustes, Apariencia, Oscuro: repasa las dos pantallas.

# Registro de sesión 49 — Tema Stitch, pasos 15–19

## Qué se modificó (solo markup y estilos; scripts idénticos)
- `src/views/perfil/Perfil.svelte` (V17): tres `Card` (datos básicos, identificación, tributos), checkboxes con `accent-color`, errores/aviso ONAT con tokens, botón guardar primario.
- `src/views/notificaciones/Notificaciones.svelte` (V16): `Card` por bloque (permiso, preferencias, recordatorios, pendientes, prueba) y guía de batería en `details`.
- `src/views/respaldo/Respaldo.svelte` (V15): `Card` por bloque; estado del último respaldo con icono (aviso/ok); borrado en `Card tone="danger"`. Confirmaciones de importar y borrar siguen EN LÍNEA (sin diálogo modal; mismo flujo).
- `src/views/onboarding/Onboarding.svelte` (V01): barra de progreso, `Card` por paso, filas de fechas en `fieldset`, botones atrás/siguiente a ancho completo.
- `src/views/shell/Menu.svelte`: panel con tokens (radios, hover, activo `primary-soft`); lógica igual.
- Depende de `--shadow-lg` (ya existía en `shell.css`).

## Aplicar
```bash
cd ~/miapp && git pull
unzip -o ~/storage/downloads/tema-paso19.zip
npx svelte-check 2>&1 | grep -i "perfil\|notificaciones\|respaldo\|onboarding\|Menu\|src/ui"
npm test        # esperado: 471 passed
npm run build
git add -A && git commit -m "feat: restyle Perfil, Notificaciones, Respaldo, Onboarding and Menu with Stitch design (theme steps 15-19)"
```

## Pendiente
- Diálogos modales de importar/borrar (`confirmar_*_di_logo.html`): decisión abierta, hoy en línea.
- Revisión visual en claro/oscuro de todas las vistas.

## Archivos del proyecto por actualizar
`02-arquitectura-y-stack.md` (estilos), `03-vistas-y-flujos.md` sec. 5, `05-plan-de-desarrollo.md`.

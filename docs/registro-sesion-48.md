# Registro de sesión 48 — Tema Stitch, pasos 10–14

## Qué se modificó (solo markup y estilos; scripts sin cambios de lógica)
- `src/views/calculadora/Calculadora.svelte` (V08): selector de mes en barra, campos de dinero grandes alineados a la derecha, tarjetas por tributo (0114022, 0510122) con `dl` y bloque "usar estimación", tarjeta de total resaltada, tarjeta de descuento electrónico, avisos `t.disclaimer` y `t.exceptionNote` con icono info (se mantiene el aviso obligatorio).
- `src/views/ajustes/Ajustes.svelte` (V14): lista de `Card` con enlace y chevrón; entradas sin ruta atenuadas con "Próximamente".
- `src/views/ajustes/Acerca.svelte`: `Card` con `dl` de versiones, nota de reglas, texto offline y tarjeta de aviso.
- `src/views/ajustes/Apariencia.svelte`: opciones como `Card` con radio (`accent-color` primario), resaltada la elegida.
- `src/views/ajustes/Feriados.svelte`: tarjetas de feriados fijos y de alta, lista agrupada por año con botón quitar y deshacer en el mensaje.
- Todos usan `Card`, `Icon` y tokens de `stitch-tokens.css`; sin red, sin fuentes externas.

## Aplicar
```bash
cd ~/miapp && git pull
unzip -o ~/storage/downloads/tema-paso14.zip
npx svelte-check 2>&1 | grep -i "calculadora\|ajustes\|src/ui"
npm test        # esperado: 471 passed
npm run build
git add -A && git commit -m "feat: restyle Calculadora and Ajustes views with Stitch design (theme steps 10-14)"
```

## Pendiente
Perfil, Notificaciones, Respaldo (+ diálogos de importar/borrar), Onboarding (5 pasos), Menu [☰].

## Archivos del proyecto por actualizar
`02-arquitectura-y-stack.md` (estilos), `03-vistas-y-flujos.md` sec. 5, `05-plan-de-desarrollo.md`.

# Estilo visual de Streamonte (carbón neumórfico · variante B "Flotante")

Convención obligatoria para toda UI nueva, en desktop y web. Tokens en `/Users/monti/Documents/Dev/streamonte/packages/ui/css/tokens.css`; todo lo renderizado en `/Users/monti/Documents/Dev/streamonte/docs/estilo/ejemplo.html` (abrirlo en el navegador).

## Principios
- Carbón neutro, sin tinte azul: la página es `--bg` (#151618); paneles, diálogos y tiles son `--nu-bg` (#1c1d21). Solo tema oscuro. Referencia: `/Users/monti/Documents/Dev/streamonte/docs/mockups/carbon-neu/index.html?v=b`.
- **Flotante**: paneles, diálogos, menús y avisos flotan con `--nu-float` (sombra grande y difusa + luz muy tenue arriba-izquierda); tiles y cards con `--nu-raise`.
- **Elevado = elegible / recomendado / elegido** (`--nu-raise*`). **Hundido = el resto**: canales, inputs, contenedores, etiquetas (`--nu-well` + `--nu-press`).
- **Botón primario: sólido ámbar de acento** (`.nu-solid`, tokens `--nu-solid-*`): ámbar #f2a93b lleno, texto oscuro (#1d1406), radio de card (12 px), relieve solo por sombras. Uno por tarjeta/paso, para la acción principal (Usar, Ver T·E, Deshacer). Cuadrado = solo ícono (▶, ›).
- El ámbar también marca contenido (votos ★, cinta de años, ícono de tipo): ahí es texto o trazo, nunca relleno. El primario se distingue por la forma llena + texto oscuro; no cambiar esos colores de contenido.
- Secundario: neu elevado neutro (`.nu-lift`) o ghost gris (sin fondo, texto `--muted`). Todo botón suelto de un solo ícono (volver, cerrar, flechas, ajustes, actualizar, ayuda, quitar): `.nu-round` (44 px de cabecera: `.nu-round btn-icon`), un disco del mismo material que flota con una sombra ancha y difusa (`--nu-disc`: oscura abajo-derecha, halo tenue arriba-izquierda), cara apenas convexa e ícono gris claro; sin aro hundido alrededor ni filo o borde (ni oscuro ni de luz): el borde lo definen solo la sombra y la cara. Hover: sube (`--nu-disc-hover`); `:active`: se hunde (`--nu-disc-press`).
- Nada de botones "normales" (fondo plano + borde), ni azul sólido (`--accent` de fondo), ni vidrio esmerilado en botones. Elegido/aplicado = filo de luz (`--nu-on-edge`), no borde azul.
- Azul solo como indicador: barras de progreso, spinner, eyebrow, anillo de `:focus-visible` (`--accent-fg`).
- Baldosa con imagen de fondo: fade a oscuro (`--fade-dark` / `.fade-dark`, o lateral de izquierda a derecha), nunca tintes de color.
- Tipografía: Plus Jakarta Sans (`--display`), títulos 700–800 con `letter-spacing: -0.02em`; números con `font-variant-numeric: tabular-nums`.
- Radio: controles, chips, inputs, filas y tiles usan `--nu-radius` (10 px, el de las cards de pósters de `Grid.svelte`); primario sólido `--nu-solid-radius` (12 px); paneles `calc(var(--nu-radius) + 14px)`. Nada de píldoras 999 px; un canal que envuelve hijos = `calc(var(--nu-radius) + <padding>)`. Etiquetas y contadores chicos: `--r-xs`. Botón ícono: círculo.
- Relieve solo con sombras difusas. Sin bordes ni esquinas iluminadas: nada de filo claro arriba ni borde de luz (la luz arriba-izquierda de `--nu-float`/`--nu-raise` es difusa, no un filo).
- Sombras grandes: los rieles con scroll horizontal necesitan padding vertical generoso (y margen negativo) para no cortarlas.
- Espaciado `--sp-*`, movimiento `--out` (entra) y `--ease`.

## Tokens `--nu-*`
| Token | Qué es | Cuándo |
|---|---|---|
| `--nu-bg` | Superficie carbón (#1c1d21) | Paneles, diálogos, hojas, fondo de tiles |
| `--nu-radius` | Radio de las cards (= `--r-md`, 10 px) | Botones, chips, pastillas, inputs, filas, tiles |
| `--nu-tile` | Cara apenas más clara, pareja (blanco 3 % → 1,2 %) | Encima de `--nu-bg` en paneles, tiles y elegidos |
| `--nu-float` | Sombra de lo que flota (caída larga + contacto + luz difusa) | Paneles, diálogos, menús, toasts |
| `--nu-raise` | Elevado (caída + contacto + luz difusa) | Tiles, filas, cards |
| `--nu-raise-sm` | Elevado chico | Segmento elegido, `.nu-lift`, chips, tarjeta recomendada |
| `--nu-raise-hover` | Elevado en hover | Hover de tiles/filas/controles (+ `translateY(-1px)`) |
| `--nu-well` | Fondo hundido (negro 24 %) | Inputs, canales de segmentados, pozos de íconos, aros |
| `--nu-press` | Sombra hundida | Pozos grandes, `:active` de un tile |
| `--nu-press-sm` | Hundido chico | Etiquetas, contadores, canal del segmentado, `:active` de controles |
| `--nu-well-focus` | Filo de luz interior | `:focus-within` de un input hundido |
| `--nu-on-edge` | Filo de luz 1,5 px | Tile/fila elegida o aplicada (va antes de `--nu-raise`) |
| `--nu-pre-edge` | Filo ámbar 1 px | Opción preseleccionada (`.nu-opt.pre`), antes de `--nu-raise-sm` |
| `--nu-ring` | Pozo redondo hundido | Indicador redondo que no se toca (flecha de las tarjetas de géneros) |
| `--nu-disc` / `-hover` / `-press` | Sombra del disco (solo difusa, sin filo) | `.nu-round`: reposo / hover / `:active` |
| `--nu-disc-face` / `--nu-disc-fg` | Cara apenas convexa / ícono gris claro | `.nu-round` |
| `--nu-solid` / `-hover` | Ámbar del primario (#f2a93b / #f6b754) | Fondo de `.nu-solid` |
| `--nu-solid-fg` | Texto oscuro del primario | Siempre con `--nu-solid` |
| `--nu-solid-face` | Brillo de la cara (degradé blanco 14 % → 0) | Encima de `--nu-solid` |
| `--nu-solid-radius` / `-h` | Radio 12 px / alto del cuadrado 52 px | Primario sólido |
| `--nu-solid-shadow` / `-hover` / `-press` | Relieve del primario (caída + halo ámbar) | Reposo / hover / `:active` |
| `--fade-dark` | Fade a oscuro vertical | Texto sobre imagen |

Clases compartidas (`/Users/monti/Documents/Dev/streamonte/packages/ui/css/components.css`): `.nu-solid` (primario), `.nu-lift` (elevado neutro), `.nu-round` (botón ícono redondo), `.nu-opt` (opción de un paso: todas iguales, `.pre` preseleccionada, `.quiet` apagada), `.nu-toggle` (filtro que se prende), `.nu-grain` (grano) y `.ac-face` (acrílico). Si toda la tarjeta es el botón, el primario va como `<span class="nu-solid">` adentro: reacciona al hover/active de la tarjeta.

## Recetas (copiar y renombrar la clase)
```css
/* Botón primario: sólido ámbar (= .nu-solid de components.css) */
.primary { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 16px; border: 0; border-radius: var(--nu-solid-radius); background: var(--nu-solid-face), var(--nu-solid); color: var(--nu-solid-fg); font-weight: 750; box-shadow: var(--nu-solid-shadow); transition: transform 0.2s var(--out), box-shadow 0.2s var(--out); }
@media (hover: hover) { .primary:hover { --nu-solid: var(--nu-solid-hover); box-shadow: var(--nu-solid-shadow-hover); transform: translateY(-1px); } }
.primary:active { box-shadow: var(--nu-solid-press); transform: scale(0.96); }
/* Cuadrado solo ícono (▶ en una tarjeta): */
.primary.sq { width: var(--nu-solid-h); height: var(--nu-solid-h); padding: 0; }

/* Botón secundario: neu elevado neutro (= .nu-lift) */
.lift { height: 40px; padding: 0 14px; border: 0; border-radius: var(--nu-radius); background: var(--nu-tile), var(--nu-bg); box-shadow: var(--nu-raise-sm); color: #fff; }
@media (hover: hover) { .lift:hover { box-shadow: var(--nu-raise-hover); transform: translateY(-1px); } }
.lift:active { box-shadow: var(--nu-press-sm); transform: scale(0.98); }

/* Botón secundario: ghost gris */
.ghost { height: 36px; padding: 0 12px; border: 0; border-radius: var(--nu-radius); background: none; color: var(--muted); font-weight: 600; }
@media (hover: hover) { .ghost:hover { color: var(--text); background: rgb(255 255 255 / 0.05); } }

/* Botón ícono redondo (= .nu-round): cerrar, volver, chevron. Disco del mismo material, sombra ancha y difusa, sin aro. */
.round { display: grid; place-items: center; width: 34px; height: 34px; padding: 0; border: 0; border-radius: 50%; background: var(--nu-disc-face), var(--nu-bg); box-shadow: var(--nu-disc); color: var(--nu-disc-fg); transition: box-shadow 0.25s var(--out), transform 0.25s var(--out), color 0.2s; }
@media (hover: hover) { .round:hover { box-shadow: var(--nu-disc-hover); color: var(--text); transform: translateY(-1px); } }
.round:active { box-shadow: var(--nu-disc-press); transform: scale(0.96); }

/* Panel / diálogo que flota */
.panel { border-radius: calc(var(--nu-radius) + 14px); background: var(--nu-tile), var(--nu-bg); box-shadow: var(--nu-float); }

/* Tile elevado */
.tile { border-radius: var(--nu-radius); background: var(--nu-tile), var(--nu-bg); box-shadow: var(--nu-raise); transition: box-shadow 0.25s var(--out), transform 0.25s var(--out); }
@media (hover: hover) { .tile:hover { box-shadow: var(--nu-raise-hover); transform: translateY(-1px); } }
.tile:active { box-shadow: var(--nu-press); transform: scale(0.99); }
.tile.on { box-shadow: var(--nu-on-edge), var(--nu-raise); }

/* Pozo hundido (contenedor, ícono, etiqueta) */
.well { padding: 6px; border-radius: calc(var(--nu-radius) + 6px); background: var(--nu-well); box-shadow: var(--nu-press); }
.tag { padding: 2px 8px; border-radius: var(--r-xs); background: rgb(0 0 0 / 0.3); box-shadow: var(--nu-press-sm); color: rgb(255 255 255 / 0.78); font-size: 11px; font-weight: 700; }

/* Segmentado / chips: canal hundido, elegido elevado, resto ghost */
.seg { display: flex; gap: 4px; padding: 4px; border-radius: calc(var(--nu-radius) + 4px); background: var(--nu-well); box-shadow: var(--nu-press-sm); }
.seg button { height: 32px; padding: 0 12px; border: 0; border-radius: var(--nu-radius); background: none; color: var(--muted); font-weight: 650; }
.seg button[aria-checked='true'] { background: var(--nu-tile), var(--nu-bg); box-shadow: var(--nu-raise-sm); color: #fff; }

/* Input hundido (foco sutil, sin anillo azul) */
.field { display: flex; align-items: center; gap: 10px; height: 48px; padding: 0 16px; border-radius: var(--nu-radius); background: var(--nu-well); box-shadow: var(--nu-press); color: var(--muted); }
.field:focus-within { background: rgb(0 0 0 / 0.26); box-shadow: var(--nu-press), var(--nu-well-focus); color: var(--text); }
.field input { flex: 1; min-width: 0; border: 0; background: none; outline: none; color: var(--text); font-size: 16px; }

/* Fila de lista: tile elevado con ícono, texto y chevron gris (o el primario sólido si es la acción) */
.row { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 14px; border: 0; border-radius: var(--nu-radius); background: var(--nu-tile), var(--nu-bg); box-shadow: var(--nu-raise); color: #fff; text-align: left; }

/* Card con imagen de fondo: imagen + fade a oscuro + brillo del tile */
.card { position: relative; isolation: isolate; overflow: hidden; border-radius: var(--nu-radius); background: var(--nu-bg); box-shadow: var(--nu-raise); }
.card .img { position: absolute; inset: 0; z-index: -2; background: center / cover; }
.card::before { content: ''; position: absolute; inset: 0; z-index: -1; background: var(--nu-tile), linear-gradient(to right, rgb(12 12 14 / 0.94), rgb(12 12 14 / 0.84) 45%, rgb(12 12 14 / 0.4)); }

/* Estados comunes */
.x:focus-visible { outline: 2px solid var(--accent-fg); outline-offset: 2px; }
.x:disabled { opacity: 0.4; box-shadow: none; cursor: default; }
```

## Grano y acrílico
- **Grano** (`.nu-grain`): ruido fractal muy tenue en una capa `::before` detrás del contenido, más presente arriba a la izquierda. Va en superficies grandes que flotan (el panel de filtros del catálogo), no en controles.
- **Grabado** (relieve local): un contenedor puede redefinir `--nu-well`, `--nu-press`, `--nu-press-sm` y `--nu-raise-sm` para sus hijos (pozo más oscuro con labio de luz abajo-derecha). Ejemplo: `.filters-panel` en `/Users/monti/Documents/Dev/streamonte/packages/ui/src/catalog/Catalog.svelte`.
- **Sombra de chip** (`--chip-raise`, `--chip-raise-hover`): la define el contenedor y la leen las pastillas (`PillMenu`, `GenrePicker`), con `--nu-raise-sm` de respaldo. Es más corta que la elevada y no mancha el borde del panel.
- **Acrílico** (`.ac-face`): letra blanca por degradé recortado (`--ac-text`), íconos SVG hijos directos en `--amber`, sin glow. El brillo lo pone el estado, por `filter`:
  - `--ac-on` prendido (botones en reposo, opción elegida), `--ac-dim` tenue (opciones no elegidas, segmento no elegido), `--ac-off` apagado (personitas fuera del nivel).
  - Al abrir un menú o elegir un segmento, `ac-struggle` (0,7 s): se enciende en un fundido parejo, sin parpadeo. La opción elegida arranca 0,12 s después y las demás pasan a tenue (`ac-dim-in`).
  - Menú: aparece con `ac-float-in`, una sombra que pasa de plana a flotante con rebote (`--ac-breathe`), y la opción elegida se hunde con `ac-sink`. El botón baja al ras mientras está abierto.
  - Por partes (`PillMenu split`): la cara no lleva filtro y lo toma cada `.ac-part`; las `.ac-part.flick` se encienden cada una con su retraso `--d` (las personitas de votos). Un hijo con filtro propio no toma el degradé del padre, así que los textos de las partes llevan su `.ac-face`.
  - Texto solo para lectores dentro de una cara acrílica: `font-size: 0`, porque si no el degradé recortado lo pinta igual.
  - Alto contraste (`forced-colors`): sin degradé ni filtro, con el texto del sistema.

## Ejemplos reales
- Primario sólido cuadrado (▶) en la barra de opciones, controles redondos en aro, Deshacer sólido: `/Users/monti/Documents/Dev/streamonte/packages/ui/src/catalog/RecentRow.svelte`.
- Opciones iguales (`.nu-opt`), la recomendada con filo ámbar: `/Users/monti/Documents/Dev/streamonte/packages/ui/src/subs/NativeSubs.svelte`; "Buscar más" = secundario neu: `/Users/monti/Documents/Dev/streamonte/packages/ui/src/subs/SubsPicker.svelte`.
- Input hundido con cruz redonda, segmentado de chips, filas tile con póster y chevron gris, desplegable que flota: `/Users/monti/Documents/Dev/streamonte/packages/ui/src/catalog/Search.svelte`.
- Diálogo que flota, tiles con imagen + fade, fade lateral que tapa los pósters bajo el texto, ícono en pozo, "Todos" neu elevado (`.nu-lift`), volver y cerrar redondos (`.nu-round`): `/Users/monti/Documents/Dev/streamonte/packages/ui/src/catalog/GenrePicker.svelte`.
- Panel de filtros que flota con pastillas `.nu-lift`: `/Users/monti/Documents/Dev/streamonte/packages/ui/src/catalog/Catalog.svelte` (`.filters-panel`) + `/Users/monti/Documents/Dev/streamonte/packages/ui/css/components.css`.
- Selector del desktop (`.pk*`: panel que flota, ‹ redondo, opciones iguales `.nu-opt` con la preseleccionada en filo ámbar, pasos hundidos con barra ámbar fina, qué se va a abrir en texto apagado): `/Users/monti/Documents/Dev/streamonte/ui/styles.css` + `/Users/monti/Documents/Dev/streamonte/ui/src/audio-picker.ts`.

## Do / Don't
- Do: usar los tokens `--nu-*` y las clases `.nu-solid`, `.nu-lift`, `.nu-round`; si falta una sombra, agregarla a `tokens.css` con un comentario de cuándo usarla.
- Do: un solo primario sólido ámbar por tarjeta/paso (la acción principal); lo demás neu o ghost.
- Do: paneles y diálogos con `--nu-float`; lo elegible/recomendado elevado; contenedores, inputs y lo demás hundido.
- Do: hover que eleva o ilumina (`--nu-raise-hover`, `--nu-solid-shadow-hover`); `:active` que hunde (`--nu-press*`, `--nu-solid-press`).
- Do: texto sobre imagen con fade a oscuro y blanco puro; dar `id` a todo elemento interactivo.
- Don't: ámbar lleno para algo que no sea la acción principal, ni cambiar el ámbar de contenido (★, cinta, ícono de tipo) a relleno.
- Don't: `background: var(--accent)` ni ningún azul lleno; bordes azules para marcar lo elegido.
- Don't: vidrio esmerilado (frosted) en botones; botones con fondo plano + borde (`.btn` viejo) ni pill blanca sólida para el activo.
- Don't: tintes azulados en superficies (el carbón es neutro); hover gris lavado (fondo claro plano) ni tintes de color sobre imágenes.
- Don't: bordes iluminados (filo claro arriba, borde degradado de luz) ni píldoras 999 px.
- Don't: sombras sueltas inventadas en el componente cuando existe el token.

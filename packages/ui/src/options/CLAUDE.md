# options/ — lista de opciones de torrents (web ↔ desktop)
Fila y lista de opciones; CSS en `packages/ui/css/options.css`.

## Para X → andá a Y
- Idioma de la fila (✓ Audio latino, Gallego, Español sin aclarar, botón "Confirmar audio latino", subs) → `row.ts` `langTags` → dibuja `OptionRow.svelte`. Estado y textos del audio: `../audio.ts` (`audioState`, `LAT_BADGE`). CSS: `../../css/options.css` (`.cat-audio`, `.cat-confirm`, `.cat-lang`).
- ¿Se busca latino (pasos o filtro "Audio latino")? → `../flow/flow-model.ts` `seeksLatino`: única condición que muestra lo del audio y esconde lo de subs (badges, chip "Subs ES", "Buscar sub ES", "¿Trae subs?").
- Resolución, qué muestra cada fila, textos comunes (`hdrText`, `bestText`, `heavyText`, botón de leer pistas `readButton`, vacío `noMatches`) → `row.ts`. Tamaño: `humanBytes` (`../format.ts`, siempre es-AR). Fila/lista → `OptionRow.svelte`, `OptionsList.svelte`.
- Carga y updates en vivo → `options-load.ts` (`getApi().options.load`). Salud estimada → `health.ts` (puro).
- "hace X" → `since.ts`.
- "?" de la fila (todos los datos del torrent, por secciones) → `info.ts` (`optionInfo` + `extra` de cada app) → `OptionInfo.svelte` (`Sheet`); CSS `.cat-info-q`, `.oi-*`.

## Relación
Usa `rank.ts`, `audio.ts`, `latino.ts`. Lo usan la web (`Torrents.svelte`) y el desktop (`StreamsPanel`, `FlowScreen`).

## Trampas
- `Mid`/`Action` de la fila son solo desktop (`capabilities.speedTests`).
- `AudioState` es solo lo que se muestra; orden y match miran `LatState` (sin "leído" ni "leyendo").
- El globito vive dentro del badge: nada de `overflow: hidden` ahí (el destello se recorta en `.cat-sheen`).
- Es la misma lista en las dos apps: un cambio acá cambia las dos.

## Cómo se prueba
`options.test.ts` (fixture `ui/mock/events__catalog_streams__*`), `health.test.ts`, `*.flow.test.ts`.

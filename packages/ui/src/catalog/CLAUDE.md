# catalog/ — grilla, filtros y buscador compartidos
Pantalla de inicio de las dos apps: estado en `store.ts` (sin Svelte) + `catalog.svelte.ts` (`$state`), vista en `Catalog.svelte`.

## Para X → andá a Y
- Filtros (tipo, orden, años, votos, idioma) → `filters.ts`, `Segmented`/`Since.svelte`, pastillas con menú (votos, orden) `PillMenu.svelte`; piso de votos → `votes.ts`.
- Buscador con desplegable → `Search.svelte`. Búsquedas recientes (buscador vacío) → `SearchHistory.svelte` (vista), `search-history.ts` (reglas y clave). Estado y acciones (buscar, paginar) → `store.ts`. Tarjeta del póster → `Grid.svelte`; hover → `CardInfo.svelte` + `card-info.ts`.
- Géneros y subgéneros → `GenrePicker.svelte`, `subgenres.ts`, `genre-art.ts`. "Vistos" → `RecentRow.svelte`, `recent.ts`.

## Relación
Usa `api.ts`. Lo montan `web/src/routes/+page.svelte` y `ui/src/catalog-mount.ts`. Con género, `BrowseFilters.interests` va a IMDb (`server/interests.ts` / `catalog/interests.rs`).

## Trampas
- Fade a oscuro en baldosas con imagen (`packages/ui/CLAUDE.md`).
- `Grid` pide ficha y premios al ver la tarjeta (~0,4 s, de a 3); el hover la monta tras 250 ms.

- Búsquedas recientes: las abre un gesto en el input (click, lupa, Tab), no el foco solo (la app puede enfocarlo). Se guardan solo al abrir un título, elegir una persona o Enter. Sin `historyKey` (catálogos de `/dev`) viven en memoria.
- Historial (`HistoryList.svelte`) es otra cosa: las películas marcadas "La vi".

## Cómo se prueba
`card-info.test.ts` (fixtures `ui/mock/`); `ui/src/catalog-store.test.ts` prueba `store.ts`.

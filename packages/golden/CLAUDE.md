# packages/golden — vectores Rust ↔ web
`<nombre>.json` = `[{ "in", "out", "nota"?, "diverge"? }]`. **Rust manda**: el JSON sigue a Rust.

## Para X → andá a Y (lado Rust ↔ lado web)
- `release` — `catalog/normalize.rs parse` ↔ `web/.../torrents.ts parse` (lector Rust: `crates/core/tests/it/golden.rs`).
- `spanish_variant` — `audio.rs` ↔ `packages/ui/src/latino.ts` (sin `diverge`: una sola regla de latino).
- `other_film`, `merge` — `catalog/aggregate.rs` ↔ `torrents.ts`.
- `providers_ar`, `people` — `catalog/tmdb.rs` ↔ `tmdb/title.ts`.
- `show_status` — `seasons.rs` ↔ `tmdb/title.ts`. `awards` — `catalog/awards.rs` ↔ `server/awards.ts`. `episode_ratings` — `catalog/episode_ratings.rs` ↔ `server/episode-ratings.ts`.
- `sub_lang` — `subtitles/providers/lang.rs` ↔ `torbox/client.ts isSpanishSub`. `mkv` — `catalog/mkv.rs` ↔ `server/mkv.ts`.
- `interests`, `small_poster`, `similar_subgenres` (`rank_similar` ↔ `rankSimilar`) — `catalog/interests.rs` ↔ `server/interests.ts`. `opensubs_org` — `opensubtitles_org.rs` ↔ `server/subs.ts`.
- `sub_match` — `subtitles/golden.rs` (`release_match`, `fit_by_timing`, `rank_order`) ↔ `packages/ui/src/sub-match.ts`. `torbox_pick` — `engine/mod.rs pick_video` (vía `catalog/torbox.rs pick_file`; `main_video` sin episodio)/`pick_audio` ↔ `torbox/client.ts pick`, `torbox/link.ts pickAudio`. `addons` — `config.rs default_addons` ↔ `server/torrents.ts ADDONS` (solo verificada). `show_status_cinemeta` — `seasons.rs cinemeta_status` ↔ `ui/src/tauri-adapt.ts STATES` (`ui/src/golden-status.test.ts`).
- Lector web: `web/src/lib/server/golden.test.ts` y `golden-rules.test.ts`. Los pares exactos: `rg -n '<nombre>.json'`.

## Agregar o cambiar uno
Cambio en Rust → actualizar el JSON → `cargo nextest run -p streamonte-core golden` y `pnpm test` en `web/` (o `sh scripts/check.sh full`).

## Trampas
- No editar un golden para que pase la web: el caso lleva `diverge` (se salta en web y se lista al final).
- `include_str!` usa rutas relativas a la profundidad del `.rs`: moverlo rompe el path.
- Sin golden por no haber equivalente puro en la web: `catalog/torbox.rs` `in_cache` y `seasons.rs build_index` ↔ `imdb.ts buildIndex` (lee y escribe archivos).

# Receta: variantes de UI en `/dev` (elegir un diseño viendo el componente real)

Para decidir entre varias versiones visuales de un componente compartido (panel, hoja, tarjeta) antes de tocarlo. Solo en `pnpm dev` (`web/src/routes/dev/+layout.ts` da 404 en producción). Cada variante es un iframe de celu (360 px por defecto) que carga el componente REAL con datos falsos: media queries, `matchMedia` y portales a `body` andan como en el teléfono, sin reglas copiadas ni parches.

## Piezas (`web/src/routes/dev/`)
- `Gallery.svelte`: la grilla de iframes con rótulo (nombre + por qué). Props: `title`, `frame`, `groups`, `width` (360), `height` (fijo; sin él, el alto del contenido), `query` (p. ej. `open=1`).
- `harness.ts`: tipos `Variant` / `VariantGroup` y `frameVariant()` (lee `?v=`, pone `<html data-v>`). Un grupo con `width` propio muestra otro ancho en la misma galería (celu + escritorio, ver `cinta/`); sus ids pasan a `dev-<id>-<width>`. El ancho de escritorio tiene que superar el corte de media query del componente (p. ej. 760 si corta en 720).
- `fake-catalog.ts`: `fakeCatalogStore(storageKey)`: store del catálogo sobre `packages/ui/test/fake-api.ts`, con pósters reales de TMDB por género.
- `+page.svelte`: índice de áreas. Por área (`filtros/`, `generos/`): `+page.svelte` (galería), `frame/+page.svelte` (el componente solo), `variants.ts` (lista), `variants.css` (overrides).

## Área nueva
1. `dev/<área>/variants.ts`: `export const GROUPS: VariantGroup[] = [{ variants: [{ id: 'a', name: 'A · Actual', why: '…' }, …] }]`.
2. `dev/<área>/+page.svelte`:
   ```svelte
   <script lang="ts">
   	import Gallery from '../Gallery.svelte';
   	import { GROUPS } from './variants.ts';
   </script>
   <Gallery title="Tarjeta · variantes (celu, 360 px)" frame="/dev/<área>/frame" groups={GROUPS} />
   ```
3. `dev/<área>/frame/+page.svelte`:
   ```svelte
   <script lang="ts">
   	import Tarjeta from '$ui/<carpeta>/Tarjeta.svelte';
   	import { frameVariant } from '../../harness.ts';
   	import { fakeCatalogStore } from '../../fake-catalog.ts';
   	import '../variants.css';
   	const store = fakeCatalogStore(`streamonte.dev.<área>.v-${frameVariant()}`);
   </script>
   <div class="page"><Tarjeta {store} /></div>
   <style>.page { padding: 6px 16px 1px; }</style>
   ```
   Margen de la página real (16 px). Si no usa el catálogo, armar su Api con `fakeApi` igual que `fake-catalog.ts`. Algo que hay que abrir: `query="open=1"` en la galería + un clic en `onMount` del frame (ver `generos/frame/`).
   - Estado inicial: `store.setFilters({ from: 120 })` / `store.setGenre(...)` en el frame (ver `cinta/frame/`).
   - Si en la app el componente vive dentro de un contenedor que redefine tokens `--nu-*` (p. ej. `.filters-panel`), envolverlo en el frame con esos mismos tokens; si no, se ve otro material.
   - Sombras grandes (`--nu-float`): dar aire abajo en `.page` (el iframe toma el alto del body y las corta).
4. Sumar el área al índice `dev/+page.svelte`.

## Variante nueva
- Entrada en `variants.ts` (letra siguiente, nombre corto, por qué en una línea) y su bloque en `variants.css`:
  ```css
  /* ── F · Lista compacta ── */
  :root[data-v='f'] {
  	.g-head { min-height: 52px; }
  }
  ```
- Adentro, los selectores tal cual los del componente (portar = copiar). Base común a varias: `:root:is([data-v='m'], [data-v='n']) { … }`. Sin bloque = la A.
- Estilo: seguir `docs/estilo/README.md` (tokens `--nu-*`, recetas, do/don't).

## Flujo
1. Variantes en `/dev/<área>`; la A es siempre el diseño actual.
2. El usuario elige (o pide mezclas: grupo nuevo en `variants.ts`).
3. Portar al componente real "como si fuera el original": mover las reglas a su `<style>` en el lugar que corresponde (en su media query si es de celu), borrar las que la elegida deja muertas, sin `!important` ni selectores de más. Si la variante depende de trucos de CSS (`:has`, `display: contents`, ocultar con `opacity: 0`), proponer el cambio de marcado en vez de llevar el truco.
4. Sacar la columna adoptada (y su bloque CSS): la A pasa a ser lo nuevo; actualizar su `why`.
5. Verificar: navegador integrado en `/dev/<área>` (y la pantalla real) + `sh scripts/check.sh` + `node scripts/scenes.mjs --contracts --changed`.

<script lang="ts">
	// La cinta de años REAL (`Since`) con datos falsos, sola (lo carga la galería `/dev/cinta` en un iframe, `?v=<id>`).
	// Desde hace 10 años, para que se vean el rango, las décadas y "hoy".
	import Since from '$ui/catalog/Since.svelte';
	import { frameVariant } from '../../harness.ts';
	import { fakeCatalogStore } from '../../fake-catalog.ts';
	import '../variants.css';

	const store = fakeCatalogStore(`streamonte.dev.cinta.v-${frameVariant()}`);
	store.setFilters({ from: 120, to: 0 });
</script>

<!-- Margen de la página real (16 px) y el panel de filtros alrededor, con su relieve grabado (tokens de `.filters-panel`
     en `FiltersPanel.svelte`): la cinta se ve sobre el mismo material que en la home. -->
<div class="page">
	<div class="panel"><Since {store} onset={(changes) => store.setFilters(changes)} /></div>
</div>

<style>
	.page { padding: 10px 16px 64px; } /* abajo: aire para la sombra que flota del panel */
	.panel {
		--nu-well: rgb(0 0 0 / 0.3);
		--nu-press: inset 5px 6px 12px rgb(0 0 0 / 0.7), inset 1px 1px 2px rgb(0 0 0 / 0.6), inset -1px -1px 0 rgb(255 255 255 / 0.06);
		--nu-press-sm: inset 2px 3px 6px rgb(0 0 0 / 0.65), inset 1px 1px 1px rgb(0 0 0 / 0.5), inset -1px -1px 0 rgb(255 255 255 / 0.05);
		--nu-raise-sm: inset 1px 1px 0 rgb(255 255 255 / 0.07), inset -1px -1px 0 rgb(0 0 0 / 0.35), 6px 8px 16px rgb(0 0 0 / 0.58), 2px 2px 4px rgb(0 0 0 / 0.36);
		padding: 14px;
		border-radius: calc(var(--nu-radius) + 14px);
		background: var(--nu-tile), var(--nu-bg);
		box-shadow: var(--nu-float);
	}
	@media (max-width: 720px) {
		.panel { padding: 10px; border-radius: calc(var(--nu-radius) + 10px); }
	}
</style>

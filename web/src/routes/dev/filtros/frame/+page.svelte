<script lang="ts">
	// Un panel de filtros REAL con datos falsos, solo (lo carga la galería `/dev/filtros` en un iframe, `?v=<id>`).
	import FiltersPanel from '$ui/catalog/FiltersPanel.svelte';
	import { frameVariant } from '../../harness.ts';
	import { fakeCatalogStore } from '../../fake-catalog.ts';
	import '../variants.css';

	const store = fakeCatalogStore(`streamonte.dev.filters.v-${frameVariant()}`);
</script>

<!-- Margen de la página real en celu (16 px a los costados). -->
<div class="page">
	<FiltersPanel
		{store}
		onfilters={(changes) => store.setFilters(changes)}
		ongenre={(genre, subs) => store.setGenre(genre, subs)}
		onquery={(raw) => store.setQuery(raw)}
		onclear={() => store.clearSearch()}
		onpick={(p) => store.pickPerson({ id: p.id, name: p.name, photo: p.photo, role: p.role })}
		onopen={() => {}}
	/>
</div>

<style>
	.page { padding: 6px 16px 1px; }
</style>

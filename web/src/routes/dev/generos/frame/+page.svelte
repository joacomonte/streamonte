<script lang="ts">
	// La hoja de géneros REAL con datos falsos, sola (lo carga la galería `/dev/generos` en un iframe, `?v=<id>`). Con
	// `?open` arranca abierta. Drama aplicado, para ver el género elegido.
	import { onMount } from 'svelte';
	import GenrePicker from '$ui/catalog/GenrePicker.svelte';
	import { frameVariant } from '../../harness.ts';
	import { fakeCatalogStore } from '../../fake-catalog.ts';
	import '../variants.css';

	const store = fakeCatalogStore(`streamonte.dev.generos.v-${frameVariant()}`);
	store.setGenre('drama', []);
	onMount(() => {
		if (new URLSearchParams(location.search).has('open')) document.querySelector<HTMLButtonElement>('#cat-genre')?.click();
	});
</script>

<div class="page">
	<GenrePicker {store} onpick={(genre, subs) => store.setGenre(genre, subs)} />
</div>

<style>
	.page { padding: 16px; }
</style>

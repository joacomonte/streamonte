<script lang="ts">
	// Lista de opciones de torrents (web y desktop): una fila por opción con clave = hash, así un cambio de datos rehace solo
	// lo que cambió y no la lista entera. `lead`: la primera es la destacada (grande y elevada) y el resto queda hundido.
	import OptionRow from './OptionRow.svelte';
	import type { OptionRowView } from './row.ts';

	let { rows, id, lead = false }: { rows: OptionRowView[]; id?: string; lead?: boolean } = $props();
</script>

<ul {id} class="cat-options" class:lead>
	{#each rows as row (row.hash)}
		<OptionRow {row} />
	{/each}
</ul>

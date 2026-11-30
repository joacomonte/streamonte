<script lang="ts">
	// Galería de la cinta de años "Estrenos desde" (`Since`): cada variante en su iframe (`frame/`), en celu y en escritorio.
	import Gallery from '../Gallery.svelte';
	import { GROUPS } from './variants.ts';
</script>

<Gallery title="Cinta de años · variantes (celu 360 px y escritorio 760 px)" frame="/dev/cinta/frame" groups={GROUPS} />

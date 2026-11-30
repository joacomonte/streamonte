<script lang="ts">
	// Galería del panel de filtros (`FiltersPanel`): cada variante en su iframe de celu (`frame/`).
	import Gallery from '../Gallery.svelte';
	import { GROUPS } from './variants.ts';
</script>

<Gallery title="Filtros · variantes (celu, 360 px)" frame="/dev/filtros/frame" groups={GROUPS} />

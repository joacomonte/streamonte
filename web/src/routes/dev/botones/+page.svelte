<script lang="ts">
	// Galería del botón ícono redondo (`.nu-round`): cada variante en su iframe (`frame/`).
	import Gallery from '../Gallery.svelte';
	import { GROUPS } from './variants.ts';
</script>

<Gallery title="Botón redondo · variantes (celu, 360 px)" frame="/dev/botones/frame" groups={GROUPS} />

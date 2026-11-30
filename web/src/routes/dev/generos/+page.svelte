<script lang="ts">
	// Galería de la hoja de géneros (`GenrePicker`): cada variante en su iframe de celu, con la hoja ya abierta (`open=1`).
	import Gallery from '../Gallery.svelte';
	import { GROUPS } from './variants.ts';
</script>

<Gallery title="Géneros · variantes de la hoja (celu, 360 px)" frame="/dev/generos/frame" groups={GROUPS} height={760} query="open=1" />

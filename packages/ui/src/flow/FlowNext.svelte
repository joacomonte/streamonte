<script lang="ts">
	// Acciones bajo el resultado (2026-12-01, variante 5B de design/ficha-variantes.html): primario ámbar ancho "Siguiente mejor
	// opción" (con qué trae la siguiente) y, debajo, "Ver toda la lista (N)" neu elevado. Las mismas en web y desktop.
	import Icon from '../components/Icon.svelte';
	import type { FlowButton } from './types.ts';

	let { next, all }: { next: FlowButton; all: FlowButton } = $props();
</script>

<div class="flow-next">
	<button id={next.id} type="button" class="nu-solid wide" title={next.title} disabled={next.disabled} onclick={next.onclick}>
		<Icon name={next.icon} size={20} />
		<span class="tx"><b>{next.text}</b>{#if next.small}<small>{next.small}</small>{/if}</span>
		<Icon name="next" size={20} />
	</button>
	<button id={all.id} type="button" class="nu-lift all" title={all.title} onclick={all.onclick}>
		<span class="all-in"><Icon name={all.icon} size={16} />{all.text}</span>{#if all.count != null}<span class="count">{all.count}</span>{/if}
	</button>
</div>

<style>
	.flow-next { display: grid; gap: 12px; margin-top: 18px; }
	.wide { justify-content: flex-start; gap: 12px; width: 100%; height: 60px; padding: 0 16px; font: inherit; font-weight: 750; text-align: left; cursor: pointer; }
	.wide :global(svg) { flex: none; }
	.tx { display: grid; gap: 2px; flex: 1; min-width: 0; }
	.tx b { font-size: 14.5px; }
	.tx small { overflow: hidden; font-size: 12px; font-weight: 600; opacity: 0.72; white-space: nowrap; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
	/* Al final del ranking: sin relieve ni hover, apagado. */
	.wide:disabled { opacity: 0.45; box-shadow: none; transform: none; cursor: default; }
	.all { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; height: 48px; padding: 0 14px; font: inherit; font-size: 14px; font-weight: 650; cursor: pointer; }
	.all-in { display: inline-flex; align-items: center; gap: 8px; }
	.all-in :global(svg) { color: var(--muted); }
	.count { display: inline-grid; place-items: center; min-width: 26px; height: 22px; padding: 0 6px; border-radius: var(--r-xs); background: rgb(0 0 0 / 0.3); box-shadow: var(--nu-press-sm); color: rgb(255 255 255 / 0.8); font-size: 12px; font-weight: 750; font-variant-numeric: tabular-nums; }
</style>

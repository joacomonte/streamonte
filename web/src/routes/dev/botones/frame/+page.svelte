<script lang="ts">
	// Los botones redondos REALES (`.nu-round`) a sus tamaños de la app, sobre la página (`--bg`) y sobre un panel
	// (`--nu-bg`). Lo carga la galería `/dev/botones` en un iframe (`?v=<id>`).
	import Icon from '$ui/components/Icon.svelte';
	import { frameVariant } from '../../harness.ts';

	frameVariant();
	const BUTTONS = [
		{ id: 'close', icon: 'close', px: 38, icon_px: 16, what: 'Cerrar géneros' },
		{ id: 'back', icon: 'back', px: 38, icon_px: 18, what: 'Volver géneros' },
		{ id: 'sheet', icon: 'close', px: 34, icon_px: 20, what: 'Cerrar hoja' },
		{ id: 'arrow', icon: 'back', px: 34, icon_px: 18, what: 'Flecha recientes' },
		{ id: 'knob', icon: 'back', px: 44, icon_px: 20, what: 'Apilar' },
		{ id: 'side', icon: 'close', px: 48, icon_px: 20, what: 'Cerrar ficha' },
		{ id: 'gear', icon: 'gear', px: 44, icon_px: 20, what: 'Ajustes (cabecera)' },
		{ id: 'tour-back', icon: 'back', px: 40, icon_px: 22, what: 'Atrás bienvenida' },
		{ id: 'stop', icon: 'stop', px: 36, icon_px: 14, what: 'Frenar análisis' },
		{ id: 'x', icon: 'close', px: 32, icon_px: 14, what: 'Acción carta' },
		{ id: 'clear', icon: 'close', px: 24, icon_px: 13, what: 'Limpiar búsqueda' }
	] as const;
</script>

{#snippet row(on: string)}
	<div class="row">
		{#each BUTTONS as b (b.id)}
			<span class="cell">
				<button id="dev-round-{on}-{b.id}" type="button" class="nu-round" style:width="{b.px}px" style:height="{b.px}px" aria-label={b.what}><Icon name={b.icon} size={b.icon_px} /></button>
				<small>{b.px}</small>
			</span>
		{/each}
	</div>
{/snippet}

<div class="page">
	<h2>Página · --bg</h2>
	{@render row('bg')}
	<div class="panel">
		<h2>Panel · --nu-bg</h2>
		{@render row('panel')}
	</div>
</div>

<style>
	.page { padding: 16px 16px 48px; }
	h2 { margin: 0 0 14px; font-size: 12px; font-weight: 700; color: var(--muted); }
	.row { display: flex; flex-wrap: wrap; align-items: center; gap: 22px 26px; margin-bottom: 28px; }
	.cell { display: grid; justify-items: center; gap: 10px; }
	small { font-size: 10.5px; color: var(--dim); }
	.panel { margin-top: 8px; padding: 18px 16px 4px; border-radius: calc(var(--nu-radius) + 14px); background: var(--nu-tile), var(--nu-bg); box-shadow: var(--nu-float); }
</style>

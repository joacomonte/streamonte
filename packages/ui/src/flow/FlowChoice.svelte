<script lang="ts">
	// Tarjeta de un paso (conexión, audio, "sin latino"): ícono + título (+ badge) + subtítulo (+ nota).
	import Icon from '../components/Icon.svelte';
	import type { IconName } from '../components/icons.ts';
	import FlowTile from './FlowTile.svelte';
	import { t } from '../i18n/runtime.ts';
	import type { FlowChip, FlowChoiceProps } from './types.ts';

	let { id, title, sub, tile, tone, i, badge = null, note = null, chips = null, primary = false, recommended = false, picked = false, disabled = false, onclick }: FlowChoiceProps = $props();
	const CHIP_ICON: Record<FlowChip['kind'], IconName> = { ok: 'check', maybe: 'search', slow: 'clock', res: 'monitor' };
	const max = $derived(tile.kind === 'net' && tile.level === 4);
</script>

<button {id} type="button" class="choice net" class:nu-solid={primary} class:nu-lift={!primary} class:picked class:max class:off={disabled} {disabled} style="--lvl: {tone}; --i: {i}" {onclick}>
	<FlowTile {tile} />
	<span class="txt">
		<strong>{title}{#if recommended}<span class="rec">{t('Recomendado')}</span>{/if}{#if badge}<span class="slow">{badge}</span>{/if}</strong>
		{#if chips?.length}
			<span class="chips"><span class="sr">{sub}</span>{#each chips as c, k (k)}<span class="chip {c.kind}" title={c.title ?? null} style="--k: {k}"><Icon name={CHIP_ICON[c.kind]} size={12} />{c.text}</span>{/each}</span>
		{:else}
			<span class="muted">{sub}</span>
		{/if}
		{#if note}<span class="muted note">{note}</span>{/if}
	</span>
</button>

<style>
	/* Tarjeta neu (docs/estilo): la recomendada es el primario sólido ámbar (`.nu-solid`), el resto elevado neutro (`.nu-lift`).
	   Las clases globales ponen sombra, hover y active; acá se reafirma lo que el `.choice` scoped pisaría (radio, transición)
	   y el tamaño de tarjeta. El ícono va en su pozo hundido (FlowTile). */
	.choice { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; min-height: 64px; padding: 12px 14px; border: 0; border-radius: var(--nu-radius); text-align: left; transition: box-shadow 0.25s var(--out), transform 0.25s var(--out); }
	.choice strong { display: inline-flex; align-items: center; gap: 8px; font-size: 15px; }
	.choice .muted { font-size: 12.5px; line-height: 1.35; }
	.choice.nu-lift { background: var(--nu-tile), var(--nu-bg); }
	.choice.nu-solid { height: auto; justify-content: flex-start; gap: 12px; border-radius: var(--nu-solid-radius); font-weight: inherit; letter-spacing: normal; }
	.choice.nu-solid .muted { color: color-mix(in srgb, var(--nu-solid-fg) 76%, transparent); font-weight: 550; }
	.choice.nu-solid :global(.tile) { background: rgb(0 0 0 / 0.14); color: var(--nu-solid-fg); }
	/* Entrada escalonada (`--i`); el ícono va en el color del nivel (`--lvl`). */
	.net { flex-direction: row; align-items: center; gap: 12px; animation: net-rise 0.36s var(--out) both; animation-delay: calc(var(--i) * 50ms); }
	.net .txt { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
	.net.max :global(.bar.lit:nth-child(4)) { animation: bar-up 0.3s var(--out) both, bar-pulse 2.4s ease-in-out infinite; animation-delay: calc(var(--i) * 50ms + 350ms), 1.2s; }
	.net:active { transform: scale(0.97); }
	/* Elegida (web, antes de pasar): el pozo se hunde más y las barras destellan. */
	.net.picked :global(.tile) { box-shadow: var(--nu-press); transform: scale(1.06); }
	.net.picked :global(.bar.lit) { animation: bar-flash 0.22s var(--ease); }
	/* Deshabilitada: atenuada y plana (le gana al hover/active de `.nu-lift`). */
	.choice.off { opacity: 0.55; box-shadow: none; transform: none; }
	/* Badge y chips: etiquetas hundidas (`docs/estilo` `.tag`); el color va en el texto: ✓ seguras y "al instante" en verde,
	   "tarda más" en ámbar, a revisar y resolución en gris. Los chips entran de a uno. */
	.slow, .chip { border: 0; border-radius: var(--r-xs); background: rgb(0 0 0 / 0.3); box-shadow: var(--nu-press-sm); font-weight: 700; }
	.rec { font-size: 11px; font-weight: 700; color: var(--amber); }
	.slow { padding: 1px 7px; font-size: 10.5px; color: var(--green); }
	.chips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 1px; }
	.chip { display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 8px; color: rgb(255 255 255 / 0.78); font-size: 11.5px; white-space: nowrap; font-variant-numeric: tabular-nums; animation: chip-in 0.35s var(--out) both; animation-delay: calc(var(--i) * 50ms + 120ms + var(--k) * 45ms); }
	.chip.ok { color: var(--green); }
	.chip.slow { color: var(--amber); }
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
	@keyframes chip-in { from { opacity: 0; transform: scale(0.8); } }
	@keyframes net-rise { from { opacity: 0; transform: translateY(8px); } }
	/* Mismo nombre que en FlowTile: Svelte los hashea por componente, así que acá se repiten a propósito. */
	@keyframes bar-up { from { transform: scaleY(0); } }
	@keyframes bar-pulse { 50% { opacity: 0.45; } }
	@keyframes bar-flash { 40% { transform: scaleY(0.55); } }
	@media (prefers-reduced-motion: reduce) { .chip, .net, .net.max :global(.bar.lit:nth-child(4)), .net.picked :global(.bar.lit) { animation: none; } .net:active, .net :global(.tile) { transform: none; } }
</style>

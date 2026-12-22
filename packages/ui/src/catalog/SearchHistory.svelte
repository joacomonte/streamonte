<script lang="ts">
	// Búsquedas recientes: desplegable chico del buscador vacío (`Search.svelte` decide cuándo). Tocar una la escribe; la cruz
	// la quita. Los botones frenan el blur (`preventDefault`), así en el celu el teclado no se cierra.
	import Icon from '../components/Icon.svelte';
	import { t } from '../i18n/runtime.ts';

	interface Props {
		/** La más nueva primero. */
		items: string[];
		onpick: (q: string) => void;
		onforget: (q: string) => void;
		onclear: () => void;
	}
	let { items, onpick, onforget, onclear }: Props = $props();
	const hold = (e: PointerEvent) => e.preventDefault();
</script>

<div id="cat-q-history" class="recent" role="dialog" aria-labelledby="cat-q-history-title" tabindex="-1" onpointerdown={hold}>
	<div class="top">
		<span id="cat-q-history-title">{t('Búsquedas recientes')}</span>
		<button id="cat-q-history-clear" type="button" class="all" onclick={onclear}>{t('Borrar todo')}</button>
	</div>
	<ul>
		{#each items as q, i (q)}
			<li>
				<button id="cat-q-history-{i}" type="button" class="pick" onclick={() => onpick(q)}><Icon name="history" size={15} /><span>{q}</span></button>
				<button id="cat-q-history-remove-{i}" type="button" class="x nu-round" aria-label={t('Quitar «{q}» de las búsquedas recientes', { q })} onclick={() => onforget(q)}><Icon name="close" size={11} /></button>
			</li>
		{/each}
	</ul>
</div>

<style>
	.recent {
		--row: 38px;
		position: absolute;
		top: calc(100% + 8px);
		left: 0;
		width: min(340px, 90%);
		max-height: calc(100dvh - 140px);
		overflow-y: auto;
		padding: 6px;
		border-radius: calc(var(--nu-radius) + 6px);
		background: var(--nu-tile), var(--nu-bg);
		box-shadow: var(--nu-float);
		outline: none;
		transform-origin: top left;
		animation: recent-in 0.2s var(--out);
		scrollbar-width: thin;
	}
	@keyframes recent-in { from { opacity: 0; transform: translateY(-6px) scale(0.98); } }
	.top { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-left: 10px; color: var(--muted); font-size: 12px; font-weight: 650; }
	.all { min-height: 30px; padding: 0 10px; border: 0; border-radius: var(--nu-radius); background: none; color: var(--dim); font: inherit; cursor: pointer; transition: color 0.2s; }
	ul { margin: 0; padding: 0; list-style: none; }
	li { position: relative; }
	/* La fila entera elige; la cruz va encima, a la derecha (hermana, no adentro). */
	.pick { display: flex; align-items: center; gap: 10px; width: 100%; height: var(--row); padding: 0 44px 0 10px; border: 0; border-radius: var(--nu-radius); background: none; color: var(--text); font: inherit; font-size: 14px; text-align: left; cursor: pointer; transition: background 0.2s, box-shadow 0.2s; }
	.pick :global(svg) { flex: none; color: var(--dim); }
	.pick span { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
	.pick:active { background: var(--nu-well); box-shadow: var(--nu-press-sm); }
	/* En reposo solo la cruz: ocho discos con su sombra ensucian una lista tan chica. Al pasar sale el disco. */
	.x { position: absolute; top: calc((var(--row) - 22px) / 2); right: 10px; width: 22px; height: 22px; background: none; box-shadow: none; }
	/* Se ve de 22 px; se toca en todo el alto de la fila. */
	.x::after { content: ''; position: absolute; inset: calc((22px - var(--row)) / 2) -10px; }
	@media (hover: hover) {
		.x:hover { background: var(--nu-disc-face), var(--nu-bg); }
		.all:hover { color: var(--text); }
		.pick:hover { background: var(--nu-tile), var(--nu-bg); box-shadow: var(--nu-raise-sm); }
	}
	.pick:focus-visible, .all:focus-visible { outline: 2px solid var(--accent-fg); outline-offset: -2px; }
	/* Dedo: 44 px por fila. */
	@media (pointer: coarse), (max-width: 639px) {
		.recent { --row: 44px; }
		.all { min-height: 44px; }
	}
	@media (prefers-reduced-motion: reduce) { .recent { animation: none; } }
</style>

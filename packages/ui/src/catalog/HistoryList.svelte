<script lang="ts">
	// Historial (variante V1, 2026-12-09): las películas que el apodo marcó "La vi", de la más nueva a la más vieja, con
	// estrellas editables para puntuar o cambiar el puntaje. Sin tope: el contenedor scrollea. Lo montan el menú Historial
	// del desktop (`ui/src/components/HistoryMenu.svelte`) y la página /historial de la web; ellos cargan y guardan.
	import { t } from '../i18n/runtime.ts';
	import type { HistoryItem } from './recent.ts';
	import Stars from './Stars.svelte';

	interface Props {
		items: HistoryItem[];
		onrate: (item: HistoryItem, score: number) => void;
		/** Web: link a la ficha. */
		href?: (item: HistoryItem) => string;
		/** Desktop: abrir la ficha (sin `href` ni `onopen`, la fila no navega). */
		onopen?: (item: HistoryItem) => void;
		/** Prefijo de los ids (cada app tiene el suyo). */
		id: string;
	}
	let { items, onrate, href, onopen, id }: Props = $props();
	let broken = $state<Record<string, true>>({});

	const hue = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
	function when(at: string) {
		const days = Math.floor((Date.now() - Date.parse(at)) / 864e5);
		if (days <= 0) return t('hoy');
		if (days === 1) return t('ayer');
		if (days < 7) return t('hace {n} días', { n: days });
		return new Date(at).toLocaleDateString(document.documentElement.lang === 'en' ? 'en' : 'es-AR', { day: 'numeric', month: 'short', year: days > 300 ? 'numeric' : undefined });
	}
</script>

{#snippet head(h: HistoryItem)}
	<span class="mp" style:--h={hue(h.title)}>
		{#if h.poster && !broken[h.imdb]}<img src={h.poster} alt="" draggable="false" onerror={() => (broken[h.imdb] = true)} />{/if}
	</span>
	<span class="tx">
		<span class="tt">{h.title}</span>
		<span class="mm">{when(h.at)}{#if h.score === null}{' · '}<span class="pend">{t('sin puntuar')}</span>{/if}</span>
	</span>
{/snippet}

{#if items.length}
	<ul id="{id}-list" class="list">
		{#each items as h (h.imdb)}
			<li id="{id}-{h.imdb}" class="li" class:unrated={h.score === null}>
				{#if href}
					<a id="{id}-{h.imdb}-open" class="who" href={href(h)}>{@render head(h)}</a>
				{:else if onopen}
					<button id="{id}-{h.imdb}-open" type="button" class="who" onclick={() => onopen(h)}>{@render head(h)}</button>
				{:else}
					<span class="who">{@render head(h)}</span>
				{/if}
				<Stars id="{id}-{h.imdb}-stars" value={h.score} size="sm" onrate={(v) => onrate(h, v)} />
			</li>
		{/each}
	</ul>
{:else}
	<p id="{id}-empty" class="empty">{t('Todavía no marcaste ninguna película como vista. Tocá una en "Vistos recientemente" y elegí "La vi".')}</p>
{/if}

<style>
	.list { display: grid; gap: 2px; margin: 0; padding: 0; list-style: none; }
	.li { display: flex; align-items: center; gap: 10px; padding: 6px; border-radius: var(--r-sm); }
	@media (hover: hover) { .li:hover { background: rgb(255 255 255 / 0.04); } }
	.who { display: flex; flex: 1; align-items: center; gap: 10px; min-width: 0; color: var(--text); text-decoration: none; }
	button.who { padding: 0; border: 0; background: none; font: inherit; text-align: left; cursor: pointer; }
	.who:focus-visible { outline: 2px solid var(--nu-solid); outline-offset: 2px; border-radius: var(--r-sm); }
	.mp { position: relative; flex: none; width: 30px; height: 45px; overflow: hidden; border-radius: 4px; background: linear-gradient(160deg, hsl(var(--h, 30) 28% 30%), hsl(var(--h, 30) 22% 13%)); box-shadow: 0 2px 6px rgb(0 0 0 / 0.4); }
	.mp img { display: block; width: 100%; height: 100%; object-fit: cover; }
	.tx { display: grid; gap: 2px; min-width: 0; }
	.tt { overflow: hidden; font-size: 13px; font-weight: 650; white-space: nowrap; text-overflow: ellipsis; }
	.mm { font-size: 11.5px; color: var(--muted); white-space: nowrap; }
	.pend { color: var(--nu-solid); font-weight: 650; }
	.empty { margin: 8px 4px; font-size: 12.5px; line-height: 1.45; color: var(--muted); }
</style>

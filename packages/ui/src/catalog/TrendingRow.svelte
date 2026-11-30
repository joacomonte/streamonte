<script lang="ts">
	// "Tendencias" (`trending.ts`): sección de la fila de la home, a continuación de Películas y Series de "Vistos
	// recientemente" (`RecentRow.svelte`, que pone el rail con scroll y las flechas; 2026-11-29). Ranking numerado con el
	// número grande detrás del póster (variante D de docs/mockups/novedades/index.html), del alto de las cartas de la fila
	// (`--pw` / `--ph` de `RecentRow`). Tocar abre la ficha. Al desplegar una pila, la sección se corre con el ancho.
	import Icon from '../components/Icon.svelte';
	import { t } from '../i18n/runtime.ts';
	import { compactVotes, ratingText, type TrendingItem } from './trending.ts';

	interface Props {
		items: TrendingItem[];
		onopen: (item: TrendingItem) => void;
	}
	let { items, onopen }: Props = $props();
</script>

<div id="trending-row" class="trend" role="group" aria-labelledby="trending-h">
	<div id="trending-h" class="sec-h">{t('Tendencias')}</div>
	<div class="grp-items">
		{#each items as it, i (it.imdb)}
			{@const rating = ratingText(it)}
			<button id="trending-{it.imdb}" type="button" class="rk" class:wide={i >= 9} style:--i={i} aria-label={t('Puesto {n}: {t}', { n: i + 1, t: it.title })} onclick={() => onopen(it)}>
				<span class="num" aria-hidden="true">{i + 1}</span>
				<span class="in">
					<span class="pst">
						{#if it.poster}<img src={it.poster} alt="" loading="lazy" draggable="false" />{:else}<span class="pt">{it.title}</span>{/if}
					</span>
					<span class="m">
						<span class="mt">{it.title}</span>
						<span class="ms">
							{#if it.year}<span>{it.year}</span>{/if}
							{#if rating}<span class="rt"><Icon name="star" size={11} />{rating}</span>{/if}
							{#if it.imdbVotes}<span class="vt">{compactVotes(it.imdbVotes)}</span>{/if}
						</span>
					</span>
				</span>
			</button>
		{/each}
	</div>
</div>

<style>
	/* El encabezado a la altura de los de Películas y Series: `--row-head` es lo que ocupa el título de "Vistos" arriba. */
	.trend { flex: none; display: flex; flex-direction: column; padding-top: var(--row-head, 0px); }
	.sec-h { margin: 0 0 8px 2px; font-size: 13px; font-weight: 700; }
	.grp-items { display: flex; align-items: flex-start; gap: 12px; }
	.rk { flex: none; display: flex; align-items: flex-start; padding: 0; border: 0; background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; scroll-snap-align: start; animation: rise 0.45s var(--out) both; animation-delay: calc(min(var(--i), 8) * 40ms); }
	.rk:focus-visible { outline: 2px solid var(--nu-solid); outline-offset: 3px; border-radius: var(--r-md); }
	/* El número detrás, hueco (solo el trazo), asomando por la izquierda del póster; del alto del póster de la fila. */
	.num { flex: none; display: flex; align-items: flex-end; justify-content: flex-end; width: 50px; height: var(--ph, 156px); margin-right: -11px; font-size: 96px; font-weight: 800; line-height: 0.74; letter-spacing: -0.04em; color: var(--bg); -webkit-text-stroke: 4px var(--track); paint-order: stroke fill; font-variant-numeric: tabular-nums; }
	.wide .num { width: 70px; }
	.in { position: relative; z-index: 1; width: var(--pw, 104px); }
	@media (min-width: 760px) {
		.num { width: 64px; margin-right: -15px; font-size: 128px; }
		.wide .num { width: 92px; }
	}
	.pst { position: relative; display: block; aspect-ratio: 2 / 3; border-radius: var(--r-md); overflow: hidden; background: var(--surface-2); box-shadow: 0 1px 3px var(--shadow); transition: transform 0.25s var(--out), box-shadow 0.25s var(--out); }
	.pst img { width: 100%; height: 100%; object-fit: cover; }
	.pt { position: absolute; inset: 0; display: grid; place-items: center; padding: 10px; font-size: 13px; font-weight: 700; text-align: center; color: var(--muted); }
	@media (hover: hover) { .rk:hover .pst { transform: translateY(-3px); box-shadow: 0 10px 22px rgb(0 0 0 / 0.5); } }
	.rk:active .pst { transform: scale(0.98); }
	.m { display: flex; flex-direction: column; gap: 1px; padding: 7px 2px 0; }
	.mt { overflow: hidden; font-size: 13px; font-weight: 600; white-space: nowrap; text-overflow: ellipsis; }
	.ms { display: flex; align-items: center; gap: 5px; font-size: 12px; color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
	.rt { display: inline-flex; align-items: center; gap: 3px; color: var(--yellow); font-weight: 650; }
	.vt { color: var(--dim); }
	@keyframes rise { from { opacity: 0; transform: translateY(8px); } }
	@media (prefers-reduced-motion: reduce) { .rk { animation: none; } .pst { transition: none; } }
</style>

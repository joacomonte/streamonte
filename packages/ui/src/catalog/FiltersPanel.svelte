<script lang="ts">
	// Panel de filtros del catálogo (2026-11-30, sacado de `Catalog.svelte`): buscador · cinta de estrenos · tipo con orden y
	// votos a la derecha · géneros. Buscando queda solo el buscador; sin key de TMDB (`!st.filtered`) solo "En tendencia ahora".
	// Celu (≤ 720 px, 2026-11-30, variante M "B a 40 px" de `/dev/filtros`): el buscador se pliega en una lupa al lado del
	// tipo y se abre a todo el ancho al tocarla; géneros comparte fila con orden y votos; todo a 40 px.
	// Neumórfico con grano y relieve grabado. No scrollea ni registra nada: cada cambio sale por un callback y `Catalog` decide
	// qué hacer (volver arriba, registrar). Los datos y el estado viven en `store`.
	import Icon from '../components/Icon.svelte';
	import { t } from '../i18n/runtime.ts';
	import type { CatalogItem, PersonHit } from '../types.ts';
	import { SORTS, VOTE_LEVELS, KINDS, nearestLevel, votesLabel, type Filters } from './filters.ts';
	import GenrePicker from './GenrePicker.svelte';
	import PillMenu from './PillMenu.svelte';
	import Search from './Search.svelte';
	import Segmented from './Segmented.svelte';
	import Since from './Since.svelte';
	import type { CatalogStore } from './store.ts';

	interface Props {
		store: CatalogStore;
		/** Cambió un filtro (tipo, orden, votos, estrenos): la pantalla vuelve arriba y registra el cambio. */
		onfilters: (changes: Partial<Filters>) => void;
		/** Eligió (o sacó) un género y sus subgéneros. */
		ongenre: (genre: string | null, subs: string[]) => void;
		/** Escribió algo en el buscador. */
		onquery: (raw: string) => void;
		/** Vuelve al catálogo con los filtros. */
		onclear: () => void;
		/** Eligió una persona del desplegable. */
		onpick: (p: PersonHit) => void;
		/** Abre un título del desplegable. */
		onopen: (item: CatalogItem) => void;
		href?: (item: CatalogItem) => string;
		/** Sin key de TMDB: invita a cargarla. */
		onneedskey?: () => void;
		/** Desplegable del buscador abierto (el catálogo deja ver la grilla desenfocada detrás). */
		searchOpen?: boolean;
	}
	let { store, onfilters, ongenre, onquery, onclear, onpick, onopen, href, onneedskey, searchOpen = $bindable(false) }: Props = $props();
	const st = $derived(store.st);

	/** Buscando por texto o viendo lo de un actor: los filtros no aplican y se esconden. */
	const searching = $derived(store.mode() !== 'browse');
	/** Sin key de TMDB: tendencias sin filtros. */
	const trendingOnly = $derived(!st.filtered && !searching);
	/** Tipo recién tocado: solo ese hace el "pop" (al cargar la página no rebota). */
	let popped = $state<'movie' | 'tv' | ''>('');
	/** Pastillas de votos y orden: los valores de `filters.ts` y el nivel de votos aplicado (0–2). */
	const VOTE_VALUES = VOTE_LEVELS.map((l) => l.v);
	const SORT_VALUES = SORTS.map((s) => s.v);
	const level = $derived(nearestLevel(st.f.votes));
	const sortOf = (v: Filters['sort']) => SORTS.find((s) => s.v === v) ?? SORTS[0];
	/** El input del buscador tiene el foco. */
	let searchFocused = $state(false);
	/** Buscador abierto (celu): con foco, con texto (aunque sea una letra y todavía no busque) o con el desplegable o una
	 *  persona a la vista. Si no, se pliega en la lupa. */
	const qOpen = $derived(searchFocused || st.q !== '' || !!st.person || searchOpen);
</script>

{#snippet crowd(n: number)}
	<!-- Votos como nivel: 1, 2 o 3 personitas en ámbar; el resto apagadas. Cada prendida parpadea sola al encenderse
	     (`ac-part flick` de PillMenu `split`), con un retraso fijo desordenado (`--d`). -->
	<span class="crowd" aria-hidden="true">{#each VOTE_LEVELS as _, i (i)}{#if i > n}<span class="off"><Icon name="user" size={13} /></span>{:else}<span class="ac-part flick" style:--d="{[0, 0.17, 0.09][i]}s"><Icon name="user" size={13} /></span>{/if}{/each}</span>
{/snippet}

<!-- Sin "Limpiar": el género se saca en su selector y los votos se cambian en su menú. -->
<div class="filters-panel nu-grain" class:q-open={qOpen} class:searching class:trending-only={trendingOnly}>
	<Search {store} {onclear} {onquery} {onpick} {onopen} {href} bind:open={searchOpen} bind:focused={searchFocused} folded={!qOpen} />
	{#if !searching && !trendingOnly}<Since {store} onset={onfilters} />{/if}
	{#if !searching}
		<div class="kind-row">
			<div class="ks">
				<Segmented id="cat-kind" label={t('Tipo')} items={KINDS} value={st.f.kind} {popped} onpick={(v) => ((popped = v), onfilters({ kind: v }))} />
			</div>
			{#if !trendingOnly}
				<div class="kind-pills">
					<PillMenu id="cat-sort" label={t('Orden')} items={SORT_VALUES} value={st.f.sort} onpick={(v) => onfilters({ sort: v })}>
						{#snippet face()}<Icon name={sortOf(st.f.sort).icon} size={17} /><span class="lbl">{t(sortOf(st.f.sort).label)}</span><span class="cap" aria-hidden="true">{t(sortOf(st.f.sort).short)}</span>{/snippet}
						{#snippet option(v)}<Icon name={sortOf(v).icon} size={16} />{t(sortOf(v).label)}{/snippet}
					</PillMenu>
					<PillMenu id="cat-votes" label={t('Votos')} items={VOTE_VALUES} value={VOTE_LEVELS[level].v} split onpick={(v) => onfilters({ votes: v })}>
						{#snippet face()}{@render crowd(level)}<span id="votes-value" class="lbl ac-face ac-part">{t(VOTE_LEVELS[level].label)}</span><span class="cap" aria-hidden="true">{t(VOTE_LEVELS[level].short)}</span>{/snippet}
						{#snippet option(v)}{@const i = VOTE_VALUES.indexOf(v)}{@render crowd(i)}<span class="opt-txt ac-face ac-part">{t(VOTE_LEVELS[i].label)}<small>{votesLabel(v)}</small></span>{/snippet}
					</PillMenu>
				</div>
			{/if}
		</div>
	{/if}
	{#if !searching && !trendingOnly}<GenrePicker {store} onpick={ongenre} />{/if}
	{#if !searching && trendingOnly}
		<span id="cat-trending" class="trending">{t('En tendencia ahora')}</span>
		{#if onneedskey}
			<button id="cat-tmdb-cta" type="button" class="tmdb-cta" onclick={onneedskey}>
				<Icon name="lock" size={13} />{t('Filtrá por fecha, votos, idioma y géneros')}<span class="tmdb-key">{t('key gratis de TMDB')}</span><Icon name="arrow" size={13} />
			</button>
		{/if}
	{/if}
</div>

<style>
	/* Panel de filtros: flota sobre el carbón con grano (`.nu-grain`). `minmax(0, 1fr)`: el contenido no lo ensancha.
	   Relieve grabado: dentro del panel los pozos son más oscuros, con corte arriba-izquierda y labio de luz abajo-derecha,
	   y lo elevado lleva un filo de luz arriba. Los chips (`--chip-raise*`, lo leen PillMenu y GenrePicker) tienen una sombra
	   corta y definida, que no mancha el borde del panel. */
	.filters-panel {
		--nu-well: rgb(0 0 0 / 0.3);
		--nu-press: inset 5px 6px 12px rgb(0 0 0 / 0.7), inset 1px 1px 2px rgb(0 0 0 / 0.6), inset -1px -1px 0 rgb(255 255 255 / 0.06);
		--nu-press-sm: inset 2px 3px 6px rgb(0 0 0 / 0.65), inset 1px 1px 1px rgb(0 0 0 / 0.5), inset -1px -1px 0 rgb(255 255 255 / 0.05);
		--nu-raise-sm: inset 1px 1px 0 rgb(255 255 255 / 0.07), inset -1px -1px 0 rgb(0 0 0 / 0.35), 6px 8px 16px rgb(0 0 0 / 0.58), 2px 2px 4px rgb(0 0 0 / 0.36);
		--chip-raise: inset 0 1px 0 rgb(255 255 255 / 0.06), 3px 4px 8px rgb(0 0 0 / 0.45), 1px 1px 2px rgb(0 0 0 / 0.4), -2px -2px 6px rgb(255 255 255 / 0.025);
		--chip-raise-hover: inset 0 1px 0 rgb(255 255 255 / 0.08), 4px 6px 11px rgb(0 0 0 / 0.5), 1px 2px 3px rgb(0 0 0 / 0.4), -3px -3px 8px rgb(255 255 255 / 0.03);
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 12px;
		margin: 6px 0 22px;
		padding: 14px;
		border-radius: calc(var(--nu-radius) + 14px);
		background: var(--nu-tile), var(--nu-bg);
		box-shadow: var(--nu-float);
	}
	/* Canal hundido del tipo; la pastilla elevada se desliza adentro (`Segmented`). Canal = radio del hijo + su padding. */
	.ks { display: flex; padding: 5px; border-radius: calc(var(--nu-radius) + 5px); background: var(--nu-well); box-shadow: var(--nu-press); }
	/* Tipo + orden y votos: los botones del alto del canal (58 + 2×5 = 68 px); el tipo se achica para dejarles lugar. */
	.kind-row { display: flex; align-items: center; gap: 10px; min-width: 0; container-type: inline-size; }
	.kind-row > .ks { flex: 1 1 auto; min-width: 0; }
	.kind-pills { display: flex; flex: none; gap: 10px; }
	.kind-pills :global(.trig) { justify-content: center; width: 68px; height: 68px; padding: 0; gap: 0; border-radius: calc(var(--nu-radius) + 5px); color: var(--muted); }
	.kind-pills :global(.trig .chev) { display: none; }
	.kind-pills :global(#cat-votes .crowd svg) { width: 11px; height: 11px; }
	/* Rótulo de orden y votos: solo para lectores salvo que la fila tenga lugar (≥ 760 px = tipo cómodo + los dos con
	   rótulo); antes de cortarse pasa a solo ícono. `font-size: 0`: el degradé recortado de la cara igual lo pintaba. */
	.lbl { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; font-size: 0; }
	/* Solo ícono: ícono arriba y rótulo corto abajo (`.cap`, solo visual; el nombre accesible sigue en `.lbl`). Color
	   opaco: tapa el degradé recortado de la cara. */
	.kind-pills :global(.trig .face) { flex-direction: column; gap: 5px; max-width: 100%; }
	.cap { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; max-width: 100%; padding: 1px 2px; box-sizing: border-box; overflow: hidden; overflow-wrap: anywhere; font-size: 10.5px; font-weight: 600; line-height: 1.2; letter-spacing: -0.01em; text-align: center; color: var(--muted); }
	@container (min-width: 760px) {
		.kind-pills :global(.trig) { width: auto; gap: 9px; padding: 0 18px; font-size: 14px; color: var(--text); }
		.kind-pills :global(.trig .face) { flex-direction: row; gap: inherit; }
		.lbl { position: static; width: auto; height: auto; overflow: visible; clip-path: none; font-size: inherit; }
		.cap { display: none; }
	}
	/* Celu: una grilla de 4 columnas, todo a 40 px. Lupa + tipo · cinta · géneros + orden + votos; con el buscador abierto
	   (`.q-open`) la lupa se estira a toda la fila y el tipo baja a la suya. Buscando, solo el buscador. Orden y votos son
	   cuadraditos solo ícono y el tipo va sin íconos, así "Películas"/"Series" entran sin cortarse. */
	@media (max-width: 720px) {
		.filters-panel {
			--search-h: 40px;
			grid-template-columns: 40px minmax(0, 1fr) 40px 40px;
			grid-template-areas: 'q ks ks ks' 'since since since since' 'genre genre sort votes';
			gap: 8px;
			padding: 10px;
			border-radius: calc(var(--nu-radius) + 10px);
		}
		.filters-panel.q-open { grid-template-areas: 'q q q q' 'ks ks ks ks' 'since since since since' 'genre genre sort votes'; }
		.filters-panel.trending-only { grid-template-areas: 'q ks ks ks'; }
		.filters-panel.trending-only.q-open { grid-template-areas: 'q q q q' 'ks ks ks ks'; }
		.filters-panel.searching { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'q'; }
		.kind-row, .kind-pills { display: contents; }
		.filters-panel :global(.finder) { grid-area: q; }
		.filters-panel :global(.since) { grid-area: since; }
		.ks { grid-area: ks; padding: 4px; border-radius: calc(var(--nu-radius) + 4px); }
		.kind-pills :global(#cat-sort) { grid-area: sort; }
		.kind-pills :global(#cat-votes) { grid-area: votes; }
		.filters-panel :global(.pick-row) { grid-area: genre; }
		.trending, .tmdb-cta { grid-column: 1 / -1; }
		.kind-pills :global(.trig) { width: 40px; height: 40px; }
		.cap { display: none; }
		.kind-row :global(.seg-in svg) { display: none; }
		.kind-row :global(.seg button) { min-height: 32px; padding: 0 4px; font-size: 14px; }
	}
	.crowd { display: inline-flex; gap: 1px; color: var(--amber); }
	.crowd > span { display: flex; }
	.crowd .off { color: rgb(255 255 255 / 0.2); filter: var(--ac-off); }
	.opt-txt { display: flex; flex-direction: column; line-height: 1.2; }
	.opt-txt small { font-size: 11.5px; font-weight: 500; color: var(--dim); font-variant-numeric: tabular-nums; }
	.trending { display: block; font-size: 13px; font-weight: 650; color: var(--muted); }
	.tmdb-cta { justify-self: start; display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border: 1px solid color-mix(in srgb, var(--accent) var(--tint-3), transparent); border-radius: var(--r-pill); background: color-mix(in srgb, var(--accent) 12%, var(--surface)); color: var(--text); font-size: 13px; }
	.tmdb-key { color: var(--accent-fg); font-weight: 650; }
</style>

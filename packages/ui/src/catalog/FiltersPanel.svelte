<script lang="ts">
	// Panel de filtros del catálogo (2026-11-30, sacado de `Catalog.svelte`): buscador · cinta de estrenos · tipo con orden y
	// votos a la derecha · géneros. Buscando queda solo el buscador; sin key de TMDB (`!st.filtered`) solo "En tendencia ahora".
	// En todas las medidas (2026-12-02; antes solo celu, variante M "B a 40 px" de `/dev/filtros`): el buscador se pliega en
	// una lupa al lado del tipo y se abre a todo el ancho al tocarla; géneros comparte fila con orden y votos (con lugar, ellos
	// con rótulo); todo a 40 px.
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
	{#if !searching}
		<div class="ks">
			<Segmented id="cat-kind" label={t('Tipo')} items={KINDS} value={st.f.kind} {popped} onpick={(v) => ((popped = v), onfilters({ kind: v }))} />
		</div>
	{/if}
	{#if !searching && !trendingOnly}
		<Since {store} onset={onfilters} />
		<div class="pick-bar">
			<GenrePicker {store} onpick={ongenre} />
			<PillMenu id="cat-sort" label={t('Orden')} tip={t(sortOf(st.f.sort).label)} items={SORT_VALUES} value={st.f.sort} onpick={(v) => onfilters({ sort: v })}>
				{#snippet face()}<Icon name={sortOf(st.f.sort).icon} size={17} /><span class="lbl">{t(sortOf(st.f.sort).label)}</span>{/snippet}
				{#snippet option(v)}<Icon name={sortOf(v).icon} size={16} />{t(sortOf(v).label)}{/snippet}
			</PillMenu>
			<PillMenu id="cat-votes" label={t('Votos')} tip={t(VOTE_LEVELS[level].label)} items={VOTE_VALUES} value={VOTE_LEVELS[level].v} split onpick={(v) => onfilters({ votes: v })}>
				{#snippet face()}{@render crowd(level)}<span id="votes-value" class="lbl ac-face ac-part">{t(VOTE_LEVELS[level].label)}</span>{/snippet}
				{#snippet option(v)}{@const i = VOTE_VALUES.indexOf(v)}{@render crowd(i)}<span class="opt-txt ac-face ac-part">{t(VOTE_LEVELS[i].label)}<small>{votesLabel(v)}</small></span>{/snippet}
			</PillMenu>
		</div>
	{/if}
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
		gap: 8px;
		margin: 6px 0 22px;
		padding: 10px;
		border-radius: calc(var(--nu-radius) + 10px);
		background: var(--nu-tile), var(--nu-bg);
		box-shadow: var(--nu-float);
	}
	/* Textura de los botones del panel (tipo, orden, votos, géneros): el mismo grano del panel (`.nu-grain`), como capa de
	   fondo sobre la cara del elevado. */
	.filters-panel :global(:is(.seg-thumb, .trig, .trigger).nu-lift) {
		background: var(--nu-grain-img) 0 0 / 160px 160px, var(--nu-tile), var(--nu-bg);
	}
	/* Una sola grilla de 4 columnas en todas las medidas, todo a 40 px: lupa + tipo · cinta · géneros + orden + votos. Con el
	   buscador abierto (`.q-open`) la lupa se estira a toda la fila y el tipo baja a la suya. Buscando, solo el buscador. */
	.filters-panel {
		--search-h: 40px;
		grid-template-columns: 40px minmax(0, 1fr) 40px 40px;
		grid-template-areas: 'q ks ks ks' 'since since since since' 'bar bar bar bar';
	}
	.filters-panel.q-open { grid-template-areas: 'q q q q' 'ks ks ks ks' 'since since since since' 'bar bar bar bar'; }
	.filters-panel.trending-only { grid-template-areas: 'q ks ks ks'; }
	.filters-panel.trending-only.q-open { grid-template-areas: 'q q q q' 'ks ks ks ks'; }
	.filters-panel.searching { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'q'; }
	.filters-panel :global(.finder) { grid-area: q; }
	.filters-panel :global(.since) { grid-area: since; }
	/* Géneros + orden + votos. Angosta: géneros llena la fila y orden y votos son cuadraditos solo ícono. Con lugar (container
	   query sobre la fila, no el viewport: el panel no puede ser el contenedor porque contendría el fondo `fixed` del buscador):
	   géneros a su ancho a la izquierda y orden y votos con ícono + rótulo a la derecha. */
	.pick-bar { grid-area: bar; display: flex; align-items: center; gap: 8px; min-width: 0; container-type: inline-size; }
	.pick-bar :global(.pick-row) { flex: 1 1 0; }
	.trending, .tmdb-cta { grid-column: 1 / -1; }
	/* Canal hundido del tipo; la pastilla elevada se desliza adentro (`Segmented`). Canal = radio del hijo + su padding.
	   Sin íconos, así "Películas"/"Series" entran sin cortarse. */
	.ks { grid-area: ks; display: flex; padding: 4px; border-radius: calc(var(--nu-radius) + 4px); background: var(--nu-well); box-shadow: var(--nu-press); }
	.ks :global(.seg-in svg) { display: none; }
	.ks :global(.seg button) { min-height: 32px; padding: 0 4px; font-size: 14px; }
	/* Orden y votos: cuadraditos solo ícono; el nombre accesible va en `.lbl` y el tooltip en el `title` del botón. */
	.pick-bar :global(:is(#cat-sort, #cat-votes)) { justify-content: center; width: 40px; height: 40px; padding: 0; gap: 0; border-radius: calc(var(--nu-radius) + 5px); color: var(--muted); }
	.pick-bar :global(:is(#cat-sort, #cat-votes) .chev) { display: none; }
	.pick-bar :global(#cat-votes .crowd svg) { width: 11px; height: 11px; }
	/* Rótulo: solo para lectores en la fila angosta. `font-size: 0`: el degradé recortado de la cara igual lo pintaba. */
	.lbl { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; font-size: 0; }
	@container (min-width: 520px) {
		.pick-bar :global(.pick-row) { flex: 0 1 auto; margin-right: auto; }
		.pick-bar :global(:is(#cat-sort, #cat-votes)) { width: auto; gap: 8px; padding: 0 14px 0 12px; color: var(--text); }
		.lbl { position: static; width: auto; height: auto; overflow: visible; clip-path: none; font-size: inherit; }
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

<script lang="ts">
	// Historial (2026-12-09): la lista del menú Historial del desktop (V1) a página completa. Las películas que el apodo
	// marcó "La vi", con estrellas para puntuar o cambiar el puntaje; tocar una abre su ficha. Sin apodo, vuelve a la home.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Icon from '$ui/components/Icon.svelte';
	import HistoryList from '$ui/catalog/HistoryList.svelte';
	import { unrated, type HistoryItem } from '$ui/catalog/recent.ts';
	import { getApi } from '$ui/context.ts';
	import { t } from '#lib/i18n.svelte.ts';

	const api = getApi();
	let items = $state<HistoryItem[] | null>(null);
	let error = $state('');
	const pending = $derived(items ? unrated(items) : 0);

	onMount(() => {
		if (!page.data.nick) return void goto('/', { replaceState: true });
		api.recent.history().then((l) => (items = l), (e: unknown) => ((error = e instanceof Error ? e.message : String(e)), (items = [])));
	});

	async function rate(h: HistoryItem, score: number) {
		const before = h.score;
		const set = (s: number | null) => (items = (items ?? []).map((x) => (x.imdb === h.imdb ? { ...x, score: s } : x)));
		set(score);
		try {
			await api.recent.rate(h.imdb, score);
		} catch (e) {
			set(before);
			error = e instanceof Error ? e.message : String(e);
		}
	}
</script>

<svelte:head><title>{t('Historial')} · Streamonte</title></svelte:head>

<header class="topbar">
	<div class="wrap row">
		<a id="back" class="btn-icon nu-round" href="/" aria-label={t('Volver')}><Icon name="back" /></a>
		<h1>{t('Historial')}</h1>
	</div>
</header>

<main class="wrap">
	{#if items}
		<p id="historial-sub" class="sub">{items.length === 1 ? t('1 vista') : t('{n} vistas', { n: items.length })}{#if pending}{' · '}<span class="pend">{t('{n} sin puntuar', { n: pending })}</span>{/if}</p>
		{#if error}<p id="historial-error" class="err" role="alert">{error}</p>{/if}
		<HistoryList id="historial" {items} onrate={rate} href={(h) => `/t/movie/${h.id}`} />
	{/if}
</main>

<style>
	.row { display: flex; align-items: center; gap: 4px; margin-left: -10px; }
	h1 { margin: 0; font-size: 18px; }
	main { padding: 12px 16px 40px; max-width: 640px; }
	.sub { margin: 0 6px 10px; font-size: 12.5px; color: var(--muted); }
	.pend { color: var(--nu-solid); font-weight: 650; }
	.err { margin: 0 6px 10px; font-size: 12.5px; color: var(--red); }
</style>

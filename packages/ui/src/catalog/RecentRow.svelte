<script lang="ts">
	// "Vistos recientemente" (2026-11-23, variante D1 de docs/mockups/vistos-recientes): fila arriba de la grilla con lo
	// último que el apodo copió (web) o reprodujo (desktop), de lo más nuevo a lo más viejo. Tarjetas apaisadas con la escena
	// de fondo, un fundido oscuro desde la izquierda y un chevron tenue. Tocar la tarjeta abre las acciones (2026-11-29):
	// Play (película: la ficha; serie: ese mismo capítulo), en series "Ver próximo" (marca visto y abre el siguiente; no sale
	// si era el último) y Descartar (tacho: el primer toque pide confirmación en el mismo ícono, 3 s; el segundo la saca, con
	// Deshacer). Se cierra con un toque afuera o Escape. Datos: `getApi().recent`; siguiente capítulo: `recent.ts`.
	import { onMount, tick } from 'svelte';
	import Icon from '../components/Icon.svelte';
	import { getApi } from '../context.ts';
	import { t } from '../i18n/runtime.ts';
	import { nextEpisode, RECENT_CHANGED, type EpisodeRef, type RecentItem } from './recent.ts';

	interface Props {
		/** Abrir el título (`ep`: el capítulo a abrir en series; null = la ficha). */
		onresume: (item: RecentItem, ep: EpisodeRef | null) => void;
	}
	let { onresume }: Props = $props();
	const api = getApi();

	/** Cuánto espera el tacho armado ("¿Quitar?") antes de volver a su estado normal. */
	const CONFIRM_MS = 3000;

	let items = $state<RecentItem[]>([]);
	/** Tarjeta con las acciones abiertas. */
	let asking = $state<string | null>(null);
	/** Tarjeta cuyo tacho espera el segundo toque. */
	let confirming = $state<string | null>(null);
	let confirmTimer: ReturnType<typeof setTimeout> | undefined;
	/** Series: el capítulo siguiente de cada tarjeta (null = era el último; sin clave = cargando o no se pudo saber). */
	let nexts = $state<Record<string, EpisodeRef | null>>({});
	const pending = new Map<string, Promise<EpisodeRef | null | undefined>>();
	let busy = $state<string | null>(null);
	/** Lo último que se descartó, para Deshacer. */
	let undo = $state<RecentItem | null>(null);
	let undoTimer: ReturnType<typeof setTimeout> | undefined;
	/** Escritorio: la fila no entra entera; hay más hacia ese lado (flechas y fundidos). */
	let rail = $state<HTMLDivElement | null>(null);
	let more = $state({ left: false, right: false });

	const keyOf = (i: RecentItem) => `${i.kind}-${i.imdb}`;
	const epText = (i: RecentItem) => (i.kind === 'tv' && i.season && i.episode ? t('T{s} · E{e}', { s: i.season, e: i.episode }) : t('Película'));

	onMount(() => {
		const load = () => void api.recent.list().then((l) => (items = l)).catch(() => {});
		load();
		// Desktop: al reproducir algo se avisa para recargar la fila (en la web se marca al copiar y la fila se vuelve a montar).
		document.addEventListener(RECENT_CHANGED, load);
		return () => (clearTimeout(undoTimer), clearTimeout(confirmTimer), document.removeEventListener(RECENT_CHANGED, load));
	});

	function measure() {
		if (!rail) return;
		more = { left: rail.scrollLeft > 4, right: rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 4 };
	}
	// Al cambiar la cantidad (o el ancho) se vuelve a medir; otra vez al terminar la animación de salida de la tarjeta.
	$effect(() => {
		if (!rail) return;
		void items.length;
		measure();
		const later = setTimeout(measure, 320);
		const resize = new ResizeObserver(measure);
		resize.observe(rail);
		return () => (clearTimeout(later), resize.disconnect());
	});
	/** Una "página": casi todo el ancho visible, dejando asomar la siguiente tarjeta. */
	function page(dir: 1 | -1) {
		if (!rail) return;
		const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
		rail.scrollBy({ left: dir * (rail.clientWidth - 64), behavior: calm ? 'auto' : 'smooth' });
	}

	function disarm() {
		confirming = null;
		clearTimeout(confirmTimer);
	}
	function close() {
		disarm();
		asking = null;
	}
	/** Escape, o un toque fuera de la tarjeta abierta, cierra las acciones (y devuelve el foco a la tarjeta). Un toque en
	 * cualquier lado que no sea el tacho armado lo desarma. */
	function dismiss(e: Event) {
		if (!asking) return;
		const k = asking;
		if (e instanceof KeyboardEvent) {
			if (e.key !== 'Escape') return;
			const inside = document.activeElement?.closest('.c.open');
			close();
			if (inside) void tick().then(() => document.getElementById(`recent-${k}`)?.focus());
			return;
		}
		const el = e.target instanceof Element ? e.target : null;
		if (!el?.closest('.c.open')) return close();
		if (confirming && !el.closest(`#recent-drop-${confirming}`)) disarm();
	}

	const isEpisode = (i: RecentItem) => i.kind === 'tv' && !!i.season && !!i.episode;
	/** El capítulo que sigue (undefined si la ficha no cargó; se reintenta al volver a abrir). */
	function nextOf(i: RecentItem): Promise<EpisodeRef | null | undefined> {
		const k = keyOf(i);
		let p = pending.get(k);
		if (!p) {
			p = api.title
				.details(i.kind, i.id)
				.then((d) => (nexts[k] = nextEpisode(d.seasons, i.season ?? 0, i.episode ?? 0)))
				.catch(() => (pending.delete(k), undefined));
			pending.set(k, p);
		}
		return p;
	}
	function toggle(i: RecentItem) {
		const k = keyOf(i);
		disarm();
		asking = asking === k ? null : k;
		// Se pide al abrir: si era el último capítulo, "Ver próximo" no sale.
		if (asking && isEpisode(i)) void nextOf(i);
	}
	/** "Ver próximo" sale mientras se carga y si hay siguiente; se esconde solo si se sabe que era el último. */
	const hasNext = (i: RecentItem) => isEpisode(i) && nexts[keyOf(i)] !== null;
	function playLabel(i: RecentItem) {
		return isEpisode(i) ? t('Ver T{s} · E{e}', { s: i.season ?? 0, e: i.episode ?? 0 }) : t('Ver de nuevo');
	}
	function nextLabel(i: RecentItem) {
		const n = nexts[keyOf(i)];
		return n ? t('Ver T{s} · E{e}', { s: n.season, e: n.episode }) : t('Ver próximo capítulo');
	}

	/** Play: en series, el mismo capítulo; en películas (o una serie sin capítulo), la ficha. */
	function play(i: RecentItem) {
		close();
		onresume(i, isEpisode(i) ? { season: i.season ?? 0, episode: i.episode ?? 0 } : null);
	}
	/** Ver próximo: marca visto el capítulo actual y abre el siguiente (si la ficha no cargó, abre la ficha). */
	async function playNext(i: RecentItem) {
		close();
		busy = keyOf(i);
		const next = await nextOf(i);
		busy = null;
		if (next === undefined) return onresume(i, null);
		if (!next) return;
		items = items.filter((x) => keyOf(x) !== keyOf(i));
		void api.recent.dismiss(i.kind, i.imdb, 'visto').catch(() => {});
		onresume(i, next);
	}
	/** Descartar: el primer toque arma el tacho ("¿Quitar?", vuelve solo a los 3 s); el segundo la saca, con Deshacer. */
	function drop(i: RecentItem) {
		const k = keyOf(i);
		if (confirming !== k) {
			disarm();
			confirming = k;
			confirmTimer = setTimeout(() => (confirming = null), CONFIRM_MS);
			return;
		}
		close();
		items = items.filter((x) => keyOf(x) !== k);
		void api.recent.dismiss(i.kind, i.imdb, 'olvidar').catch(() => {});
		clearTimeout(undoTimer);
		undo = i;
		undoTimer = setTimeout(() => (undo = null), 6000);
	}
	function restore() {
		if (!undo) return;
		const item = undo;
		undo = null;
		clearTimeout(undoTimer);
		items = [...items, item].sort((a, b) => b.at.localeCompare(a.at));
		void api.recent.restore(item).catch(() => {});
	}
</script>

<svelte:window onkeydown={dismiss} onpointerdown={dismiss} />
{#if items.length}
	<section id="recent-row" class="recent" aria-labelledby="recent-h">
		<h2 id="recent-h">{t('Vistos recientemente')}</h2>
		<div class="railwrap" class:more-l={more.left} class:more-r={more.right}>
		<div id="recent-rail" class="rail" bind:this={rail} onscroll={measure}>
			{#each items as i (keyOf(i))}
				{@const k = keyOf(i)}
				{@const img = i.backdrop ?? i.poster}
				<div class="c" class:open={asking === k} animate:slide out:leave>
					<button id="recent-{k}" type="button" class="hit" aria-label={`${i.title} · ${epText(i)}`} aria-expanded={asking === k} onclick={() => toggle(i)}>
						<span class="art fade-side">{#if img}<img src={img} alt="" loading="lazy" draggable="false" />{/if}</span>
						<span class="tx">
							<span class="ttl">{i.title}</span>
							<span class="sub">{epText(i)}{#if busy === k}<span class="dots" aria-hidden="true">···</span>{/if}</span>
						</span>
						<span class="chev" aria-hidden="true"><Icon name="next" size={18} /></span>
					</button>
					{#if asking === k}
						<div class="ask" role="group" aria-label={i.title}>
							<button id="recent-play-{k}" type="button" class="play nu-solid" aria-label={playLabel(i)} onclick={() => play(i)}><Icon name="play" size={22} /></button>
							<span class="bt">
								<span class="b1">{i.title}</span>
								<span class="b2">{epText(i)}</span>
							</span>
							{#if hasNext(i)}
								<span class="ring nu-ring" class:gone={confirming === k}><button id="recent-next-{k}" type="button" class="x nu-round" aria-label={nextLabel(i)} onclick={() => playNext(i)}><Icon name="skip-next" size={15} /></button></span>
							{/if}
							<span class="ring nu-ring" class:armed={confirming === k}>
								<button id="recent-drop-{k}" type="button" class="x drop nu-round" aria-label={confirming === k ? t('¿Quitar?') : t('Descartar')} onclick={() => drop(i)}>
									{#if confirming === k}<span class="ql" aria-hidden="true">{t('¿Quitar?')}</span>{/if}
									<span class="can"><Icon name="trash" size={16} /></span>
								</button>
							</span>
						</div>
					{/if}
				</div>
			{/each}
		</div>
		{#if more.left}<button id="recent-prev" type="button" class="nav prev nu-round" aria-label={t('Anteriores')} onclick={() => page(-1)}><Icon name="back" size={18} /></button>{/if}
		{#if more.right}<button id="recent-next" type="button" class="nav next nu-round" aria-label={t('Siguientes')} onclick={() => page(1)}><Icon name="back" size={18} /></button>{/if}
		</div>
	</section>
{/if}
{#if undo}
	<div id="recent-toast" class="toast" role="status">
		<span>{t('Sacaste {t}', { t: undo.title })}</span>
		<button id="recent-undo" type="button" class="nu-solid" onclick={restore}>{t('Deshacer')}</button>
	</div>
{/if}

<script module lang="ts">
	import { flip } from 'svelte/animate';
	/** Las demás se corren a ocupar el lugar. */
	export const slide = (node: Element, fromTo: { from: DOMRect; to: DOMRect }) => flip(node, fromTo, { duration: 280 });
	/** Sale hacia la izquierda, achicándose. */
	export const leave = (_node: Element) => ({ duration: 240, css: (u: number) => `opacity: ${u}; transform: translateX(${(1 - u) * -40}px) scale(${0.9 + u * 0.1})` });
</script>

<style>
	.recent { margin: 2px 0 14px; }
	.recent h2 { margin: 0 0 8px; font-size: 15px; font-weight: 700; }
	/* Padding generoso: la sombra difusa del tile (--nu-raise) no se corta con el scroll; el margen negativo lo compensa. */
	.railwrap { position: relative; margin: -16px -16px -36px; }
	.rail { display: flex; gap: 14px; padding: 18px 16px 42px; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x proximity; scroll-padding-inline: 16px; scrollbar-width: none; }
	.rail::-webkit-scrollbar { display: none; }
	.c { position: relative; flex: none; width: 256px; scroll-snap-align: start; animation: rise 0.45s var(--out) both; }
	@media (min-width: 760px) { .c { width: 304px; } }
	/* Tile que flota sobre el carbón (variante B 2026-11-27): sombra difusa grande, sin borde. */
	.hit { position: relative; display: block; width: 100%; height: 72px; padding: 0; border: 0; border-radius: var(--r-lg); overflow: hidden; isolation: isolate; background: var(--nu-bg); box-shadow: var(--nu-raise); text-align: left; transition: box-shadow 0.25s var(--out), transform 0.25s var(--out); }
	@media (min-width: 760px) { .hit { height: 84px; } }
	.hit:active { transform: scale(0.98); }
	.hit:focus-visible { outline: 2px solid var(--accent-fg); outline-offset: 2px; }
	.art { position: absolute; inset: 0; }
	.art img { width: 100%; height: 100%; object-fit: cover; object-position: 70% 30%; transition: transform 0.4s var(--out); }
	@media (hover: hover) { .hit:hover { box-shadow: var(--nu-raise-hover); transform: translateY(-2px); } .hit:hover .art img { transform: scale(1.06); } }
	/* D1: fundido oscuro desde la izquierda (la variante lateral de la convención `--fade-dark`): texto legible, escena nítida a la derecha. */
	.fade-side::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgb(10 10 12 / 0.95) 0%, rgb(10 10 12 / 0.8) 38%, rgb(10 10 12 / 0.2) 72%, rgb(10 10 12 / 0.05)); }
	.tx { position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column; justify-content: center; padding: 0 34px 0 14px; color: #fff; }
	.ttl { max-width: 78%; overflow: hidden; font-size: 14px; font-weight: 700; line-height: 1.2; white-space: nowrap; text-overflow: ellipsis; text-shadow: 0 1px 8px rgb(0 0 0 / 0.45); }
	@media (min-width: 760px) { .ttl { font-size: 15px; } }
	.sub { display: flex; gap: 4px; margin-top: 3px; font-size: 12px; color: rgb(255 255 255 / 0.8); font-variant-numeric: tabular-nums; }
	.dots { animation: blink 1s infinite; }
	/* Chevron: solo el glifo, tenue, sin aro ni sombra; en hover sube un poco y se corre 1 px. */
	.chev { position: absolute; top: 50%; right: 10px; z-index: 2; display: grid; color: #fff; opacity: 0.38; transform: translateY(-50%); transition: opacity 0.2s var(--out), transform 0.2s var(--out); }
	@media (hover: hover) { .hit:hover .chev { opacity: 0.7; transform: translate(1px, -50%); } }
	/* Acciones abiertas: la barra entera hundida (sobre el carbón) tapa la tarjeta; a la izquierda el primario sólido ámbar
	   cuadrado (`.nu-solid`, play), el texto en dos líneas y a la derecha los controles redondos neu en su aro (`.nu-round` en
	   `.nu-ring`): ver próximo (series) y descartar. Sin cerrar: toque afuera o Escape. */
	.ask { position: absolute; inset: 0; z-index: 4; display: flex; align-items: center; gap: 10px; padding: 0 10px; border-radius: var(--r-lg); background: var(--nu-bg); box-shadow: var(--nu-press), var(--nu-raise); color: #fff; animation: fade 0.2s var(--out); }
	.play { flex: none; width: 52px; height: 52px; padding: 0; }
	@media (max-width: 759px) { .play { width: 48px; height: 48px; } }
	.play :global(svg) { margin-left: 2px; }
	.bt { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
	.b1, .b2 { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
	.b1 { font-size: 14px; font-weight: 650; }
	.b2 { font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
	.ring { padding: 3px; transition: border-radius 0.25s var(--out); }
	.x { width: 32px; height: 32px; }
	/* Con el tacho armado, "ver próximo" se aparta para dejarle lugar al "¿Quitar?". */
	.ring.gone { display: none; }
	/* Tacho armado: el mismo control se estira con "¿Quitar?" y el ícono pasa a rojo de alerta con la tapa levantada. */
	.drop { gap: 6px; grid-auto-flow: column; transition: width 0.25s var(--out), color 0.2s, background 0.2s; }
	.can { display: grid; }
	.can :global(.lid) { transform-box: fill-box; transform-origin: 0% 100%; transition: transform 0.25s var(--out); }
	.armed { border-radius: calc(var(--nu-radius) + 3px); }
	.armed .drop { width: auto; padding: 0 10px 0 12px; border-radius: var(--nu-radius); color: var(--red); background: linear-gradient(rgb(248 113 113 / 0.12), rgb(248 113 113 / 0.06)), var(--nu-bg); }
	.armed .can { animation: wiggle 0.42s var(--out); }
	.armed .can :global(.lid) { transform: translate(-1px, -2.5px) rotate(-22deg); }
	.ql { font-size: 12.5px; font-weight: 750; white-space: nowrap; animation: ql-in 0.22s var(--out); }
	/* Escritorio (mouse): flechas y fundidos en los bordes cuando la fila no entra; en el celu se desliza con el dedo. */
	.nav { display: none; }
	@media (min-width: 760px) and (hover: hover) and (pointer: fine) {
		.railwrap::before, .railwrap::after { content: ''; position: absolute; top: 0; bottom: 0; z-index: 2; width: 72px; pointer-events: none; opacity: 0; transition: opacity 0.2s; }
		.railwrap::before { left: 0; background: linear-gradient(90deg, var(--bg), transparent); }
		.railwrap::after { right: 0; background: linear-gradient(270deg, var(--bg), transparent); }
		.more-l::before, .more-r::after { opacity: 1; }
		/* Flechas: botón redondo neu (`.nu-round`). */
		.nav { position: absolute; top: 31px; z-index: 3; display: grid; }
		.prev { left: 22px; }
		.next { right: 22px; }
		.next :global(svg) { transform: scaleX(-1); }
	}
	/* Aviso flotante del carbón (--nu-float); Deshacer = primario sólido ámbar. */
	.toast { position: fixed; left: 50%; bottom: calc(18px + var(--safe-bottom, 0px)); z-index: 70; display: flex; align-items: center; gap: 14px; max-width: calc(100vw - 32px); padding: 8px 8px 8px 16px; border-radius: var(--r-lg); background: var(--nu-tile), var(--nu-bg); color: var(--text); font-size: 13.5px; box-shadow: var(--nu-float); transform: translateX(-50%); animation: toast-in 0.3s var(--out); }
	.toast span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.toast button { height: 36px; padding: 0 14px; font-size: 13px; }
	@keyframes rise { from { opacity: 0; transform: translateY(8px); } }
	@keyframes fade { from { opacity: 0; } }
	@keyframes blink { 50% { opacity: 0.3; } }
	@keyframes wiggle { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-12deg); } 55% { transform: rotate(9deg); } 80% { transform: rotate(-4deg); } }
	@keyframes ql-in { from { opacity: 0; transform: translateX(6px); } }
	@keyframes toast-in { from { opacity: 0; transform: translate(-50%, 12px); } }
	@media (prefers-reduced-motion: reduce) { .c, .ask, .toast, .dots, .armed .can, .ql { animation: none; } }
</style>

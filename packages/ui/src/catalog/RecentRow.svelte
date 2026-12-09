<script lang="ts">
	// "Vistos recientemente" (2026-11-29, docs/mockups/vistos-recientes/pilas.html): fila de la home con lo último que el
	// apodo copió (web) o reprodujo (desktop), en dos secciones, primero las series ("Continuar viendo") y después las
	// películas, de lo más nuevo a lo más viejo, y a
	// continuación, en la misma fila, Tendencias (`TrendingRow.svelte`); el rail con scroll y las flechas son de acá.
	// Cada sección con más de 1 título es una pila de pósters en abanico; con 1, la carta va suelta. Tocar la pila desapila
	// las cartas en la misma fila (vuelan con FLIP, de a una) y cierra la otra sección. Se vuelve a apilar sola con un toque
	// fuera de la sección, Escape o el scroll de otra fila; a mano, con el control "Apilar" que queda en lugar de la pila.
	// Tocar una carta abre sus acciones encima del póster: Play (película: la ficha; serie: ese mismo capítulo), en series
	// "Ver próximo" (marca visto y abre el siguiente; no sale si era el último), en películas "La vi" (2026-12-09: el overlay
	// pasa a estrellas 1–5 o "Saltar"; guarda y la película pasa al Historial) y "No la vi" / "Quitar" en series (la saca,
	// con Deshacer; al vencer el Deshacer el desktop también la saca de Mis magnets). Play, Ver próximo y No la vi / Quitar
	// piden confirmación: el primer toque estira el control con la pregunta ("¿Ver T2·E3?", "¿La quito?"; vuelve solo a
	// los 3 s o con un toque en otro lado) y el segundo la ejecuta. Las acciones se cierran con un toque afuera o Escape.
	// Datos: `getApi().recent`; siguiente capítulo: `recent.ts`.
	import { flushSync, onMount, tick } from 'svelte';
	import Icon from '../components/Icon.svelte';
	import { getApi } from '../context.ts';
	import { t } from '../i18n/runtime.ts';
	import type { Kind } from '../types.ts';
	import { nextEpisode, RECENT_CHANGED, type EpisodeRef, type RecentItem } from './recent.ts';
	import Stars from './Stars.svelte';
	import type { TrendingItem } from './trending.ts';
	import TrendingRow from './TrendingRow.svelte';

	interface Props {
		/** Abrir el título (`ep`: el capítulo a abrir en series; null = la ficha). Sin él no hay "Vistos" (solo Tendencias). */
		onresume?: (item: RecentItem, ep: EpisodeRef | null) => void;
		/** Tendencias, al final de la fila (vacía = no sale). */
		trending: TrendingItem[];
		ontrending: (item: TrendingItem) => void;
	}
	let { onresume, trending, ontrending }: Props = $props();
	const api = getApi();

	/** Cuánto espera un control armado ("¿Ver T2·E3?", "¿Quitar?") antes de volver a su estado normal. */
	const CONFIRM_MS = 3000;
	/** Series primero ("Continuar viendo"), después películas. */
	const KINDS: Kind[] = ['tv', 'movie'];
	/** Inclinación de cada carta desplegada: fija por posición (no random), alterna el signo; [grados, px hacia abajo]. */
	const TILT: [number, number][] = [[-2.2, 1], [1.6, -2], [-2.8, 2], [1.9, 0], [-1.5, -1], [2.6, 1], [-1.8, -2], [2.3, 2]];
	const FLY_MS = 600;
	const STAGGER = 50;
	const WIDTH_MS = 520;
	const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

	let items = $state<RecentItem[]>([]);
	/** Tarjeta con las acciones abiertas. */
	let asking = $state<string | null>(null);
	/** Control que espera el segundo toque (en la carta `k`). */
	type Armed = { k: string; what: 'play' | 'next' | 'drop' };
	let armed = $state<Armed | null>(null);
	let confirmTimer: ReturnType<typeof setTimeout> | undefined;
	/** Series: el capítulo siguiente de cada tarjeta (null = era el último; sin clave = cargando o no se pudo saber). */
	let nexts = $state<Record<string, EpisodeRef | null>>({});
	const pending = new Map<string, Promise<EpisodeRef | null | undefined>>();
	let busy = $state<string | null>(null);
	/** Película con "La vi" tocado: su overlay muestra las estrellas. */
	let rating = $state<string | null>(null);
	/** Lo último que se descartó, para Deshacer. */
	let undo = $state<RecentItem | null>(null);
	let undoTimer: ReturnType<typeof setTimeout> | undefined;
	/** Pósters que no cargaron: queda el gradiente con el título. */
	let broken = $state<Record<string, true>>({});
	/** Escritorio: la fila no entra entera; hay más hacia ese lado (flechas y fundidos). */
	let rail = $state<HTMLDivElement | null>(null);
	let more = $state({ left: false, right: false });

	/** Estado de cada pila: `expanded` (cartas en la fila), `hollow` (en la pila queda el hueco "Apilar"), `slim` (el hueco
	 * se angosta), `settled` (ya aterrizaron), `flying` (vuelan los clones), `leaving` (vuelven a la pila). */
	type StackState = { expanded: boolean; hollow: boolean; slim: boolean; settled: boolean; flying: boolean; leaving: boolean };
	const closed = (): StackState => ({ expanded: false, hollow: false, slim: false, settled: false, flying: false, leaving: false });
	const opened = (): StackState => ({ expanded: true, hollow: true, slim: true, settled: true, flying: false, leaving: false });
	let stacks = $state<Record<Kind, StackState>>({ movie: closed(), tv: closed() });
	const refs = $state<Record<Kind, { nc?: HTMLButtonElement; strip?: HTMLDivElement }>>({ movie: {}, tv: {} });
	let fly = $state<HTMLDivElement | null>(null);

	const keyOf = (i: RecentItem) => `${i.kind}-${i.imdb}`;
	const listOf = (kind: Kind) => items.filter((i) => i.kind === kind);
	const groups = $derived(KINDS.map((kind) => ({ kind, list: items.filter((i) => i.kind === kind) })).filter((g) => g.list.length));
	const isEpisode = (i: RecentItem) => i.kind === 'tv' && !!i.season && !!i.episode;
	const epText = (i: RecentItem) => t('T{s} · E{e}', { s: i.season ?? 0, e: i.episode ?? 0 });
	const sectionName = (kind: Kind) => (kind === 'movie' ? t('Películas') : t('Continuar viendo'));
	const countText = (kind: Kind, n: number) => (kind === 'tv' ? t('{n} en curso', { n }) : n === 1 ? t('1 vista') : t('{n} vistas', { n }));
	/** Tono del gradiente de respaldo (sin póster), estable por título. */
	const hue = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
	/** Abanico de la pila: hasta 4, de atrás (la 4ª) hacia adelante (la más reciente arriba). */
	const fan = (list: RecentItem[]) => list.slice(0, 4).map((it, i) => ({ it, i })).reverse();
	const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

	onMount(() => {
		if (!onresume) return;
		const load = () => void api.recent.list().then((l) => (items = l)).catch(() => {});
		load();
		// Desktop: al reproducir algo se avisa para recargar la fila (en la web se marca al copiar y la fila se vuelve a montar).
		document.addEventListener(RECENT_CHANGED, load);
		return () => {
			clearTimeout(undoTimer);
			clearTimeout(confirmTimer);
			document.removeEventListener(RECENT_CHANGED, load);
			// Se va de la home con un Deshacer pendiente: ya no se puede deshacer.
			if (undo) forget(undo);
		};
	});

	function measure() {
		if (!rail) return;
		more = { left: rail.scrollLeft > 4, right: rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 4 };
	}
	// Al cambiar la cantidad (o el ancho) se vuelve a medir; otra vez al terminar la animación de salida de la tarjeta.
	$effect(() => {
		if (!rail) return;
		void items.length;
		void trending.length;
		measure();
		const later = setTimeout(measure, 320);
		const resize = new ResizeObserver(measure);
		resize.observe(rail);
		return () => (clearTimeout(later), resize.disconnect());
	});
	/** Mide las flechas en cada cuadro mientras una sección cambia de ancho. */
	function track(ms: number) {
		const end = performance.now() + ms;
		const step = () => (measure(), performance.now() < end && requestAnimationFrame(step));
		step();
	}
	/** Una "página": casi todo el ancho visible, dejando asomar la siguiente carta. */
	function page(dir: 1 | -1) {
		if (!rail) return;
		rail.scrollBy({ left: dir * (rail.clientWidth - 64), behavior: calm() ? 'auto' : 'smooth' });
	}

	// ---------- Pilas: desapilar / apilar (FLIP con clones en la capa `.fly`) ----------

	/** Carta del abanico que corresponde al ítem i (los que no entran en el abanico salen de / vuelven a la 4ª). */
	function cardFor(nc: HTMLElement, i: number): HTMLElement {
		return (nc.querySelector(`.card-p[data-i="${Math.min(i, 3)}"]`) ?? nc.querySelector('.card-p[data-i="0"]')) as HTMLElement;
	}
	/** Caja sin transformar del póster en la fila (su `.in` no rota; el póster arriba, 2:3). */
	function slotRect(pst: HTMLElement) {
		const r = (pst.parentElement as HTMLElement).getBoundingClientRect();
		return { left: r.left, top: r.top, width: r.width, height: r.width * 1.5 };
	}
	type Box = ReturnType<typeof slotRect>;
	/** Dónde se ve una carta de la pila (caja sin transformar + transform calculado, que incluye el abanico del hover). */
	function snap(card: HTMLElement) {
		const st = (card.parentElement as HTMLElement).getBoundingClientRect();
		const cs = getComputedStyle(card);
		const [ox, oy] = cs.transformOrigin.split(' ').map(parseFloat);
		return { left: st.left + card.offsetLeft, top: st.top + card.offsetTop, width: card.offsetWidth, height: card.offsetHeight, ox, oy, m: new DOMMatrix(cs.transform === 'none' ? undefined : cs.transform) };
	}
	/** Matriz (origen 0 0) que deja un elemento ubicado en `dst` donde se veía la carta de la pila: misma caja y rotación. */
	function stackMatrix(c: ReturnType<typeof snap>, dst: Box) {
		return new DOMMatrix()
			.translate(c.left - dst.left + c.ox, c.top - dst.top + c.oy)
			.multiply(c.m)
			.translate(-c.ox, -c.oy)
			.scale(c.width / dst.width, c.height / dst.height)
			.toString();
	}
	/** Matriz (origen 0 0) de la carta apoyada en la fila: su inclinación alrededor del centro + el desplazamiento vertical. */
	function restMatrix(pst: HTMLElement, dst: Box) {
		const tilt = Number(pst.dataset.tilt), dy = Number(pst.dataset.dy);
		return new DOMMatrix().translate(dst.width / 2, dst.height / 2 + dy).rotate(tilt).translate(-dst.width / 2, -dst.height / 2).toString();
	}
	function cloneAt(pst: HTMLElement, r: Box) {
		const c = pst.cloneNode(true) as HTMLElement;
		Object.assign(c.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, visibility: 'visible' });
		fly?.append(c);
		return c;
	}
	const done = (anims: Animation[]) => Promise.all(anims.map((a) => a.finished.catch(() => {})));
	function naturalWidth(strip: HTMLElement) {
		strip.style.width = 'max-content';
		const w = strip.offsetWidth;
		strip.style.width = '';
		return w;
	}
	function set(kind: Kind, patch: Partial<StackState>) {
		stacks[kind] = { ...stacks[kind], ...patch };
		flushSync();
	}

	/** Desapila: cada carta vuela de su lugar en la pila a su lugar en la fila y la sección crece hacia la derecha. */
	async function unstack(kind: Kind) {
		const { nc, strip } = refs[kind];
		if (!nc || !strip) return;
		set(kind, { expanded: true });
		const W = naturalWidth(strip);
		if (calm()) {
			set(kind, opened());
			measure();
			await done([strip.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' })]);
			return;
		}
		set(kind, { flying: true });
		const cards = [...strip.querySelectorAll<HTMLElement>('.rk')];
		const psts = cards.map((rk) => rk.querySelector('.pst') as HTMLElement);
		// Origen: cada carta del abanico, con la pila todavía ancha. Después la pila se angosta al hueco (de golpe, sin
		// cartas a la vista) y los destinos se miden ya en su lugar final.
		const wide = nc.offsetWidth;
		const fromAt = psts.map((_, i) => snap(cardFor(nc, i)));
		set(kind, { hollow: true, slim: true });
		const slack = Math.max(0, wide - nc.offsetWidth);
		strip.style.width = `${W}px`;
		const rects = psts.map(slotRect);
		const from = psts.map((_, i) => stackMatrix(fromAt[i], rects[i]));
		const rest = psts.map((p, i) => restMatrix(p, rects[i]));
		const anims: Animation[] = [];
		// De atrás para adelante: la más reciente (i = 0) queda arriba, como en la pila.
		for (let i = psts.length - 1; i >= 0; i--) {
			const c = cloneAt(psts[i], rects[i]);
			const a = c.animate(
				[
					{ transform: from[i], opacity: i > 3 ? 0 : 1, boxShadow: '0 6px 16px rgb(0 0 0 / 0.55)' },
					{ transform: rest[i], opacity: 1, boxShadow: '0 4px 12px rgb(0 0 0 / 0.45)' }
				],
				{ duration: FLY_MS, delay: i * STAGGER, easing: EASE, fill: 'both' }
			);
			a.finished.then(() => (psts[i].style.visibility = 'visible', cards[i].classList.add('landed'), c.remove())).catch(() => {});
			anims.push(a);
		}
		// Arranca con el ancho que soltó la pila: la otra sección no salta, se corre suave.
		anims.push(strip.animate([{ width: `${slack}px` }, { width: `${W}px` }], { duration: WIDTH_MS, easing: EASE }));
		track(WIDTH_MS + 50);
		await done(anims);
		set(kind, { flying: false, settled: true });
		strip.style.width = '';
		cards.forEach((rk, i) => (rk.classList.remove('landed'), (psts[i].style.visibility = '')));
		measure();
	}

	/** Si la pila quedó fuera de vista (se scrolleó la fila), la trae antes de apilar. */
	async function bringIntoView(nc: HTMLElement) {
		if (!rail) return;
		const r = rail;
		const pad = parseFloat(getComputedStyle(r).paddingLeft);
		const target = Math.max(0, nc.getBoundingClientRect().left - r.getBoundingClientRect().left + r.scrollLeft - pad);
		if (r.scrollLeft <= target + 2) return;
		r.scrollTo({ left: target, behavior: calm() ? 'auto' : 'smooth' });
		await new Promise<void>((ok) => {
			const timer = setTimeout(ok, 450);
			r.addEventListener('scrollend', () => (clearTimeout(timer), ok()), { once: true });
		});
	}

	/** Apila: el inverso de `unstack` (vuelven primero las del final; la más reciente aterriza última, arriba). */
	async function restack(kind: Kind) {
		const { nc, strip } = refs[kind];
		if (!nc || !strip) return;
		if (document.activeElement && strip.contains(document.activeElement)) nc.focus({ preventScroll: true });
		await bringIntoView(nc);
		const W = strip.offsetWidth;
		if (calm()) {
			await done([strip.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-in' })]);
			set(kind, closed());
			measure();
			return;
		}
		const psts = [...strip.querySelectorAll<HTMLElement>('.rk .pst')];
		const rects = psts.map(slotRect);
		const rest = psts.map((p, i) => restMatrix(p, rects[i]));
		// La pila vuelve a su ancho de golpe (la fila, oculta, se corre) y los destinos se miden en el abanico.
		const slim = nc.offsetWidth;
		set(kind, { settled: false, flying: true, leaving: true, slim: false });
		const start = Math.max(0, W - (nc.offsetWidth - slim));
		strip.style.width = `${start}px`;
		const to = psts.map((_, i) => stackMatrix(snap(cardFor(nc, i)), rects[i]));
		const anims: Animation[] = [];
		const n = psts.length;
		for (let i = n - 1; i >= 0; i--) {
			const c = cloneAt(psts[i], rects[i]);
			anims.push(
				c.animate(
					[
						{ transform: rest[i], opacity: 1, boxShadow: '0 4px 12px rgb(0 0 0 / 0.45)' },
						{ transform: to[i], opacity: i > 3 ? 0 : 1, boxShadow: '0 6px 16px rgb(0 0 0 / 0.55)' }
					],
					{ duration: FLY_MS - 60, delay: (n - 1 - i) * STAGGER, easing: EASE, fill: 'both' }
				)
			);
		}
		anims.push(strip.animate([{ width: `${start}px` }, { width: '0px' }], { duration: WIDTH_MS, delay: 80, easing: EASE, fill: 'backwards' }));
		strip.style.width = '0px';
		track(WIDTH_MS + 130);
		await done(anims);
		set(kind, closed());
		strip.style.width = '';
		fly?.replaceChildren();
		measure();
	}

	/** Una animación a la vez: así las cartas en vuelo no ven moverse su destino. */
	let queue = Promise.resolve();
	const run = (fn: () => Promise<void>) => (queue = queue.then(fn).catch(() => {}));
	/** Apila si está abierta (toque afuera, Escape, scroll de otra fila). */
	const collapse = (kind: Kind) => run(async () => (stacks[kind].expanded && listOf(kind).length > 1 ? restack(kind) : undefined));
	/** Al irse a un título: sin animación (la home deja de verse). */
	function collapseNow() {
		for (const kind of KINDS) if (stacks[kind].expanded && listOf(kind).length > 1) stacks[kind] = closed();
	}
	/** Tocar la pila (o "Apilar"): abre una sección a la vez; abrir una cierra la otra, en secuencia. */
	function toggleStack(kind: Kind) {
		close();
		run(async () => {
			if (listOf(kind).length < 2) return;
			if (stacks[kind].expanded) return restack(kind);
			const other: Kind = kind === 'movie' ? 'tv' : 'movie';
			if (stacks[other].expanded && listOf(other).length > 1) await restack(other);
			await unstack(kind);
		});
	}

	// ---------- Acciones de una carta ----------

	function disarm() {
		armed = null;
		clearTimeout(confirmTimer);
	}
	const isArmed = (k: string, what: Armed['what']) => armed?.k === k && armed.what === what;
	/** Primer toque de una acción: arma el control (vuelve solo a los 3 s). true = ya estaba armado, ejecutar. */
	function confirm(k: string, what: Armed['what']) {
		if (isArmed(k, what)) return true;
		disarm();
		armed = { k, what };
		confirmTimer = setTimeout(() => (armed = null), CONFIRM_MS);
		return false;
	}
	function close() {
		disarm();
		asking = null;
		rating = null;
	}
	/** Escape: con acciones abiertas, las cierra (y devuelve el foco a la carta); si no, apila. Un toque fuera de la
	 * carta abierta cierra las acciones, y fuera de la sección también la apila (las dos cosas con el mismo toque: es
	 * irse de la fila). Un toque en cualquier lado que no sea el control armado lo desarma. */
	function dismiss(e: Event) {
		if (e instanceof KeyboardEvent) {
			if (e.key !== 'Escape') return;
			if (!asking) return KINDS.forEach(collapse);
			const k = asking;
			const inside = document.activeElement?.closest('.rk.open');
			close();
			if (inside) void tick().then(() => document.getElementById(`recent-${k}`)?.focus());
			return;
		}
		const el = e.target instanceof Element ? e.target : null;
		// Deshacer y las flechas de la fila no cuentan como irse.
		if (!el?.closest('#recent-toast, #recent-prev, #recent-next')) for (const kind of KINDS) if (!el?.closest(`#recent-${kind}`)) collapse(kind);
		if (!asking) return;
		if (!el?.closest('.rk.open')) return close();
		if (armed && !el.closest(`#recent-${armed.what}-${armed.k}`)) disarm();
	}
	/** El scroll de otra fila (Tendencias) apila; el de la página (vertical) no. */
	function scrolled(e: Event) {
		const el = e.target;
		if (!(el instanceof Element) || el.closest('#recent-row') || el.scrollWidth <= el.clientWidth) return;
		KINDS.forEach(collapse);
	}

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
		rating = null;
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
	/** Pregunta del control armado (corta: entra en el póster). */
	function playAsk(i: RecentItem) {
		return isEpisode(i) ? t('¿Ver T{s}·E{e}?', { s: i.season ?? 0, e: i.episode ?? 0 }) : t('¿Ver?');
	}
	function nextAsk(i: RecentItem) {
		const n = nexts[keyOf(i)];
		return n ? t('¿Ver T{s}·E{e}?', { s: n.season, e: n.episode }) : t('¿Ver el próximo?');
	}
	function armedText(i: RecentItem) {
		const k = keyOf(i);
		return isArmed(k, 'play') ? playAsk(i) : isArmed(k, 'next') ? nextAsk(i) : isArmed(k, 'drop') ? dropAsk(i) : '';
	}
	/** Película: "No la vi" (no la vio: se borra); serie: "Quitar" (deja de seguirla). */
	const dropLabel = (i: RecentItem) => (i.kind === 'movie' ? t('No la vi') : t('Quitar'));
	const dropAsk = (i: RecentItem) => (i.kind === 'movie' ? t('¿La quito?') : t('¿Quitar?'));

	/** Play: en series, el mismo capítulo; en películas (o una serie sin capítulo), la ficha. */
	function play(i: RecentItem) {
		if (!confirm(keyOf(i), 'play')) return;
		close();
		collapseNow();
		onresume?.(i, isEpisode(i) ? { season: i.season ?? 0, episode: i.episode ?? 0 } : null);
	}
	/** Ver próximo: marca visto el capítulo actual y abre el siguiente (si la ficha no cargó, abre la ficha). */
	async function playNext(i: RecentItem) {
		if (!confirm(keyOf(i), 'next')) return;
		close();
		collapseNow();
		busy = keyOf(i);
		const next = await nextOf(i);
		busy = null;
		if (next === undefined) return onresume?.(i, null);
		if (!next) return;
		items = items.filter((x) => keyOf(x) !== keyOf(i));
		void api.recent.dismiss(i.kind, i.imdb, 'visto').catch(() => {});
		onresume?.(i, next);
	}
	/** No la vi / Quitar: el segundo toque (con "¿La quito?" / "¿Quitar?") la saca, con Deshacer. */
	function drop(i: RecentItem) {
		const k = keyOf(i);
		if (!confirm(k, 'drop')) return;
		close();
		items = items.filter((x) => keyOf(x) !== k);
		void api.recent.dismiss(i.kind, i.imdb, 'olvidar').catch(() => {});
		clearTimeout(undoTimer);
		// El anterior ya no se puede deshacer.
		if (undo) forget(undo);
		undo = i;
		undoTimer = setTimeout(() => (forget(i), (undo = null)), 6000);
	}
	/** Vencido el Deshacer: el desktop también saca el título de Mis magnets (antes no: deshacer tiene que ser completo). */
	function forget(i: RecentItem) {
		void api.recent.forgetMagnets?.(i.imdb).catch(() => {});
	}
	/** "La vi" (película): el overlay pasa a las estrellas. */
	function seen(i: RecentItem) {
		disarm();
		rating = keyOf(i);
	}
	/** Estrella (1–5) o "Saltar" (null = sin puntuar): queda vista, sale de la fila y pasa al Historial. */
	function rateSeen(i: RecentItem, score: number | null) {
		close();
		items = items.filter((x) => keyOf(x) !== keyOf(i));
		void api.recent.rate(i.imdb, score).then(() => void document.dispatchEvent(new CustomEvent(RECENT_CHANGED))).catch(() => {});
	}
	function restore() {
		if (!undo) return;
		const item = undo;
		undo = null;
		clearTimeout(undoTimer);
		// Si la sección había quedado con 1 (suelta), vuelve desplegada: la carta que se veía no se esconde en una pila.
		if (listOf(item.kind).length === 1) stacks[item.kind] = opened();
		items = [...items, item].sort((a, b) => b.at.localeCompare(a.at));
		void api.recent.restore(item).catch(() => {});
	}
</script>

{#snippet art(i: RecentItem)}
	<span class="pt">{i.title}</span>
	{#if i.poster && !broken[keyOf(i)]}<img src={i.poster} alt="" draggable="false" onerror={() => (broken[keyOf(i)] = true)} />{/if}
{/snippet}

<svelte:window onkeydown={dismiss} onpointerdown={dismiss} />
<svelte:document onscrollcapture={scrolled} />
{#if groups.length || trending.length}
	<section id="recent-row" class="recent" class:has-recent={groups.length > 0} aria-labelledby={groups.length ? 'recent-h' : 'trending-h'}>
		<div class="railwrap" class:more-l={more.left} class:more-r={more.right}>
			<div id="recent-rail" class="rail" bind:this={rail} onscroll={measure}>
				{#if groups.length}
					<div class="grp">
						<h2 id="recent-h">{t('Vistos recientemente')}</h2>
						<div class="secs">
							{#each groups as g (g.kind)}
								{@const s = stacks[g.kind]}
								{@const fixed = g.list.length === 1}
								{@const shown = fixed || s.expanded}
								<div id="recent-{g.kind}" class="sec" class:fixed>
									<div class="sec-h">{sectionName(g.kind)}<small>{countText(g.kind, g.list.length)}</small></div>
									<div class="sec-row">
										<button
											id="recent-{g.kind}-stack"
											type="button"
											class="nc"
											class:open={s.hollow}
											class:slim={s.slim}
											inert={fixed}
											aria-expanded={s.expanded}
											aria-controls="recent-{g.kind}-strip"
											aria-label={s.expanded ? t('Apilar') : `${sectionName(g.kind)}: ${countText(g.kind, g.list.length)}. ${t('Desapilar')}`}
											title={s.expanded ? t('Apilar') : undefined}
											bind:this={refs[g.kind].nc}
											onclick={() => toggleStack(g.kind)}
										>
											<span class="box">
												<span class="stack">
													{#each fan(g.list) as f (keyOf(f.it))}
														<span class="card-p" data-i={f.i} style:--h={hue(f.it.title)}>{@render art(f.it)}</span>
													{/each}
												</span>
												<span class="well"><span class="knob nu-round"><Icon name="back" size={20} /></span></span>
											</span>
										</button>
										<div
											id="recent-{g.kind}-strip"
											class="strip"
											class:on={shown}
											class:settled={fixed || s.settled}
											class:flying={s.flying}
											class:leaving={s.leaving}
											role="group"
											aria-label={sectionName(g.kind)}
											inert={!shown}
											bind:this={refs[g.kind].strip}
										>
											{#each g.list as i, n (keyOf(i))}
												{@const k = keyOf(i)}
												{@const tilt = TILT[n % TILT.length]}
												<div class="rk" class:open={asking === k} animate:slide out:leave>
													<button id="recent-{k}" type="button" class="hit" aria-label={isEpisode(i) ? `${i.title} · ${epText(i)}` : i.title} aria-expanded={asking === k} onclick={() => toggle(i)}>
														<span class="in">
															<span class="pst" style:--h={hue(i.title)} style:--tilt="{tilt[0]}deg" style:--dy="{tilt[1]}px" data-tilt={tilt[0]} data-dy={tilt[1]}>{@render art(i)}</span>
															<span class="m">
																<span class="mt">{i.title}</span>
																{#if isEpisode(i) || busy === k}
																	<span class="ms">{#if isEpisode(i)}<span class="ep">{epText(i)}</span>{/if}{#if busy === k}<span class="dots" aria-hidden="true">···</span>{/if}</span>
													{/if}
															</span>
														</span>
													</button>
													{#if asking === k && rating === k}
														<div class="ask rate" role="group" aria-label={i.title}>
															<span class="ask-t">{t('¿Qué tal estuvo?')}</span>
															<Stars id="recent-stars-{k}" value={null} size="md" onrate={(v) => rateSeen(i, v)} />
															<button id="recent-skip-{k}" type="button" class="skip" onclick={() => rateSeen(i, null)}>{t('Saltar')}</button>
														</div>
													{:else if asking === k}
														{@const a = armed?.k === k ? armed.what : null}
														<div class="ask" role="group" aria-label={i.title}>
															<button id="recent-play-{k}" type="button" class="play nu-solid" class:armed={a === 'play'} class:dim={a && a !== 'play'} aria-label={a === 'play' ? playAsk(i) : playLabel(i)} onclick={() => play(i)}>
																<Icon name="play" size={a === 'play' ? 16 : 22} />{#if a === 'play'}<span class="ql" aria-hidden="true">{playAsk(i)}</span>{/if}
															</button>
															<span class="acts">
																{#if hasNext(i)}
																	<span class="ring" class:gone={a === 'drop'} class:armed={a === 'next'} class:dim={a === 'play'}>
																		<button id="recent-next-{k}" type="button" class="x nx nu-round" aria-label={a === 'next' ? nextAsk(i) : nextLabel(i)} onclick={() => playNext(i)}>
																			<Icon name="skip-next" size={15} />{#if a === 'next'}<span class="ql" aria-hidden="true">{nextAsk(i)}</span>{/if}
																		</button>
																	</span>
													{/if}
																{#if i.kind === 'movie'}
																	<span class="ring" class:gone={a === 'drop'} class:dim={a === 'play'}>
																		<button id="recent-seen-{k}" type="button" class="x seen nu-round" aria-label={t('La vi')} title={t('La vi')} onclick={() => seen(i)}>
																			<Icon name="check" size={15} />
																		</button>
																	</span>
																{/if}
																<span class="ring" class:gone={a === 'next'} class:armed={a === 'drop'} class:dim={a === 'play'}>
																	<button id="recent-drop-{k}" type="button" class="x drop nu-round" aria-label={a === 'drop' ? dropAsk(i) : dropLabel(i)} title={a === 'drop' ? undefined : dropLabel(i)} onclick={() => drop(i)}>
																		{#if a === 'drop'}<span class="ql" aria-hidden="true">{dropAsk(i)}</span>{/if}
																		<span class="can"><Icon name="close" size={a === 'drop' ? 13 : 15} /></span>
																	</button>
																</span>
															</span>
															{#if i.kind === 'movie' && !a}<span class="cap" aria-hidden="true">{t('La vi')} · {t('No la vi')}</span>{/if}
															<span class="sr" aria-live="polite">{armedText(i)}</span>
														</div>
										{/if}
												</div>
											{/each}
										</div>
									</div>
								</div>
							{/each}
						</div>
					</div>
				{/if}
				{#if trending.length}<TrendingRow items={trending} onopen={ontrending} />{/if}
			</div>
			{#if more.left}<button id="recent-prev" type="button" class="nav prev nu-round" aria-label={t('Anteriores')} onclick={() => page(-1)}><Icon name="back" size={18} /></button>{/if}
			{#if more.right}<button id="recent-next" type="button" class="nav next nu-round" aria-label={t('Siguientes')} onclick={() => page(1)}><Icon name="back" size={18} /></button>{/if}
		</div>
		<div class="fly" bind:this={fly} aria-hidden="true"></div>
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
	/** Sale hacia arriba, achicándose. */
	export const leave = (_node: Element) => ({ duration: 240, css: (u: number) => `opacity: ${u}; transform: translateY(${(1 - u) * -16}px) scale(${0.9 + u * 0.1})` });
</script>

<style>
	/* ~18 % más grandes que los pósters de Tendencias (104×156 / 132×198), para que las acciones respiren: póster 122×183
	   (celu) / 156×234 (escritorio); la pila, 156 / 198 de ancho (las dos pilas cerradas entran en 375 px). */
	.recent { --pw: 122px; --ph: 183px; --cw: 156px; --slot: 56px; --gap: 12px; margin: 2px 0 18px; }
	@media (min-width: 760px) { .recent { --pw: 156px; --ph: 234px; --cw: 198px; --slot: 64px; } }
	/* "Vistos recientemente" va dentro del rail, arriba de Películas y Series; Tendencias baja su encabezado lo mismo
	   (`--row-head`) para quedar a la altura de los de las secciones. */
	.recent.has-recent { --row-head: 28px; }
	.recent h2 { height: 20px; margin: 0 0 8px; font-size: 15px; font-weight: 700; line-height: 20px; white-space: nowrap; }
	.grp { flex: none; display: flex; flex-direction: column; }
	.secs { display: flex; align-items: flex-start; gap: 28px; }
	/* Padding generoso: las sombras de las cartas no se cortan con el scroll; el margen negativo lo compensa. */
	.railwrap { position: relative; margin: -16px -16px -36px; }
	.rail { display: flex; align-items: flex-start; gap: 28px; padding: 18px 16px 42px; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x proximity; scroll-padding-inline: 16px; scrollbar-width: none; }
	.rail::-webkit-scrollbar { display: none; }
	/* Touch: scroll libre con la inercia y el rebote nativos (iOS rebota, Android estira), sin imán de a una carta. */
	@media (hover: none) and (pointer: coarse) { .rail { scroll-snap-type: none; } }
	button { font: inherit; cursor: pointer; }
	/* Foco ámbar (le gana al azul global de `.nu-solid` / `.nu-round`). */
	.recent :focus-visible, .toast :focus-visible { outline: 2px solid var(--nu-solid); outline-offset: 3px; }

	/* Sección (Películas / Series): encabezado arriba; pila + cartas desplegadas en la misma fila. */
	.sec { flex: none; display: flex; flex-direction: column; animation: rise 0.45s var(--out) both; }
	.sec-h { display: flex; align-items: baseline; gap: 6px; margin: 0 0 8px 2px; font-size: 13px; font-weight: 700; }
	.sec-h small { color: var(--muted); font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; }
	.sec-row { display: flex; align-items: flex-start; }

	/* Pila: abanico de hasta 4 pósters; en hover se abre un poco más. */
	.nc { flex: none; display: block; width: var(--cw); padding: 0; border: 0; background: none; color: var(--text); text-align: left; scroll-snap-align: start; transition: opacity 0.3s var(--out); }
	.nc:focus-visible { border-radius: var(--r-card); }
	.box { position: relative; display: block; height: var(--ph); border-radius: var(--r-card); transition: transform 0.25s var(--out); }
	.stack { position: absolute; inset: 0; }
	.card-p { position: absolute; left: 19%; bottom: 4%; width: 62%; aspect-ratio: 2 / 3; border-radius: 7px; overflow: hidden; box-shadow: 0 6px 16px rgb(0 0 0 / 0.55); transform-origin: 50% 110%; transition: transform 0.45s var(--out), opacity 0.2s; }
	.card-p:nth-child(1) { transform: rotate(-9deg); }
	.card-p:nth-child(2) { transform: rotate(-3deg); }
	.card-p:nth-child(3) { transform: rotate(3deg); }
	.card-p:nth-child(4) { transform: rotate(9deg); }
	@media (hover: hover) {
		.nc:not(.open):hover .box { transform: translateY(-3px); }
		.nc:not(.open):hover .card-p:nth-child(1) { transform: rotate(-14deg) translateY(-4%); }
		.nc:not(.open):hover .card-p:nth-child(2) { transform: rotate(-5deg) translateY(-7%); }
		.nc:not(.open):hover .card-p:nth-child(3) { transform: rotate(5deg) translateY(-7%); }
		.nc:not(.open):hover .card-p:nth-child(4) { transform: rotate(14deg) translateY(-4%); }
	}
	.nc:active .box { transform: scale(0.98); }
	/* Pila abierta: las cartas están en la fila y en lugar de la pila queda el control "Apilar": el redondo neu (`.nu-round`,
	   la misma familia que las acciones de la carta), con ‹ hacia donde se
	   recogen las cartas, centrado en el alto de la carta. El nombre va en aria-label y tooltip. Hover/foco: ámbar sutil;
	   :active lo hunde. Con el cierre automático no hace falta reservar el ancho de la pila. */
	.nc.open .card-p { opacity: 0; }
	.nc.slim { width: var(--slot); }
	.well { position: absolute; inset: 0; display: grid; place-items: center; opacity: 0; transition: opacity 0.3s var(--out); pointer-events: none; }
	.knob { width: 44px; height: 44px; }
	.nc.open .well { opacity: 1; transition-delay: 0.15s; }
	@media (hover: hover) { .nc.open:hover .knob { box-shadow: var(--nu-disc-hover); color: var(--nu-solid); transform: translateY(-1px); } }
	.nc.open:active .knob { box-shadow: var(--nu-disc-press); transform: scale(0.96); }
	.recent .nc.open:focus-visible { outline: none; }
	.nc.open:focus-visible .knob { outline: 2px solid var(--nu-solid); outline-offset: 2px; color: var(--nu-solid); }
	/* Sección con 1 sola carta: sin pila (ancho 0; el margen negativo anula el de la 1ª carta) y sin botón de apilar. */
	.fixed .nc { width: 0; margin-right: calc(-1 * var(--gap)); opacity: 0; overflow: hidden; pointer-events: none; transition: width 0.45s var(--out), margin 0.45s var(--out), opacity 0.3s var(--out); }

	/* Póster y respaldo: gradiente por título + título centrado detrás de la imagen (si no carga, la imagen se quita). */
	.pst, .card-p { background: linear-gradient(160deg, hsl(var(--h, 30) 28% 30%), hsl(var(--h, 30) 22% 13%)); }
	.pst img, .card-p img { position: relative; display: block; width: 100%; height: 100%; object-fit: cover; }
	.pt { position: absolute; inset: 0; display: grid; place-items: center; padding: 10px; overflow: hidden; font-size: 13px; font-weight: 700; text-align: center; color: rgb(255 255 255 / 0.7); }
	.card-p .pt { padding: 6px; font-size: 10px; }

	/* Cartas desplegadas, a la derecha de su pila. Cerradas: ancho 0 (el ancho lo anima el script; la otra sección se corre). */
	.strip { flex: none; display: flex; align-items: flex-start; width: 0; overflow: hidden; visibility: hidden; }
	.strip.on { visibility: visible; }
	.strip.settled { width: max-content; overflow: visible; }
	.strip > * { margin-left: var(--gap); }
	.fixed .strip > :first-child { margin-left: 0; }
	.rk { position: relative; flex: none; scroll-snap-align: start; }
	.hit { display: block; padding: 0; border: 0; background: none; color: var(--text); text-align: left; }
	.hit:focus-visible { border-radius: var(--r-md); }
	.in { position: relative; display: block; width: var(--pw); }
	/* Apoyadas sobre la mesa: inclinación sutil y estable por carta (--tilt, --dy); en hover (o abierta) se enderezan. */
	.pst { position: relative; display: block; width: var(--pw); aspect-ratio: 2 / 3; border-radius: var(--r-md); overflow: hidden; transform: translateY(var(--dy)) rotate(var(--tilt)); box-shadow: 0 4px 12px rgb(0 0 0 / 0.45); transition: transform 0.35s var(--out), box-shadow 0.35s var(--out); }
	@media (hover: hover) { .hit:hover .pst { transform: translateY(-3px) rotate(0deg); box-shadow: 0 12px 24px rgb(0 0 0 / 0.55); } }
	.hit:active .pst { transform: rotate(0deg) scale(0.98); }
	.rk.open .pst { transform: none; box-shadow: var(--nu-raise-hover); }
	.m { display: flex; flex-direction: column; gap: 1px; width: var(--pw); padding: 7px 2px 0; }
	.mt { overflow: hidden; font-size: 13px; font-weight: 600; white-space: nowrap; text-overflow: ellipsis; }
	.ms { display: flex; align-items: center; gap: 5px; font-size: 12px; color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
	.ep { color: var(--text); font-weight: 700; }
	.dots { animation: blink 1s infinite; }
	/* Durante el vuelo: los pósters reales esperan ocultos (vuela un clon) y el texto entra al aterrizar. */
	.strip.flying .pst { visibility: hidden; }
	.m { transition: opacity 0.3s var(--out), transform 0.3s var(--out); }
	.strip.flying .rk:not(:global(.landed)) .m { opacity: 0; transform: translateY(4px); }
	/* Volviendo a la pila: la fila se corre de golpe cuando la pila recupera su ancho; que no se vea el texto saltar. */
	.strip.leaving .m { opacity: 0; transition: none; }
	.fly { position: fixed; inset: 0; z-index: 50; pointer-events: none; }
	.fly :global(.pst) { position: fixed; margin: 0; transform-origin: 0 0; will-change: transform; transition: none; }

	/* Acciones de la carta: encima del póster (enderezado y elevado), con fundido a oscuro. Al centro el primario sólido
	   ámbar cuadrado (`.nu-solid`, play); abajo los controles redondos neu (`.nu-round`): ver
	   próximo (series) y descartar. Sin cerrar: toque afuera o Escape. */
	.ask { position: absolute; top: 0; left: 0; z-index: 4; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; width: var(--pw); aspect-ratio: 2 / 3; padding: 6px; border-radius: var(--r-md); background: linear-gradient(180deg, rgb(8 8 10 / 0.5), rgb(8 8 10 / 0.88) 70%); animation: fade 0.2s var(--out) 0.08s both; }
	.play { flex: none; width: 48px; height: 48px; padding: 0; }
	@media (min-width: 760px) { .play { width: var(--nu-solid-h); height: var(--nu-solid-h); } }
	.play :global(svg) { margin-left: 2px; }
	/* Confirmación (las tres acciones): el primer toque estira el mismo control con la pregunta; los otros se apartan
	   (los de la misma línea) o se atenúan (Play, arriba). Play sigue ámbar sólido; Ver próximo, neu con acento ámbar;
	   No la vi / Quitar, rojo. */
	.play.armed { width: auto; height: 40px; gap: 5px; padding: 0 11px 0 9px; }
	.play.armed :global(svg) { margin-left: 0; }
	.dim { opacity: 0.35; }
	.acts { display: flex; align-items: center; justify-content: center; gap: 8px; }
	.ring { display: inline-grid; padding: 3px; }
	.x { width: 32px; height: 32px; }
	/* Con No la vi / Quitar armado, "ver próximo" y "La vi" se apartan para dejarle lugar a la pregunta. */
	.ring.gone { display: none; }
	/* No la vi / Quitar armado: el mismo control se estira con la pregunta y pasa a rojo de alerta. */
	.drop { gap: 6px; grid-auto-flow: column; transition: width 0.25s var(--out), color 0.2s, background 0.2s; }
	.can { display: grid; }
	/* La vi / No la vi (películas): en hover se tiñen de su significado. */
	@media (hover: hover) { .seen:hover { color: var(--nu-solid); } .drop:hover { color: var(--red); } }
	.cap { margin-top: -6px; font-size: 10.5px; line-height: 1.3; color: var(--muted); text-align: center; }
	/* "La vi": las estrellas reemplazan a las acciones (B1); "Saltar" la guarda sin puntaje. */
	.ask.rate { gap: 8px; }
	.ask-t { font-size: 12.5px; font-weight: 750; text-align: center; }
	.skip { height: 26px; padding: 0 8px; border: 0; border-radius: var(--r-sm); background: none; color: var(--dim); font-size: 11.5px; font-weight: 650; }
	@media (hover: hover) { .skip:hover { color: var(--text); } }
	.nx { gap: 5px; grid-auto-flow: column; transition: width 0.25s var(--out), color 0.2s, background 0.2s; }
	.armed .x { width: auto; padding: 0 9px 0 10px; border-radius: var(--nu-radius); }
	.armed .nx { color: var(--nu-solid); background: linear-gradient(rgb(242 169 59 / 0.13), rgb(242 169 59 / 0.05)), var(--nu-bg); }
	.armed .drop { color: var(--red); background: linear-gradient(rgb(248 113 113 / 0.12), rgb(248 113 113 / 0.06)), var(--nu-bg); }
	.armed .can { animation: wiggle 0.42s var(--out); }
	
	.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
	.ql { font-size: 12.5px; font-weight: 750; white-space: nowrap; animation: ql-in 0.22s var(--out); }

	/* Escritorio (mouse): flechas y fundidos en los bordes cuando la fila no entra; en el celu se desliza con el dedo. */
	.nav { display: none; }
	@media (min-width: 760px) and (hover: hover) and (pointer: fine) {
		.railwrap::before, .railwrap::after { content: ''; position: absolute; top: 0; bottom: 0; z-index: 2; width: 72px; pointer-events: none; opacity: 0; transition: opacity 0.2s; }
		.railwrap::before { left: 0; background: linear-gradient(90deg, var(--bg), transparent); }
		.railwrap::after { right: 0; background: linear-gradient(270deg, var(--bg), transparent); }
		.more-l::before, .more-r::after { opacity: 1; }
		.nav { position: absolute; top: 171px; z-index: 3; display: grid; }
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
	/* Movimiento reducido: sin vuelo (el script solo funde), sin abanico ni enderezado animado; la inclinación queda. */
	@media (prefers-reduced-motion: reduce) {
		.sec, .ask, .toast, .dots, .armed .can, .ql { animation: none; }
		.box, .pst, .well, .nc, .m { transition: none; }
		.card-p { transition: opacity 0.2s; }
		.nc:hover .box { transform: none; }
	}
</style>

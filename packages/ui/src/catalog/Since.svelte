<script lang="ts">
	// "Estrenos desde → hasta": una tira de película que se arrastra, con el título, el año (pegado al cabezal) y "hoy"
	// adentro (2026-11-23, variante 3A: sin atajos ni encabezado aparte). C1 2026-11-27: canal hundido del panel neumórfico,
	// con el año como etiqueta elevada (`.nu-lift`).
	import { untrack } from 'svelte';
	import Icon from '../components/Icon.svelte';
	import { t } from '../i18n/runtime.ts';
	import { BACK, backLabel, type Filters } from './filters.ts';
	import type { CatalogStore } from './store.ts';

	interface Props {
		store: CatalogStore;
		/** Cambia los filtros (la pantalla vuelve arriba y registra el cambio). */
		onset: (changes: Partial<Filters>) => void;
	}
	let { store, onset }: Props = $props();
	const st = $derived(store.st);

	/* Estrenos desde → hasta (hoy, salvo que se abra el segundo cabezal): una línea de tiempo que se arrastra. */
	const LAST = BACK.length - 1;
	const YEAR = new Date().getFullYear();
	/** Meses hacia atrás hasta 1950 (el borde izquierdo con zoom al máximo). */
	const MAX = BACK[LAST];
	/** Meses (continuos) → paso de BACK más cercano: meses sueltos bajo el año, años enteros arriba. */
	const snap = (m: number) => (m < 11.5 ? Math.max(0, Math.round(m)) : Math.min(MAX, Math.round(m / 12) * 12));
	/** Meses (continuos) mientras se arrastra o se acomoda, desde y hasta (-1 = quieto). */
	let scrub = $state(-1);
	let scrubTo = $state(-1);
	const shownM = $derived(scrub >= 0 ? scrub : BACK[Math.max(1, BACK.indexOf(st.f.from))]);
	/** El paso de BACK donde caería (lo que dice la etiqueta y lo que se aplica al soltar). */
	const stepM = $derived(snap(shownM));
	const shownIdx = $derived(BACK.indexOf(stepM));
	const shownTo = $derived(scrubTo >= 0 ? scrubTo : Math.min(st.f.to, BACK[shownIdx - 1]));
	const stepTo = $derived(snap(shownTo));
	const toIdx = $derived(BACK.indexOf(stepTo));
	/** Segundo cabezal ("hasta"): abierto a mano o porque ya hay un hasta distinto de hoy. */
	let untilOpen = $state(false);
	const showTo = $derived(untilOpen || st.f.to > 0);
	function toggleTo() {
		if (!showTo) return void (untilOpen = true);
		untilOpen = false;
		if (st.f.to) onset({ to: 0 });
	}
	/** Zoom: la tira muestra `span` meses (hoy a la derecha); se abre cuanto más atrás va el valor. */
	const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	/** Zoom congelado mientras se arrastra o se acomoda (-1 = sigue al valor): así el cabezal va pegado al dedo. */
	let hold = $state(-1);
	/** Deja aire a la izquierda del valor: los años más viejos se ven antes de llegar. */
	const spanTo = $derived(hold >= 0 ? hold : Math.min(MAX, Math.max(24, shownM * 2.2)));
	let span = $state(untrack(() => Math.min(MAX, Math.max(24, BACK[Math.max(1, BACK.indexOf(st.f.from))] * 2.2))));
	let zooming = $state(false);
	$effect(() => {
		const to = spanTo;
		if (still() || Math.abs(to - untrack(() => span)) < 0.3) return void ((span = to), (zooming = false));
		zooming = true;
		let raf = 0;
		let t0 = performance.now();
		const step = (t: number) => {
			span += (to - span) * (1 - Math.exp(-(t - t0) / 140));
			t0 = t;
			if (Math.abs(to - span) < 0.3) return void ((span = to), (zooming = false));
			raf = requestAnimationFrame(step);
		};
		raf = requestAnimationFrame(step);
		return () => cancelAnimationFrame(raf);
	});
	/** % desde la izquierda de algo que pasó hace `m` meses, según el zoom actual. */
	const at = (m: number) => Math.max(0, 100 * (1 - m / span));
	/** Rayitas: cada 1/3/12/60 meses según el zoom, que no queden más de ~80. */
	const tick = $derived([1, 3, 12].find((s) => span / s <= 80) ?? 60);
	/** Años rotulados: de a 1/2/5/10/20 según el zoom, sin pegarse a los bordes. */
	const labels = $derived.by(() => {
		const every = [1, 2, 5, 10].find((s) => span / 12 / s <= 8) ?? 20;
		return Array.from({ length: Math.floor(span / 12) }, (_, i) => YEAR - 1 - i).filter(
			(y) => y >= 1950 && y % every === 0 && ((YEAR - y) * 12) / span > 0.06 && ((YEAR - y) * 12) / span < 0.94
		);
	});
	/** m: meses continuos del cabezal que se mueve; l/w: la tira; edge: 1 = sostenido en el borde izquierdo, -1 en el derecho. */
	type Drag = { x: number; m: number; moved: number; to: boolean; l: number; w: number; edge: number };
	let drag: Drag | null = null;
	/** rAF del imán al soltar (0 = quieto). */
	let settle = 0;
	/** rAF del avance solo mientras el dedo queda en un borde (0 = no). */
	let edge = 0;
	/** Rango permitido del cabezal que se mueve: siempre queda al menos un paso entre hasta y desde. */
	const range = (to: boolean) => (to ? [0, BACK[shownIdx - 1]] : [BACK[toIdx + 1], MAX]);
	/** Agarra el cabezal más cercano al dedo, congela ambos valores y el zoom. */
	function scrubDown(e: PointerEvent & { currentTarget: HTMLElement }) {
		e.currentTarget.setPointerCapture(e.pointerId);
		const r = e.currentTarget.getBoundingClientRect();
		const x = (100 * (e.clientX - r.left)) / r.width;
		const to = showTo && Math.abs(x - at(shownTo)) < Math.abs(x - at(shownM));
		cancelAnimationFrame(settle);
		settle = 0;
		drag = { x: e.clientX, m: to ? shownTo : shownM, moved: 0, to, l: r.left, w: r.width, edge: 0 };
		hold = span;
		scrub = shownM;
		scrubTo = shownTo;
	}
	/** El cabezal sigue al dedo píxel a píxel (con el zoom congelado); en un borde sigue solo hacia ese lado. */
	function scrubMove(e: PointerEvent) {
		if (!drag) return;
		const dx = e.clientX - drag.x;
		drag.moved += Math.abs(dx);
		drag.x = e.clientX;
		move(drag, (-dx / drag.w) * span);
		// Dedo en un borde: sigue yendo solo hacia ese lado, cada vez más rápido.
		const dir = drag.moved < 4 ? 0 : e.clientX < drag.l + 28 ? 1 : e.clientX > drag.l + drag.w - 28 ? -1 : 0;
		if (dir === drag.edge) return;
		cancelAnimationFrame(edge);
		edge = 0;
		drag.edge = dir;
		if (!dir) return;
		const d = drag;
		let t0 = performance.now();
		let held = 0;
		const step = (t: number) => {
			held += (t - t0) / 1000;
			const pace = Math.min(30, 3 + 8 * held); // pasos (meses o años) por segundo
			const hit = move(d, (dir * (d.m < 12 ? 1 : 12) * pace * (t - t0)) / 1000);
			// La tira se abre (hacia atrás) o se acerca (hacia hoy, hasta 2 años) para que el cabezal siga bajo el dedo.
			const fit = d.m / (1 - Math.min(0.96, Math.max(0.04, (d.x - d.l) / d.w)));
			span = hold = dir > 0 ? Math.min(MAX, Math.max(span, fit)) : Math.max(24, Math.min(span, fit));
			t0 = t;
			if (hit) return void (edge = 0);
			edge = requestAnimationFrame(step);
		};
		edge = requestAnimationFrame(step);
	}
	/** Corre el cabezal `dm` meses (continuo) dentro de su rango; vibra al cruzar un paso. true si topó con un límite. */
	function move(d: Drag, dm: number) {
		const [lo, hi] = range(d.to);
		const was = d.to ? stepTo : stepM;
		d.m = Math.min(hi, Math.max(lo, d.m + dm));
		if (d.to) scrubTo = d.m;
		else scrub = d.m;
		if (snap(d.m) !== was) navigator.vibrate?.(3);
		return d.m === lo || d.m === hi;
	}
	function commit() {
		const [from, to] = [snap(scrub), snap(scrubTo)];
		scrub = scrubTo = -1;
		hold = -1;
		if (from !== st.f.from || to !== st.f.to) onset({ from, to });
	}
	/** Imán: el cabezal se acomoda en el paso más cercano con un leve rebote (~0,3 s) y recién ahí se aplica. */
	function release(d: Drag) {
		const [lo, hi] = range(d.to);
		const a = d.m;
		const b = snap(d.m);
		const t0 = performance.now();
		const step = (t: number) => {
			const k = still() ? 1 : Math.min(1, (t - t0) / 280);
			const ease = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; // easeOutBack suave
			const v = Math.min(hi, Math.max(lo, a + (b - a) * ease));
			if (d.to) scrubTo = v;
			else scrub = v;
			if (k < 1) return void (settle = requestAnimationFrame(step));
			settle = 0;
			commit();
		};
		settle = requestAnimationFrame(step);
	}
	/** Suelta: se acomoda y aplica. Un toque sin arrastrar lleva el cabezal a donde tocaste (con el zoom de ese momento). */
	function scrubUp(e: PointerEvent & { currentTarget: HTMLElement }) {
		if (!drag) return;
		cancelAnimationFrame(edge);
		edge = 0;
		const d = drag;
		drag = null;
		if (d.moved < 4) {
			const r = e.currentTarget.getBoundingClientRect();
			const [lo, hi] = range(d.to);
			d.m = Math.min(hi, Math.max(lo, (1 - (e.clientX - r.left) / r.width) * span));
		}
		release(d);
	}
	/** Flechas ±1 paso, Re/Av Pág ±10. */
	const keyStep = (e: KeyboardEvent) => (({ ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1, PageDown: 10, PageUp: -10 }) as Record<string, number>)[e.key] ?? 0;
	function scrubKey(e: KeyboardEvent) {
		const step = keyStep(e);
		if (!step) return;
		e.preventDefault();
		onset({ from: BACK[Math.min(LAST, Math.max(toIdx + 1, shownIdx + step))] });
	}
	function untilKey(e: KeyboardEvent) {
		e.stopPropagation();
		const step = keyStep(e);
		if (!step) return;
		e.preventDefault();
		onset({ to: BACK[Math.min(shownIdx - 1, Math.max(0, toIdx + step))] });
	}
	/** Texto de un valor: meses sueltos ("hace 3 meses") o el año. */
	const valueText = (m: number) => (m < 12 ? backLabel(m) : String(YEAR - m / 12));
	/** La etiqueta del año pasa al lado izquierdo del cabezal cuando este queda cerca de la derecha. */
	const flip = $derived(at(shownM) < 16);

</script>

				<div class="since">
					<div
						id="since-slider"
						class="reel"
						class:live={scrub >= 0}
						class:zooming
						class:flip
						role="slider"
						tabindex="0"
						aria-label={t('Estrenos desde')}
						aria-valuemin={1}
						aria-valuemax={LAST}
						aria-valuenow={shownIdx}
						aria-valuetext={backLabel(stepM)}
						title={t('Arrastrá; en el borde sigue solo')}
						style:--at="{at(shownM)}%"
						style:--to-at="{at(shownTo)}%"
						style:--tick="{(100 * tick) / span}%"
						onpointerdown={scrubDown}
						onpointermove={scrubMove}
						onpointerup={scrubUp}
						onpointercancel={scrubUp}
						onkeydown={scrubKey}
					>
						<span class="reel-lit" aria-hidden="true"></span>
						{#each labels as y (y)}
							<span class="decade" style:left="{at((YEAR - y) * 12)}%" aria-hidden="true">{y}</span>
						{/each}
						<span class="reel-label" aria-hidden="true">{t('Estrenos desde')}</span>
						<span class="playhead" aria-hidden="true"><span class="grip"></span></span>
						{#key stepM}<span id="since-value" class="tag nu-lift" aria-hidden="true">{valueText(stepM)}</span>{/key}
						<span
							id="until-slider"
							class="playhead until"
							class:on={showTo}
							role="slider"
							tabindex={showTo ? 0 : -1}
							aria-hidden={!showTo}
							aria-label={t('Hasta')}
							aria-valuemin={0}
							aria-valuemax={LAST - 1}
							aria-valuenow={toIdx}
							aria-valuetext={backLabel(stepTo)}
							style:--at="{at(shownTo)}%"
							onkeydown={untilKey}
						><span class="grip" aria-hidden="true"></span></span>
						<!-- "hoy" (o el hasta elegido): tocarlo abre/cierra el segundo cabezal; no arrastra la tira. -->
						<button id="since-to" type="button" class="since-to" class:on={showTo} aria-pressed={showTo} title={t(showTo ? 'Volver a hasta hoy' : 'Elegir hasta cuándo')}
							onpointerdown={(e) => e.stopPropagation()} onclick={toggleTo}>
							{#key stepTo}<span class="to-val">{stepTo === 0 ? t('hoy') : valueText(stepTo)}</span>{/key}{#if showTo}<Icon name="close" size={11} />{/if}
						</button>
					</div>
				</div>

<style>
	/* Estrenos desde: una tira de película con todo adentro (título, año en el cabezal, "hoy"). */
	.since { min-width: 0; }
	.reel-label { position: absolute; left: 16px; top: 16px; z-index: 1; font-size: 11px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.07em; pointer-events: none; }
	/* El año, pegado al cabezal por la izquierda (2026-11-24); pasa a su derecha cuando el cabezal queda cerca del borde izquierdo. */
	.tag {
		position: absolute;
		top: 50%;
		left: var(--at);
		z-index: 2;
		translate: calc(-100% - 22px) -50%;
		padding: 4px 12px;
		border-radius: var(--nu-radius);
		/* Elevada del material del panel (`.nu-lift`), con el año en ámbar claro (C1 2026-11-27). */
		color: #ffd28a;
		font-size: 17px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		pointer-events: none;
		transition: left 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
		animation: tick-in 0.25s var(--out);
	}
	.reel.flip .tag { translate: 22px -50%; }
	.reel.live .tag { transition: none; }
	.since-to {
		position: absolute;
		right: 6px;
		top: 50%;
		z-index: 2;
		translate: 0 -50%;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		min-height: 44px;
		padding: 0 8px;
		border: 0;
		border-radius: var(--r-sm);
		background: none;
		font-size: 15px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--text);
		cursor: pointer;
	}
	.since-to.on { color: var(--accent-fg); }
	.since-to :global(svg) { color: var(--muted); }
	.to-val { display: inline-block; animation: tick-in 0.25s var(--out); }
	@keyframes tick-in { from { transform: translateY(40%); opacity: 0; filter: blur(2px); } }

	/* Tira de película en un canal hundido del panel: perforaciones arriba y abajo; lo elegido (desde → hoy) queda "revelado" y brilla. */
	.reel {
		position: relative;
		height: 74px;
		border-radius: 18px;
		background:
			radial-gradient(circle at 50% 50%, rgb(0 0 0 / 0.55) 2.2px, transparent 2.8px) 0 5px / 14px 8px repeat-x,
			radial-gradient(circle at 50% 50%, rgb(0 0 0 / 0.55) 2.2px, transparent 2.8px) 0 calc(100% - 5px) / 14px 8px repeat-x,
			repeating-linear-gradient(270deg, rgb(255 255 255 / 0.06) 0 1px, transparent 1px var(--tick)),
			var(--nu-well);
		box-shadow: var(--nu-press);
		touch-action: none;
		cursor: grab;
		user-select: none;
		-webkit-user-select: none;
		overflow: hidden;
		outline-offset: 3px;
	}
	.reel-lit {
		position: absolute;
		/* El tramo elegido: el canal se aclara apenas a todo el alto (sin color; el ámbar queda en el año). */
		inset: 0 calc(100% - var(--to-at)) 0 var(--at);
		background: rgb(255 255 255 / 0.075);
		transition: left 0.45s cubic-bezier(0.34, 1.56, 0.64, 1), right 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.reel.zooming .reel-lit, .reel.zooming .playhead { transition-property: transform; }
	.reel.live .reel-lit { transition: none; animation: flicker 0.3s steps(2) infinite; }
	@keyframes flicker { 50% { opacity: 0.82; } }
	.decade {
		position: absolute;
		bottom: 14px;
		translate: -50% 0;
		font-size: 10px;
		font-weight: 700;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
		pointer-events: none;
		animation: tick-in 0.25s var(--out);
	}
	.reel.live { cursor: grabbing; }
	/* Cabezal: línea fina + tirador neu (pastilla del material del panel con tres rayitas ámbar de agarre) que dice
	   "arrastrame". Agarrado se hunde. El área táctil es toda la tira (≥ 50 px de alto), no solo el tirador. */
	.playhead {
		position: absolute;
		z-index: 3;
		top: 4px;
		bottom: 4px;
		left: var(--at);
		width: 2px;
		margin-left: -1px;
		border-radius: 2px;
		background: rgb(255 255 255 / 0.85);
		box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35);
		transition: left 0.45s cubic-bezier(0.34, 1.56, 0.64, 1), transform 0.2s var(--out);
	}
	.reel.live .playhead { transition: transform 0.2s var(--out); }
	.grip {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 30px;
		height: 22px;
		translate: -50% -50%;
		border-radius: 11px;
		background: var(--nu-tile), var(--nu-bg);
		box-shadow: var(--nu-raise-sm);
		transition: box-shadow 0.2s var(--out), scale 0.2s var(--out);
	}
	.grip::after {
		content: '';
		position: absolute;
		inset: 6px 9px;
		background: repeating-linear-gradient(90deg, var(--amber) 0 2px, transparent 2px 5px);
		border-radius: 1px;
	}
	@media (hover: hover) { .reel:hover .grip { box-shadow: var(--nu-raise-hover, var(--nu-raise-sm)); } }
	.reel.live .grip { box-shadow: var(--nu-press-sm); scale: 0.92; }
	/* Cabezal "hasta": sale desde hoy (borde derecho) estirándose; al cerrar vuelve a hoy y se apaga. */
	.playhead.until {
		left: min(var(--at), calc(100% - 4px));
		opacity: 0;
		visibility: hidden;
		transform: scaleY(0);
		transition: left 0.45s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.25s, transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), visibility 0s 0.4s;
	}
	.playhead.until.on { opacity: 1; visibility: visible; transform: none; transition-delay: 0s; }
	/* Celu: sin el título adentro, como el mockup (el año y "hoy" alcanzan), y más baja (50 px) para dejar ver más grilla. */
	@media (max-width: 720px) {
		.reel-label { display: none; }
		.reel { height: 50px; border-radius: 14px; }
		.decade { bottom: 8px; font-size: 9px; }
		.tag { padding: 1px 8px; font-size: 14px; translate: calc(-100% - 19px) -50%; }
		.reel.flip .tag { translate: 19px -50%; }
		.grip { width: 26px; height: 18px; }
		.grip::after { inset: 4px 7px; }
		.since-to { min-height: 40px; font-size: 14px; }
	}
</style>

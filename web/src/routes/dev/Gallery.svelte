<script lang="ts">
	// Galería de variantes (solo en desarrollo): un iframe de celu por variante, con su rótulo arriba. Cada iframe es una
	// página de verdad del ancho pedido, así media queries, `matchMedia` y portales a `body` andan como en el teléfono.
	// Receta: docs/recetas/variantes-ui.md.
	import type { VariantGroup } from './harness.ts';

	type Props = {
		title: string;
		/** Ruta del frame del área (`/dev/<área>/frame`); cada iframe le suma `?v=<id>`. */
		frame: string;
		groups: VariantGroup[];
		/** Ancho del "teléfono" en px. */
		width?: number;
		/** Alto fijo en px (p. ej. para una hoja abierta); sin él, el iframe toma el alto de su contenido. */
		height?: number;
		/** Parámetros extra para todos los frames, p. ej. `open=1`. */
		query?: string;
	};
	let { title, frame, groups, width = 360, height, query = '' }: Props = $props();

	/** Alto automático: el del `body` del frame (mismo origen), que cambia al abrir la lupa o al cargar pósters. */
	function fit(iframe: HTMLIFrameElement) {
		let ro: ResizeObserver | undefined;
		const observe = () => {
			ro?.disconnect();
			const body = iframe.contentDocument?.body;
			if (height || !body) return;
			const next = new ResizeObserver(() => (iframe.style.height = `${body.offsetHeight}px`));
			next.observe(body);
			ro = next;
		};
		iframe.addEventListener('load', observe);
		return { destroy: () => (ro?.disconnect(), iframe.removeEventListener('load', observe)) };
	}
</script>

<main id="dev-gallery" class="gallery">
	<h1>{title}</h1>
	{#each groups as g, gi (gi)}
		{#if g.title}<h3 class="group">{g.title}</h3>{/if}
		<div class="cols" style:--w="{g.width ?? width}px">
			{#each g.variants as v (v.id)}
				{@const key = g.width ? `${v.id}-${g.width}` : v.id}
				<section id="dev-{key}">
					<h2 id="dev-label-{key}">{v.name}</h2>
					<p class="why">{v.why}</p>
					<iframe id="dev-frame-{key}" title={v.name} src="{frame}?v={v.id}{query ? `&${query}` : ''}" style:height="{height ?? 120}px" use:fit></iframe>
				</section>
			{/each}
		</div>
	{/each}
</main>

<style>
	.gallery { padding: 24px 16px 48px; }
	h1 { margin: 0 0 20px; font-size: 18px; }
	.group { margin: 28px 0 12px; font-size: 13px; font-weight: 750; text-transform: uppercase; letter-spacing: 0.07em; color: var(--muted); }
	h1 + .group { margin-top: 0; }
	h2 { margin: 0; font-size: 14px; font-weight: 750; letter-spacing: -0.01em; color: var(--text); }
	.why { min-height: 48px; margin: 4px 0 10px; font-size: 12px; line-height: 1.35; color: var(--muted); }
	.cols { display: grid; grid-template-columns: repeat(auto-fill, var(--w)); justify-content: start; gap: 16px 28px; align-items: start; }
	section { min-width: 0; }
	/* El "teléfono": hundido en la página, con las esquinas de un celu. */
	iframe { display: block; width: var(--w); border: 0; border-radius: 28px; background: var(--bg); box-shadow: var(--nu-press); }
</style>

<script lang="ts">
	// "Volver a <paso anterior>" (2026-12-01, variante 3A de design/ficha-variantes.html; reemplaza a las migas): sin fondo ni
	// caja, la flecha y el texto en relieve sobre el carbón (luz arriba-izquierda, sombra abajo-derecha). Toda la fila es el botón.
	import Icon from '../components/Icon.svelte';
	import { t } from '../i18n/runtime.ts';
	import type { BackView } from './types.ts';

	let { back }: { back: BackView } = $props();
</script>

<button id={back.id} type="button" class="flow-back" onclick={back.onclick}>
	<span class="arr" aria-hidden="true"><Icon name="back" size={16} /></span>
	<span>{t('Volver a')} <b>{back.label}</b></span>
</button>

<style>
	/* Relieve: texto cerca del color del fondo, luz tenue arriba-izquierda y sombra oscura abajo-derecha; la flecha (SVG), lo
	   mismo con drop-shadow. Hover: un poco más claro. Apretado: sombras invertidas (hundido). */
	.flow-back {
		--emb: -1px -1px 1px rgb(255 255 255 / 0.08), 1px 1px 2px rgb(0 0 0 / 0.6);
		--emb-in: 1px 1px 1px rgb(255 255 255 / 0.07), -1px -1px 2px rgb(0 0 0 / 0.6);
		display: inline-flex; align-items: center; gap: 8px; justify-self: start; align-self: start; width: fit-content; min-height: 36px;
		margin: 16px 0 4px; padding: 0 4px 0 0; border: 0; border-radius: var(--nu-radius); background: none;
		color: #6c6d73; font: inherit; font-size: 13.5px; font-weight: 650; line-height: 1; text-shadow: var(--emb); cursor: pointer; transition: color 0.2s var(--ease);
	}
	.flow-back b { color: #8b8c92; font-weight: 750; }
	.arr { display: inline-grid; place-items: center; filter: drop-shadow(-1px -1px 0.5px rgb(255 255 255 / 0.08)) drop-shadow(1px 1px 1px rgb(0 0 0 / 0.6)); }
	@media (hover: hover) { .flow-back:hover { color: #85868c; } .flow-back:hover b { color: #a6a7ad; } }
	.flow-back:active { text-shadow: var(--emb-in); }
	.flow-back:active .arr { filter: drop-shadow(1px 1px 0.5px rgb(255 255 255 / 0.07)) drop-shadow(-1px -1px 1px rgb(0 0 0 / 0.6)); }
	.flow-back:focus-visible { outline: 2px solid var(--accent-fg); outline-offset: 3px; }
</style>

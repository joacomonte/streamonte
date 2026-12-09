<script lang="ts">
	// Puntaje 1–5 con estrellas (variante B1, 2026-12-09): un click guarda. Lo usan "La vi" en la fila de Vistos
	// (`RecentRow.svelte`) y el Historial (`HistoryList.svelte`) para puntuar o cambiar el puntaje.
	import Icon from '../components/Icon.svelte';
	import { t } from '../i18n/runtime.ts';

	interface Props {
		/** Prefijo de los ids (`{id}-r1` … `{id}-r5`). */
		id: string;
		/** Puntaje actual (null = sin puntuar). */
		value: number | null;
		onrate: (score: number) => void;
		/** sm: listas (20 px); md: entra en el póster de la fila en el celu (21 px); lg: 30 px. */
		size?: 'sm' | 'md' | 'lg';
	}
	let { id, value, onrate, size = 'lg' }: Props = $props();
	const px = $derived(size === 'sm' ? 15 : size === 'md' ? 18 : 24);
</script>

<div {id} class="stars {size}" role="radiogroup" aria-label={t('Puntaje de 1 a 5')}>
	{#each [1, 2, 3, 4, 5] as v (v)}
		<button id="{id}-r{v}" type="button" role="radio" aria-checked={value === v} aria-label={t('{n} de 5', { n: v })} class:on={v <= (value ?? 0)} onclick={() => onrate(v)}>
			<Icon name="star" size={px} />
		</button>
	{/each}
</div>

<style>
	.stars { display: inline-flex; gap: 2px; }
	.stars button { display: grid; place-items: center; width: 30px; height: 30px; padding: 0; border: 0; background: none; color: rgb(255 255 255 / 0.28); cursor: pointer; transition: color 0.12s, transform 0.12s; }
	.stars.sm button { width: 20px; height: 20px; }
	.stars.md { gap: 1px; }
	.stars.md button { width: 21px; height: 26px; }
	.stars button.on { color: var(--nu-solid); }
	/* Hover: se encienden hasta la que está bajo el mouse. */
	@media (hover: hover) {
		.stars:hover button { color: var(--nu-solid); }
		.stars button:hover ~ button { color: rgb(255 255 255 / 0.28); }
		.stars button:hover { transform: scale(1.15); }
	}
	.stars button:focus-visible { outline: 2px solid var(--nu-solid); outline-offset: 1px; border-radius: 4px; }
	@media (prefers-reduced-motion: reduce) { .stars button { transition: none; } }
</style>

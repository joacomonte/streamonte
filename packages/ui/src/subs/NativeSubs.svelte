<script lang="ts">
	// Los subtítulos que trae el video (desktop y web): botones de opción iguales (`.nu-opt`),
	// cada uno con qué tipo es; el recomendado va primero, con el filo ámbar. Un toque lo usa.
	import type { SpanishVariant } from '../latino.ts';
	import Icon from '../components/Icon.svelte';
	import { t } from '../i18n/runtime.ts';
	import { nativeView, type NativeTrack } from './native-view.ts';

	interface Props {
		tracks: NativeTrack[];
		/** La clave elegida ahora y las que se probaron y no sincronizaron. */
		picked: string | null;
		tried: string[];
		onUse: (key: string) => void;
		/** Qué hace el toque, si no alcanza con elegir (web: "Copiar"). */
		useLabel?: string;
		variant?: SpanishVariant;
	}
	let { tracks, picked, tried, onUse, useLabel, variant = 'lat' }: Props = $props();

	const view = $derived(nativeView(tracks, 'es', variant));
	const lines = $derived(view.best ? [view.best, ...view.rest] : view.rest);
	const isTried = (key: string) => picked !== key && tried.includes(key);
</script>

<div class="nat">
	{#each lines as l (l.key)}
		{@const why = isTried(l.key) ? t('Probado · no sincronizó') : undefined}
		<button id={l.id} type="button" class="nu-opt" class:pre={l === view.best} class:tried={isTried(l.key)} title={why} onclick={() => onUse(l.key)}>
			<span><b>{l.name}{#if l === view.best}<span class="sr-only"> · {t('Recomendado')}</span>{/if}</b><small>{[l.kindText, l.format, l.isDefault ? t('por defecto') : ''].filter(Boolean).join(' · ')}</small></span>
			{#if picked === l.key}<span class="end on"><Icon name="check" size={18} /></span>{:else if useLabel}<span class="end">{useLabel}</span>{/if}
		</button>
	{/each}
</div>

<style>
	.nat { display: grid; grid-auto-rows: 1fr; gap: 10px; }
	.nu-opt { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 12px; }
	.end { font-size: 12.5px; color: var(--muted); }
	.end.on { display: grid; color: var(--nu-solid); }
	.tried b { text-decoration: line-through; color: var(--muted); }
</style>

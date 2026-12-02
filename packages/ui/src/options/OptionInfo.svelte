<script lang="ts">
	// Datos del torrent de una fila (el "?"): hoja desde abajo en el celu, diálogo centrado en pantallas anchas (`Sheet`, con
	// Esc y tocar afuera). Secciones de `info.ts`, cada una en un pozo hundido; hash, magnet y nombres se copian. CSS: `.oi-*`
	// en `packages/ui/css/options.css`.
	import Icon from '../components/Icon.svelte';
	import Sheet from '../components/Sheet.svelte';
	import { t } from '../i18n/runtime.ts';
	import type { OptionInfo } from './info.ts';

	let { id, info, open, onclose }: { id: string; info: OptionInfo; open: boolean; onclose: () => void } = $props();
	/** Fila recién copiada (key = sección·fila) o que falló. */
	let copied = $state<{ key: string; ok: boolean } | null>(null);

	/** Portapapeles; por http (web sin `navigator.clipboard`) con un textarea oculto, que anda en el mismo toque. */
	async function copy(key: string, text: string) {
		let ok = true;
		try {
			await navigator.clipboard.writeText(text);
		} catch {
			const ta = document.createElement('textarea');
			ta.value = text;
			ta.setAttribute('readonly', '');
			ta.style.cssText = 'position:fixed;opacity:0';
			document.querySelector(`#${CSS.escape(id)}`)?.append(ta);
			ta.select();
			ok = document.execCommand('copy');
			ta.remove();
		}
		copied = { key, ok };
		setTimeout(() => {
			if (copied?.key === key) copied = null;
		}, 1600);
	}
</script>

<Sheet {id} title={t('Datos del torrent')} {open} {onclose} class="oi-sheet" maxWidth="620px">
	{#each info.sections as s (s.key)}
		<section class="oi-sec" aria-labelledby="{id}-{s.key}">
			<h3 id="{id}-{s.key}">{s.title}</h3>
			<dl class="oi-well">
				{#each s.rows as r, i (i)}
					{@const key = `${s.key}-${i}`}
					<div class="oi-row" class:cont={!r.label}>
						<dt>{r.label}</dt>
						<dd class:mono={r.mono}>
							{#if r.value}<span class="oi-val">{r.value}</span>{/if}
							{#if r.chips?.length}<span class="oi-chips">{#each r.chips as c, j (j)}<span class="oi-chip">{c}</span>{/each}</span>{/if}
						</dd>
						{#if r.copy}
							{@const st = copied?.key === key ? (copied.ok ? 'ok' : 'err') : null}
							<button id="{id}-copy-{key}" type="button" class="oi-copy" class:ok={st === 'ok'} aria-label={t('Copiar {a}', { a: r.label })} title={st === 'err' ? t('No se pudo copiar') : t('Copiar')}
								onclick={() => copy(key, r.copy ?? '')}><Icon name={st === 'ok' ? 'check' : 'copy'} size={14} /></button>
						{/if}
					</div>
				{/each}
			</dl>
		</section>
	{/each}
</Sheet>

<!-- Botón Audio de la barra (en la píldora #top-dock) y su menú: el modo de sonido de mpv (`../sound.svelte.ts`), el mismo
     del paso "Sonido" de Reproducir. Rige desde la próxima reproducción; mientras se ve se cambia con Alt+←/→. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { dismiss } from '$ui/components/dismiss.ts';
  import { setStatus, showError } from '../dom.ts';
  import { t } from '../i18n.ts';
  import { sound, SOUND_BARS, SOUND_MODES } from '../sound.svelte.ts';
  import { closePop } from '../top-menus.ts';
  import type { SoundMode } from '../types.ts';

  let btn: HTMLButtonElement;
  let open = $state(false);
  let pos = $state({ top: 0, right: 0 });
  const label = $derived(SOUND_MODES.find((m) => m.id === sound.mode)?.label ?? '');

  function toggle(): void {
    if (open) { open = false; return; }
    closePop(); // el menú de Velocidad (top-menus.ts), si estaba abierto
    const r = btn.getBoundingClientRect();
    pos = { top: r.bottom + 8, right: Math.max(12, window.innerWidth - r.right) };
    open = true;
  }

  async function choose(mode: SoundMode): Promise<void> {
    try {
      await sound.save(mode);
      setStatus(t('Sonido guardado: rige desde la próxima reproducción.'));
    } catch (e) {
      showError(e);
    }
  }

  /** El menú va en `body` (posición fija, fuera del toolbar). */
  function toBody(node: HTMLElement): () => void {
    document.body.append(node);
    return () => node.remove();
  }

  onMount(() => void sound.load().catch(showError));
</script>

<svelte:window onresize={() => (open = false)} />

<button id="btn-audio" class="dseg audio-btn" class:active={open} bind:this={btn} aria-haspopup="dialog" aria-expanded={open}
  title={t('Sonido: {p}', { p: t(label) })} onclick={toggle}>
  <svg class="mini" viewBox="0 0 30 16" aria-hidden="true">
    {#each SOUND_BARS[sound.mode] as b (b.x)}<rect class:hot={b.hot} x={b.x} y={8 - b.h / 2} width="4.5" height={b.h} rx="1.5" />{/each}
  </svg>{t('Audio')}
</button>

{#if open}
  <div id="audio-pop" class="audio-pop" role="dialog" aria-labelledby="audio-title" style:top="{pos.top}px" style:right="{pos.right}px" {@attach toBody}
    use:dismiss={{ onDismiss: () => (open = false), ignore: (target) => btn.contains(target), dialogGuard: true }}>
    <h3 id="audio-title">{t('¿Cómo vas a escuchar?')}</h3>
    <p class="sub">{t('Rige desde la próxima reproducción en mpv.')}</p>
    <div class="modes" role="group" aria-labelledby="audio-title">
      {#each SOUND_MODES as m (m.id)}
        <button id="audio-mode-{m.id}" type="button" aria-pressed={sound.mode === m.id} onclick={() => choose(m.id)}>
          <b>{t(m.label)}</b><span>{t(m.note)}</span>
        </button>
      {/each}
    </div>
    <p class="sub">{t('Mientras mirás: Option/Alt+← / → lo cambia.')}</p>
  </div>
{/if}

<style>
  /* Botón: segmento más ancho que el resto, con la mini ilustración en una ventanita hundida. */
  .audio-btn { gap: 7px; padding: 0 12px 0 4px; }
  .mini { flex: none; width: 34px; height: 20px; padding: 2px; border-radius: 10px; background: var(--sunk); box-shadow: var(--nu-press-sm); overflow: hidden; }
  .mini rect { fill: rgb(255 255 255 / 0.22); }
  .mini rect.hot { fill: var(--nu-solid); }
  .audio-btn:hover .mini rect:not(.hot), .audio-btn.active .mini rect:not(.hot) { fill: rgb(255 255 255 / 0.34); }
  .audio-pop { position: fixed; z-index: 50; width: 300px; max-height: calc(100vh - 120px); overflow: auto; padding: 14px; border-radius: var(--r-lg); background: var(--nu-tile), var(--nu-bg); box-shadow: var(--nu-float); animation: pop-in 0.18s var(--out); }
  h3 { margin: 0; font-size: 14px; font-weight: 750; }
  .sub { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
  .modes { display: grid; gap: 4px; margin: 12px 0; padding: 4px; border-radius: calc(var(--nu-radius) + 4px); background: var(--nu-well); box-shadow: var(--nu-press-sm); }
  .modes button { display: grid; gap: 1px; padding: 9px 12px; border: 0; border-radius: var(--nu-radius); background: none; color: var(--muted); text-align: left; }
  .modes b { font-size: 13px; font-weight: 700; }
  .modes span { font-size: 12px; }
  .modes button:hover { color: var(--text); }
  .modes button[aria-pressed='true'] { background: var(--nu-solid-face), var(--nu-solid); color: var(--nu-solid-fg); box-shadow: 0 3px 10px -4px rgb(242 169 59 / 0.55); }
  .modes button:focus-visible { outline: 2px solid var(--nu-solid); outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { .audio-pop { animation: none; } }
</style>

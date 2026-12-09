<!-- Botón Historial de la píldora #top-dock (variante P2, 2026-12-09) y su menú (V1): las películas que el apodo marcó
     "La vi", con estrellas para puntuar. El contador ámbar = cuántas faltan puntuar (oculto en 0). Sin apodo no sale.
     Se recarga con `RECENT_CHANGED` (la fila de Vistos lo manda al marcar "La vi"; el desktop, al reproducir). -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { getApi } from '$ui/context.ts';
  import { dismiss } from '$ui/components/dismiss.ts';
  import Icon from '$ui/components/Icon.svelte';
  import HistoryList from '$ui/catalog/HistoryList.svelte';
  import { RECENT_CHANGED, unrated, type HistoryItem } from '$ui/catalog/recent.ts';
  import { openSide } from '../catalog-side.ts';
  import { showError } from '../dom.ts';
  import { t } from '../i18n.ts';
  import { nickState } from '../nick-state.svelte.ts';
  import { closePop } from '../top-menus.ts';

  const api = getApi();
  let btn = $state<HTMLButtonElement | null>(null);
  let open = $state(false);
  let pos = $state({ top: 0, right: 0 });
  let items = $state<HistoryItem[]>([]);
  const pending = $derived(unrated(items));

  function load(): void {
    if (!nickState.nick) return void (items = []);
    api.recent.history().then((l) => (items = l), () => {});
  }
  // Al entrar o cambiar de apodo.
  $effect(() => {
    void nickState.nick;
    load();
  });
  onMount(() => {
    document.addEventListener(RECENT_CHANGED, load);
    return () => document.removeEventListener(RECENT_CHANGED, load);
  });

  function toggle(): void {
    if (open) return void (open = false);
    closePop(); // el menú de Velocidad (top-menus.ts), si estaba abierto
    const r = btn!.getBoundingClientRect();
    pos = { top: r.bottom + 8, right: Math.max(12, window.innerWidth - r.right) };
    open = true;
    load();
  }

  async function rate(h: HistoryItem, score: number): Promise<void> {
    const before = h.score;
    items = items.map((x) => (x.imdb === h.imdb ? { ...x, score } : x));
    try {
      await api.recent.rate(h.imdb, score);
    } catch (e) {
      items = items.map((x) => (x.imdb === h.imdb ? { ...x, score: before } : x));
      showError(e);
    }
  }

  function openTitle(h: HistoryItem): void {
    open = false;
    void openSide('movie', h.id, h.title);
  }

  /** El menú va en `body` (posición fija, fuera del toolbar). */
  function toBody(node: HTMLElement): () => void {
    document.body.append(node);
    return () => node.remove();
  }
</script>

<svelte:window onresize={() => (open = false)} />

{#if nickState.nick}
  <button id="btn-history" class="dseg" class:active={open} bind:this={btn} aria-haspopup="dialog" aria-expanded={open}
    aria-label={pending ? t('Historial, {n} sin puntuar', { n: pending }) : t('Historial')} onclick={toggle}>
    <span class="ico"><Icon name="history" size={14} /></span>{t('Historial')}
    {#if pending}<span id="btn-history-count" class="top-badge" aria-hidden="true">{pending}</span>{/if}
  </button><span class="dv"></span>
{/if}

{#if open}
  <div id="history-pop" class="history-pop" role="dialog" aria-label={t('Historial')} style:top="{pos.top}px" style:right="{pos.right}px" {@attach toBody}
    use:dismiss={{ onDismiss: () => (open = false), ignore: (target) => !!btn?.contains(target), dialogGuard: true }}>
    <div class="head">
      <h3>{t('Historial')}</h3>
      <p class="sub">{items.length === 1 ? t('1 vista') : t('{n} vistas', { n: items.length })}{#if pending}{' · '}{t('{n} sin puntuar', { n: pending })}{/if}</p>
    </div>
    <div class="scroll">
      <HistoryList id="history" {items} onrate={rate} onopen={openTitle} />
    </div>
  </div>
{/if}

<style>
  /* V1 (2026-12-09): dropdown compacto, carbón neu flotante como Audio. Sin tope: scroll interno. */
  .history-pop { position: fixed; z-index: 50; display: flex; flex-direction: column; width: 340px; max-height: calc(100vh - 120px); padding: 12px; border-radius: var(--r-lg); background: var(--nu-tile), var(--nu-bg); box-shadow: var(--nu-float); animation: pop-in 0.18s var(--out); }
  .head { margin: 0 4px 8px; }
  h3 { margin: 0; font-size: 14px; font-weight: 750; }
  .sub { margin: 2px 0 0; font-size: 11.5px; color: var(--muted); }
  .scroll { min-height: 0; overflow: auto; overscroll-behavior: contain; margin: 0 -4px; padding: 0 4px; }
  @media (prefers-reduced-motion: reduce) { .history-pop { animation: none; } }
</style>

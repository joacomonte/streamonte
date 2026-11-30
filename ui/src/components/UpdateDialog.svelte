<!-- Diálogo de versión nueva del desktop (lo monta `mount-updating.svelte.ts`). `<dialog>` modal nativo: foco atrapado y fondo
     inerte. Esc y tocar el fondo = "Más tarde"; mientras baja la versión no se cierra y el progreso se ve acá adentro. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '$ui/components/Icon.svelte';
  import { t } from '../i18n.ts';

  interface Props {
    version: string;
    /** Versión instalada, si el updater la da. */
    current?: string;
    /** Notas ya limpias (`releaseNotes`); vacío = sin sección. */
    notes: string[];
    actionLabel: string;
    busy: boolean;
    /** Mientras baja/instala: texto y 0–1 (null = sin tamaño todavía). */
    progress: { detail: string; value: number | null } | null;
    onaction: () => void;
    /** Al cerrarse (Más tarde, Esc o fondo). */
    onlater: () => void;
  }
  let { version, current, notes, actionLabel, busy, progress, onaction, onlater }: Props = $props();
  let dlg = $state<HTMLDialogElement>();
  const pct = $derived(progress?.value == null ? null : Math.round(Math.min(1, Math.max(0, progress.value)) * 100));

  onMount(() => dlg?.showModal());
  function later(): void { if (!busy) dlg?.close(); }
  // Mientras baja no se cierra con Esc (prevenir `cancel` no alcanza sin gesto del usuario). Tab da la vuelta adentro.
  function onkeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && busy) e.preventDefault();
    if (e.key !== 'Tab' || !dlg) return;
    const items = [...dlg.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]')];
    const first = items[0], last = items[items.length - 1];
    if (!first) { e.preventDefault(); return; }
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
</script>

<dialog
  id="update-dialog"
  bind:this={dlg}
  class="sheet upd"
  aria-labelledby="update-title"
  aria-describedby="update-versions"
  oncancel={(e) => busy && e.preventDefault()}
  {onkeydown}
  onclose={onlater}
  onclick={(e) => e.target === dlg && later()}
>
  <header>
    <span class="well" aria-hidden="true"><Icon name="download" size={20} /></span>
    <div>
      <h2 id="update-title">{t('Hay una versión nueva')}</h2>
      <p id="update-versions" class="ver">{#if current}<span>{current}</span><span aria-hidden="true">→</span>{/if}<b>{version}</b></p>
    </div>
  </header>

  {#if notes.length}
    <section class="notes" aria-labelledby="update-notes-title">
      <h3 id="update-notes-title">{t('Qué cambia')}</h3>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (lista con scroll propio: se puede scrollear con teclado) -->
      <ul id="update-notes" tabindex="0">
        {#each notes as n, i (i)}<li>{n}</li>{/each}
      </ul>
    </section>
  {/if}

  {#if progress}
    <div id="update-progress" class="prog" role="status">
      <span id="update-progress-detail">{progress.detail}</span>
      <span class="track" class:run={pct === null} role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={pct ?? undefined}>
        <i style:width={pct === null ? null : `${pct}%`}></i>
      </span>
    </div>
  {/if}

  <div class="actions">
    <button id="update-later" type="button" class="ghost" disabled={busy} onclick={later}>{t('Más tarde')}</button>
    <!-- svelte-ignore a11y_autofocus -->
    <button id="update-now" type="button" class="nu-solid" disabled={busy} autofocus onclick={onaction}>{actionLabel}</button>
  </div>
</dialog>

<style>
  /* Reusa `.sheet` (fondo atenuado, animación); acá: centrado siempre y superficie carbón que flota. */
  .upd {
    box-sizing: border-box;
    width: calc(100% - 32px);
    max-width: 460px;
    margin: auto;
    padding: 22px;
    gap: 18px;
    border-radius: calc(var(--nu-radius) + 14px);
    background: var(--nu-tile), var(--nu-bg);
    box-shadow: var(--nu-float);
  }
  .upd[open] { animation-name: sheet-pop; }
  header { display: flex; align-items: center; gap: 14px; }
  .well { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border-radius: 50%; background: var(--nu-well); box-shadow: var(--nu-press-sm); color: var(--amber); }
  h2 { margin: 0; font-family: var(--display); font-size: 19px; font-weight: 800; letter-spacing: -0.02em; }
  .ver { display: flex; align-items: baseline; gap: 6px; margin: 3px 0 0; font-size: 13.5px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .ver b { color: var(--text); font-weight: 700; }
  h3 { margin: 0 0 8px; font-size: 12px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
  ul {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-height: min(240px, 40dvh);
    margin: 0;
    padding: 12px 14px 12px 30px;
    overflow: auto;
    overscroll-behavior: contain;
    border-radius: calc(var(--nu-radius) + 4px);
    background: var(--nu-well);
    box-shadow: var(--nu-press);
    font-size: 13.5px;
    line-height: 1.45;
    color: rgb(255 255 255 / 0.82);
  }
  li::marker { color: var(--muted); }
  ul:focus-visible { outline: 2px solid var(--accent-fg); outline-offset: 2px; }
  .prog { display: flex; flex-direction: column; gap: 8px; font-size: 13px; color: var(--muted); }
  .track { position: relative; display: block; height: 6px; overflow: hidden; border-radius: var(--r-xs); background: var(--nu-well); box-shadow: var(--nu-press-sm); }
  .track i { position: absolute; inset: 0 auto 0 0; border-radius: inherit; background: var(--accent); transition: width 0.3s var(--out); }
  .track.run i { width: 40%; animation: run 1.2s ease-in-out infinite; }
  @keyframes run { from { translate: -100%; } to { translate: 250%; } }
  .actions { display: flex; justify-content: flex-end; gap: 10px; }
  .actions button { height: 42px; padding: 0 16px; font-size: 14px; }
  .ghost { border: 0; border-radius: var(--nu-radius); background: none; color: var(--muted); font-weight: 600; }
  @media (hover: hover) { .ghost:hover:not(:disabled) { color: var(--text); background: rgb(255 255 255 / 0.05); } }
  .actions button:focus-visible { outline: 2px solid var(--accent-fg); outline-offset: 2px; }
  .actions button:disabled { opacity: 0.45; cursor: default; }
  @media (prefers-reduced-motion: reduce) { .track.run i { animation-duration: 2.4s; } }
</style>

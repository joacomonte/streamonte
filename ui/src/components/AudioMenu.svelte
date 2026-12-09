<!-- Botón Audio de la barra (en la píldora #top-dock) y su menú (2026-12-09; antes en Ajustes → Reproducción): preset del
     ecualizador de mpv con su curva, intensidad y el "Canal de voces exclusivo". Todo rige desde la próxima reproducción. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { dismiss } from '$ui/components/dismiss.ts';
  import * as core from '../core.ts';
  import { setStatus, showError } from '../dom.ts';
  import { t } from '../i18n.ts';
  import { saveEqualizer } from '../settings-model.ts';
  import { closePop } from '../top-menus.ts';
  import { eqCurvePath } from '../eq-curve.ts';
  import type * as Raw from '../types.ts';

  /** Mismos nombres y notas que el script de mpv (crates/core/src/player_eq.lua). */
  const EQ: { id: Raw.Equalizer; label: string; note: string }[] = [
    { id: 'cine', label: 'Cine', note: 'Graves y voces un poco más presentes.' },
    { id: 'voices', label: 'Voces claras', note: 'Diálogos al frente, graves sin tocar.' },
    { id: 'flat', label: 'Plano', note: 'Tal cual viene el video.' }
  ];

  let btn: HTMLButtonElement;
  let open = $state(false);
  let pos = $state({ top: 0, right: 0 });
  let eq = $state<Raw.Equalizer>('voices');
  let intensity = $state(100);
  let voice = $state(false);

  const note = $derived(EQ.find((o) => o.id === eq)?.note ?? '');

  const line = $derived(eqCurvePath(eq, intensity, 300, 48, 34));
  /** Mini curva del botón (caja de 30×16; al 150 % el pico queda adentro). */
  const mini = $derived(eqCurvePath(eq, intensity, 30, 11, 7));
  const label = $derived(EQ.find((o) => o.id === eq)?.label ?? '');
  const tip = $derived(
    voice ? t('Canal de voces exclusivo activo')
    : eq === 'flat' ? t('Ecualizador: {p}', { p: t(label) })
    : t('Ecualizador: {p} · {n} %', { p: t(label), n: intensity })
  );
  const BARS = Array.from({ length: 20 }, (_, i) => 4 + i * 14.8);

  function toggle(): void {
    if (open) { open = false; return; }
    closePop(); // el menú de Velocidad (top-menus.ts), si estaba abierto
    const r = btn.getBoundingClientRect();
    pos = { top: r.bottom + 8, right: Math.max(12, window.innerWidth - r.right) };
    open = true;
  }

  async function onEqualizer(value: Raw.Equalizer, pct: number = intensity): Promise<void> {
    eq = value;
    intensity = pct;
    try {
      setStatus(await saveEqualizer(core, value, pct));
    } catch (e) {
      showError(e);
    }
  }

  async function onVoice(): Promise<void> {
    voice = !voice;
    try {
      await core.setVoiceChannel(voice);
      setStatus(t('Sonido guardado: rige desde la próxima reproducción.'));
    } catch (e) {
      voice = !voice;
      showError(e);
    }
  }

  /** El menú va en `body` (posición fija, fuera del toolbar). */
  function toBody(node: HTMLElement): () => void {
    document.body.append(node);
    return () => node.remove();
  }

  onMount(() => {
    core.config().then(({ player }) => {
      eq = player.equalizer;
      intensity = player.equalizer_intensity ?? 100;
      voice = !!player.voice_channel;
    }, showError);
  });
</script>

<svelte:window onresize={() => (open = false)} />

<!-- Mini ilustración en vivo: curva del preset (toggle OFF) o canales L·C·R con el central en ámbar (canal de voces ON). -->
<button id="btn-audio" class="dseg audio-btn" class:active={open} bind:this={btn} aria-haspopup="dialog" aria-expanded={open}
  title={tip} onclick={toggle}>
  <svg class="mini" viewBox="0 0 30 16" aria-hidden="true">
    {#if voice}
      <rect class="ch" x="3" y="6" width="5" height="8" rx="1.5" />
      <rect class="ch c" x="11.5" y="2" width="7" height="12" rx="1.5" />
      <rect class="ch" x="22" y="6" width="5" height="8" rx="1.5" />
    {:else}
      <path class="fill" d="{mini} L30 16 L0 16 Z" />
      <path class="line" d={mini} />
    {/if}
  </svg>{t('Audio')}
</button>

{#if open}
  <div id="audio-pop" class="audio-pop" role="dialog" aria-label={t('Audio')} style:top="{pos.top}px" style:right="{pos.right}px" {@attach toBody}
    use:dismiss={{ onDismiss: () => (open = false), ignore: (target) => btn.contains(target), dialogGuard: true }}>
    <div class="head"><h3>{t('Audio')}</h3><p class="sub">{t('Rige desde la próxima reproducción en mpv.')}</p></div>

    <div class="sect">
      <p class="lbl" id="audio-eq-lbl">{t('Ecualizador')}</p>
      <div class="seg" role="radiogroup" aria-labelledby="audio-eq-lbl">
        {#each EQ as o (o.id)}
          <button id="audio-eq-{o.id}" type="button" role="radio" aria-checked={eq === o.id} title={t(o.note)} onclick={() => onEqualizer(o.id)}>{t(o.label)}</button>
        {/each}
      </div>
      <svg class="curve" viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true">
        {#each BARS as x (x)}<rect class="bar" {x} y="10" width="8" height="70" rx="3" />{/each}
        <line class="zero" x1="0" y1="48" x2="300" y2="48" />
        <path class="fill" d="{line} L300 80 L0 80 Z" />
        <path class="line" d={line} />
      </svg>
      <div class="bands" aria-hidden="true"><span>{t('graves')}</span><span>{t('voces')}</span><span>{t('agudos')}</span></div>
      <div class="rng">
        <label for="audio-intensity">{t('Intensidad')}</label>
        <input id="audio-intensity" type="range" min="0" max="150" step="10" value={intensity} disabled={eq === 'flat'}
          oninput={(e) => (intensity = e.currentTarget.valueAsNumber)} onchange={(e) => onEqualizer(eq, e.currentTarget.valueAsNumber)}>
        <output id="audio-intensity-value" for="audio-intensity">{intensity}%</output>
      </div>
      <p id="audio-eq-note" class="sub">{t(note)}</p>
    </div>

    <div class="sect">
      <div class="tg-row">
        <div class="txt">
          <div class="name" id="audio-voice-lbl">{t('Canal de voces exclusivo')}</div>
          <div class="help">{t('Para barras de sonido o sistemas 5.1 con canal central. Soluciona voces bajas.')}</div>
        </div>
        <button id="audio-voice" class="sw" type="button" role="switch" aria-checked={voice} aria-labelledby="audio-voice-lbl" onclick={onVoice}></button>
      </div>
      {#if voice}
        <p id="audio-voice-note" class="on-note">{t('En películas 5.1 sube el canal central (+3 dB) y el ecualizador no se aplica. En estéreo no cambia nada.')}</p>
      {/if}
    </div>
  </div>
{/if}

<style>
  /* Variante B1 (2026-12-09): carbón neu flotante, elegido en ámbar sólido. */
  /* Botón (2026-12-09): segmento más ancho que el resto, con la mini ilustración en una ventanita hundida. */
  .audio-btn { gap: 7px; padding: 0 12px 0 4px; }
  .mini { flex: none; width: 34px; height: 20px; padding: 2px; border-radius: 10px; background: var(--sunk); box-shadow: var(--nu-press-sm); overflow: hidden; }
  .mini .fill { fill: rgb(242 169 59 / 0.18); }
  .mini .line { fill: none; stroke: var(--nu-solid); stroke-width: 1.6; stroke-linecap: round; }
  .mini .ch { fill: rgb(255 255 255 / 0.22); }
  .mini .ch.c { fill: var(--nu-solid); }
  .audio-btn:hover .mini .ch:not(.c), .audio-btn.active .mini .ch:not(.c) { fill: rgb(255 255 255 / 0.34); }
  .audio-pop { position: fixed; z-index: 50; width: 320px; max-height: calc(100vh - 120px); overflow: auto; padding: 14px; border-radius: var(--r-lg); background: var(--nu-tile), var(--nu-bg); box-shadow: var(--nu-float); animation: pop-in 0.18s var(--out); }
  .head { margin-bottom: 12px; }
  h3 { margin: 0; font-size: 14px; font-weight: 750; }
  .sub { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
  #audio-eq-note { margin-top: 6px; }
  .lbl { margin: 0 0 6px; font-size: 11px; font-weight: 700; color: var(--dim); text-transform: uppercase; letter-spacing: 0.06em; }
  .sect + .sect { margin-top: 14px; padding-top: 14px; border-top: 1px solid rgb(255 255 255 / 0.05); }
  .seg { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; padding: 3px; border-radius: var(--nu-radius); background: var(--sunk); box-shadow: var(--nu-press-sm); }
  .seg button { height: 28px; padding: 0 6px; border: 0; border-radius: var(--r-sm); background: none; color: var(--muted); font-size: 12.5px; font-weight: 650; white-space: nowrap; }
  .seg button:hover { color: var(--text); }
  .seg button[aria-checked='true'] { background: var(--nu-solid-face), var(--nu-solid); color: var(--nu-solid-fg); box-shadow: 0 3px 10px -4px rgb(242 169 59 / 0.55); }
  .seg button:focus-visible, .sw:focus-visible { outline: 2px solid var(--nu-solid); outline-offset: 2px; }
  .curve { display: block; width: 100%; height: 64px; margin-top: 10px; border-radius: var(--r-sm); background: var(--sunk); box-shadow: var(--nu-press-sm); }
  .curve .bar { fill: rgb(255 255 255 / 0.035); }
  .curve .zero { stroke: rgb(255 255 255 / 0.08); stroke-dasharray: 3 4; vector-effect: non-scaling-stroke; }
  .curve .fill { fill: rgb(242 169 59 / 0.14); }
  .curve .line { fill: none; stroke: var(--nu-solid); stroke-width: 2; vector-effect: non-scaling-stroke; }
  .bands { display: flex; justify-content: space-between; margin-top: 4px; padding: 0 4px; font-size: 10.5px; color: var(--dim); }
  .rng { display: flex; align-items: center; gap: 10px; margin-top: 8px; }
  .rng label { flex: none; width: 68px; font-size: 12.5px; color: var(--muted); }
  .rng input { flex: 1; min-width: 0; accent-color: var(--nu-solid); }
  .rng input:disabled { opacity: 0.4; }
  .rng output { min-width: 3.2em; text-align: right; font-size: 12px; font-weight: 700; color: var(--muted); font-variant-numeric: tabular-nums; }
  .tg-row { display: flex; align-items: flex-start; gap: 12px; }
  .txt { flex: 1; }
  .name { font-size: 13px; font-weight: 650; }
  .help { margin-top: 2px; font-size: 11.5px; line-height: 1.35; color: var(--muted); }
  .sw { position: relative; flex: none; width: 38px; height: 22px; margin-top: 1px; padding: 0; border: 0; border-radius: var(--r-pill); background: var(--sunk); box-shadow: var(--nu-press-sm); transition: background 0.2s var(--ease); }
  .sw::after { content: ''; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #5b5c62; box-shadow: 1px 2px 4px rgb(0 0 0 / 0.5); transition: transform 0.2s var(--ease), background 0.2s var(--ease); }
  .sw[aria-checked='true'] { background: var(--nu-solid); box-shadow: 0 2px 10px -2px rgb(242 169 59 / 0.45); }
  .sw[aria-checked='true']::after { transform: translateX(16px); background: #fff7ea; }
  .on-note { margin: 8px 0 0; font-size: 11.5px; line-height: 1.35; color: var(--amber); }
  @media (prefers-reduced-motion: reduce) { .audio-pop { animation: none; } .sw, .sw::after { transition: none; } }
</style>

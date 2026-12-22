// Reproducir (FR-09b): un panel con pasos anclado al botón Ver (reproductor, audio, en el catálogo subtítulos,
// y sonido) y abre el reproductor con lo elegido.
import * as core from './core.ts';
import { activity, live } from './live.svelte.ts';
import { titleOf } from './live.ts';
import { $, el, icon, setStatus, showError, type ElChild } from './dom.ts';
import { sound, SOUND_BARS, SOUND_MODES } from './sound.svelte.ts';
import type { AudioOption, LibraryRow, PlayerKind, PlayersStatus, SoundMode } from './types.ts';
import { blockTips, wantTip } from './tooltip.ts';
import { dismiss } from '$ui/components/dismiss.ts';
import { t } from './i18n.ts';

/** Una opción de un paso con botones. `quiet`: importa menos (mismo tamaño, apagada). */
type WizardOpt = { label: string; sub?: string | null; art?: HTMLElement; tip?: string | null; value?: string; quiet?: boolean };
/** Resultados por `id` de paso: índice elegido (paso con `opts`) o lo que pase `next(valor)` un paso propio.
 *  Borde: cada paso propio devuelve lo suyo. */
export type WizardResults = Record<string, any>;
/** Un paso: con `opts` (botones; valor = índice; `pre`: la preseleccionada, por defecto la primera; `cols`: columnas) o `render(next)` (dibuja lo suyo y llama `next(valor)`). */
export type WizardStep = { id: string; title: string; name?: string; opts?: WizardOpt[]; pre?: number; cols?: number; render?: (next: (value?: unknown) => void) => ElChild; skip?: (r: WizardResults) => boolean };
type Wizard = { steps: WizardStep[]; i: number; results: WizardResults; resolve: (r: WizardResults | undefined) => void; ctx: WizardCtx | null; startHint: string | null };
/** Qué se va a abrir (dos renglones apagados debajo de la pregunta). `title`: la serie o la película; `year`: solo de película;
 *  `se`: el episodio pedido y `episode` su título; `file`: el archivo que se va a
 *  abrir (`measured` false = según la fuente; `token`: su SxxExx, se resalta si no es el pedido); `wrong`: el SxxExx del
 *  archivo si no es el pedido (avisa, no bloquea) y `wrongTitle` su título, si el catálogo lo tiene. */
export type WizardCtx = {
  title: string | null; year: string | null; se: [number, number] | null; episode: string | null; quality: string | null;
  file: { name: string; measured: boolean; token: string | null } | null; wrong: [number, number] | null; wrongTitle: string | null;
};
/** Título de un episodio de la serie abierta en el catálogo (`episodeTitle` de `catalog-options.ts`). */
export type EpisodeTitles = (season: number, episode: number) => string | null;
export type PlayStart = (player: PlayerKind | null, audio: { code: string; aid: number | null } | null) => Promise<boolean | undefined> | boolean | undefined;

// ---------- Reproducir: un solo panel con pasos, anclado al ▶ (2026-11-18) ----------
// Reproductor → audio → subtítulos → sonido (los que no aplican se saltean). Cada paso entra deslizándose; "‹" vuelve al
// anterior. Elegir en el último cierra el panel y resuelve con lo elegido; cerrar (Esc, clic afuera) cancela.
// Diseño: carbón neumórfico, todo al mismo margen; arriba "Paso 1 de 2" (con ‹ desde el 2), la pregunta, qué se va a abrir en
// texto apagado (en caja roja solo si el archivo es otro episodio), la barra de pasos ámbar fina y las opciones: botones iguales
// (`.nu-opt`, 2026-12-22), sin ▶; la preseleccionada solo lleva un filo ámbar y tiene el foco.
const pkBack = el('button', { id: 'pk-back', type: 'button', class: 'pk-back nu-round', 'aria-label': t('Paso anterior') }, icon('arrow', 12));
const pkKickT = el('span', {});
const pkKick = el('div', { class: 'pk-kick' }, pkBack, pkKickT);
const pkCtx = el('div', { class: 'pk-what' });
const pkSteps = el('div', { class: 'pk-steps' });
const pkBody = el('div', { class: 'pk-l' });
const pkHint = el('p', { class: 'pk-hint' });
const pkOther = el('button', { id: 'pk-other', type: 'button', class: 'pk-other', onclick: otherOption }, t('‹ Elegir otra opción'));
const pk = el('div', { id: 'pk', class: 'pk', role: 'dialog', 'aria-labelledby': 'pkh' },
  el('div', { class: 'pk-top' }, pkKick, el('h2', { class: 'pk-h', id: 'pkh' }), pkCtx, pkSteps), pkBody, pkHint, pkOther);
pk.hidden = true;
document.body.append(pk);
let pkBtn: HTMLElement | null = null;
let pkT: ReturnType<typeof setTimeout> | undefined;
/** El flujo abierto. */
let wiz: Wizard | null = null;

function closePk(refocus: boolean, instant?: boolean): void {
  if (!pkBtn) return;
  pk.classList.remove('on');
  pkBtn.setAttribute('aria-expanded', 'false');
  if (refocus) pkBtn.focus({ preventScroll: true });
  pkBtn = null;
  blockTips(false);
  clearTimeout(pkT);
  if (instant) pk.hidden = true; else pkT = setTimeout(() => (pk.hidden = true), 160);
  const w = wiz;
  wiz = null;
  w?.resolve(undefined);
}
/** "‹ Elegir otra opción" (archivo de otro episodio): cancela y, si el ▶ está en la lista de opciones del catálogo
 *  (`#cat-streams`), la trae a la vista con el foco en ese ▶ para elegir otra. Desde otro lado (Descargas), solo cierra. */
function otherOption(): void {
  const list = pkBtn ? liveBtn(pkBtn).closest('#cat-streams') : null;
  closePk(true);
  list?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
/** Cierra el panel de Reproducir si está abierto (cancela). */
export const closeWizard = () => closePk(false);

/** El botón en la página: la lista del catálogo se redibuja mientras se prepara (2026-11-16) y el tocado ya no está
 *  (su posición daría 0,0). Se usa el que lo reemplazó: mismo `id`, o mismo `data-anchor` (▶ → Cancelar). */
function liveBtn(btn: HTMLElement): HTMLElement {
  if (btn.isConnected) return btn;
  return (btn.id && document.getElementById(btn.id))
    || (btn.dataset?.anchor && document.querySelector<HTMLElement>(`[data-anchor="${btn.dataset.anchor}"]`)) || btn;
}

/** Lugar que se reserva al elegir el lado si hay más de un paso: los siguientes pueden ser más altos que el primero. */
const STEPS_ROOM = 560;
/** Con menos lugar que esto (se scrolleó la página o se achicó la ventana) se vuelve a elegir el lado. */
const MIN_ROOM = 280;
/** De qué lado quedó el panel abierto (true = arriba); null = todavía no se eligió. */
let pkUp: boolean | null = null;
/** Ubica el panel junto a su botón: abajo si entra; si no, del lado con más lugar. El lado se elige al abrir y vale para todos
 *  los pasos (que no salte de abajo a arriba); el paso que no entra se recorta a ese lugar (`.pk-l` scrollea). */
function place(): void {
  if (!pkBtn) return;
  pkBtn = liveBtn(pkBtn);
  const r = pkBtn.getBoundingClientRect();
  const scrolled = pkBody.scrollTop;
  pk.style.maxHeight = '';
  const w = pk.offsetWidth;
  const full = pk.offsetHeight;
  const left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w));
  const above = Math.min(r.top, innerHeight) - 16;
  const below = innerHeight - Math.max(r.bottom, 0) - 16;
  if (pkUp == null || (pkUp ? above : below) < MIN_ROOM) pkUp = Math.max(full, (wiz?.steps.length ?? 0) > 1 ? STEPS_ROOM : 0) > below && above > below;
  const up = pkUp;
  const room = up ? above : below;
  const hgt = Math.min(full, room);
  pk.style.maxHeight = `${room}px`; // el lugar, no el alto actual: si crece, `pkBody` cambia de alto y se reubica
  pkBody.scrollTop = scrolled;
  pk.classList.toggle('up', up);
  pk.style.left = `${left}px`;
  pk.style.top = `${Math.max(8, Math.min(innerHeight - hgt - 8, up ? r.top - hgt - 8 : r.bottom + 8))}px`;
  pk.style.transformOrigin = `${r.left + r.width / 2 - left}px ${up ? '100%' : '0'}`;
}
// El contenido cambia de alto solo (los subtítulos llegan después de abrir) o cambia la ventana: se reubica.
new ResizeObserver(place).observe(pkBody);
addEventListener('resize', place);

/** Dibuja el paso actual. `dir`: 1 = avanzó, -1 = volvió, 0 = mismo paso actualizado (sin animación). */
function renderStep(dir: number): void {
  if (!wiz) return;
  const w = wiz;
  const step = w.steps[w.i];
  // Los que aplican con lo elegido hasta ahora: un paso que se saltea no cuenta en "Paso X de Y" ni en la barra.
  const steps = w.steps.filter((s) => s === step || !s.skip?.(w.results));
  const at = steps.indexOf(step);
  const count = t('Paso {a} de {b}', { a: at + 1, b: steps.length });
  pk.querySelector('.pk-h')!.textContent = step.title;
  pkBack.disabled = at === 0;
  pkBack.hidden = at === 0;
  pkKick.hidden = steps.length < 2;
  pkKickT.textContent = count;
  pkCtx.replaceChildren(...(w.ctx ? whatRows(w.ctx) : []));
  pkCtx.hidden = !pkCtx.childElementCount;
  pkCtx.classList.toggle('bad', !!w.ctx?.wrong);
  pkOther.hidden = !w.ctx?.wrong;
  pkSteps.hidden = steps.length < 2;
  pkSteps.setAttribute('aria-label', count);
  // Un paso ya hecho con botones muestra lo elegido ("1 · mpv") en vez de su nombre.
  const label = (s: WizardStep, i: number): string => (i < at && s.opts?.[w.results[s.id]]?.label) || s.name || s.title;
  pkSteps.replaceChildren(...(steps.length > 1 ? steps.map((s, i) => el('span', { class: i === at ? 'on' : i < at ? 'done' : '' }, `${i + 1} · ${label(s, i)}`)) : []));
  // "Al elegir, empieza": elija lo que elija, no queda ningún paso (los que siguen se saltean).
  const last = (step.opts ?? [null]).every((_, i) => stepFrom(w.i, 1, { ...w.results, [step.id]: i }) < 0);
  pkHint.textContent = last ? w.startHint : '';
  pkHint.hidden = !pkHint.textContent;
  const pre = step.pre ?? 0;
  const content = step.render ? step.render(next) : (step.opts ?? []).map((o, i) => el('button', {
    id: `pk-o-${step.id}-${i}`, class: `pk-o nu-opt${i === pre ? ' pre' : ''}${o.quiet ? ' quiet' : ''}`, type: 'button', 'data-i': String(i), ...(o.tip ? { 'data-tip': o.tip } : {}),
    onclick: () => next(i),
  }, o.art ?? null, el('span', {}, el('b', {}, o.label, i === pre ? el('span', { class: 'sr-only' }, ` · ${t('Preseleccionada')}`) : null), o.sub ? el('small', {}, o.sub) : null)));
  pkBody.style.setProperty('--cols', String(step.cols ?? 1));
  pkBody.classList.toggle('opts', !step.render);
  pkBody.replaceChildren(...([content].flat(2).filter(Boolean) as (string | Node)[]));
  pkBody.classList.remove('step-next', 'step-prev');
  if (dir) { pkBody.scrollTop = 0; void pkBody.offsetWidth; pkBody.classList.add(dir > 0 ? 'step-next' : 'step-prev'); }
  place();
  if (dir || !pk.contains(document.activeElement)) {
    const first = pkBody.querySelector<HTMLElement>('.pre') ?? pkBody.querySelector<HTMLElement>('button:not([disabled])') ?? pk;
    first.focus({ preventScroll: true });
    // Sin lugar para todas, que la preseleccionada quede a la vista.
    first.scrollIntoView({ block: 'nearest' });
  }
}
/** El paso siguiente (o anterior, `dir` -1) que aplica con lo elegido hasta ahora (`skip`), o -1. */
function stepFrom(i: number, dir: number, results = wiz?.results ?? {}): number {
  if (!wiz) return -1;
  for (let j = i + dir; j >= 0 && j < wiz.steps.length; j += dir) if (!wiz.steps[j].skip?.(results)) return j;
  return -1;
}
function next(value?: unknown): void {
  if (!wiz) return;
  wiz.results[wiz.steps[wiz.i].id] = value;
  const j = stepFrom(wiz.i, 1);
  if (j >= 0) { wiz.i = j; renderStep(1); return; }
  const w = wiz;
  wiz = null;
  closePk(true);
  w.resolve(w.results);
}
pkBack.addEventListener('click', () => {
  const j = wiz ? stepFrom(wiz.i, -1) : -1;
  if (!wiz || j < 0) return;
  // Lo elegido desde ese paso en adelante se vuelve a elegir: no cuenta para saltear.
  for (const s of wiz.steps.slice(j)) delete wiz.results[s.id];
  wiz.i = j;
  renderStep(-1);
});
// Un paso propio (subtítulos) avisa que cambió lo que muestra: se redibuja sin animar.
document.addEventListener('subs-changed', () => { if (wiz?.steps[wiz.i].render) renderStep(0); });

const te = ([s, e]: [number, number]): string => t('T{s} · E{e}', { s, e });
/** Qué se ve: título · año (o serie · T·E · episodio), archivo + calidad y, si el archivo es otro episodio, el aviso. */
function whatRows(c: WizardCtx): HTMLDivElement[] {
  const what = [c.title, c.year, c.se && te(c.se), c.episode].filter(Boolean).join(' · ');
  return [
    what ? el('div', { class: 'pk-w', title: what }, what) : null,
    c.file ? el('div', { class: 'pk-file', title: c.file.name }, el('span', { class: 'pk-fn' }, ...fileName(c.file.name, c.wrong ? c.file.token : null)),
      c.file.measured ? null : el('span', { class: 'pk-src' }, t('según la fuente')), c.quality ? el('span', { class: 'pk-q' }, c.quality) : null) : null,
    c.wrong && c.se ? el('div', { class: 'pk-warn', role: 'alert' }, icon('info', 16),
      el('span', {}, t('Pediste {a}, el archivo es {b}', { a: te(c.se), b: te(c.wrong) }), el('small', {}, c.wrongTitle ? `${t('Es "{a}".', { a: c.wrongTitle })} ` : '', t('Elegí otra opción de la lista o abrilo igual.')))) : null,
  ].filter((x): x is HTMLDivElement => !!x);
}
/** El nombre del archivo con `token` (su SxxExx, si no es el pedido) en rojo. */
function fileName(name: string, token: string | null): ElChild[] {
  const at = token ? name.indexOf(token) : -1;
  if (!token || at < 0) return [name];
  return [name.slice(0, at), el('span', { class: 'pk-hit' }, token), name.slice(at + token.length)];
}

/** Abre el panel junto a `btn` con sus pasos y resuelve con `{[id]: valor}` o `undefined` (se cerró). Cada paso:
 *  `{id, title, name?, opts: [{label, sub?, art?, tip?, quiet?}], pre?, cols?}` (valor = índice elegido) o `{id, title, name?, render(next)}`
 *  (dibuja lo suyo y llama `next(valor)` para seguir); `skip(resultados)`: no aplica con lo elegido antes. `name`: en la
 *  barra de pasos. `ctx`: qué se va a abrir (`wizardCtx`), debajo del título. `startHint`: qué pasa al elegir en el último paso. */
export function openWizard(btn: HTMLElement, steps: WizardStep[], ctx: WizardCtx | null = null, startHint: string | null = null): Promise<WizardResults | undefined> {
  const anchor = liveBtn(btn);
  if (pkBtn) closePk(false, true);
  wantTip(null);
  clearTimeout(pkT);
  pk.hidden = false;
  pk.classList.remove('on', 'up');
  pkUp = null;
  pkBtn = anchor;
  blockTips(true);
  anchor.setAttribute('aria-expanded', 'true');
  const done = new Promise<WizardResults | undefined>((resolve) => { wiz = { steps, i: 0, results: {}, resolve, ctx, startHint }; });
  wiz!.i = Math.max(0, stepFrom(-1, 1));
  renderStep(0);
  void pk.offsetWidth; // arranca la transición desde el estado cerrado
  pk.classList.add('on');
  return done;
}

pk.addEventListener('keydown', (ev) => {
  const os = [...pk.querySelectorAll<HTMLElement>('.pk-o')];
  const i = os.indexOf(document.activeElement as HTMLElement);
  const dir = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ev.key];
  if (os.length && dir) {
    ev.preventDefault();
    os[(i + dir + os.length) % os.length].focus();
  }
});
dismiss(pk, {
  onDismiss: (by) => (by === 'escape' ? (pkBtn ? closePk(true) : wantTip(null)) : closePk(false)),
  active: (by) => by === 'escape' || !!pkBtn,
  ignore: (target) => !!pkBtn && liveBtn(pkBtn).contains(target),
});
// Scroll de la página (no el de adentro del panel): el ▶ se movió y el panel lo sigue. Cerrarlo acá lo cerraba solo:
// la lista del catálogo se redibuja mientras se prepara y al restaurar su scroll dispara este evento (2026-11-18).
document.addEventListener('scroll', (ev) => { if (pkBtn && !pk.contains(ev.target as Node)) place(); }, { capture: true, passive: true });

// Idioma original (2026-11-16): es el preseleccionado del selector. Manda el de TMDB (con key); sin él, se
// adivina por el país de Cinemeta. Solo los casos que el selector ofrece (Latino / Inglés /
// Español); el resto no cambia el orden.
const EN = ['United States', 'USA', 'United Kingdom', 'UK', 'Canada', 'Australia', 'Ireland', 'New Zealand'];
const LAT = ['Mexico', 'Argentina', 'Colombia', 'Chile', 'Peru', 'Venezuela', 'Uruguay', 'Paraguay', 'Bolivia', 'Ecuador', 'Cuba', 'Guatemala', 'Costa Rica', 'Puerto Rico', 'Dominican Republic'];
/** Código de audio del idioma original (`en`, `lat`, `es`) o null. `lang`: ISO 639-1 de TMDB;
 *  el país (primero de la lista) solo decide si falta, o entre Latino y España si es español. */
export function originalAudio(country: string | null | undefined, lang: string | null | undefined): string | null {
  const first = country?.split(',')[0].trim() ?? '';
  if (lang === 'es') return first === 'Spain' ? 'es' : 'lat';
  if (lang) return lang === 'en' ? 'en' : null;
  return EN.includes(first) ? 'en' : LAT.includes(first) ? 'lat' : first === 'Spain' ? 'es' : null;
}

/** Orden en que se ofrecen: inglés, español (latino, sin aclarar, castellano) y el resto como viene del núcleo. */
const AUDIO_ORDER = ['en', 'lat', 'es', 'cast'];
const audioRank = (o: AudioOption): number => (AUDIO_ORDER.includes(o.code) ? AUDIO_ORDER.indexOf(o.code) : AUDIO_ORDER.length);
/** Audios que ofrece el video (`audio::play_options`), en el orden del panel: el índice de un botón es el de esta lista. */
const audioOptions = (e: LibraryRow | undefined | null): AudioOption[] => [...(e?.audio_options ?? [])].sort((a, b) => audioRank(a) - audioRank(b));
/** Los botones del paso de audio. Preseleccionado: el idioma original o, sin saberlo, el primero que da el núcleo. Inglés, español y
 *  el preseleccionado van iguales; los demás, apagados. "Latino" solo si lo confirman las pistas: por el nombre del torrent dice
 *  "Español" (o que falta confirmarlo, si ya hay otro "Español"). */
function audioStep(audios: AudioOption[], e: LibraryRow | undefined | null, original: string | null): { opts: WizardOpt[]; pre: number } {
  const known = original ? audios.findIndex((o) => o.code === original) : -1;
  const pre = known >= 0 ? known : Math.max(0, audios.findIndex((o) => o.code === e?.audio_options[0]?.code));
  const label = (o: AudioOption): string => (o.code !== 'lat' || o.confirmed ? o.label : audios.some((x) => x.code === 'es') ? t('Latino sin confirmar') : 'Español');
  return { pre, opts: audios.map((o, i) => ({ label: label(o), quiet: i !== pre && !AUDIO_ORDER.includes(o.code), tip: SPANISH.has(o.code) ? t('En español: va sin subtítulos (S los muestra).') : null })) };
}

/** Qué se va a abrir (`WizardCtx`). Del catálogo (`origin`): serie/película y año, el episodio pedido y, por `titles` (si el
 *  catálogo los tiene), el título del episodio pedido y el del archivo si es otro. Sin origen (magnet pegado, Descargas): solo el archivo; si todavía no se
 *  sabe, el título limpio del release. El archivo y su SxxExx los decide el núcleo (`play_file`); el aviso compara contra
 *  el episodio pedido, no contra `release` (que prioriza el del nombre del torrent). */
export function wizardCtx(entry: LibraryRow, titles: EpisodeTitles | null = null): WizardCtx {
  const o = entry.origin;
  const f = entry.play_file ?? null;
  const se: [number, number] | null = o?.season != null && o?.episode != null ? [o.season, o.episode] : null;
  const fileSe: [number, number] | null = f?.season != null && f?.episode != null ? [f.season, f.episode] : null;
  const wrong = se && fileSe && (se[0] !== fileSe[0] || se[1] !== fileSe[1]) ? fileSe : null;
  const quality = entry.release?.quality?.[0] ?? null;
  const file = f ? { name: f.name, measured: f.measured, token: f.episode_token ?? null } : null;
  if (!o) return { title: f ? null : entry.release?.title || entry.name, year: null, se: null, episode: null, quality, file, wrong: null, wrongTitle: null };
  return se
    ? { title: o.title, year: null, se, episode: titles?.(...se) ?? null, quality, file, wrong, wrongTitle: wrong ? titles?.(...wrong) ?? null : null }
    : { title: o.title, year: o.year || null, se: null, episode: null, quality, file, wrong: null, wrongTitle: null };
}

/** Con VLC instalado y un mpv que anda (2026-11-17), con cuál: se pregunta en CADA ▶, también al retomar
 *  (2026-11-20, no se recuerda). Con uno solo no hay qué elegir: `null` (el núcleo usa el que haya). mpv primero. */
function playerOptions(p: PlayersStatus | null): (WizardOpt & { value: PlayerKind })[] | null {
  if (!p?.vlc || !p.mpv) return null;
  return [
    { value: 'mpv', label: 'mpv', sub: t('Más liviano · combina subtítulos · modos de sonido'), art: playerArt('mpv') },
    { value: 'vlc', label: 'VLC', sub: t('El clásico'), art: playerArt('vlc') },
  ];
}
/** Dibujito de cada reproductor (inline, sin archivos): mpv, un disco con ▶; VLC, el cono naranja. */
function playerArt(kind: PlayerKind): HTMLSpanElement {
  const span = el('span', { class: `pk-art ${kind}`, 'aria-hidden': 'true' });
  span.innerHTML = kind === 'mpv'
    ? '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="#4b2a8a"/><circle cx="24" cy="24" r="15" fill="#6a3fc4"/><path d="M20 16v16l13-8z" fill="#fff"/></svg>'
    : '<svg viewBox="0 0 48 48"><path d="M19 6h10l9 34H10z" fill="#ff8800"/><path d="M16.4 16h15.2l1.6 6H14.8zM13.8 26h20.4l1.6 6H12.2z" fill="#fff"/><rect x="6" y="38" width="36" height="5" rx="2.5" fill="#d96f00"/></svg>';
  return span;
}

/** Los modos de sonido, siempre en el mismo orden (el último usado va preseleccionado). */
const soundOptions = (): (WizardOpt & { value: SoundMode })[] =>
  SOUND_MODES.map((m) => ({ value: m.id, label: t(m.label), sub: t(m.note), art: soundArt(m.id) }));
function soundArt(mode: SoundMode): HTMLSpanElement {
  const span = el('span', { class: 'pk-art sound', 'aria-hidden': 'true' });
  span.innerHTML = `<svg viewBox="0 0 30 16">${SOUND_BARS[mode].map((b) => `<rect class="${b.hot ? 'hot' : ''}" x="${b.x}" y="${8 - b.h / 2}" width="4.5" height="${b.h}" rx="1.5"/>`).join('')}</svg>`;
  return span;
}
/** Guarda el modo antes de abrir (rige en esta reproducción). Si falla se reproduce igual, con el de antes. */
async function saveSound(mode: SoundMode): Promise<void> {
  await sound.save(mode).catch(() => showError({ message: 'No se pudo guardar el modo de sonido: va con el de antes.' }));
}

/** El audio ya decidido en el catálogo (2026-11-18), sin preguntar: `prefer` 'original' = el del idioma original
 *  (si no se reconoce, el primero que no es español); 'lat' = el latino confirmado en las pistas (si no hay, se
 *  pregunta). Índice en `opts` o -1. */
function preferredAudio(opts: AudioOption[], prefer: string | null, original: string | null): number {
  if (prefer === 'lat') return opts.findIndex((o) => o.code === 'lat' && o.confirmed);
  if (prefer !== 'original') return -1;
  const i = original ? opts.findIndex((o) => o.code === original) : -1;
  return i >= 0 ? i : Math.max(0, opts.findIndex((o) => !['lat', 'cast', 'es'].includes(o.code)));
}
const SPANISH = new Set(['lat', 'cast', 'es']);
/** Con un solo audio no se pregunta, pero si es español el núcleo tiene que saberlo (va sin subtítulos). Cuenta como
 *  español si las pistas se leyeron y no hay ninguna otra (una sin idioma podría ser inglés); por el nombre del torrent
 *  no alcanza, salvo que en el catálogo se haya elegido latino. "Multi" nunca llega acá: el núcleo ofrece dos. */
function soleSpanish(only: AudioOption, entry: LibraryRow | null | undefined, prefer: string | null): boolean {
  if (prefer === 'lat' && only.code === 'lat') return true;
  return SPANISH.has(only.code) && only.confirmed && entry?.languages.length === 1;
}

/** Preparar la reproducción en un solo panel con pasos: reproductor → audio → subtítulos → sonido → abrirlo. Es el único
 *  camino al reproductor. `entry`: la fila, si el que llama la tiene antes de que llegue su evento (catálogo).
 *  `original`: código de audio del idioma original (`originalAudio`), preseleccionado. `subsStep(next)`: el paso de
 *  subtítulos (catálogo, 2026-11-18). `start(player, audio)`: cómo se abre (catálogo: motor o TorBox); sin él, por
 *  el motor. `prefer` ('original' | 'lat' | null): el audio ya elegido en el catálogo (`preferredAudio`); con audio
 *  en español no hay paso de subtítulos (el núcleo los deja ocultos). `titles`: títulos de los episodios (catálogo). Devuelve `true` si el núcleo aceptó el pedido
 *  (no si se canceló o falló). */
export async function play(key: string, anchor: HTMLElement | null | undefined, entry: LibraryRow | null | undefined = live.v.entries.get(key),
  original: string | null = null, subsStep: WizardStep['render'] | null = null, start: PlayStart | null = null, prefer: string | null = null,
  titles: EpisodeTitles | null = null): Promise<boolean | undefined> {
  try {
    // Si ESTE video ya está en el panel (pausado) se retoma con el audio que se eligió la otra
    // vez (el reproductor se pregunta igual). Otro episodio del mismo pack no cuenta: es otra clave.
    const resuming = [...live.v.playbacks.values()].some((p) => p.key === key);
    const status = await core.playersStatus().catch(() => null);
    const players = playerOptions(status);
    // Los modos de sonido son de mpv. Sin elegir todavía cuenta como mpv (va primero); sin saber cuáles hay, también.
    const withMpv = (r: WizardResults): boolean => (players ? players[r.player ?? 0].value === 'mpv' : !status || !!status.mpv);
    const audios = resuming ? [] : audioOptions(entry);
    const decided = audios.length > 1 ? preferredAudio(audios, prefer, original) : audios.length && soleSpanish(audios[0], entry, prefer) ? 0 : -1;
    const audioOf = (r: WizardResults): AudioOption | null => audios[r.audio ?? decided] ?? null;
    const sounds = soundOptions();
    const stepsRaw: (WizardStep | null | false)[] = [
      players && { id: 'player', title: t('¿Con qué lo abrimos?'), name: t('Reproductor'), opts: players },
      audios.length > 1 && decided < 0 && { id: 'audio', title: t('Elegí el audio'), name: t('Audio'), cols: 2, ...audioStep(audios, entry, original) },
      !resuming && subsStep && { id: 'subs', title: t('Subtítulos'), name: t('Subtítulos'), render: subsStep, skip: (r) => SPANISH.has(audioOf(r)?.code ?? '') },
      // Al retomar no se pregunta: va con el último.
      !resuming && { id: 'sound', title: t('¿Cómo vas a escuchar?'), name: t('Sonido'), opts: sounds, pre: SOUND_MODES.findIndex((m) => m.id === sound.mode), skip: (r) => !withMpv(r) },
    ];
    const steps = stepsRaw.filter(Boolean) as WizardStep[];
    const got = steps.some((s) => !s.skip?.({})) ? await openWizard(anchor ?? $('.topbar'), steps, entry ? wizardCtx(entry, titles) : null, t('Al elegir, empieza')) : {};
    if (!got) return;
    const player = got.player != null && players ? players[got.player].value : null;
    if (got.sound != null) await saveSound(sounds[got.sound].value);
    const a = audioOf(got);
    const audio = a ? { code: a.code, aid: a.aid } : null;
    anchor?.classList.add('busy');
    activity.push({ area: 'reproduccion', text: t(resuming ? 'Retomando {a}{b}…' : 'Abriendo {a}{b}…', { a: titleOf(live.v, key), b: audio?.code ? audio.code === 'lat' ? t(' con audio latino') : audio.code === 'en' ? t(' con audio en inglés') : t(' con audio {a}', { a: audio.code }) : '' }) });
    if (start) return await start(player, audio);
    await core.play(key, player, null, audio);
    setStatus('Cargando…');
    return true;
  } catch (e) {
    showError(e);
  } finally {
    anchor?.classList.remove('busy');
  }
}

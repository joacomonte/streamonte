// Verificar la UI desktop en el navegador sin Tauri: responde `invoke` con JSON grabado (`ui/mock/`, ver `record_fixtures`).
const files = import.meta.glob('../mock/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const fixtures = new Map(Object.entries(files).map(([path, data]) => [path.split('/').pop()!.replace(/\.json$/, ''), data]));

import { ANIMAL_IDS } from '../../packages/ui/src/animals/animals.ts';

// Mismo slug que `record_fixtures.rs`: valores de los args en orden, unidos con `_`, fuera de [a-z0-9_-] → `-`.
const slug = (args?: Record<string, unknown>) =>
  Object.values(args ?? {}).map(String).join('_').toLowerCase().replace(/[^a-z0-9_-]+/g, '-');

const defaults: Record<string, unknown> = {
  library_get: { pasted_now: [], previous: [] },
  playbacks_get: [],
  config_get: { language: { app: 'es', titles: 'es' }, engine: { incoming: true, upnp: true, announce_early: false }, player: { sound: 'even' } },
  api_keys: [],
  catalog_census: {}, // sin DHT: la UI lo toma como "no se sabe"
  catalog_swarm_saved: {},
  // Ajustes y "Tu conexión" (desktop).
  // Con `?pk` hay VLC también: el panel de Reproducir pregunta con cuál (`&solo`: solo mpv).
  players_status: { mpv: 'bundled', vlc: /[?&]pk\b/.test(location.search) && !location.search.includes('solo'), can_install_mpv: false },
  premium_quota: { has_key: false, has_login: false, login_error: null, remaining: null, per_day: null, resets_at: null },
  catalog_addons: [],
  speed_test: { mbps: 240, measured_at: new Date().toISOString(), network: 'mock' },
};

// Eventos `core://event`: `catalog-streams` (grabados) se reenvían al invocar el comando; `?scenario=` reproduce secuencias a mano.
type Listener = (e: { payload: unknown }) => void;
const listeners: Listener[] = [];
function replay(events: unknown, stepMs = 500, startMs = stepMs) {
  (events as unknown[]).forEach((payload, i) => setTimeout(() => listeners.forEach((cb) => cb({ payload })), startMs + stepMs * i));
}

// Apodo de la web (desktop): con sesión y código cargado, salvo `?nonick` (sin código ni apodo, para ver el paso del apodo).
// El código de 3 dígitos que vale es cualquiera menos `000`; los animales de la sesión son los dos primeros de la grilla.
const nickMock = { codeSet: !location.search.includes('nonick'), code: '123', nick: location.search.includes('nonick') ? null : 'Joaco' as string | null };
const reject = (msg: string) => Promise.reject(msg);
const art = (tt: string) => ({ poster: `https://images.metahub.space/poster/small/${tt}/img`, backdrop: `https://images.metahub.space/background/medium/${tt}/img` });
// Tendencias de ejemplo (forma del cable, `TrendingListWire`). Títulos reales con póster de metahub.
const trendingItem = (imdb: string, title: string, year: number, extra: Record<string, unknown> = {}) =>
  ({ kind: 'movie', imdb, tmdb: null, title, year, poster: art(imdb).poster, imdbRating: 7.6, imdbVotes: 120000, ...extra });
function trendingMock() {
  const mode = new URLSearchParams(location.search).get('trending');
  if (mode === null || !nickMock.nick) return { items: [], updatedAt: null, stale: false, refreshing: false };
  const items = [
    trendingItem('tt1375666', 'El origen', 2010),
    trendingItem('tt0137523', 'El club de la pelea', 1999, { imdbRating: 8.8, imdbVotes: 2400000 }),
    trendingItem('tt6710474', 'Todo en todas partes al mismo tiempo', 2022, { imdbRating: 7.8 })
  ];
  const ago = (d: number) => new Date(Date.now() - d * 86400000).toISOString();
  return { items, updatedAt: ago(mode === 'stale' ? 0.5 : 0.05), stale: mode === 'stale', refreshing: mode === 'refreshing' };
}
const vistosMock = [
  { kind: 'tv', imdb: 'tt0903747', tmdb: null, title: 'Breaking Bad', ...art('tt0903747'), season: 2, episode: 3, at: '2026-11-23T10:00:00.000Z' },
  { kind: 'movie', imdb: 'tt0137523', tmdb: null, title: 'El club de la pelea', ...art('tt0137523'), season: null, episode: null, at: '2026-11-22T10:00:00.000Z' },
  { kind: 'movie', imdb: 'tt1375666', tmdb: null, title: 'El origen', ...art('tt1375666'), season: null, episode: null, at: '2026-11-21T10:00:00.000Z' },
  { kind: 'tv', imdb: 'tt7631058', tmdb: null, title: 'El Señor de los Anillos: Los Anillos de Poder', ...art('tt7631058'), season: 1, episode: 5, at: '2026-11-20T10:00:00.000Z' },
  { kind: 'movie', imdb: 'tt33764258', tmdb: null, title: 'La odisea', ...art('tt33764258'), season: null, episode: null, at: '2026-11-19T10:00:00.000Z' },
  // Sin póster: la carta muestra el gradiente con el título.
  { kind: 'movie', imdb: 'tt6751668', tmdb: null, title: 'Parásitos', poster: null, backdrop: null, season: null, episode: null, at: '2026-11-18T10:00:00.000Z' },
  { kind: 'tv', imdb: 'tt11280740', tmdb: null, title: 'Severance', ...art('tt11280740'), season: 2, episode: 5, at: '2026-11-17T10:00:00.000Z' },
];
// "Vistos" (pilas de Películas y Series): sin parámetro, las dos apiladas. `?recent=movies` desapila las películas;
// `?recent=single` deja 1 sola película (suelta, sin pila); `?recent=tv|movie` desapila y abre las acciones de Breaking Bad
// (serie) o El club de la pelea (peli); `?recent=confirm`: además, el primer click en Descartar de la serie ("¿Quitar?");
// `?recent=confirm-play` / `?recent=confirm-next`: el primer click en Play / Ver próximo de la serie ("¿Ver T2·E3?");
// `?recent=seen`: abre la peli y toca "La vi" (las estrellas).
const recentMock = new URLSearchParams(location.search).get('recent');
const vistosList = () => (recentMock === 'single' ? vistosMock.filter((v) => v.kind === 'tv' || v.imdb === 'tt0137523') : vistosMock);
if (recentMock && recentMock !== 'single') setTimeout(() => {
  const kind = recentMock === 'movie' || recentMock === 'movies' || recentMock === 'seen' ? 'movie' : 'tv';
  document.getElementById(`recent-${kind}-stack`)?.click();
  if (recentMock === 'movies') return;
  const k = kind === 'movie' ? 'movie-tt0137523' : 'tv-tt0903747';
  setTimeout(() => {
    document.getElementById(`recent-${k}`)?.click();
    const arm = { confirm: 'drop', 'confirm-play': 'play', 'confirm-next': 'next', seen: 'seen' }[recentMock];
    if (arm) setTimeout(() => document.getElementById(`recent-${arm}-${k}`)?.click(), 150);
  }, 500);
}, 1300);
// Historial (películas "La vi"): `?historial` 5 de ejemplo (2 sin puntuar: el contador de la píldora); `?historial=open`
// además abre el menú. Sin el parámetro, vacío (las capturas de siempre no cambian). Puntuar cambia el mock en memoria.
const historialMock = new URLSearchParams(location.search).get('historial');
const historyMock = historialMock === null ? [] : [
  { kind: 'movie', imdb: 'tt1375666', tmdb: null, title: 'El origen', ...art('tt1375666'), season: null, episode: null, at: '2026-12-07T10:00:00.000Z', score: 5 },
  { kind: 'movie', imdb: 'tt6710474', tmdb: null, title: 'Todo en todas partes al mismo tiempo', ...art('tt6710474'), season: null, episode: null, at: '2026-12-03T10:00:00.000Z', score: null },
  { kind: 'movie', imdb: 'tt0137523', tmdb: null, title: 'El club de la pelea', ...art('tt0137523'), season: null, episode: null, at: '2026-11-28T10:00:00.000Z', score: 4 },
  { kind: 'movie', imdb: 'tt6751668', tmdb: null, title: 'Parásitos', poster: null, backdrop: null, season: null, episode: null, at: '2026-11-15T10:00:00.000Z', score: null },
  { kind: 'movie', imdb: 'tt33764258', tmdb: null, title: 'La odisea', ...art('tt33764258'), season: null, episode: null, at: '2026-10-02T10:00:00.000Z', score: 3 },
];
if (historialMock === 'open') setTimeout(() => document.getElementById('btn-history')?.click(), 1500);
function mockNick(cmd: string, args?: Record<string, unknown>): Promise<unknown> | undefined {
  const guard = () => {
    if (!nickMock.codeSet) return reject('Falta el código de la web.');
    if (nickMock.code === '000') { nickMock.codeSet = false; return reject('El código de la web no es correcto: cargalo de nuevo.'); }
  };
  switch (cmd) {
    case 'web_code_set': nickMock.code = String(args?.code ?? ''); nickMock.codeSet = nickMock.code !== ''; return Promise.resolve(null);
    case 'nick_status': return Promise.resolve({ code_set: nickMock.codeSet, nick: nickMock.nick });
    case 'nick_ask': return guard() ?? Promise.resolve({ nick: String(args?.nick), mode: 'nuevo', order: ANIMAL_IDS, wait: 0 });
    case 'nick_enter': return guard() ?? (nickMock.nick = String(args?.nick), Promise.resolve({ kind: 'ok', nick: nickMock.nick, created: true }));
    case 'nick_logout': nickMock.nick = null; return Promise.resolve(null);
    case 'nick_animals': return Promise.resolve(nickMock.nick ? ANIMAL_IDS.slice(0, 2) : null);
    // "Vistos recientemente": con sesión, 7 de ejemplo (`?recent=single`: 1 película); con `?nonick`, vacía (la fila no sale). Marcar/sacar no guardan nada.
    case 'vistos_list': return Promise.resolve(nickMock.nick ? vistosList() : []);
    case 'vistos_mark': case 'vistos_restore': case 'vistos_dismiss': return Promise.resolve(null);
    case 'library_remove_title': return Promise.resolve(0);
    case 'vistos_history': return Promise.resolve(nickMock.nick ? historyMock : []);
    case 'vistos_rate': {
      const h = historyMock.find((x) => x.imdb === args?.imdb);
      if (h) h.score = (args?.score as number | null) ?? null;
      return Promise.resolve(null);
    }
    // "Tendencias": `?trending` la fila; `?trending=stale` vieja (la UI pide refresh); `?trending=refreshing`.
    // Sin apodo (`?nonick`) vacía, como el núcleo sin sesión. Sin `?trending`, vacía (no cambia las capturas de siempre).
    case 'trending_list': return Promise.resolve(trendingMock());
    case 'trending_refresh': return Promise.resolve(null);
  }
}

const torboxMock = new URLSearchParams(location.search).get('torbox');
function mockTorbox(cmd: string, args?: Record<string, unknown>): Promise<unknown> | undefined {
  if (torboxMock === null) return;
  if (cmd === 'api_keys') return Promise.resolve([{ service: 'torbox', configured: true }]);
  if (cmd !== 'catalog_torbox') return;
  const hashes = (args?.hashes as string[] | undefined) ?? [];
  // Con demora, como el IPC real: resuelta en la misma tanda, la vista reusaría las candidatas de antes (`catalog-flow.ts` `cands`).
  const found = { hashes: torboxMock === 'none' ? [] : hashes.filter((_, i) => i % 2 === 0), spanish_subs: [], videos: [] };
  return new Promise((ok) => setTimeout(() => ok(found), 300));
}

function invoke(cmd: string, args?: Record<string, unknown>): Promise<unknown> {
  const nick = mockNick(cmd, args) ?? mockTorbox(cmd, args);
  if (nick) return nick;
  const exact = fixtures.get(`${cmd}__${slug(args)}`);
  if (cmd === 'catalog_streams') {
    const events = fixtures.get(`events__${cmd}__${slug(args)}`);
    if (events) replay(events); else console.warn('[mock] sin fixture', cmd, args);
    return Promise.resolve(null);
  }
  if (exact !== undefined) return Promise.resolve(exact);
  // Con id de título (tt…) nunca se cae a la ficha de otro título; sin id (página, búsqueda) vale la primera.
  const byId = Object.values(args ?? {}).some((v) => /^tt\d/.test(String(v)));
  const first = byId ? undefined : [...fixtures.keys()].find((k) => k.startsWith(`${cmd}__`));
  if (first) return Promise.resolve(fixtures.get(first));
  if (cmd in defaults) return Promise.resolve(defaults[cmd]);
  // Comandos con efecto o por evento en vivo (que el mock no cubre): null sin aviso; los demás avisan.
  if (byId || !/^(catalog_open_|play|catalog_link|catalog_stop_|copied_magnet|speed_test|temp_usage|downloads_free_bytes)/.test(cmd)) console.warn('[mock] sin fixture', cmd, args);
  return Promise.resolve(null);
}

// `?update`: diálogo de versión nueva con las notas crudas de 3.1.0 (prefijos, Merge, Co-Authored-By); `?update=downloading`
// toca "Actualizar y reiniciar" solo y la descarga queda a medias (42 %).
function updateMock() {
  const mode = new URLSearchParams(location.search).get('update');
  if (mode === null) return null;
  if (mode === 'downloading') setTimeout(() => document.getElementById('update-now')?.click(), 600);
  return {
    version: '3.1.0', currentVersion: '3.0.2',
    body: ['- v3.1.0', '- feat: vistos recientes en pilas con Tendencias en la misma fila', '- Merge chore/quitar-novedades',
      '- feat: botones de modo de ver neu, acciones de vistos recientes y luz sin parpadeo',
      '- refactor: quitar Novedades; Tendencias queda como concepto propio',
      '- fix(catalogo): la fila de buscador y filtros baja a dos líneas cuando no entra (sin desborde en ventanas angostas)',
      '- feat(subs): flags SDH/default en MKV y regla native_rank Rust↔TS con golden', '', 'Co-Authored-By: Claude <noreply@anthropic.com>'].join('\n'),
    downloadAndInstall: (on: (e: unknown) => void) => {
      on({ event: 'Started', data: { contentLength: 100 } });
      on({ event: 'Progress', data: { chunkLength: 42 } });
      return new Promise(() => {});
    },
  };
}
// Evento a mano (solo mock): `scripts/bench-options.mjs` empuja `catalog-streams` y `catalog-swarm-*` por acá.
const w = window as unknown as { __TAURI__?: unknown; __mockEmit?: (payload: unknown) => void };
w.__mockEmit = (payload) => listeners.forEach((cb) => cb({ payload }));
w.__TAURI__ ??= { core: { invoke }, event: { listen: (_: string, cb: Listener) => { listeners.push(cb); return Promise.resolve(() => {}); } },
  updater: { check: () => Promise.resolve(updateMock()) }, process: {} };
// La bienvenida taparía toda captura.
// `?tour` deja ver la bienvenida (desde cero).
try { if (location.search.includes('tour')) localStorage.removeItem('streamonte.welcome'); else localStorage.setItem('streamonte.welcome', 'done'); } catch { /* sin storage */ }
// `?live`: un par de eventos en vivo (fila nueva + bajando de fondo) para ver la barra de arriba y la actividad.
if (new URLSearchParams(location.search).has('live')) {
  const entry = { key: 'abc:0', info_hash: 'abc', name: 'Fight.Club.1999.1080p.mkv', torrent_name: null, live: null, release: { title: 'Fight Club' }, video_size: 2e9 };
  const row = { id: 1, key: 'abc:0', info_hash: 'abc', name: 'Fight Club', state: { kind: 'background' }, progress: 0.42, speed_bps: 3e6, peers: 12 };
  setTimeout(() => replay([{ type: 'library-entry-updated', entry }, { type: 'playback-updated', row }]), 1500);
}
// `?scenario=<nombre>`: reproduce `ui/mock/events__<nombre>.json` (o la primera `events__<nombre>__*`; hechos a mano: `analyze__basic`,
// `speed__basic`, `downloads__basic`, `subs__basic`) con 300 ms entre eventos, para ver análisis, velocidad, descargas y subtítulos sin el núcleo.
const scenario = new URLSearchParams(location.search).get('scenario');
if (scenario) {
  const key = fixtures.has(`events__${scenario}`) ? `events__${scenario}` : [...fixtures.keys()].find((k) => k.startsWith(`events__${scenario}__`));
  if (key) replay(fixtures.get(key), 300, 1500); else console.warn('[mock] sin escenario', scenario);
}
// `?torbox`: key de TorBox cargada y la ficha de Fight Club abierta en "¿Cómo lo querés ver?" (TorBox tiene la mitad de los
// torrents); `?torbox=none`: TorBox no tiene ninguno (la tarjeta de streaming queda deshabilitada). Con `&flow=` avanza el
// flujo: `net` (conexión), `net-picked` (conexión con Alta ya elegida), `lat` (TorBox › Conexión alta › ¿latino?),
// `lat-torrent` (por torrent, con chips), `res` (por torrent › latino › calidad) o `match` (TorBox › alta › audio original:
// el resultado con la destacada, "Siguiente mejor opción" y "Ver toda la lista").
const flowMock = new URLSearchParams(location.search).get('flow');
const flowTaps: Record<string, string[]> = {
  net: ['cat-flow-torbox'], 'net-picked': ['cat-flow-torbox', 'cat-flow-net-high', 'cat-crumb-net'], lat: ['cat-flow-torbox', 'cat-flow-net-high'],
  'lat-torrent': ['cat-flow-torrent'], res: ['cat-flow-torrent', 'cat-flow-lat-yes'], match: ['cat-flow-torbox', 'cat-flow-net-high', 'cat-flow-lat-no'],
};
if (torboxMock !== null) setTimeout(async () => {
  const { openSide } = await import('./catalog-side.ts');
  await openSide('movie', 'tt0137523', 'Fight Club');
  for (const id of flowTaps[flowMock ?? ''] ?? []) {
    for (let k = 0; k < 50 && !document.getElementById(id); k++) await new Promise((ok) => setTimeout(ok, 100));
    document.getElementById(id)?.click();
    await new Promise((ok) => setTimeout(ok, 300));
  }
  setTimeout(() => document.getElementById('cat-flow')?.scrollIntoView({ block: flowMock ? 'end' : 'center' }), 1200);
}, 1500);
// `?pk=bluray|one|none` (+ `&what=ep|bad`, `&audio=lat|lat-unk`: un latino leído, solo o con otra pista sin idioma; `&audio=many`: paso de audio con 6
// idiomas, `&audio=other` sin inglés ni español; `&solo`; `&at=mid`: anclado a un ▶ a mitad de pantalla): abre el panel
// de Reproducir (reproductor → subtítulos → sonido) sin catálogo, con un Blu-ray de varias pistas
// incrustadas (latino completo marcado default, latino para sordos, castellano, latino forzados), una sola o ninguna.
// El paso 2: `node scripts/shot.mjs '<url>?pk=bluray' --click '#pk-o-player-0'`.
const pkMock = new URLSearchParams(location.search).get('pk');
if (pkMock) setTimeout(async () => {
  const [{ play }, { mountSubsStep }] = await Promise.all([import('./audio-picker.ts'), import('./mount-shared.ts')]);
  const pgs = 'hdmv_pgs_subtitle';
  const raw = (sid: number, title: string, codec: string, flags: { forced?: boolean; sdh?: boolean; default?: boolean } = {}) =>
    ({ key: `embedded:${sid}`, id: `cat-sub-native-${sid}`, sub: { lang: 'spa', title, codec, forced: !!flags.forced, sdh: !!flags.sdh, default: !!flags.default } });
  const natives = pkMock === 'none' ? [] : pkMock === 'one' ? [raw(3, 'Castellano', 'subrip')]
    : [raw(3, 'Español Latino', pgs, { default: true }), raw(4, 'Español Latino SDH', pgs, { sdh: true }), raw(6, 'Castellano', pgs), raw(5, 'Latino Forzados', pgs, { forced: true })];
  // `&what=ep`: episodio de serie (T2·E2) cuyo archivo coincide; `&what=bad`: el archivo es el T2·E10 (aviso en el bloque).
  const what = new URLSearchParams(location.search).get('what');
  const film = { key: 'mock:0', name: 'Dune.Part.Two.2024.2160p.BluRay.REMUX', audio_options: [], release: { title: 'Dune: Parte Dos', year: 2024, season: null, episode: null, quality: ['4K', 'Blu-ray', 'Remux'] },
    origin: { video_id: 'tt15239678', imdb_id: 'tt15239678', title: 'Dune: Parte Dos', year: '2024', season: null, episode: null, file_idx: 0, addons: [] },
    play_file: { name: 'Dune.Part.Two.2024.2160p.BluRay.REMUX.HEVC.DTS-HD.MA.TrueHD.7.1.Atmos-FGT.mkv', season: null, episode: null, episode_token: null, measured: true } };
  const fileEp = what === 'bad' ? 10 : 2;
  const series = { key: 'mock:0', name: 'Severance.S02.1080p.WEB-DL', audio_options: [], release: { title: 'Severance', year: null, season: 2, episode: null, quality: ['1080p', 'WEB-DL'] },
    origin: { video_id: 'tt11280740:2:2', imdb_id: 'tt11280740', title: 'Severance', year: '2022', season: 2, episode: 2, file_idx: 3, addons: [] },
    play_file: { name: `Severance.S02E${String(fileEp).padStart(2, '0')}.1080p.WEB-DL.mkv`, season: 2, episode: fileEp, episode_token: `S02E${String(fileEp).padStart(2, '0')}`, measured: false } };
  const audioMock = new URLSearchParams(location.search).get('audio');
  const opt = (code: string, label: string, aid: number) => ({ code, label, aid, confirmed: true });
  const many = [opt('lat', 'Latino', 2), opt('en', 'Inglés', 1), opt('cast', 'Castellano', 3), opt('fre', 'Francés', 4), opt('dut', 'Neerlandés', 5), opt('ger', 'Alemán', 6)];
  const audio = audioMock === 'many' || audioMock === 'other' ? { audio_options: audioMock === 'many' ? many : many.slice(3), languages: [] } : audioMock ? { audio_options: [{ code: 'lat', label: 'Latino', aid: 1, confirmed: true }], languages: audioMock === 'lat' ? [{ code: 'lat' }] : [{ code: 'lat' }, { code: '?' }] } : {};
  const entry = { ...(what ? series : film), ...audio };
  let host: HTMLElement | null = null;
  let anchor: HTMLElement | null = null;
  if (new URLSearchParams(location.search).get('at') === 'mid') {
    anchor = Object.assign(document.createElement('button'), { id: 'pk-mock-play', type: 'button', textContent: '▶' });
    anchor.style.cssText = 'position:fixed;top:50vh;right:60px;width:46px;height:46px';
    document.body.append(anchor);
  }
  void play('mock:0', anchor, entry as never, audioMock === 'many' ? 'en' : null, (next) => {
    if (host) return host;
    host = document.createElement('div');
    mountSubsStep(host, { hash: '40712b59caaee09d17a4337c7f357bb2a57a48d6', ref: { kind: 'movie', videoId: 'tt0137523' }, playing: true, read: () => ({ reading: 'done', torbox: false, natives }),
      onNoWait: () => {}, onSkip: () => next(true), onUseNative: async () => {}, onUse: async () => {}, onSave: () => {}, onSettings: () => {} });
    return host;
  }, () => true, null, what ? (s, e) => ({ '2:2': 'Goodbye, Mrs. Selvig', '2:10': 'Cold Harbor' } as Record<string, string>)[`${s}:${e}`] ?? null : null);
}, 1500);

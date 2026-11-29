// "Tendencias": arma y guarda la fila de la home (tabla `tendencias` de Neon, web/db/schema.sql) y la lee para /api/tendencias.
// Tendencias de la semana de TMDB (películas y series), piso de votos de IMDb (`TRENDING_MIN_VOTES`), en orden de popularidad.
// Un título entra solo con un release WEB-DL/WEBRip/BluRay/REMUX sin CAM en caché de TorBox. Pocos pedidos:
// - cada título se verifica UNA vez (tabla `tendencias_verif`: los 3–5 mejores hashes + en_cache); no vuelve a los addons;
// - cada refresco revalida los hashes guardados de TODOS en 1 POST /torrents/checkcached (TorBox: cientos por pedido);
// - solo lo nuevo pasa por addons: Torrentio + Comet; Peerflix/TorrentsDB solo si los dos vuelven vacíos (vacío ≠ no hay);
// - tope ~12 títulos, concurrencia 2–3 (~3 s por título); /api/torrents también graba lo que verificó.
// Idioma: lo guardado lleva el título en es (`title`) y en en (`titleEn`); `listTrending` elige según `titlesLang()`.
// TorBox no tiene búsqueda por IMDb id en su API (api.torbox.app/openapi.json; search-api.torbox.app no resuelve, 2026-11-26).
import type { TrendingItemWire, TrendingListWire } from '../../../../packages/ui/src/catalog/trending.ts';
import { TRENDING_MIN_VOTES, TRENDING_STALE_MS } from '../../../../packages/ui/src/catalog/trending.ts';
import { get } from './http.ts';
import { sql } from './track.ts';
import { ratings, imdbOf } from './imdb.ts';
import { tmdb, IMG } from './tmdb/client.ts';
import { titlesLang } from './lang.ts';
import type { Lang } from '../i18n/translate.ts';
import type { TmdbPage, TmdbTitle } from './tmdb/client.ts';
import { namesOf } from './tmdb.ts';
import { ADDONS, parse, merge } from './torrents.ts';
import type { Torrent } from './torrents.ts';
import { tbRoot } from './torbox/client.ts';
import type { TbCached, TbRes } from './torbox/client.ts';

/** Tope de títulos de la fila y de hashes que se guardan por título. */
const MAX_ITEMS = 12;
const MAX_HASHES = 5;
const CONCURRENCY = 3;
const BUDGET_MS = 50_000;
const LOCK_MS = 2 * 60 * 1000;
/** La fila no se recalcula si es de hace menos de esto (otro cliente ya la refrescó). */
const RECENT_MS = 60 * 60 * 1000;
const CHECK_BATCH = 80;
const GOOD_SOURCES = new Set(['WEB-DL', 'WEBRip', 'BluRay', 'REMUX']);
const RES_RANK: Record<string, number> = { '2160p': 5, '1440p': 4, '1080p': 3, '720p': 2, '480p': 1 };
/** Addons que se consultan siempre para lo nuevo, y los que solo si esos dos vuelven vacíos. */
const PRIMARY = ['Torrentio', 'Comet'];

// ---- Lógica pura (con test) ----

type Quality = Pick<Torrent, 'hash' | 'source' | 'cam' | 'res' | 'seeds'>;
/** Los mejores hashes (máx. 5): solo WEB-DL/WEBRip/BluRay/REMUX sin CAM; más resolución y más seeds primero. */
export function bestHashes(list: Quality[], max = MAX_HASHES): string[] {
	const good = list.filter((t) => !t.cam && t.source && GOOD_SOURCES.has(t.source));
	good.sort((a, b) => (RES_RANK[b.res ?? ''] ?? 0) - (RES_RANK[a.res ?? ''] ?? 0) || b.seeds - a.seeds);
	return [...new Set(good.map((t) => t.hash))].slice(0, max);
}

/** Peerflix y TorrentsDB solo si Torrentio y Comet no trajeron nada (vacío ≠ no disponible). */
export const needsBackup = (primaryFound: number): boolean => primaryFound === 0;

/** Parte la lista en lotes de a `size` (sin repetir). */
export function hashBatches(hashes: string[], size = CHECK_BATCH): string[][] {
	const uniq = [...new Set(hashes)];
	const out: string[][] = [];
	for (let i = 0; i < uniq.length; i += size) out.push(uniq.slice(i, i + size));
	return out;
}

/** Lo que /api/torrents ya encontró en caché, como verificación (null si no hay un release bueno: no se guarda nada). */
export function verificationFrom(imdb: string, s: string | null, e: string | null, inCache: Quality[]): Verification | null {
	const hashes = bestHashes(inCache);
	return hashes.length ? { imdb, s: s && e ? Number(s) : 0, e: s && e ? Number(e) : 0, hashes, enCache: true } : null;
}

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>): Promise<void> {
	const queue = [...items];
	await Promise.all(Array.from({ length: n }, async () => { for (let x: T | undefined; (x = queue.shift()) !== undefined; ) await fn(x); }));
}

// ---- Neon ----

let ready: Promise<unknown> | null = null;
function db() {
	const q = sql();
	if (!q) return null;
	ready ??= (async () => {
		await q`CREATE TABLE IF NOT EXISTS tendencias (id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1), datos jsonb NOT NULL DEFAULT '[]', actualizado timestamptz, refrescando_desde timestamptz)`;
		await q`CREATE TABLE IF NOT EXISTS tendencias_verif (imdb text NOT NULL, s integer NOT NULL DEFAULT 0, e integer NOT NULL DEFAULT 0, hashes text[] NOT NULL DEFAULT '{}', en_cache boolean NOT NULL, verificado_en timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (imdb, s, e))`;
	})().catch((e) => ((ready = null), Promise.reject(e)));
	return { q, ready };
}

type Row = { datos: StoredItem[]; actualizado: string | Date | null; refrescando_desde: string | Date | null };
const ms = (d: string | Date | null): number | null => (d ? new Date(d).getTime() : null);

/** Lo que se guarda: el ítem del cable (en es) más el título en inglés. */
type StoredItem = TrendingItemWire & { titleEn?: string };

/** Ítem del cable con el título en el idioma de los títulos; sin versión en inglés, lo guardado. */
export function localized(item: StoredItem, titles: Lang): TrendingItemWire {
	const { titleEn, ...wire } = item;
	return { ...wire, title: titles === 'en' && titleEn ? titleEn : item.title };
}

export async function listTrending(): Promise<TrendingListWire> {
	const d = db();
	const empty: TrendingListWire = { items: [], updatedAt: null, stale: true, refreshing: false };
	if (!d) return empty;
	await d.ready;
	const row = ((await d.q`SELECT datos, actualizado, refrescando_desde FROM tendencias WHERE id = 1`) as Row[])[0];
	const updated = ms(row?.actualizado ?? null);
	const lock = ms(row?.refrescando_desde ?? null);
	return {
		items: (row?.datos ?? []).map((i) => localized(i, titlesLang())),
		updatedAt: updated == null ? null : new Date(updated).toISOString(),
		stale: updated == null || Date.now() - updated > TRENDING_STALE_MS,
		refreshing: lock != null && Date.now() - lock < LOCK_MS
	};
}

type VerifRow = { imdb: string; s: number; e: number; hashes: string[]; en_cache: boolean };
const keyOf = (c: { imdb: string; s: number; e: number }) => `${c.imdb}:${c.s}:${c.e}`;
const toVerification = (r: VerifRow): Verification => ({ imdb: r.imdb, s: r.s, e: r.e, hashes: r.hashes, enCache: r.en_cache });

async function saveVerification(v: Verification): Promise<void> {
	const d = db();
	if (!d) return;
	await d.ready;
	await d.q`INSERT INTO tendencias_verif (imdb, s, e, hashes, en_cache, verificado_en) VALUES (${v.imdb}, ${v.s}, ${v.e}, ${v.hashes}, ${v.enCache}, now())
		ON CONFLICT (imdb, s, e) DO UPDATE SET hashes = EXCLUDED.hashes, en_cache = EXCLUDED.en_cache, verificado_en = now()`;
}

async function savedVerifications(cands: { imdb: string; s: number; e: number }[]): Promise<Verification[]> {
	const d = db();
	if (!d || !cands.length) return [];
	await d.ready;
	const rows = (await d.q`SELECT imdb, s, e, hashes, en_cache FROM tendencias_verif WHERE imdb = ANY(${[...new Set(cands.map((c) => c.imdb))]})`) as VerifRow[];
	const want = new Set(cands.map(keyOf));
	return rows.filter((r) => want.has(keyOf(r))).map(toVerification);
}

// ---- TorBox ----

/** Cuáles de `hashes` tiene TorBox en caché: 1 POST por lote (acepta cientos por pedido). El Blob fija el content-type
 * porque `tbRoot` pisa los headers. */
async function cachedSet(hashes: string[]): Promise<Set<string>> {
	const out = new Set<string>();
	for (const batch of hashBatches(hashes)) {
		const j = (await tbRoot('/v1/api/torrents/checkcached?format=object&list_files=false', {
			method: 'POST',
			body: new Blob([JSON.stringify({ hashes: batch })], { type: 'application/json' })
		})) as TbRes<TbCached[] | Record<string, TbCached> | false>;
		const d = j.data;
		if (Array.isArray(d)) for (const x of d) out.add(String(x.hash).toLowerCase());
		else if (d && typeof d === 'object') for (const [k, x] of Object.entries(d)) out.add(String(x?.hash ?? k).toLowerCase());
	}
	return out;
}

// ---- Verificación ----

type Stream = Parameters<typeof parse>[0];
async function fromAddon([name, base]: string[], type: string, vid: string): Promise<(Torrent | null)[]> {
	try {
		const r = await get(`${base}/stream/${type}/${vid}.json`, { headers: { 'user-agent': 'Mozilla/5.0' } }, 15_000);
		return r.ok ? ((await r.json()) as { streams?: Stream[] }).streams?.map((x) => parse(x, name)) ?? [] : [];
	} catch {
		return [];
	}
}

/** Los torrents de lo nuevo: Torrentio + Comet; Peerflix y TorrentsDB solo si los dos vuelven vacíos. */
async function findTorrents(c: { imdb: string; s: number; e: number }): Promise<Torrent[]> {
	const type = c.s ? 'series' : 'movie';
	const vid = c.s ? `${c.imdb}:${c.s}:${c.e}` : c.imdb;
	const names = c.s ? null : await namesOf(c.imdb).catch(() => null);
	const ask = (wanted: string[]) => Promise.all(ADDONS.filter(([n]) => wanted.includes(n)).map((a) => fromAddon(a, type, vid)));
	let lists = await ask(PRIMARY);
	if (needsBackup(merge(lists, names).size)) lists = [...lists, ...(await ask(ADDONS.map(([n]) => n).filter((n) => !PRIMARY.includes(n))))];
	return [...merge(lists, names).values()];
}

export type Verification = { imdb: string; s: number; e: number; hashes: string[]; enCache: boolean };

/** `until`: hora (ms) tope; pasada, deja de verificar y devuelve lo que llegó. */
export async function verifyNew(candidates: { imdb: string; s: number; e: number }[], until = Infinity): Promise<Verification[]> {
	const found: Verification[] = [];
	await pool(candidates, CONCURRENCY - 1, async (c) => {
		if (Date.now() > until) return;
		const hashes = bestHashes(await findTorrents(c));
		// Vacío o sin un release bueno todavía ≠ no disponible: no se guarda (se vuelve a mirar en el próximo refresco).
		if (hashes.length) found.push({ imdb: c.imdb, s: c.s, e: c.e, hashes, enCache: false });
	});
	if (!found.length) return [];
	const inCache = await cachedSet(found.flatMap((v) => v.hashes)).catch(() => new Set<string>());
	const out = found.map((v) => ({ ...v, enCache: v.hashes.some((h) => inCache.has(h)) }));
	await Promise.all(out.map((v) => saveVerification(v).catch(() => {})));
	return out;
}

/** Junta los hashes de todos, 1 POST a checkcached (en lotes si hace falta) y actualiza `en_cache` (también en la base). */
export async function revalidate(rows: Verification[]): Promise<Verification[]> {
	if (!rows.length) return rows;
	const inCache = await cachedSet(rows.flatMap((r) => r.hashes));
	const out = rows.map((r) => ({ ...r, enCache: r.hashes.some((h) => inCache.has(h)) }));
	await Promise.all(out.filter((r, i) => r.enCache !== rows[i].enCache).map((r) => saveVerification(r).catch(() => {})));
	return out;
}

export async function recordVerification(v: Verification): Promise<void> {
	try {
		await saveVerification(v);
	} catch {
		// Nunca rompe /api/torrents.
	}
}

// ---- Armado de la fila ----

/** Un título con lo necesario para armar su ítem; `s`/`e` = lo que se verifica (películas 0/0, series 1×1). */
type Cand = { imdb: string; s: number; e: number; item: StoredItem; pop: number };

/** Detalle en es (con `external_ids`) + título en en (pedido liviano, sin append): 1 request extra por título. */
async function detailBoth(path: string): Promise<{ d: TmdbTitle; titleEn: string | null }> {
	const [d, titleEn] = await Promise.all([
		tmdb(path, { append_to_response: 'external_ids' }, 'es') as Promise<TmdbTitle>,
		(tmdb(path, {}, 'en') as Promise<TmdbTitle>).then((x) => String(x.title ?? x.name ?? '') || null).catch(() => null)
	]);
	return { d, titleEn };
}

const imdbIdOf = (r: TmdbTitle): string | null => {
	const tt = r.imdb_id ?? r.external_ids?.imdb_id ?? '';
	return /^tt\d+$/.test(tt) ? tt : null;
};

async function trendingCands(table: Map<number, number> | null): Promise<Cand[]> {
	const [movies, shows] = await Promise.all([tmdb('/trending/movie/week') as Promise<TmdbPage>, tmdb('/trending/tv/week') as Promise<TmdbPage>]);
	const picked = [...movies.results.slice(0, 8).map((r) => ['movie', r] as const), ...shows.results.slice(0, 8).map((r) => ['tv', r] as const)];
	const out: Cand[] = [];
	await pool(picked, CONCURRENCY, async ([kind, r]) => {
		try {
			const { d, titleEn } = await detailBoth(`/${kind}/${r.id}`);
			const imdb = imdbIdOf(d);
			if (!imdb) return;
			const real = table ? imdbOf(imdb, table) : null;
			if ((real?.votes ?? 0) < TRENDING_MIN_VOTES) return;
			const item: StoredItem = {
				kind, imdb, tmdb: d.id, title: String(d.title ?? d.name ?? ''),
				year: Number(String(d.release_date ?? d.first_air_date ?? '').slice(0, 4)) || null,
				poster: d.poster_path ? `${IMG}w342${d.poster_path}` : null,
				imdbRating: real?.rating ?? null, imdbVotes: real?.votes ?? null,
				...(titleEn ? { titleEn } : {})
			};
			out.push({ imdb, s: kind === 'tv' ? 1 : 0, e: kind === 'tv' ? 1 : 0, item, pop: r.popularity ?? 0 });
		} catch {
			// Un título que falla no frena a los demás.
		}
	});
	return out.sort((a, b) => b.pop - a.pop);
}

export async function refreshTrending(): Promise<void> {
	const d = db();
	if (!d) return;
	await d.ready;
	// Traba: otro refresco de hace menos de 2 min → no hace nada.
	const got = (await d.q`INSERT INTO tendencias (id, refrescando_desde) VALUES (1, now())
		ON CONFLICT (id) DO UPDATE SET refrescando_desde = now()
		WHERE tendencias.refrescando_desde IS NULL OR tendencias.refrescando_desde < now() - make_interval(secs => ${LOCK_MS / 1000})
		RETURNING actualizado`) as { actualizado: string | Date | null }[];
	if (!got.length) return;
	const until = Date.now() + BUDGET_MS;
	try {
		const updated = ms(got[0].actualizado);
		if (updated != null && Date.now() - updated < RECENT_MS) return;
		const table = await ratings().catch(() => null);
		const cands = await trendingCands(table);
		// Lo ya verificado no vuelve a los addons: solo lo nuevo; después 1 revalidación de todos los hashes.
		const saved = await savedVerifications(cands);
		const have = new Set(saved.map(keyOf));
		const todo = [...new Map(cands.filter((c) => !have.has(keyOf(c))).map((c) => [keyOf(c), c])).values()];
		const fresh = await verifyNew(todo, until);
		const checked = new Map((await revalidate(saved).catch(() => saved)).map((v) => [keyOf(v), v]));
		for (const v of fresh) checked.set(keyOf(v), v);
		const items = cands.filter((c) => checked.get(keyOf(c))?.enCache).slice(0, MAX_ITEMS).map((c) => c.item);
		await d.q`UPDATE tendencias SET datos = ${JSON.stringify(items)}::jsonb, actualizado = now() WHERE id = 1`;
	} finally {
		await d.q`UPDATE tendencias SET refrescando_desde = NULL WHERE id = 1`.catch(() => {});
	}
}

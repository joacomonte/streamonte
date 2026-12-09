// `Api` falsa completa (la comparte todo): tests de flujo (options/magnet/subs, desktop y web), el test del store del catálogo
// (`ui/src/catalog-store.test.ts`) y el playground de la web (`web/src/routes/dev/`, navegador: no importar `node:` acá).
// Cada dominio tiene su guion (lo que devuelve) y una lista de fallos inyectables: `fail: { 'subs.find': 'caído' }` hace que esa
// llamada rechace con ese mensaje. `calls` anota cada llamada; las del catálogo van aparte, con argumentos, en `catalogCalls`.
// Sin `script.catalog`, `catalog.browse/search` tiran "no usado"; con él responden con lo ya armado (no lee archivos).
import type { Api } from '../src/api.ts';
import type { ApiEvent, BrowseFilters, CatalogItem, CatalogPage, Kind, MagnetView, OptionLink, OptionsUpdate, PersonRole, PremiumQuota, SubtitleOption } from '../src/types.ts';
import { link, magnetStatus, quota } from './fixtures/options.ts';

export type FakeCatalogScript = {
	/** Lo que devuelve `browse` en la página 1 (las siguientes repiten sus ítems con `hasMore: false`, salvo que haya `browse`). */
	top: CatalogPage;
	/** Lo que devuelve `search` y (los primeros 3) `personTitles`. */
	found: CatalogItem[];
	/** Reemplaza a `browse` (para paginar a mano); igual se anota en `catalogCalls`. */
	browse?: (f: BrowseFilters, page: number) => Promise<CatalogPage>;
};

export type FakeCatalogCalls = { browse: [BrowseFilters, number][]; search: [string, number][]; person: [number, PersonRole][] };

export type FakeScript = {
	/** Guion del catálogo; sin él, `browse`/`search` tiran y el resto devuelve vacío. */
	catalog?: FakeCatalogScript;
	updates?: OptionsUpdate[];
	link?: OptionLink;
	subs?: SubtitleOption[];
	premiumSubs?: SubtitleOption[];
	quota?: PremiumQuota;
	/** Cada `magnet.status` devuelve el siguiente; el último se repite. */
	magnet?: MagnetView[];
	/** Llamada ('options.load', 'options.link', 'subs.find', 'subs.get', 'premium.quota', 'premium.search', 'magnet.status', 'magnet.download') → mensaje de error. */
	fail?: Record<string, string>;
};

export function fakeApi(script: FakeScript = {}): { api: Api; calls: string[]; catalogCalls: FakeCatalogCalls; emit: (e: ApiEvent) => void } {
	const calls: string[] = [];
	const catalogCalls: FakeCatalogCalls = { browse: [], search: [], person: [] };
	const cat = script.catalog;
	let emit: (e: ApiEvent) => void = () => {};
	let magnetIdx = 0;
	const hit = async (name: string, detail = ''): Promise<void> => {
		calls.push(detail ? `${name}:${detail}` : name);
		await Promise.resolve();
		const msg = script.fail?.[name];
		if (msg) throw new Error(msg);
	};
	const unused = async (): Promise<never> => {
		throw new Error('no usado en los tests de flujo');
	};
	const api: Api = {
		capabilities: { speedTests: false, premiumSubs: true, library: false, localPlayer: false },
		catalog: {
			browse: cat ? (f, page) => (catalogCalls.browse.push([f, page]), cat.browse ? cat.browse(f, page) : Promise.resolve(page === 1 ? cat.top : { items: cat.top.items, hasMore: false })) : unused,
			search: cat ? (q, page) => (catalogCalls.search.push([q, page]), Promise.resolve({ items: cat.found, hasMore: false })) : unused,
			people: async () => [],
			personTitles: async (id: number, role: PersonRole) => (catalogCalls.person.push([id, role]), cat ? cat.found.slice(0, 3) : []),
			examples: async (_kind: Kind, ids: string[]) => (cat ? Object.fromEntries(ids.map((id) => [id, [{ title: 'Ej', poster: null }]])) : {}),
			poster: async () => null,
			readableImage: async (url) => url
		},
		title: { details: unused, similar: async () => [], episodes: async () => [], seasonRatings: unused, episodeRatings: async () => [], awards: unused },
		options: {
			async *load() {
				await hit('options.load');
				yield* script.updates ?? [];
			},
			link: async (_ref, option) => (await hit('options.link', option.hash), script.link ?? link()),
			tracks: async () => ({ subs: 0, audios: [] })
		},
		subs: {
			find: async (_r, _o, opts) => (await hit('subs.find', opts?.file?.hash ?? ''), script.subs ?? []),
			get: async (_r, _o, sub) => (await hit('subs.get', sub.id), { url: `/sub/${sub.id}` })
		},
		premium: {
			quota: async () => (await hit('premium.quota'), script.quota ?? quota()),
			search: async () => (await hit('premium.search'), script.premiumSubs ?? [])
		},
		magnet: {
			status: async (_h, _n, who) => {
				await hit('magnet.status', String(who));
				const views = script.magnet ?? [{ status: magnetStatus(), ident: null }];
				return views[Math.min(magnetIdx++, views.length - 1)];
			},
			download: async () => (await hit('magnet.download'), magnetStatus({ state: 'downloading', progress: 0.1 }))
		},
		recent: { list: async () => [], mark: async () => {}, restore: async () => {}, dismiss: async () => {}, history: async () => [], rate: async () => {} },
		trending: { list: async () => ({ items: [], updatedAt: null, stale: false, refreshing: false }), refresh: async () => {} },
		nick: {
			ask: async (nick) => ({ nick, mode: 'nuevo', order: [], wait: 0 }),
			enter: async () => ({ ok: true }),
			logout: async () => {},
			status: async () => ({ codeSet: true, nick: null }),
			animals: async () => null
		},
		events: { subscribe: (h) => ((emit = h), () => {}) }
	};
	return { api, calls, catalogCalls, emit: (e) => emit(e) };
}

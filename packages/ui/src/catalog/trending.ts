// "Tendencias", contrato de datos (web y desktop): la sección de la home a continuación de "Vistos recientemente", en la misma fila (`TrendingRow.svelte`).
// La web la arma en el servidor (web/src/lib/server/tendencias.ts) y la guarda en Neon; el desktop la pide a la web
// (crates/core/src/web.rs). Solo entra un título con un release WEB-DL/WEBRip/BluRay/REMUX sin CAM en caché de TorBox:
// la calidad filtra en el servidor y no se muestra.
import { nf } from '../format.ts';
import type { CatalogItem, Kind } from '../types.ts';

/** Pasado esto, la lista está vieja: el cliente pide `refresh()` en segundo plano (una vez por sesión). */
export const TRENDING_STALE_MS = 6 * 60 * 60 * 1000;
/** Piso de votos de IMDb (dataset oficial) para entrar en Tendencias. */
export const TRENDING_MIN_VOTES = 1000;

/** Lo que pasa una sola vez por sesión de la app: el pedido de refresco. */
export const trendingSession = { refreshed: false };

/** Un título. `imdb` es el id común; `id`, el que usa cada app para abrirlo (web: TMDB; desktop: tt). */
export type TrendingItem = {
	kind: Kind;
	imdb: string;
	id: string;
	title: string;
	year: number | null;
	poster: string | null;
	imdbRating: number | null;
	imdbVotes: number | null;
};

/** Lo que devuelve `Api.trending.list()`. */
export type TrendingList = {
	/** En orden de la semana. Vacía: la fila no sale. */
	items: TrendingItem[];
	/** ISO del último refresco; null si nunca se armó. */
	updatedAt: string | null;
	/** Más vieja que `TRENDING_STALE_MS` (o nunca armada): la UI pide `refresh()`. */
	stale: boolean;
	/** Hay un refresco corriendo (la UI no lo muestra; el contenido queda). */
	refreshing: boolean;
};

/** Forma en el cable (`GET /api/tendencias`, la misma que reenvía el desktop): `tmdb` en vez de `id`. */
export type TrendingItemWire = Omit<TrendingItem, 'id'> & { tmdb: number | null };
export type TrendingListWire = Omit<TrendingList, 'items'> & { items: TrendingItemWire[] };

/** Cable → modelo, con el `id` de cada app; descarta los que no tienen id (la web, sin `tmdb`). */
export function trendingFromWire(w: TrendingListWire, idOf: (i: TrendingItemWire) => string | null): TrendingList {
	const items = w.items.flatMap((i) => {
		const id = idOf(i);
		if (id == null) return [];
		const { tmdb: _tmdb, ...item } = i;
		return [{ ...item, id }];
	});
	return { ...w, items };
}

/** Votos de IMDb compactos: "850", "73k", "2,4M". */
export function compactVotes(n: number): string {
	if (n >= 1e6) return `${nf(Math.round(n / 1e5) / 10)}M`;
	if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
	return String(n);
}

/** Puntaje como en la grilla ("8.4"); null si no hay. */
export const ratingText = (i: TrendingItem): string | null => (i.imdbRating == null ? null : i.imdbRating.toFixed(1));

/** Para abrir la ficha por el mismo camino que una tarjeta del catálogo. */
export const toCatalogItem = (i: TrendingItem): CatalogItem => ({
	id: i.id,
	kind: i.kind,
	title: i.title,
	year: i.year == null ? null : String(i.year),
	poster: i.poster,
	rating: ratingText(i),
	released: null,
	documentary: false
});

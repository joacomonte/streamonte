// Búsquedas recientes del buscador: reglas puras (sin DOM ni Svelte). El estado y el guardado están en `store.ts`; la vista, en
// `SearchHistory.svelte`. Quedan en el dispositivo: no se mandan a ningún servidor.

/** Clave de localStorage de las dos apps. Sin versión: `parseHistory` ya descarta lo que no entiende. */
export const HISTORY_KEY = 'streamonte.search.history';
const MAX = 8;

const clean = (q: string): string => q.trim().replace(/\s+/g, ' ');
const same = (a: string, b: string): boolean => clean(a).toLocaleLowerCase() === clean(b).toLocaleLowerCase();

/** Sin esa búsqueda (ignora mayúsculas y espacios de más). */
export const without = (list: string[], q: string): string[] => list.filter((x) => !same(x, q));
/** Con esa búsqueda primera; si ya estaba, sube. */
export const withQuery = (list: string[], q: string): string[] => (clean(q) ? [clean(q), ...without(list, q)].slice(0, MAX) : list);

/** Lo guardado (borde externo): lo que no sea una lista de textos se descarta. */
export function parseHistory(raw: string | null): string[] {
	let v: unknown;
	try {
		v = JSON.parse(raw ?? '[]');
	} catch {
		return [];
	}
	if (!Array.isArray(v)) return [];
	return v.filter((x): x is string => typeof x === 'string').reduceRight<string[]>((list, q) => withQuery(list, q), []);
}

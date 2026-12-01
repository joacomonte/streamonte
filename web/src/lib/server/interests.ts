// Búsqueda por subgéneros de IMDb ("interests", ids `in…`) con su API GraphQL pública (la de su sitio): el catálogo con un
// género elegido y los ejemplos de las tarjetas de géneros. Uso personal (la app es privada). La misma consulta vive en el
// desktop: streamonte/crates/core/src/catalog/interests.rs.
import { Fail, get } from './http.ts';
import { capped } from './tmdb.ts';

const GQL = 'https://caching.graphql.imdb.com/';
/** Sin este header IMDb responde 403. */
const HEADERS = { 'content-type': 'application/json', 'x-imdb-client-name': 'imdb-web-next' };
/** Lo más que se pide de una búsqueda: alcanza para el scroll (de a 20) sin cursores. */
const MAX = 250;
const LIST_TTL = 30 * 60 * 1000;
const MAX_LISTS = 40;
const TYPES = { movie: ['movie'], tv: ['tvSeries', 'tvMiniSeries'] } as const;

type Kind = 'movie' | 'tv';
type Node = { title: { id: string; ratingsSummary?: { aggregateRating?: number | null } | null; titleText?: { text: string } | null; primaryImage?: { url: string } | null } };
type Search = { data?: Record<string, { edges: { node: Node }[] } | null>; errors?: { message: string }[] };

async function query(q: string): Promise<Search> {
	const r = await get(GQL, { method: 'POST', headers: HEADERS, body: JSON.stringify({ query: q }) });
	if (!r.ok) throw new Fail(502, 'IMDb respondió {s}.', { s: r.status });
	const j = (await r.json()) as Search;
	if (!j.data && j.errors?.length) throw new Fail(502, 'IMDb respondió {s}.', { s: j.errors[0].message });
	return j;
}

const ids = (list: string[]) => JSON.stringify(list);
/** Póster de IMDb achicado (el original pesa varios MB). */
export const smallPoster = (url: string | undefined | null, w = 342): string | null => (url ? url.replace(/\._V1_.*\.jpg$/, `._V1_QL75_UX${w}_.jpg`) : null);

export type InterestFilters = { kind: Kind; sort: string; from: string; to: string; votes: number; lang: string; interests: string[] };
export type Hit = { tt: string; rating: string | null };

/** Terror: "Todos" y sus subgéneros (`packages/ui/src/catalog/subgenres.ts`). Con solo estos elegidos no entran las comedias. */
const HORROR = ['in0000112', 'in0000114', 'in0000117', 'in0000109', 'in0000110', 'in0000115', 'in0000113', 'in0000122', 'in0000111', 'in0000119', 'in0000121'];

/** Constraints de la búsqueda: subgéneros (alcanza con uno), tipo, fechas, votos e idioma original. */
export function constraints(f: InterestFilters): string {
	const c = [
		`interestConstraint: { anyInterestIds: ${ids(f.interests)} }`,
		`titleTypeConstraint: { anyTitleTypeIds: ${ids([...TYPES[f.kind]])} }`
	];
	if (f.from || f.to) c.push(`releaseDateConstraint: { releaseDateRange: { ${f.from ? `start: "${f.from}"` : ''} ${f.to ? `end: "${f.to}"` : ''} } }`);
	if (f.interests.length && f.interests.every((i) => HORROR.includes(i))) c.push(`genreConstraint: { excludeGenreIds: ["Comedy"] }`);
	if (f.votes) c.push(`userRatingsConstraint: { ratingsCountRange: { min: ${Math.trunc(f.votes)} } }`);
	const langs = f.lang.split(',').filter((l) => /^[a-z]{2}$/.test(l));
	if (langs.length) c.push(`languageConstraint: { anyPrimaryLanguages: ${ids(langs)} }`);
	return c.join(', ');
}

const lists = new Map<string, { at: number; list: Promise<Hit[]> }>();
/** Toda la lista (hasta 250) ya ordenada: por puntaje de IMDb o por popularidad. Queda en memoria un rato. */
export function interestList(f: InterestFilters): Promise<Hit[]> {
	const key = JSON.stringify(f);
	let hit = lists.get(key);
	if (!hit || hit.at < Date.now() - LIST_TTL) {
		const sort = f.sort === 'popular' ? 'sortBy: POPULARITY, sortOrder: ASC' : 'sortBy: USER_RATING, sortOrder: DESC';
		const q = `{ s: advancedTitleSearch(first: ${MAX}, constraints: { ${constraints(f)} }, sort: { ${sort} }) { edges { node { title { id ratingsSummary { aggregateRating } } } } } }`;
		const list = query(q).then((j) => (j.data?.s?.edges ?? []).map(({ node }) => {
			const r = node.title.ratingsSummary?.aggregateRating;
			return { tt: node.title.id, rating: r ? r.toFixed(1) : null };
		}));
		hit = { at: Date.now(), list };
		capped(lists, key, hit, MAX_LISTS);
		list.catch(() => lists.delete(key));
	}
	return hit.list;
}

export type Example = { title: string; poster: string | null };
/** Ejemplos populares de cada interest, en un solo pedido (un alias por id). Títulos como los da IMDb. */
export async function examples(kind: Kind, list: string[]): Promise<Record<string, Example[]>> {
	const votes = kind === 'tv' ? 20_000 : 50_000;
	const parts = list.map((id, i) =>
		`a${i}: advancedTitleSearch(first: 8, constraints: { interestConstraint: { allInterestIds: ["${id}"] }, titleTypeConstraint: { anyTitleTypeIds: ${ids([...TYPES[kind]])} }, userRatingsConstraint: { ratingsCountRange: { min: ${votes} } } }, sort: { sortBy: POPULARITY, sortOrder: ASC }) { edges { node { title { id titleText { text } primaryImage { url } } } } }`
	);
	const j = await query(`{ ${parts.join(' ')} }`);
	return Object.fromEntries(list.map((id, i) => [id, (j.data?.[`a${i}`]?.edges ?? []).map(({ node }) => ({ title: node.title.titleText?.text ?? '', poster: smallPoster(node.title.primaryImage?.url, 220) }))]));
}

// "Similares" de la ficha (2026-12-01): los que comparten los subgéneros que muestra la ficha (hasta 3), no historia. La
// misma regla en el desktop: crates/core/src/catalog/interests.rs `similar` / `rank_similar`.
export const SIMILAR_INTERESTS = 3;
export const SIMILAR_MAX = 12;
/** Votos mínimos: el orden es por popularidad del momento, que sube estrenos con pocos votos (rarezas). La mitad de lo
 * de los ejemplos de géneros (50k/20k): entran clásicos chicos y de culto, no lo que casi nadie vio. */
const similarVotes = (kind: Kind) => (kind === 'tv' ? 10_000 : 25_000);
const SIMILAR_TTL = 7 * 24 * 3600 * 1000;
const MAX_SIMILAR = 300;

/** Un resultado de una búsqueda: id y puesto de popularidad en IMDb (menor = más popular). */
export type Ranked = { id: string; rank: number | null };

/** Une las búsquedas (una por subgénero), saca el propio título y ordena: más subgéneros compartidos primero y, entre los
 * que comparten los mismos, el más popular (sin puesto, al final; empate, el orden en que aparecieron). Golden:
 * `/packages/golden/similar_subgenres.json`. */
export function rankSimilar(lists: Ranked[][], exclude: string, max: number): { id: string; shared: number }[] {
	const found = new Map<string, { id: string; shared: number; rank: number | null }>();
	for (const list of lists) {
		const seen = new Set<string>();
		for (const r of list) {
			if (r.id === exclude || seen.has(r.id)) continue;
			seen.add(r.id);
			const x = found.get(r.id);
			if (!x) found.set(r.id, { id: r.id, shared: 1, rank: r.rank });
			else {
				x.shared++;
				x.rank = x.rank != null && r.rank != null ? Math.min(x.rank, r.rank) : (x.rank ?? r.rank);
			}
		}
	}
	const last = Number.MAX_SAFE_INTEGER;
	return [...found.values()]
		.sort((a, b) => b.shared - a.shared || (a.rank ?? last) - (b.rank ?? last))
		.slice(0, max)
		.map(({ id, shared }) => ({ id, shared }));
}

type RankedNode = { title: { id: string; ratingsSummary?: { aggregateRating?: number | null } | null; meterRanking?: { currentRank?: number | null } | null } };
const similars = new Map<string, { at: number; list: Promise<Hit[]> }>();
/** Una búsqueda por subgénero (la de Explorar, por popularidad, de 1900 a hoy, mismo tipo), todas en un solo pedido (un
 * alias por id), unidas con `rankSimilar`. Queda en memoria una semana. */
export function similarHits(kind: Kind, interests: string[], exclude: string): Promise<Hit[]> {
	const list = [...new Set(interests.filter((x) => /^in\d{7}$/.test(x)))].slice(0, SIMILAR_INTERESTS);
	if (!list.length) return Promise.resolve([]);
	const key = `${kind}:${exclude}:${list.join('+')}`;
	let hit = similars.get(key);
	if (!hit || hit.at < Date.now() - SIMILAR_TTL) {
		const to = new Date().toISOString().slice(0, 10);
		const parts = list.map((id, i) => {
			const c = constraints({ kind, sort: 'popular', from: '1900-01-01', to, votes: similarVotes(kind), lang: '', interests: [id] });
			return `a${i}: advancedTitleSearch(first: ${MAX}, constraints: { ${c} }, sort: { sortBy: POPULARITY, sortOrder: ASC }) { edges { node { title { id ratingsSummary { aggregateRating } meterRanking { currentRank } } } } }`;
		});
		const p = query(`{ ${parts.join(' ')} }`).then((j) => {
			const rating = new Map<string, string | null>();
			const lists = list.map((_, i) => ((j.data?.[`a${i}`]?.edges ?? []) as unknown as { node: RankedNode }[]).map(({ node: { title } }) => {
				const r = title.ratingsSummary?.aggregateRating;
				rating.set(title.id, r ? r.toFixed(1) : null);
				return { id: title.id, rank: title.meterRanking?.currentRank ?? null };
			}));
			return rankSimilar(lists, exclude, SIMILAR_MAX).map(({ id }) => ({ tt: id, rating: rating.get(id) ?? null }));
		});
		hit = { at: Date.now(), list: p };
		capped(similars, key, hit, MAX_SIMILAR);
		p.catch(() => similars.delete(key));
	}
	return hit.list;
}

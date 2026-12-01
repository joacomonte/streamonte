import { imdbPage } from '#lib/server/tmdb.ts';
import { similarHits } from '#lib/server/interests.ts';
import { Fail, route } from '#lib/server/http.ts';

/** "Similares" de la ficha: los que comparten los subgéneros de IMDb que muestra (`ids=in…,in…`, hasta 3), como tarjetas
 * de TMDB (id de TMDB para abrirlas). Sin subgéneros, vacío. */
export const GET = route(async ({ params, url }) => {
	if (!/^tt\d+$/.test(params.imdb)) throw new Fail(400, 'IMDb id inválido.');
	const kind = params.kind === 'tv' ? 'tv' : 'movie';
	const ids = (url.searchParams.get('ids') ?? '').split(',');
	return imdbPage(kind, await similarHits(kind, ids, params.imdb), 1);
}, { cdn: 7 * 86400, perLang: true });

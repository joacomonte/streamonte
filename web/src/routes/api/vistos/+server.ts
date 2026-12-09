import { Fail, route } from '#lib/server/http.ts';
import { dismiss, history, list, mark, parseScore, parseSeen, rate, setTmdb, type Rated, type Seen } from '#lib/server/vistos.ts';
import { tmdbOf } from '#lib/server/tmdb.ts';
import { verifiedNick } from '#lib/server/apodo-session.ts';

// "Vistos recientemente" del apodo verificado (cookie firmada `apodo`, la pone /api/nick al crear o acertar el código).
// Sin apodo verificado: lista vacía y no guarda nada.
// GET: la fila; `?historial=1`: el Historial (películas "La vi", con `score`). POST `{ action: 'mark' | 'restore', item }`,
// `{ action: 'visto' | 'olvidar', kind, imdb }` o `{ action: 'puntuar', imdb, score }` (película; score 1–5 o null).
// Los que marcó el desktop vienen sin `tmdb`: se resuelve desde el IMDb id (y se guarda); si TMDB no lo conoce, no salen.
export const GET = route(async ({ cookies, url }) => {
	const apodo = await verifiedNick((n) => cookies.get(n));
	const seen: (Seen | Rated)[] = url.searchParams.has('historial') ? await history(apodo) : await list(apodo);
	const found = await Promise.all(seen.map(async (s): Promise<Seen | Rated | null> => {
		if (s.tmdb) return s;
		const tmdb = await tmdbOf(s.imdb, s.kind).catch(() => null);
		if (!tmdb) return null;
		void setTmdb(apodo, s.kind, s.imdb, tmdb).catch(() => {});
		return { ...s, tmdb };
	}));
	return found.filter((s): s is Seen | Rated => s !== null);
});

export const POST = route(async ({ request, cookies }) => {
	const apodo = await verifiedNick((n) => cookies.get(n));
	const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
	const action = body?.action;
	if (action === 'mark' || action === 'restore') await mark(apodo, parseSeen(body?.item), action === 'restore');
	else if (action === 'puntuar') await rate(apodo, String(body?.imdb ?? ''), parseScore(body?.score));
	else if (action === 'visto' || action === 'olvidar') await dismiss(apodo, body?.kind === 'tv' ? 'tv' : 'movie', String(body?.imdb ?? ''), action);
	else throw new Fail(400, 'Acción inválida.');
	return { ok: true };
});

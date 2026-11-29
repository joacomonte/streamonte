import { route } from '#lib/server/http.ts';
import { listTrending, refreshTrending } from '#lib/server/tendencias.ts';

// "Tendencias" (packages/ui/src/catalog/trending.ts). GET: lo guardado (TrendingListWire). POST: recalcula y contesta al
// terminar (Vercel corta el trabajo que sigue después de responder); el cliente no lo espera: es el pedido aparte "en segundo plano".
export const GET = route(async () => listTrending());

export const POST = route(async () => {
	await refreshTrending();
	return { ok: true };
});

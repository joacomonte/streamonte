// Catálogo falso para los frames de `/dev/*` (sin red): `fakeApi` + 3 títulos y ejemplos de géneros con pósters reales
// de TMDB, así el collage del botón de géneros y las tarjetas de la hoja se ven como en producción.
import { setApi } from '$ui/context.ts';
import { createCatalogStore, type CatalogStore } from '$ui/catalog/catalog.svelte.ts';
import { categories } from '$ui/catalog/subgenres.ts';
import { fakeApi } from '../../../../packages/ui/test/fake-api.ts';
import type { CatalogItem, InterestExample } from '$ui/types.ts';

const item = (id: string, title: string, year: string, rating: string): CatalogItem => ({ id, kind: 'movie', title, year, poster: null, rating, released: null, documentary: false });
const items = [item('1', 'El club de la pelea', '1999', '8.8'), item('2', 'El origen', '2010', '8.8'), item('3', 'Interestelar', '2014', '8.7')];
const { api } = fakeApi({ catalog: { top: { items, hasMore: false }, found: items } });

// Pósters reales de TMDB (verificados uno por uno): título → ruta.
const P: Record<string, string> = {
	'El club de la pelea': 'pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK', 'El origen': '9gk7adHYeDvHkCSEqAvQNLV5Uge', Interestelar: 'gEU2QniE6E77NI6lCU6MxlNBvIx',
	'Batman: El caballero de la noche': 'qJ2tW6WMUDux911r6m7haRef0WH', 'Tiempos violentos': 'd5iIlFn5s0ImszYzBPb8JPIfbXD', Matrix: 'f89U3ADr1oiB1s9GkdPOEpXUk5H',
	'El padrino': '3bhkrj58Vtu7enYsRolD1fZdja1', 'Sueños de libertad': 'q6y0Go1tsGEsmtFryDOJo3dEmqu', '12 hombres en pugna': 'ow3wq89wM8qd5X7hWKxiRfsFf9C',
	'Avengers: Endgame': 'or06FN3Dka5tukK1e9sl16pB3iy', Guasón: 'udDclJoHjfjb8Ekgsd4FDteOkCU', Parásitos: '7IiTTgloJzvGI1TAYymCfbfl3vT',
	'El viaje de Chihiro': '39wmItIWsg5sZMyRUHLkWBcuVCM', 'Forrest Gump': 'arw2vcBveWOVZr6pxd9XTd1TdQa', Titanic: '9xjZS2rlVxm8SFx8kPC3aIGCOYQ',
	'El rey león': 'sKCr78MXSLixwmZ8DyJLrpMsd15', 'Toy Story': 'uXDfjJbdP4ijW5hWSBrPrlKpxab', 'Jurassic Park': 'oU7Oq2kFAAlGqbU4VoAE36g4hoI',
	Huye: 'tFXcEccSQMf3lfhfXKSU9iRBpa3', 'El resplandor': 'xazWoLealQwEgqZ89MLZklLZD3k', Alien: 'vfrQk5IPloGg1v9Rzbh2Eg3VGyM',
	'Mad Max: Furia en el camino': 'hA2ple9q4qnwxp3hKVNhroipsir', 'Diario de una pasión': 'rNzQyW4f8B8cQeg7Dgj3n6eT5k9', 'La La Land': 'uDO8zWDhfWwoFdKS4fzkUJt0Rf0',
	Whiplash: '7fn624j5lj3xTme2SgiLCeuedmO', Gladiador: 'ty8TGRuvJLPUmAR1H1nRIsgwvim', Up: 'vpbaStTMt8qqXaEgnOR2EE4DNJk', Coco: 'gGEsBPAijhVUFoiNpgZXqRVWJt2',
	'El bueno, el malo y el feo': 'bX2xnavhMYjWDoZp1VM6VnU1xwe', 'Django sin cadenas': '7oWY8VDWW7thTzWh3OKYRkWUlD5', Rocky: 'cqxg1CihGR5ge0i1wYXr4Rdeppu',
	'Pecados capitales': '6yoghtyTpznpBik8EngEmJskVUO', 'El silencio de los inocentes': 'uS9m8OBk1A8eM9I042bx8XXpqAq', 'Entre navajas y secretos': 'pThyQovXQrw2m0s9x82twj48Jq4',
	Duna: 'd5NXSklXo0qyIYkgV94XAgMIckC', 'Harry Potter y la piedra filosofal': 'wuMc08IPKEatf9rnMNXvIDxqP4W', 'El señor de los anillos': '6oom5QYQ2yQTMJIbnvbkBL9cHo6',
	'Orgullo y prejuicio': 'o8UhmEbWPHmTUxP0lMuCoqNkbB3', 'Paddington 2': '1OJ9vkD5xPt3skC6KguyXAgagRZ', 'El legado del diablo': 'p9fmuz2Oj3HtEJEqbIwkFGUhVXD',
	'Bohemian Rhapsody': 'lHu1wtNaczFPGFDTrjCSzeLPTKN', 'Fuego contra fuego': 'umSVjVdbVwtx5ryCA2QXL44Durm', 'Volver al futuro': 'fNOH9f1aA7XRTzl1sAOx9iF553Q',
	'Star Wars': '6FfCtAuVAW8XJjZ7eWeLibRLWTw', 'Buenos muchachos': 'aKuFiU82s5ISJpGZp7YkIr3kCUd', Psicosis: 'yz4QVqPx3h1hD1DfqqQkCq3rmxW',
	'Indiana Jones y los cazadores del arca perdida': 'ceG9VzoRAVGwivFU403Wc3AHRys', Shrek: 'iB64vpL3dIObOtMZgX3RqdVdQDc', 'El gran hotel Budapest': 'eWdyYQreja6JGCzqHWXpWHDrrPo',
	Supercool: 'ek8e8txUyUwd2BNqj6lFEerJfbq', '¿Qué pasó ayer?': 'uluhlXubGu1VxU63X9VHCLWDAYP', Zodíaco: '6YmeO4pB7XTh8P8F960O1uA14JO', Perdida: 'ts996lKsxvjkO2yiYG0ht4qAicO',
	'La sospecha': 'uhviyknTT5cEQXbn6vWIqfM4vGm', 'Free Solo': 'v4QfYZMACODlWul9doN9RxE99ag', 'Blade Runner 2049': 'gajva2L0rPYkEWjzgFlBXCAVBE5',
	'Eterno resplandor de una mente sin recuerdos': '5MwkWH9tYHv3mV9OdYTMR5qreIz', 'Los imperdonables': '54roTwbX9fltg85zjsmrooXAs12', 'Contra lo imposible': 'dR1Ju50iudrOh3YgfwkAU1g2HZe',
	'Toro salvaje': '1WV7WlTS8LI1L5NkCgjWT9GSW3O', 'John Candy: me agrado': 'iPI2UwNjX2j1H781wW5vX5Iz25', 'F1 la película': 'yKIG63pXN89EfbTA7yKpwxAU1rf',
	Hamilton: 'h1B7tW0t399VDjAcWJh8m87469b', Pecadores: 'jIVa5m9s7bKYdI0KH8wFw1qLxHl', 'Cómo entrenar a tu dragón': '9Zr7ZyiMpgMhhxJQi1tQJp9LGho'
};
// Ejemplos por género (clave de `subgenres.ts`); los subgéneros reusan los de su género, rotados.
const BY_GENRE: Record<string, string[]> = {
	action: ['Mad Max: Furia en el camino', 'Batman: El caballero de la noche', 'Gladiador', 'Matrix', 'Avengers: Endgame', 'El origen'],
	adventure: ['Indiana Jones y los cazadores del arca perdida', 'Jurassic Park', 'El señor de los anillos', 'Volver al futuro', 'Star Wars', 'Up'],
	animation: ['El viaje de Chihiro', 'Coco', 'Toy Story', 'El rey león', 'Up', 'Shrek'],
	comedy: ['¿Qué pasó ayer?', 'Supercool', 'El gran hotel Budapest', 'Shrek', 'Paddington 2', 'Forrest Gump'],
	crime: ['El padrino', 'Buenos muchachos', 'Tiempos violentos', 'Fuego contra fuego', 'Pecados capitales', 'Guasón'],
	documentary: ['Free Solo', 'John Candy: me agrado'],
	drama: ['Sueños de libertad', 'Forrest Gump', 'Whiplash', '12 hombres en pugna', 'Parásitos', 'El club de la pelea'],
	family: ['Paddington 2', 'Toy Story', 'El rey león', 'Up', 'Harry Potter y la piedra filosofal', 'Coco'],
	fantasy: ['El señor de los anillos', 'Harry Potter y la piedra filosofal', 'El viaje de Chihiro', 'Cómo entrenar a tu dragón', 'Shrek', 'Star Wars'],
	horror: ['El resplandor', 'Huye', 'El legado del diablo', 'Alien', 'Psicosis', 'Pecadores'],
	music: ['Whiplash', 'La La Land', 'Bohemian Rhapsody', 'Hamilton', 'Coco'],
	mystery: ['Entre navajas y secretos', 'Zodíaco', 'Perdida', 'La sospecha', 'Pecados capitales', 'El silencio de los inocentes'],
	romance: ['Diario de una pasión', 'Titanic', 'La La Land', 'Orgullo y prejuicio', 'Eterno resplandor de una mente sin recuerdos'],
	scifi: ['Interestelar', 'Blade Runner 2049', 'Duna', 'Matrix', 'Alien', 'Volver al futuro'],
	sport: ['Rocky', 'Contra lo imposible', 'Toro salvaje', 'F1 la película'],
	thriller: ['El silencio de los inocentes', 'Perdida', 'La sospecha', 'Zodíaco', 'Pecados capitales', 'Parásitos'],
	western: ['El bueno, el malo y el feo', 'Django sin cadenas', 'Los imperdonables']
};
const toEx = (title: string): InterestExample => ({ title, poster: `https://image.tmdb.org/t/p/w154/${P[title]}.jpg` });
const EXAMPLES = new Map<string, InterestExample[]>();
for (const c of categories()) {
	const list = BY_GENRE[c.key] ?? BY_GENRE.drama;
	for (const id of c.all) EXAMPLES.set(id, list.map(toEx));
	c.subs.forEach((s, k) => EXAMPLES.set(s.id, [...list.slice(k % list.length), ...list.slice(0, k % list.length)].map(toEx)));
}
api.catalog.examples = async (_kind, ids) => Object.fromEntries(ids.map((id) => [id, EXAMPLES.get(id) ?? []]));

/** Store del catálogo sobre el Api falso, ya arrancado. Llamar al iniciar el componente (pone el Api en el contexto, por si
 * un hijo lo pide). `storageKey` propia por variante: los iframes comparten localStorage y no pisan los filtros de la home. */
export function fakeCatalogStore(storageKey: string): CatalogStore {
	setApi(api);
	const store = createCatalogStore(api, { storageKey });
	store.start();
	return store;
}

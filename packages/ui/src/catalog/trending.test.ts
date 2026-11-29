import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compactVotes, toCatalogItem, trendingFromWire } from './trending.ts';
import type { TrendingItemWire } from './trending.ts';

const wire = (imdb: string, tmdb: number | null): TrendingItemWire => ({ kind: 'movie', imdb, tmdb, title: imdb, year: 2025, poster: null, imdbRating: 7.44, imdbVotes: 270000 });

test('trendingFromWire pone el id de cada app y descarta los que no tienen', () => {
	const out = trendingFromWire({ items: [wire('tt1', 10), wire('tt2', null)], updatedAt: null, stale: true, refreshing: false }, (i) => (i.tmdb == null ? null : String(i.tmdb)));
	assert.deepEqual(out.items.map((i) => i.id), ['10']);
	assert.equal('tmdb' in out.items[0], false);
	assert.equal(out.stale, true);
});

test('compactVotes', () => {
	assert.equal(compactVotes(850), '850');
	assert.equal(compactVotes(73400), '73k');
	assert.equal(compactVotes(2400000), '2,4M');
});

test('toCatalogItem abre la ficha como una tarjeta', () => {
	const { tmdb: _tmdb, ...item } = wire('tt1', 1);
	assert.deepEqual(toCatalogItem({ ...item, id: 'tt1' }), { id: 'tt1', kind: 'movie', title: 'tt1', year: '2025', poster: null, rating: '7.4', released: null, documentary: false });
});

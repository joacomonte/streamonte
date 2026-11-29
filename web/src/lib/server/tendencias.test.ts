import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bestHashes, hashBatches, needsBackup, localized, verificationFrom } from './tendencias.ts';

const h = (n: number) => n.toString(16).padStart(40, '0');
const t = (n: number, source: string | null, res: string | null, seeds: number, cam = false) => ({ hash: h(n), source, res, seeds, cam });

test('bestHashes: solo calidad buena sin CAM, mejor resolución y seeds, máx. 5', () => {
	const list = [t(1, 'CAM', '1080p', 999, true), t(2, 'HDTV', '1080p', 50), t(3, 'WEB-DL', '720p', 10), t(4, 'WEB-DL', '1080p', 5), t(5, 'REMUX', '2160p', 1), t(6, 'WEBRip', '1080p', 40), t(7, 'BluRay', '1080p', 3), t(8, 'WEB-DL', '1080p', 1)];
	assert.deepEqual(bestHashes(list), [h(5), h(6), h(4), h(7), h(8)]);
	assert.deepEqual(bestHashes([t(1, 'CAM', null, 9, true), t(2, null, '1080p', 9)]), []);
});

test('needsBackup: solo si Torrentio y Comet vuelven vacíos', () => {
	assert.equal(needsBackup(0), true);
	assert.equal(needsBackup(3), false);
});

test('hashBatches: sin repetidos, lotes de a size', () => {
	const all = [h(1), h(2), h(2), h(3), h(4), h(5)];
	assert.deepEqual(hashBatches(all, 2).map((b) => b.length), [2, 2, 1]);
	assert.equal(hashBatches([], 80).length, 0);
});

test('verificationFrom: película 0/0, serie con s/e; sin release bueno no hay fila', () => {
	assert.deepEqual(verificationFrom('tt1', null, null, [t(1, 'WEB-DL', '1080p', 1)]), { imdb: 'tt1', s: 0, e: 0, hashes: [h(1)], enCache: true });
	assert.equal(verificationFrom('tt1', '2', '3', [t(1, 'WEB-DL', '1080p', 1)])?.e, 3);
	assert.equal(verificationFrom('tt1', null, null, [t(1, 'HDTV', '1080p', 1)]), null);
});

test('localized: título según el idioma de los títulos, sin campos extra; sin titleEn → lo guardado', () => {
	const item: Parameters<typeof localized>[0] = { kind: 'movie', imdb: 'tt1', tmdb: 1, title: 'Tierra de Mafia', titleEn: 'MobLand', year: 2025, poster: null, imdbRating: null, imdbVotes: null };
	const a = localized(item, 'en');
	assert.equal(a.title, 'MobLand');
	assert.equal('titleEn' in a, false);
	assert.equal(localized(item, 'es').title, 'Tierra de Mafia');
	const { titleEn: _t, ...old } = item;
	assert.equal(localized(old, 'en').title, 'Tierra de Mafia');
});

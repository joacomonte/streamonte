// Audio latino de una opción: lo que dicen sus pistas (si se leyeron) y, si no, lo que dice el nombre.
// Una regla, un lugar: lo usan los badges y la búsqueda del primer buen match.
import type { LatState } from './types.ts';
export { audioOf, latStatus, type Tracks } from './latino.ts';

/** Orden de búsqueda pidiendo latino (2026-11-23), antes que la calidad: primero las que ya son latino (por nombre o
 * pistas: match sin leer nada), después las "probables" (web latina) y al final el resto (MULTI / Dual / español sin
 * aclarar). Así una latina rara de menor calidad aparece sin leer antes todas las MULTI que la superan en calidad. */
export const latRank = (s: LatState): number => (s === 'lat' ? 0 : s === 'likely' ? 1 : 2);

/** Lo que la fila muestra del audio. Sin confirmar (`likely` / `check`) depende de si se leyeron las pistas: leídas, dicen español
 * sin decir cuál (`unclear`); sin leer, se ofrece leerlas (`ask`), con la lectura en curso (`reading`) o fallida (`failed`). No es un
 * `LatState`: el orden y el match no lo miran. */
export type AudioState = Exclude<LatState, 'likely' | 'check'> | 'unclear' | 'ask' | 'reading' | 'failed';
export function audioState(lat: LatState, read: boolean, reading: boolean, failed: boolean): AudioState {
	if (lat !== 'likely' && lat !== 'check') return lat;
	return read ? 'unclear' : reading ? 'reading' : failed ? 'failed' : 'ask';
}

/** Texto, explicación corta (globito) y larga (title) de cada estado. */
export const LAT_BADGE: Record<AudioState, { text: string; tip: string; title: string }> = {
	lat: { text: 'Audio latino', tip: 'Tiene audio latino', title: 'Audio latino: lo dicen las pistas del video o el nombre del torrent' },
	spain: { text: 'Gallego', tip: 'Español de España', title: 'Gallego: español de España, no latino' },
	none: { text: 'Audio latino', tip: 'No trae audio latino', title: 'Leído: no trae audio latino' },
	unclear: { text: 'Español sin aclarar', tip: 'No dice si es latino o de España', title: 'Leído: trae audio en español, pero no dice si es latino o de España' },
	ask: { text: 'Confirmar audio latino', tip: '', title: 'Lee sus pistas de audio para confirmar si es latino' },
	reading: { text: 'Revisando audio…', tip: '', title: 'Leyendo sus pistas de audio, sin abrir el video' },
	failed: { text: 'No se pudo revisar · Reintentar', tip: '', title: 'No se pudo leer: {error}. Tocá para reintentar' }
};
/** Title de `ask` cuando el torrent viene de una web latina (`likely`). */
export const LIKELY_TITLE = 'Probablemente latino: viene de una web latina. Lee sus pistas de audio para confirmarlo';

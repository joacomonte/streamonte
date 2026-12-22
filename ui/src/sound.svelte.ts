/// <reference types="svelte" />
// Modo de sonido de mpv: el elegido y su guardado. Lo usan el paso "Sonido" de Reproducir (audio-picker.ts) y el menú
// Audio (components/AudioMenu.svelte). Los filtros de cada modo viven en crates/core/src/sound.rs.
import * as core from './core.ts';
import type { SoundMode } from './types.ts';

/** Mismos nombres y notas que el script de mpv (crates/core/src/player_sound.lua). */
export const SOUND_MODES: { id: SoundMode; label: string; note: string }[] = [
	{ id: 'even', label: 'Volumen parejo', note: 'Voces claras, explosiones más bajas' },
	{ id: 'cinema', label: 'Explosiones fuertes', note: 'Con todo el impacto del cine' },
	{ id: 'theater', label: 'Tengo home theater', note: 'Con parlante central para las voces' }
];

/** Dibujito de cada modo: barras centradas en una caja de 30×16 (`hot` = en ámbar). Parejas, con picos, o L·C·R con el
 *  canal central destacado. */
export const SOUND_BARS: Record<SoundMode, { x: number; h: number; hot: boolean }[]> = {
	even: [{ x: 3, h: 8, hot: true }, { x: 9.5, h: 9, hot: true }, { x: 16, h: 8, hot: true }, { x: 22.5, h: 9, hot: true }],
	cinema: [{ x: 3, h: 4, hot: false }, { x: 9.5, h: 14, hot: true }, { x: 16, h: 6, hot: false }, { x: 22.5, h: 12, hot: true }],
	theater: [{ x: 6, h: 8, hot: false }, { x: 12.75, h: 13, hot: true }, { x: 19.5, h: 8, hot: false }]
};

class SoundStore {
	/** El último elegido. */
	mode = $state<SoundMode>('even');
	async load(): Promise<void> {
		this.mode = (await core.config()).player.sound;
	}
	/** Rige desde la próxima reproducción. Si no se pudo guardar, vuelve al que estaba y tira el error. */
	async save(mode: SoundMode): Promise<void> {
		const before = this.mode;
		this.mode = mode;
		try {
			await core.setSound(mode);
		} catch (e) {
			this.mode = before;
			throw e;
		}
	}
}
export const sound = new SoundStore();

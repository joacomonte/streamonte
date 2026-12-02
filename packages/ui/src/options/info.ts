// Ficha de datos de una opción (el "?" de cada fila, `OptionInfo.svelte`): todo lo que se sabe del torrent, por secciones y sin
// filas vacías. La base sale de `TorrentOption` (igual en las dos apps); cada app suma lo suyo en `extra` (desktop: medido,
// trackers, fechas de la biblioteca; web: pistas leídas por TorBox).
import { humanBytes } from '../format.ts';
import { QUALITY_TEXT } from './row.ts';
import type { TorrentOption } from '../types.ts';

type Tr = (s: string, p?: Record<string, string | number>) => string;

/** Una fila: texto (`value`) y/o etiquetas (`chips`); `copy` = qué copia el botón de la fila; `mono` = hash, magnet, rutas. */
export type InfoRow = { label: string; value?: string; chips?: string[]; copy?: string; mono?: boolean };
export type InfoSectionKey = 'file' | 'video' | 'audio' | 'subs' | 'network' | 'source' | 'id' | 'dates';
export type InfoSection = { key: InfoSectionKey; title: string; rows: InfoRow[] };
export type OptionInfo = { sections: InfoSection[] };

/** Lo que cada app sabe además de `TorrentOption`. */
export type InfoExtra = {
	/** Pistas de audio leídas del video (`detail`: códec, canales, por defecto…). */
	audios?: { language: string; title: string; detail?: string }[] | null;
	/** Subtítulos en español adentro del video (leídos). */
	subsInside?: number | null;
	trackers?: string[];
	/** Magnet completo si la app lo tiene (desktop: biblioteca); si no, se arma con hash, nombre y trackers. */
	magnet?: string | null;
	/** Filas propias, al final de cada sección. */
	rows?: Partial<Record<InfoSectionKey, InfoRow[]>>;
};

const TITLES: Record<InfoSectionKey, string> = {
	file: 'Archivo', video: 'Imagen', audio: 'Audio', subs: 'Subtítulos', network: 'Red', source: 'De dónde salió', id: 'Identificación', dates: 'Fechas'
};
const ORDER: InfoSectionKey[] = ['file', 'video', 'audio', 'subs', 'network', 'source', 'dates', 'id'];

/** Idiomas como los dice el nombre del torrent ('lat', 'cast', 'multi'…), en palabras. */
const LANG: Record<string, string> = { lat: 'Español latino', cast: 'Español castellano', es: 'Español', en: 'Inglés', multi: 'Varios (MULTI)' };
const HDR: Record<string, string> = { HDR: 'HDR', DV: 'Dolby Vision' };
const HINT: Record<string, string> = { lat: 'Latino', likely: 'Probablemente latino', spain: 'Español de España' };

const n = (x: number | null | undefined): string | undefined => (x == null ? undefined : x.toLocaleString('es-AR'));

/** Magnet con nombre y trackers (sin trackers, los clientes los buscan por DHT). */
export function magnetOf(hash: string, release: string, trackers: string[] = []): string {
	return `magnet:?xt=urn:btih:${hash}&dn=${encodeURIComponent(release)}${trackers.map((t) => `&tr=${encodeURIComponent(t)}`).join('')}`;
}

/** Fecha corta con hora (es-AR, como el resto de los formatos). */
export const infoDate = (iso: string): string => new Date(iso).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' });

export function optionInfo(o: TorrentOption, extra: InfoExtra, tr: Tr): OptionInfo {
	const quality = o.source ? QUALITY_TEXT[o.source] : undefined;
	const audios = extra.audios ?? [];
	const base: Record<InfoSectionKey, (InfoRow | null)[]> = {
		file: [
			{ label: tr('Nombre del torrent'), value: o.release, copy: o.release },
			o.file && o.file !== o.release ? { label: tr('Archivo de video'), value: o.file, copy: o.file, mono: true } : null,
			o.fileIdx != null ? { label: tr('N.º de archivo'), value: String(o.fileIdx) } : null,
			o.sizeBytes ? { label: tr('Tamaño'), value: `${humanBytes(o.sizeBytes)} · ${tr('{a} bytes', { a: n(o.sizeBytes) ?? '' })}` } : null,
			o.isPack ? { label: tr('Pack'), value: tr('Varios episodios en un torrent') } : null
		],
		video: [
			o.resolution ? { label: tr('Resolución'), value: o.resolution } : null,
			quality ? { label: tr('Calidad'), value: `${tr(quality[0])} (${o.source})` } : o.source ? { label: tr('Calidad'), value: o.source } : null,
			quality ? { label: '', value: tr(quality[1]) } : null,
			o.hdr.length ? { label: tr('Rango dinámico'), chips: o.hdr.map((h) => HDR[h] ?? h) } : null,
			o.codec ? { label: tr('Códec'), value: o.codec } : null
		],
		audio: [
			o.audioFormat.length ? { label: tr('Formato'), chips: o.audioFormat } : null,
			o.audio.length ? { label: tr('Idiomas según el nombre'), chips: o.audio.map((a) => (LANG[a] ? tr(LANG[a]) : a.toUpperCase())) } : null,
			o.hint ? { label: tr('Audio latino'), value: tr(HINT[o.hint] ?? o.hint) } : null,
			o.multi ? { label: tr('Varios audios'), value: tr('MULTI / Dual') } : null,
			audios.length ? { label: tr('Pistas del video'), chips: audios.map((a) => [a.language.toUpperCase(), a.title, a.detail].filter(Boolean).join(' · ')) } : null
		],
		subs: [
			o.subs.length ? { label: tr('Idiomas según el nombre'), chips: o.subs.map((s) => (LANG[s] ? tr(LANG[s]) : s.toUpperCase())) } : null,
			extra.subsInside != null ? { label: tr('En español adentro del video'), value: String(extra.subsInside) } : null,
			o.subFile ? { label: tr('Archivo de subtítulo en español'), value: tr('Sí (TorBox)') } : null
		],
		network: [
			o.seeds != null ? { label: tr('Seeders (fuente)'), value: n(o.seeds) } : null,
			o.leechers != null ? { label: tr('Leechers (fuente)'), value: n(o.leechers) } : null,
			o.completed != null ? { label: tr('Descargas completas'), value: n(o.completed) } : null
		],
		source: [
			o.addons.length ? { label: tr('Buscadores'), chips: o.addons } : null,
			o.sites.length ? { label: tr('Sitios'), chips: o.sites } : null,
			extra.trackers?.length ? { label: tr('Trackers ({n})', { n: extra.trackers.length }), value: extra.trackers.join('\n'), mono: true } : null
		],
		dates: [],
		id: [
			{ label: tr('Hash'), value: o.hash, copy: o.hash, mono: true },
			{ label: tr('Magnet'), value: extra.magnet || magnetOf(o.hash, o.release, extra.trackers), copy: extra.magnet || magnetOf(o.hash, o.release, extra.trackers), mono: true }
		]
	};
	const sections = ORDER.map((key) => ({
		key, title: tr(TITLES[key]),
		rows: [...base[key], ...(extra.rows?.[key] ?? [])].filter((r): r is InfoRow => !!r && (!!r.value || !!r.chips?.length))
	})).filter((s) => s.rows.length);
	return { sections };
}

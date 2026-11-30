import type { Variant, VariantGroup } from '../harness.ts';

// Cómo se marca el tramo elegido (del año al "hoy") de la cinta de años. CSS: `variants.css`. Las mismas variantes en celu
// (360 px) y en escritorio (760 px: arriba de 720 la cinta lleva el título adentro y es más alta).
const VARIANTS: Variant[] = [
	{ id: 'a', name: 'A · Actual', why: 'El diseño actual (se adoptó la C): el tramo apenas se aclara sobre el canal hundido; cabezales blancos sin halo.' },
	{ id: 'b', name: 'B · Losa elevada neutra', why: 'Elegido = elevado: el tramo es una losa carbón con sombra difusa sobre el canal; sin color.' },
	{ id: 'd', name: 'D · Trazo ámbar abajo', why: 'Ámbar solo como trazo fino bajo el tramo (es contenido, no relleno); cabezal blanco sin halo.' },
	{ id: 'e', name: 'E · Brillo interior suave', why: 'El tramo brilla tenue desde adentro (sombra interior ámbar difusa), sin degradé ni azul.' },
	{ id: 'f', name: 'F · Perforaciones encendidas', why: 'Los agujeros de la película se prenden ámbar dentro del tramo; afuera quedan apagados.' },
	{ id: 'g', name: 'G · Ranura grabada', why: 'El tramo es una ranura más honda dentro del canal, como un surco grabado; sin color.' },
	{ id: 'h', name: 'H · Perilla en aro', why: 'El cabezal es una perilla neu redonda en un aro hundido; el tramo, superficie más clara.' },
	{ id: 'i', name: 'I · Monocromo, año ámbar', why: 'Todo gris carbón: tramo más claro, cabezal blanco; el ámbar queda solo en el año.' },
	{ id: 'j', name: 'J · "Hoy" en relieve', why: 'Tramo más claro que termina en un "hoy" grabado en el material, como letra en relieve.' },
	{ id: 'k', name: 'K · Losa + trazo ámbar', why: 'Mezcla B + D: losa elevada neutra con un hilo ámbar en su base.' },
	{ id: 'l', name: 'L · Pasado en sombra', why: 'No se pinta lo elegido: lo que queda fuera (antes del año) se oscurece; el tramo queda limpio.' }
];

export const GROUPS: VariantGroup[] = [
	{ title: 'Celu · 360 px', variants: VARIANTS },
	{ title: 'Escritorio · 760 px', width: 760, variants: VARIANTS }
];

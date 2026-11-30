import type { VariantGroup } from '../harness.ts';

// Variantes de la hoja de géneros (CSS: `variants.css`). La A es el diseño actual (se adoptó la D).
export const GROUPS: VariantGroup[] = [
	{
		variants: [
			{ id: 'a', name: 'A · Actual', why: 'El diseño actual (se adoptó la D): fade fuerte que tapa los pósters bajo el texto, "Todos" neu elevado y flecha en aro.' },
			{ id: 'b', name: 'B · Texto primero, pósters en pozo', why: 'Los pósters bajan a una pila chica hundida a la izquierda; el texto queda limpio y "Todos" es ghost.' },
			{ id: 'c', name: 'C · Hundidas, la elegida sube', why: 'Todo el resto en pozo y sin pósters; solo el género aplicado se eleva con su fondo y su único primario.' },
			{ id: 'e', name: 'E · Grilla 2 columnas', why: 'Tiles cuadrados con ícono grande y nombre abajo: se ven más géneros y se escanean por ícono.' },
			{ id: 'f', name: 'F · Lista compacta en canal', why: 'Filas ghost de 52 px dentro de un canal hundido, ícono en aro; la elegida sube. Entra todo sin scroll largo.' },
			{ id: 'g', name: 'G · Franja de pósters abajo', why: 'Texto arriba y los pósters en su propio pozo debajo: no se pisan nunca.' },
			{ id: 'h', name: 'H · Letra grande, alto contraste', why: 'Nombres a 20 px prendidos, ejemplo legible, sin pósters y "Todos" neu elevado.' }
		]
	}
];

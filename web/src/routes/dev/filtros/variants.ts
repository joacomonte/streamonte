import type { VariantGroup } from '../harness.ts';

// Arriba la referencia (A actual, B y K que gustaron), después las mezclas y al final el resto. CSS: `variants.css`.
export const GROUPS: VariantGroup[] = [
	{
		title: 'Referencia',
		variants: [
			{ id: 'a', name: 'A · Actual', why: 'El panel de hoy, tal cual en celu.' },
			{ id: 'b', name: 'B · Buscador hecho ícono', why: 'La lupa en un pozo al lado del tipo; al tocarla se abre a todo el ancho. Géneros comparte fila con orden y votos.' },
			{ id: 'k', name: 'K · Compacto 40 px', why: 'Todo a 40 px y menos aire: ~30 % menos alto para dejar ver más grilla.' }
		]
	},
	{
		// Lupa colapsada de B + medidas de K (base común en `variants.css`); cada una cambia la grilla o el alto.
		title: 'Mezclas B + K',
		variants: [
			{ id: 'm', name: 'M · B a 40 px', why: 'B tal cual con las medidas de K: lupa, tipo, géneros, orden y votos a 40 px, cinta de 50.' },
			{ id: 'n', name: 'N · Una fila de mando', why: 'Lupa, tipo, orden y votos en una sola fila; géneros solo y a todo el ancho abajo.' },
			{ id: 'o', name: 'O · Cinta arriba', why: 'La fecha encabeza; debajo lupa + tipo y géneros con orden y votos, todo a 40 px.' },
			{ id: 'p', name: 'P · Orden y votos en un pozo', why: 'Orden y votos juntos en un pozo angosto sin relieve propio; géneros se estira el resto de la fila.' },
			{ id: 'q', name: 'Q · Lupa a la derecha', why: 'La lupa cierra la fila del tipo sobre la columna de votos; al abrirse baja a su propia fila y el tipo no se mueve.' },
			{ id: 'r', name: 'R · Apretado 36 px', why: 'B con todo a 36 px, cinta de 44 y menos aire: el panel más bajo posible sin achicar el texto.' }
		]
	},
	{
		title: 'Otras variantes',
		variants: [
			{ id: 'c', name: 'C · Géneros protagonistas', why: 'Lo que más se toca arriba y grande, con pósters a la vista; la cinta más baja.' },
			{ id: 'd', name: 'D · Un solo canal', why: 'Tipo, orden y votos en un único pozo; solo el tipo elegido sube, orden y votos quedan ghost.' },
			{ id: 'e', name: 'E · Cinta al pie', why: 'Primero qué ver (tipo, géneros), la fecha al final como ajuste fino y más baja.' },
			{ id: 'f', name: 'F · Grilla 2×2 con rótulos', why: 'Orden y votos dicen qué hacen (ícono + texto + chevron) en dos columnas parejas.' },
			{ id: 'g', name: 'G · Bandeja de filtros', why: 'Tipo arriba y orden/votos como chips con rótulo corto, todos en una bandeja hundida.' },
			{ id: 'h', name: 'H · Géneros como primario', why: 'Géneros es la acción principal (ámbar sólido, una sola); orden y votos se hunden.' },
			{ id: 'i', name: 'I · Cinta primero, resto hundido', why: 'La fecha manda; botones hundidos, solo lo elegido (tipo, género aplicado) sube.' },
			{ id: 'j', name: 'J · Cinta de cabecera', why: 'La cinta pega en el borde del panel como encabezado, con su título adentro.' },
			{ id: 'l', name: 'L · Riel vertical', why: 'Tipo (solo ícono, vertical), orden y votos en un riel a la derecha; búsqueda, cinta y géneros a la izquierda.' }
		]
	}
];

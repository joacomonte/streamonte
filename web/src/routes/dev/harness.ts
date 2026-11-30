// Galerías de variantes de UI (`/dev/<área>`): cada variante es un iframe de celu que carga `/dev/<área>/frame?v=<id>`.
// Receta: docs/recetas/variantes-ui.md.

/** Una variante: `id` va a `<html data-v>` del frame (lo leen los selectores de `variants.css`); `name` y `why`, al rótulo. */
export type Variant = { id: string; name: string; why: string };
/** Variantes que se muestran juntas; sin `title`, sin encabezado. `width`: ancho de los frames de este grupo (p. ej. uno
 * de escritorio); sin él, el de la galería. */
export type VariantGroup = { title?: string; width?: number; variants: Variant[] };

/** En el frame: la variante de `?v=` (sin ella, `a`, el diseño actual), puesta en `<html data-v>` antes del primer render. */
export function frameVariant(): string {
	const v = new URLSearchParams(location.search).get('v') ?? 'a';
	document.documentElement.dataset.v = v;
	return v;
}

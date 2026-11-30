// Notas de la versión para el diálogo de actualización: el cuerpo del release son mensajes de commit crudos
// ("- feat(ui): …", "- Merge chore/…"). Se dejan legibles: sin viñeta ni prefijo convencional, sin Merge, sin
// Co-Authored-By ni el commit de la versión sola, con la primera letra en mayúscula.

const PREFIX = /^(feat|fix|refactor|chore|docs|style|perf|test|build|ci|revert)(\([^)]*\))?!?:\s*/i;
const DROP = /^(merge\b|co-authored-by:|v?\d+\.\d+\.\d+$)/i;

/** Líneas limpias de las notas; vacío si no queda ninguna. */
export function releaseNotes(body: string | undefined): string[] {
  return (body ?? '')
    .split('\n')
    .map((line) => line.trim().replace(/^[-*•]\s*/, ''))
    .filter((line) => line && !DROP.test(line))
    .map((line) => line.replace(PREFIX, ''))
    .filter((line) => line)
    .map((line) => line[0].toUpperCase() + line.slice(1));
}

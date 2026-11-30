import { test } from 'node:test';
import assert from 'node:assert/strict';
import { releaseNotes } from './update-notes.ts';

test('saca prefijos, Merge, Co-Authored-By y la versión; mayúscula inicial', () => {
  const body = [
    '- v3.1.0',
    '- feat: vistos recientes en pilas con Tendencias en la misma fila',
    '- Merge chore/quitar-novedades',
    '- fix(catalogo): la fila baja a dos líneas',
    '- refactor!: quitar Novedades',
    '* chore(deps): subir svelte',
    '',
    'Co-Authored-By: Claude <noreply@anthropic.com>',
    '- ya en mayúscula no cambia',
  ].join('\n');
  assert.deepEqual(releaseNotes(body), [
    'Vistos recientes en pilas con Tendencias en la misma fila',
    'La fila baja a dos líneas',
    'Quitar Novedades',
    'Subir svelte',
    'Ya en mayúscula no cambia',
  ]);
});

test('sin cuerpo o solo líneas descartadas: vacío', () => {
  assert.deepEqual(releaseNotes(undefined), []);
  assert.deepEqual(releaseNotes('- Merge main\n\n- feat: '), []);
});

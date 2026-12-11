import test from 'node:test';
import assert from 'node:assert/strict';
import { preciosVencidos } from '../lib/vigilancia-precios.ts';

// 16/10/2026 a las 10:00 en Argentina.
const ahora = new Date('2026-10-16T13:00:00Z');

test('precios vencidos hace unas horas no avisan: la corrida temprana los renueva', () => {
  assert.equal(preciosVencidos([{ institucion: 'Teclab', vigente_hasta: '2026-10-15' }], ahora), null);
});

test('el umbral son 24 h exactas: a las 24 h y media ya avisa', () => {
  // Expiró el 17/10 a las 00:00 ART; 24 h y media después (03:30Z del 17/10 es
  // la medianoche y media del 17 en Argentina).
  const aviso = preciosVencidos([{ institucion: 'Teclab', vigente_hasta: '2026-10-16' }], new Date('2026-10-18T03:30:00Z'));
  assert.match(aviso ?? '', /Teclab/);
  // Con 23 h cumplidas todavía no.
  assert.equal(preciosVencidos([{ institucion: 'Teclab', vigente_hasta: '2026-10-16' }], new Date('2026-10-18T02:54:00Z')), null);
});

test('precios vencidos hace más de un día avisan con la institución y la fecha', () => {
  const aviso = preciosVencidos([{ institucion: 'siglo21', vigente_hasta: '2026-10-14' }], ahora);
  assert.match(aviso, /Siglo 21/);
  assert.match(aviso, /14\/10\/2026/);
});

test('alcanza con una fila vigente de la institución para no avisar', () => {
  const filas = [
    { institucion: 'Teclab', vigente_hasta: '2026-10-01' },
    { institucion: 'Teclab', vigente_hasta: '2026-10-16' },
  ];
  assert.equal(preciosVencidos(filas, ahora), null);
});

test('avisa sólo por la institución vencida', () => {
  const aviso = preciosVencidos(
    [
      { institucion: 'Teclab', vigente_hasta: '2026-10-10' },
      { institucion: 'siglo21', vigente_hasta: '2026-10-16' },
    ],
    ahora,
  );
  assert.match(aviso, /Teclab/);
  assert.doesNotMatch(aviso, /Siglo 21/);
});

test('sin filas o con una fecha ilegible no avisa ni rompe', () => {
  assert.equal(preciosVencidos([], ahora), null);
  assert.equal(preciosVencidos([{ institucion: 'Teclab', vigente_hasta: 'no es fecha' }], ahora), null);
});

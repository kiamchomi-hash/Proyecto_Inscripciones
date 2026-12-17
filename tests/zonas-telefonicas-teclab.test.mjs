import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NOMBRE_ZONA_TECLAB,
  zonaTeclabParaTelefono,
  zonaTelefonicaTeclab,
  zonasAmbiguasTeclab,
} from '../lib/zonas-telefonicas-teclab.ts';
import { validarPayloadPrecio } from '../components/formularios/casas.ts';

test('el prefijo del celular identifica la zona de Teclab', () => {
  for (const telefono of ['+54 9 351 123 4567', '5493511234567', '0351 123-4567', '351 1234567']) {
    assert.deepEqual(zonaTelefonicaTeclab(telefono), { prefijo: '351', zona: 'cordoba-rosario' });
  }
  assert.deepEqual(zonaTelefonicaTeclab('+54 9 2964 123456'), { prefijo: '2964', zona: 'conurbano' });
  assert.equal(zonaTelefonicaTeclab('Córdoba'), null);
  assert.equal(zonaTelefonicaTeclab('+54 9 9999 123456'), null);
});

test('el 11 deja CABA y conurbano como zonas ambiguas y exige elegir una', () => {
  assert.deepEqual(zonasAmbiguasTeclab('+54 9 11 1234 5678'), ['caba', 'conurbano']);
  assert.equal(zonaTeclabParaTelefono('+54 9 11 1234 5678'), null);
  assert.equal(zonaTeclabParaTelefono('+54 9 11 1234 5678', 'caba'), 'caba');
  assert.equal(zonaTeclabParaTelefono('+54 9 11 1234 5678', 'conurbano'), 'conurbano');
  assert.equal(zonaTeclabParaTelefono('+54 9 11 1234 5678', 'cordoba-rosario'), null);
  // Con un prefijo que no es ambiguo manda el teléfono, no lo que mande el cliente.
  assert.equal(zonaTeclabParaTelefono('+54 9 351 123 4567', 'caba'), 'cordoba-rosario');
  assert.deepEqual(Object.keys(NOMBRE_ZONA_TECLAB).sort(), [
    'caba', 'conurbano', 'cordoba-rosario', 'interior-1', 'interior-2', 'interior-3', 'interior-4',
  ]);
});

test('el payload del precio acepta la zona elegida sólo como identificador válido', () => {
  const base = { carreraId: 1, email: 'lead@example.invalid', telefono: '11 1234-5678' };
  assert.deepEqual(validarPayloadPrecio({ ...base, zona: 'caba' }), {
    carreraId: 1, email: 'lead@example.invalid', telefono: '11 1234-5678', newsletter: false, zona: 'caba',
  });
  assert.deepEqual(validarPayloadPrecio(base), {
    carreraId: 1, email: 'lead@example.invalid', telefono: '11 1234-5678', newsletter: false,
  });
  assert.equal(validarPayloadPrecio({ ...base, zona: '../otra' }), null);
  assert.equal(validarPayloadPrecio({ ...base, zona: 123 }), null);
});

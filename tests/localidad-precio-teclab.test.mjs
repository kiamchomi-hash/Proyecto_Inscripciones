import assert from 'node:assert/strict';
import test from 'node:test';
import datos from '../lib/localidades-teclab.json' with { type: 'json' };
import {
  analizarTelefonoTeclab,
  buscarLocalidadesTeclab,
  separarTelefonoInternacional,
  sugerirLocalidadTeclab,
} from '../lib/busqueda-localidad-teclab.ts';
import { NOMBRE_ZONA_TECLAB } from '../lib/zonas-telefonicas-teclab.ts';

test('el catálogo completo sólo contiene geografía, indicativos y zonas conocidas', () => {
  assert.deepEqual(Object.keys(datos).sort(), ['codigos', 'localidades', 'paises', 'provincias']);
  assert.equal(Object.keys(datos.provincias).length, 24);
  assert.equal(Object.keys(datos.codigos).length, 300);
  assert.equal(Object.keys(datos.paises).length, 245);
  assert.equal(datos.localidades.length, 2377);
  assert.equal(new Set(datos.localidades.map(([nombre, provincia]) => `${nombre}, ${provincia}`)).size, datos.localidades.length);
  for (const fila of datos.localidades) {
    assert.equal(fila.length, 3);
    const [nombre, provincia, zona] = fila;
    assert.match(nombre, /^[\p{L}\p{M}\d .’'°º()-]+$/u);
    assert.ok(Object.hasOwn(datos.provincias, provincia));
    assert.ok(Object.hasOwn(NOMBRE_ZONA_TECLAB, zona));
  }
  for (const [codigo, [cabecera, ...provincias]] of Object.entries(datos.codigos)) {
    assert.match(codigo, /^[1-3]\d{1,3}$/);
    assert.match(cabecera, /\p{L}/u);
    assert.ok(provincias.length && provincias.every(id => Object.hasOwn(datos.provincias, id)));
  }
  for (const [iso, codigo] of Object.entries(datos.paises)) {
    assert.match(iso, /^[A-Z]{2}$/);
    assert.match(codigo, /^[1-9]\d{0,2}$/);
  }
});

test('la búsqueda conserva las zonas de cada barrio y no cotiza la ciudad entera', () => {
  const lugano = buscarLocalidadesTeclab('villa lugano');
  assert.equal(lugano.tipo, 'localidades');
  assert.deepEqual(lugano.localidades[0], {
    nombre: 'Villa Lugano', provincia: 'caba', residencia: 'Villa Lugano, CABA', zona: 'caba',
  });
  assert.equal(buscarLocalidadesTeclab('Villa Soldati', 'caba').localidades[0].zona, 'conurbano');
  assert.deepEqual(buscarLocalidadesTeclab('villa lugano', 'buenos aires').localidades, []);
  for (const alias of ['CABA', 'Capital Federal', 'Ciudad Autónoma de Buenos Aires', 'Ciudad de Buenos Aires']) {
    assert.equal(buscarLocalidadesTeclab(alias).tipo, 'barrios');
  }
  assert.equal(buscarLocalidadesTeclab('Alijian').localidades[0].residencia, 'Alijian, Catamarca');
});

test('se puede recorrer por provincia o buscar con o sin tildes y puntuación', () => {
  assert.equal(buscarLocalidadesTeclab('x').tipo, 'provincias');
  assert.equal(buscarLocalidadesTeclab('x', 'caba').localidades.length, 36);
  assert.equal(buscarLocalidadesTeclab('   josé   c paz,   buenos aires ').localidades[0].residencia, 'José C. Paz, Buenos Aires');
  assert.equal(buscarLocalidadesTeclab('   NUÑEZ ').localidades[0].residencia, 'Núñez, CABA');
  assert.equal(buscarLocalidadesTeclab('la    plata').localidades[0].residencia, 'La Plata, Buenos Aires');
  const san = buscarLocalidadesTeclab('san');
  assert.equal(san.localidades.length, 6);
  assert.equal(san.hayMas, true);
  assert.deepEqual(buscarLocalidadesTeclab('sin-coincidencia').localidades, []);
});

test('teléfono argentino: normaliza formato nacional, móvil local y prefijo internacional', () => {
  for (const numero of ['351 123-4567', '(0351) 15 123-4567', '+54 9 351 1234567', '0054 9 351 1234567', '5493511234567']) {
    assert.deepEqual(analizarTelefonoTeclab(numero, 'AR'), {
      internacional: '+5493511234567', argentino: true, codigoArea: '351',
    });
  }
  assert.deepEqual(separarTelefonoInternacional('+54 9 341 1234567', 'UY'), { pais: 'AR', nacional: '3411234567' });
  assert.deepEqual(separarTelefonoInternacional('0054 9 11 1234-5678', 'AR'), { pais: 'AR', nacional: '1112345678' });
  assert.equal(analizarTelefonoTeclab('', 'AR').internacional, '');
  assert.equal(analizarTelefonoTeclab('351 1234', 'AR').internacional, '');
  assert.equal(analizarTelefonoTeclab('351+1234567', 'AR').internacional, '');
  assert.equal(analizarTelefonoTeclab('351 1234567 ext 12', 'AR').internacional, '');
  assert.equal(analizarTelefonoTeclab('199 1234567', 'AR').internacional, '');
});

test('los indicativos extranjeros sólo precargan el celular, nunca sugieren localidad', () => {
  assert.deepEqual(analizarTelefonoTeclab('3511234567', 'UY'), {
    internacional: '+5983511234567', argentino: false, codigoArea: '',
  });
  assert.deepEqual(analizarTelefonoTeclab('+598 99 123 456', 'AR'), {
    internacional: '+59899123456', argentino: false, codigoArea: '',
  });
  assert.deepEqual(separarTelefonoInternacional('+598 99 123 456', 'AR'), { pais: 'UY', nacional: '99123456' });
  assert.deepEqual(separarTelefonoInternacional('+1 212 555 0123', 'AR'), { pais: '+1', nacional: '2125550123' });
  assert.deepEqual(separarTelefonoInternacional('+1 212 555 0123', 'US'), { pais: 'US', nacional: '2125550123' });
  assert.equal(analizarTelefonoTeclab('2125550123', '+1').internacional, '+12125550123');
  assert.equal(analizarTelefonoTeclab('+999 3511234567', 'AR').internacional, '');
  assert.equal(analizarTelefonoTeclab('1234567890123', 'UY').internacional, '');
});

test('el código de área sólo propone una cabecera o un filtro sin decidir zona', () => {
  const cordoba = sugerirLocalidadTeclab('351');
  assert.deepEqual(cordoba.provincias, ['cordoba']);
  assert.equal(cordoba.localidad.residencia, 'Córdoba, Córdoba');
  assert.equal(sugerirLocalidadTeclab('341').localidad.residencia, 'Rosario, Santa Fe');
  assert.deepEqual(sugerirLocalidadTeclab(analizarTelefonoTeclab('011 15 1234-5678', 'AR').codigoArea), {
    provincias: ['caba', 'buenos aires'], localidad: null,
  });
  assert.deepEqual(sugerirLocalidadTeclab(analizarTelefonoTeclab('0299 15 1234567', 'AR').codigoArea), {
    provincias: ['neuquen', 'rio negro', 'la pampa'], localidad: null,
  });
  assert.equal(sugerirLocalidadTeclab(''), null);
});

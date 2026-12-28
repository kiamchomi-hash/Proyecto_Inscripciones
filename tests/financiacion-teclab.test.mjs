import test from 'node:test';
import assert from 'node:assert/strict';
import { financiacionGeneral, mediosFicha, rangoCuotas } from '../components/formularios/financiacion-teclab.ts';

test('la ficha distingue planes del mínimo y del cuatrimestre y no duplica el cargo', () => {
  const opciones = (completo, programacion = true, conurbano = true) =>
    Object.fromEntries(mediosFicha(10000, completo, programacion ? 'tecnicatura-superior-en-programacion' : 'otra',
      conurbano ? 'conurbano' : 'caba', '2026-12-27').map(m => [m.nombre, m.planes]));
  const parcial = opciones(false);
  const todo = opciones(true);
  const cuotas = planes => planes.map(p => p.cuotas);
  for (const marca of ['Visa', 'Mastercard']) {
    assert.deepEqual(cuotas(parcial[`${marca} · Banco Galicia`]), [1, 3]);
    assert.deepEqual(cuotas(todo[`${marca} · Banco Galicia`]), [1, 3, 6, 7]);
  }
  assert.deepEqual(cuotas(parcial['Naranja X']), [1, 0]);
  assert.deepEqual(cuotas(todo['Naranja X']), [1, 6, 8, 0]);
  assert.deepEqual(todo['Visa · Otro banco'].map(p => [p.total, p.cft]), [[10000, 0], [10741, 53.95], [11299, 52.96]]);
  assert.deepEqual(parcial.Suscripción.map(p => [p.cuotas, p.total, p.cargo]), [[3, 12500, 2500], [3, 12500, 0]]);
  assert.equal(opciones(true, true, false).Suscripción, undefined);
  assert.equal(opciones(false, false)['Visa · Banco Galicia'], undefined);
  assert.deepEqual(opciones(true, false), {});
  assert.deepEqual(mediosFicha(10000, true, 'tecnicatura-superior-en-programacion', 'caba', '2026-12-28'), []);
});

// El rango de cuotas: las 7 sin interés abajo y las 6 con el interés más alto
// arriba. Con el total del simulador da su misma cuota (143.928,57 a 7 y
// 189.729,04 a 6 con interés).
test('el rango de cuotas va de las 7 sin interés al interés más alto de 6, con el CFT', () => {
  assert.deepEqual(rangoCuotas('$ 616.586,78'), { desde: '$ 88.084', hasta: '$ 116.114', cftMaximo: '52,96%' });
  assert.deepEqual(rangoCuotas('$ 1.007.500,00'), { desde: '$ 143.929', hasta: '$ 189.729', cftMaximo: '52,96%' });
  assert.equal(rangoCuotas(''), null);
  assert.equal(rangoCuotas('a confirmar'), null);
  assert.equal(rangoCuotas('a confirmar 2026'), null);
  assert.equal(rangoCuotas('-$ 1.000,00'), null);
  assert.equal(rangoCuotas('$ 0,00'), null);
  assert.deepEqual(rangoCuotas('$ 600.000'), { desde: '$ 85.714', hasta: '$ 112.990', cftMaximo: '52,96%' });
});

// Lo que muestra el Simulador de Precios del Portal Administrativo relevado
// el 19/12/2026: Visa y Mastercard de Galicia, Nación, Santander, BBVA y Macro
// y American Express de Galicia y Santander dan 3, 6 y 7 cuotas sin interés;
// Naranja X, 6 cuotas sin interés y Plan Z; el resto mantiene 3 y 6 cuotas con
// interés, y Sucrédito sólo 3 cuotas.
test('la financiación general es la del simulador del 19/12/2026 y muestra el CFT junto al interés', () => {
  const lineas = financiacionGeneral();
  const texto = lineas.map(l => `${l.medio}: ${l.detalle}`).join('\n');
  assert.match(texto, /1 pago sin recargo/);
  assert.match(texto, /3 cuotas: 7,41% de interés, CFT 53,95%/);
  assert.match(texto, /6 cuotas: 12,99% de interés, CFT 52,96%/);
  assert.doesNotMatch(texto, /5,07|10,23|GoCuotas|WiBond|No hay cuotas sin interés|[·—]/);

  const linea = patron => lineas.find(l => patron.test(l.medio));
  const visaMastercard = linea(/^Visa y Mastercard$/);
  assert.ok(visaMastercard, 'Visa y Mastercard tiene su línea');
  for (const banco of ['Galicia', 'Nación', 'Santander', 'BBVA', 'Macro']) assert.match(visaMastercard.detalle, new RegExp(banco));
  assert.match(visaMastercard.detalle, /3, 6 y 7 cuotas sin interés/);
  assert.match(visaMastercard.detalle, /Visa de Naranja X, 3 y 6 cuotas sin interés/);
  assert.doesNotMatch(visaMastercard.detalle, /% de interés|CFT/);

  const americanExpress = linea(/^American Express$/);
  assert.ok(americanExpress, 'American Express tiene su línea');
  assert.match(americanExpress.detalle, /Galicia y Santander/);
  assert.match(americanExpress.detalle, /3, 6 y 7 cuotas sin interés/);
  assert.doesNotMatch(americanExpress.detalle, /% de interés|CFT/);

  const naranja = linea(/Naranja X/);
  assert.ok(naranja, 'Naranja X tiene su línea');
  assert.match(naranja.detalle, /6 cuotas sin interés/);
  assert.match(naranja.detalle, /Plan Z/);

  const otros = linea(/Otros bancos/);
  assert.ok(otros, 'Otros bancos tiene su línea');
  for (const tarjeta of ['Visa', 'Mastercard', 'American Express', 'Cabal', 'Diners', 'Argencard']) {
    assert.match(otros.detalle, new RegExp(tarjeta));
  }

  const sucredito = linea(/Sucrédito/);
  assert.ok(sucredito, 'Sucrédito tiene su propia línea con 3 cuotas');
  assert.match(sucredito.detalle, /7,41% de interés, CFT 53,95%/);
  assert.doesNotMatch(sucredito.detalle, /6 cuotas/);

  const unPago = linea(/Sólo 1 pago/);
  for (const banco of ['Patagonia', 'Macro', 'Reba']) assert.match(unPago.detalle, new RegExp(banco));
  assert.match(unPago.detalle, /American Express/);
  assert.doesNotMatch(unPago.detalle, /Galicia/);

  // Cada interés informado va con su CFT al lado.
  for (const l of lineas) {
    for (const tramo of l.detalle.split(';')) {
      if (/% de interés/.test(tramo)) assert.match(tramo, /CFT/);
    }
  }
});

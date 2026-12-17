import test from 'node:test';
import assert from 'node:assert/strict';
import { crearD1, insertarCarrera, insertarPrecio } from './helpers/d1.mjs';
import { leerPrecioPrivado } from '../src/datos/repositorio.ts';
import { manejarFormulario } from '../src/api/formularios.ts';
import { consumirPendientes } from '../src/operativa/consumidores.ts';

const ZONAS = {
  caba: {
    conceptos: [{ concepto: 'Matrícula', monto: '$ 0,00', descuento: 100 }],
    total: '$ caba', nota: 'nota caba', vigente_hasta: '2999-01-01',
  },
  'cordoba-rosario': {
    conceptos: [{ concepto: 'Matrícula', monto: '$ 0,00', descuento: 100 }],
    total: '$ córdoba', nota: null, vigente_hasta: '2999-01-01',
  },
  conurbano: {
    conceptos: [{ concepto: 'Matrícula', monto: '$ 0,00', descuento: 100 }],
    total: '$ conurbano', nota: null, vigente_hasta: '2999-01-01',
  },
};

const entorno = {
  captchaConfigurado: true,
  pruebaLocal: false,
  verificarCaptcha: async () => true,
};

let ip = 0;
function pedirPrecio(db, payload) {
  ip += 1;
  return manejarFormulario(new Request('https://local.test/api/formularios', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': `203.0.113.${ip}` },
    body: JSON.stringify({ kind: 'precio', token: 'token-sintetico', payload }),
  }), db, entorno);
}

test('la lectura de precio privado devuelve la zona pedida y cae a la base si falta', async t => {
  const { db } = await crearD1(t);
  await insertarCarrera(db, 1);
  await insertarPrecio(db, 1, {
    vigente_hasta: '2999-01-01',
    zonas: JSON.stringify(ZONAS),
  });

  assert.deepEqual(await leerPrecioPrivado(db, 1), {
    conceptos: [], total: 'importe sintético', nota: null, vigente_hasta: '2999-01-01',
  });
  assert.deepEqual(await leerPrecioPrivado(db, 1, 'caba'), {
    conceptos: ZONAS.caba.conceptos, total: '$ caba', nota: 'nota caba', vigente_hasta: '2999-01-01',
  });
  assert.equal((await leerPrecioPrivado(db, 1, 'cordoba-rosario')).total, '$ córdoba');
  assert.equal((await leerPrecioPrivado(db, 1, 'zona-inexistente')).total, 'importe sintético');
});

test('Ver precio de Teclab cotiza según el prefijo del celular y el 11 exige zona', async t => {
  const { db } = await crearD1(t);
  await insertarCarrera(db, 1, { nivel: 'Teclab - Tecnología' });
  await insertarPrecio(db, 1, {
    vigente_hasta: '2999-01-01',
    zonas: JSON.stringify(ZONAS),
  });
  const base = { carreraId: 1, email: 'lead@example.invalid', newsletter: false };

  const cordoba = await pedirPrecio(db, { ...base, telefono: '+54 9 351 123 4567' });
  assert.equal(cordoba.status, 201);
  assert.equal((await cordoba.json()).precio.total, '$ córdoba');
  // El mail de precio encolado usa la misma zona que se mostró en pantalla.
  const mail = await db.prepare("SELECT detalle FROM outbox WHERE tipo = 'mail-precio' ORDER BY id DESC LIMIT 1").first();
  assert.deepEqual(JSON.parse(mail.detalle), { carreraId: 1, limitar: true, zona: 'cordoba-rosario' });

  // Con 11, el cliente manda cuál de las dos zonas corresponde.
  const caba = await pedirPrecio(db, { ...base, telefono: '+54 9 11 1234 5678', zona: 'caba' });
  assert.equal(caba.status, 201);
  assert.equal((await caba.json()).precio.total, '$ caba');
  const conurbano = await pedirPrecio(db, { ...base, telefono: '+54 9 11 1234 5678', zona: 'conurbano' });
  assert.equal((await conurbano.json()).precio.total, '$ conurbano');

  // Sin elección para el 11 no se rompe: cae al precio base de siempre.
  const sinZona = await pedirPrecio(db, { ...base, telefono: '+54 9 11 1234 5678' });
  assert.equal((await sinZona.json()).precio.total, 'importe sintético');

  // Con un prefijo no ambiguo la zona la decide el teléfono, no el payload.
  const forzada = await pedirPrecio(db, { ...base, telefono: '+54 9 351 123 4567', zona: 'caba' });
  assert.equal((await forzada.json()).precio.total, '$ córdoba');

  // Un zona inválida en el payload es datos inválidos.
  const invalida = await pedirPrecio(db, { ...base, telefono: '+54 9 11 1234 5678', zona: '../x' });
  assert.equal(invalida.status, 400);
});

test('el mail de precio sale con la zona del lead', async t => {
  const { db } = await crearD1(t);
  await insertarCarrera(db, 1, { nivel: 'Teclab - Tecnología' });
  await insertarPrecio(db, 1, {
    vigente_hasta: '2999-01-01',
    zonas: JSON.stringify(ZONAS),
  });

  const respuesta = await pedirPrecio(db, {
    carreraId: 1, email: 'lead@example.invalid', telefono: '+54 9 351 123 4567', newsletter: false,
  });
  assert.equal(respuesta.status, 201);
  let enviado = null;
  await consumirPendientes(db, {
    telegram: async () => 'enviado',
    mail: async pedido => { enviado = pedido; return 'enviado'; },
  });
  assert.equal(enviado?.precio.estado, 'vigente');
  assert.equal(enviado?.precio.precio.total, '$ córdoba');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { crearD1 } from './helpers/d1.mjs';
import { manejarAlertaAnalytics } from '../src/api/alertas-analytics.ts';
import {
  PRECIO_TECLAB_AB_COOKIE, PRECIO_TECLAB_AB_DIAS, PRECIO_TECLAB_AB_EVENTO,
  PRECIO_TECLAB_AB_EVENTOS, PRECIO_TECLAB_AB_VARIANTES,
  esEventoPrecioTeclabAb, esVariantePrecioTeclabAb, variantePrecioTeclabAbAleatoria,
  variantePrecioTeclabAbActual,
} from '../../lib/precio-teclab-ab.ts';
import { MAXIMO_POR_IP, registrarPrecioTeclabAb } from '../src/datos/precio-teclab-ab.ts';

const hash = ip => createHash('sha256').update(ip).digest('hex');
const pedir = (datos, headers = {}) => new Request('https://local.test/api/alertas-analytics', {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...headers },
  body: JSON.stringify({ evento: PRECIO_TECLAB_AB_EVENTO, datos }),
});
const filas = db => db.prepare(
  'SELECT fecha, carrera, variante, evento, movil, veces FROM precio_teclab_ab ORDER BY variante, evento',
).all().then(r => r.results);

test('la CSP autoriza la asignación inline de precio sin permitir cualquier script', () => {
  const layout = readFileSync(new URL('../src/layouts/Sitio.astro', import.meta.url), 'utf8');
  const config = readFileSync(new URL('../astro.config.mjs', import.meta.url), 'utf8');
  const cuerpo = layout.split('{precioAb && (')[1].split('}}>')[1].split('</script>')[0];
  // Envoltura que produce Astro para is:inline con define:vars.
  const script = `(function(){const precioAbCookie = "${PRECIO_TECLAB_AB_COOKIE}";\nconst precioAbDias = ${PRECIO_TECLAB_AB_DIAS};\nconst precioAbUmbral = 0.5;\n${cuerpo}})();`;
  assert.ok(config.includes(`'sha256-${createHash('sha256').update(script).digest('base64')}'`));
});

test('reparte el experimento 50/50 y conserva una cookie independiente por 30 días', () => {
  assert.equal(PRECIO_TECLAB_AB_COOKIE, 'cau_precio_teclab_ab');
  assert.equal(PRECIO_TECLAB_AB_DIAS, 30);
  assert.deepEqual(PRECIO_TECLAB_AB_VARIANTES, ['control', 'destacado']);
  assert.equal(variantePrecioTeclabAbAleatoria(0), 'control');
  assert.equal(variantePrecioTeclabAbAleatoria(0.499999), 'control');
  assert.equal(variantePrecioTeclabAbAleatoria(0.5), 'destacado');
  assert.equal(variantePrecioTeclabAbAleatoria(0.999999), 'destacado');
  assert.throws(() => variantePrecioTeclabAbAleatoria(1.1), TypeError);
});

test('la asignación del HTML activa sólo la variante persistida', () => {
  const anterior = globalThis.document;
  try {
    globalThis.document = { documentElement: { dataset: { precioTeclabAb: 'destacado' } } };
    assert.equal(variantePrecioTeclabAbActual(), 'destacado');
    globalThis.document.documentElement.dataset.precioTeclabAb = 'cualquiera';
    assert.equal(variantePrecioTeclabAbActual(), null);
  } finally {
    if (anterior === undefined) delete globalThis.document;
    else globalThis.document = anterior;
  }
});

test('cuenta eventos agregados por día, ficha, variante y dispositivo, sin aviso', async t => {
  const { db } = await crearD1(t);
  const enviados = [];
  const telegram = async texto => { enviados.push(texto); return true; };
  const eventos = [
    ['198.51.100.1', { carrera: 'tecnicatura-superior-en-programacion', variante: 'control', evento: 'asignado', movil: 0 }],
    ['198.51.100.2', { carrera: 'tecnicatura-superior-en-programacion', variante: 'destacado', evento: 'asignado', movil: 1 }],
    ['198.51.100.3', { carrera: 'tecnicatura-superior-en-programacion', variante: 'destacado', evento: 'precio-visto', movil: 1 }],
    ['198.51.100.4', { carrera: 'tecnicatura-superior-en-programacion', variante: 'destacado', evento: 'precio-clic', movil: 1 }],
    ['198.51.100.5', { carrera: 'tecnicatura-superior-en-programacion', variante: 'destacado', evento: 'precio-solicitado', movil: 1 }],
    ['198.51.100.6', { carrera: 'tecnicatura-superior-en-programacion', variante: 'control', evento: 'abandono', movil: 0 }],
  ];
  for (const [ip, datos] of eventos) {
    const r = await manejarAlertaAnalytics(pedir(datos, { 'cf-connecting-ip': ip }), db, { telegram });
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true });
  }
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
  const resultado = await filas(db);
  assert.equal(resultado.length, eventos.length);
  assert.ok(resultado.every(f => f.fecha === hoy));
  assert.equal(resultado.find(f => f.variante === 'control' && f.evento === 'abandono').veces, 1);
  assert.equal(resultado.find(f => f.variante === 'destacado' && f.evento === 'precio-solicitado').movil, 1);
  assert.deepEqual(enviados, []);
  assert.deepEqual(Object.keys(resultado[0]).sort(), ['carrera', 'evento', 'fecha', 'movil', 'variante', 'veces']);
});

test('rechaza eventos y variantes inválidos sin guardar campos extra', async t => {
  const { db } = await crearD1(t);
  const base = { carrera: 'tecnicatura-superior-en-programacion', variante: 'control', evento: 'asignado', movil: 0 };
  for (const datos of [
    { ...base, carrera: '../programacion' },
    { ...base, variante: 'otro' },
    { ...base, evento: 'formulario' },
    { ...base, movil: 2 },
  ]) {
    const r = await manejarAlertaAnalytics(pedir(datos, { 'cf-connecting-ip': '198.51.100.20' }), db, {});
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: false });
  }
  assert.deepEqual(await filas(db), []);
  const extra = await manejarAlertaAnalytics(pedir({
    ...base, email: 'privado@example.invalid', telefono: '+5491112345678',
  }, { 'cf-connecting-ip': '198.51.100.21' }), db, {});
  assert.deepEqual(await extra.json(), { ok: true });
  const [fila] = await filas(db);
  assert.deepEqual(Object.keys(fila).sort(), ['carrera', 'evento', 'fecha', 'movil', 'variante', 'veces']);
  assert.equal(esEventoPrecioTeclabAb('precio-visto'), true);
  assert.equal(esEventoPrecioTeclabAb('formulario'), false);
  assert.equal(esVariantePrecioTeclabAb('destacado'), true);
  assert.equal(esVariantePrecioTeclabAb('otra'), false);
});

test('aplica el cupo con digest y la migración coincide con el contrato', async t => {
  const { db } = await crearD1(t);
  const ip = '198.51.100.30';
  const datos = { carrera: 'tecnicatura-superior-en-programacion', variante: 'control', evento: 'asignado', movil: 0 };
  assert.equal(await registrarPrecioTeclabAb(db, datos, ip), true);
  const claves = await db.prepare('SELECT key FROM form_rate_limits').all().then(r => r.results.map(f => f.key));
  assert.ok(claves.includes(`precio-teclab-ab:${hash(ip)}`));
  assert.ok(claves.every(k => !k.includes(ip)));
  await db.prepare('UPDATE form_rate_limits SET request_count = ?1 WHERE key = ?2')
    .bind(MAXIMO_POR_IP, `precio-teclab-ab:${hash(ip)}`).run();
  assert.equal(await registrarPrecioTeclabAb(db, datos, ip), false);

  const migracion = readFileSync(new URL('../migrations/0028_precio_teclab_ab.sql', import.meta.url), 'utf8');
  const lista = nombre => migracion.match(new RegExp(`${nombre} IN \\(([^)]*)\\)`))[1]
    .split(',').map(v => v.trim().replace(/'/g, ''));
  assert.deepEqual(lista('variante'), [...PRECIO_TECLAB_AB_VARIANTES]);
  assert.deepEqual(lista('evento'), [...PRECIO_TECLAB_AB_EVENTOS]);
  assert.ok(MAXIMO_POR_IP > 0);
});

test('el botón destacado no cambia el destino y la confirmación animada respeta movimiento reducido', () => {
  const detalle = readFileSync(new URL('../../components/carreras/career-detail.tsx', import.meta.url), 'utf8');
  const formulario = readFileSync(new URL('../../components/carreras/formulario-rapido.tsx', import.meta.url), 'utf8');
  const estilos = readFileSync(new URL('../../estilos/carreras/career-detail-teclab.css', import.meta.url), 'utf8');
  assert.match(detalle, /href=\{\`#\$\{ANCLA_PRECIO\}\`}\s+className="career-button career-button--precio"/);
  assert.match(estilos, /html\[data-precio-teclab-ab="destacado"\].*\.career-button--precio/);
  assert.match(formulario, /Un asesor se comunicará a la brevedad\./);
  assert.match(estilos, /prefers-reduced-motion:\s*reduce/);
  assert.match(estilos, /career-form-rapido-check-trazo/);
});

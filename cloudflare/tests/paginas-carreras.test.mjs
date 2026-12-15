import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { crearD1, insertarCarrera } from './helpers/d1.mjs';
import { carrerasPublicas, carreraPorSlug, catalogoLiviano, fichaPublica } from '../src/datos/carreras.ts';
import { redirectCarrera } from '../src/entrega/redirects-carreras.ts';

test('redirects de fichas conservan destinos y códigos, sin ampliar a otras familias', () => {
  // La lista salió de next.config.ts cuando se migró; ese sitio ya no existe y
  // el Worker es la fuente. Estos casos fijan el contrato publicado.
  const casos = [
    ['curso-de-actualizacion-profesional-en-inteligencia-artificial', '/', 301],
    ['curso-en-actualizacion-profesional-en-inteligencia-artificial', '/', 301],
    ['licenciatura-en-agroinformatica', '/', 301],
    ['tecnicatura-superior-en-venta-directa', '/', 301],
    ['tecnicatura-superior-en-energias-renovables', '/', 301],
    ['diplomatura-en-bienestar-integral-herramientas-para-transformar-te', '/', 302],
    ['diplomatura-en-inteligencia-artificial', '/', 302],
    ['tecnicatura-superior-en-fintech', '/', 308],
    ['tecnicatura-superior-en-gestion-de-equipos-agiles-agile-coaching', '/teclab', 301],
    ['tecnicatura-superior-en-agile-coaching', '/teclab', 301],
    ['tecnicatura-superior-en-gestion-de-alimentos', '/teclab', 301],
    ['tecnicatura-superior-en-comercio-exterior', '/teclab', 301],
    ['tecnicatura-superior-en-recursos-humanos', '/teclab', 301],
    ['tecnicatura-superior-en-diseno-de-experiencia-de-usuario-user-experience', '/teclab', 301],
    ['tecnicatura-superior-en-administracion-de-riesgos-empresariales', '/teclab', 301],
    ['tecnicatura-superior-en-customer-experience', '/carreras/tecnicatura-superior-en-experiencia-del-cliente', 301],
    ['tecnicatura-en-videojuegos', '/carreras/siglo-21-video-juegos', 301],
  ];
  for (const [slug, destino, status] of casos) {
    assert.deepEqual(redirectCarrera(slug), { destino, status }, slug);
    assert.deepEqual(redirectCarrera(slug.toUpperCase()), { destino, status }, `${slug} en mayúsculas`);
  }
  assert.equal(redirectCarrera('inexistente'), null);
  assert.equal(redirectCarrera('tecnicatura-en-diseno-y-desarrollo-de-videojuegos'), null);
  assert.equal(redirectCarrera('licenciatura-en-administracion'), null);
});

test('fichas: proyección explícita, taxonomía, slug viejo y validación de slides', async t => {
  const { db } = await crearD1(t);
  await insertarCarrera(db, 1, { nombre: 'Administración', prefix: 'Licenciatura en', descuento_especial: '"PRIVADO"' });
  await insertarCarrera(db, 2, { nivel: 'Posgrado' });
  await insertarCarrera(db, 3, { activa: 0 });
  // Un nivel retirado no se sirve desde el sitio.
  await insertarCarrera(db, 4, { nivel: 'Identidad Argentina' });
  const filas = await carrerasPublicas(db);
  assert.deepEqual(filas.map(f => f.id), [1]);
  assert.equal(carreraPorSlug(filas, 'LICENCIATURA_EN_ADMINISTRACION').id, 1);
  assert.equal(carreraPorSlug(filas, "' OR 1=1 --"), undefined);
  assert.doesNotMatch(JSON.stringify(filas), /PRIVADO|descuento_especial/);
  await db.prepare('UPDATE carreras SET slides=?1 WHERE id=1').bind('[{"type":"desconocido"}]').run();
  await assert.rejects(carrerasPublicas(db), /Detalle inválido/);
});

test('la ficha procesa sólo su carrera y lista las demás en versión liviana', async t => {
  const { db } = await crearD1(t);
  await insertarCarrera(db, 1, { nombre: 'Administración', prefix: 'Licenciatura en', descuento_especial: '"PRIVADO"' });
  await insertarCarrera(db, 2, { nombre: 'Contador Público', prefix: null });
  await insertarCarrera(db, 3, { nombre: 'Oculta', activa: 0 });

  const completa = (await carrerasPublicas(db)).find(c => c.id === 1);
  const ficha = await fichaPublica(db, 'LICENCIATURA_EN_ADMINISTRACION');
  assert.deepEqual(ficha.carrera, completa, 'la ficha es idéntica a la del catálogo completo');
  assert.deepEqual(ficha.carreras.map(c => c.id), [1, 2]);
  assert.deepEqual(Object.keys(ficha.carreras[0]).sort(), ['duracion', 'id', 'nivel', 'nombre', 'prefix', 'proximamente']);
  assert.doesNotMatch(JSON.stringify(ficha), /PRIVADO|descuento_especial/);
  assert.equal(await fichaPublica(db, 'no-existe'), null);
  assert.deepEqual(await catalogoLiviano(db), ficha.carreras);

  // Slides inválidos en otra carrera ya no tiran abajo esta ficha; la suya sí falla.
  await db.prepare('UPDATE carreras SET slides=?1 WHERE id=2').bind('[{"type":"desconocido"}]').run();
  assert.equal((await fichaPublica(db, 'licenciatura-en-administracion')).carrera.id, 1);
  await assert.rejects(fichaPublica(db, 'contador-publico'), /Detalle inválido/);
});

test('licencias conservan copyright original y el build no contiene legajos', () => {
  for (const [archivo, titular] of [['Silkscreen','2001 The Silkscreen'], ['DMSans','2014 The DM Sans']]) {
    const texto = readFileSync(new URL(`../src/assets/OFL-${archivo}.txt`, import.meta.url), 'utf8');
    assert.ok(texto.startsWith(`Copyright ${titular}`));
    assert.match(texto, /SIL OPEN FONT LICENSE Version 1\.1/);
    assert.match(texto, /OTHER DEALINGS IN THE FONT SOFTWARE\./);
  }
  for (const nombre of readdirSync(new URL('../dist/client/_astro/', import.meta.url))) {
    if (!/\.(js|map|css)$/.test(nombre)) continue;
    const texto = readFileSync(new URL(`../dist/client/_astro/${nombre}`, import.meta.url), 'utf8');
    assert.ok(!texto.includes('ana.sintetica@example.invalid'), `legajo en asset ${nombre}`);
  }
});

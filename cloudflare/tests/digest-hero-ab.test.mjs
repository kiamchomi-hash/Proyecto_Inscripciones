import test from 'node:test';
import assert from 'node:assert/strict';
import { crearD1 } from './helpers/d1.mjs';
import { construirDigestHeroAb } from '../src/operativa/digest-hero-ab.ts';
import { enviarDigest } from '../src/operativa/digest.ts';

// El resumen diario de Telegram suma un mensaje con el A/B del formulario en el
// hero. Estas pruebas fijan el texto, que no salga vacío y que su falla no
// tumbe el resto del resumen.

const fila = (casa, variante, momento, veces) => ({ casa, variante, momento, veces });

test('sin actividad no hay mensaje', () => {
  assert.equal(construirDigestHeroAb('2026-12-21', []), null);
  assert.equal(construirDigestHeroAb('2026-12-21', [
    fila('teclab', 'a', 'visto', 0),
    fila('siglo21', 'b', 'envio', 0),
  ]), null);
});

test('el mensaje resume vistas y envíos por casa y variante', () => {
  const texto = construirDigestHeroAb('2026-12-21', [
    fila('teclab', 'a', 'visto', 12),
    fila('teclab', 'b', 'visto', 10),
    fila('teclab', 'b', 'envio', 1),
    fila('siglo21', 'a', 'visto', 16),
    fila('siglo21', 'b', 'visto', 11),
  ]);
  assert.equal(texto, [
    '🧪 *A/B del formulario en el hero del 21/12/2026*',
    '',
    '*Teclab*',
    'A: 12 vistas · 0 envíos (0,0%)',
    'B: 10 vistas · 1 envío (10,0%)',
    '',
    '*Siglo 21*',
    'A: 16 vistas · 0 envíos (0,0%)',
    'B: 11 vistas · 0 envíos (0,0%)',
  ].join('\n'));
});

test('sólo aparece la casa que tuvo actividad y las vistas sin envío no dividen por cero', () => {
  assert.equal(construirDigestHeroAb('2026-12-21', [
    fila('siglo21', 'b', 'visto', 1),
  ]), [
    '🧪 *A/B del formulario en el hero del 21/12/2026*',
    '',
    '*Siglo 21*',
    'A: 0 vistas · 0 envíos (n/d)',
    'B: 1 vista · 0 envíos (0,0%)',
  ].join('\n'));
});

test('el resumen diario suma el mensaje una vez y sale igual si la tabla falla', async t => {
  const { db } = await crearD1(t);
  const fecha = '2026-12-21';
  await db.batch([
    db.prepare(`INSERT INTO hero_ab(fecha, casa, variante, momento, veces)
      VALUES (?1, 'teclab', 'a', 'visto', 12), (?1, 'teclab', 'b', 'visto', 10),
             (?1, 'teclab', 'b', 'envio', 1)`).bind(fecha),
    db.prepare(`INSERT INTO hero_ab(fecha, casa, variante, momento, veces)
      VALUES (?1, 'siglo21', 'a', 'visto', 16)`).bind(fecha),
  ]);

  const mensajes = [];
  const telegram = async texto => { mensajes.push(texto); return 'enviado'; };
  const primero = await enviarDigest({ db, telegram, fecha });
  assert.equal(primero.heroAb, true);
  assert.equal(primero.enviados, 2);
  assert.equal(mensajes.length, 2);
  assert.match(mensajes[1], /A\/B del formulario en el hero del 21\/12\/2026/);
  assert.match(mensajes[1], /B: 10 vistas · 1 envío \(10,0%\)/);

  // El bloque ya enviado no se repite.
  const segundo = await enviarDigest({ db, telegram, fecha });
  assert.equal(segundo.enviados, 0);
  assert.equal(mensajes.length, 2);

  // Sin la tabla, el resumen de siempre sale igual.
  await db.prepare('DROP TABLE hero_ab').run();
  mensajes.length = 0;
  const caida = await enviarDigest({ db, telegram, fecha: '2026-12-22' });
  assert.equal(caida.heroAb, false);
  assert.equal(caida.enviados, 1);
  assert.equal(mensajes.length, 1);
});

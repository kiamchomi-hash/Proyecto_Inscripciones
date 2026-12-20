import test from 'node:test';
import assert from 'node:assert/strict';
import { crearD1 } from './helpers/d1.mjs';
import { construirDigestVocacionalCalendario } from '../src/operativa/digest-vocacional-calendario.ts';
import { enviarDigest } from '../src/operativa/digest.ts';

// El resumen diario de Telegram suma un mensaje con el test vocacional y el
// calendario. Estas pruebas fijan el texto, que no salga vacío y que su falla
// no tumbe el resto del resumen.

const datos = (cambios = {}) => ({
  embudo: [], ctas: [], salidas: [], whatsapp: [], ...cambios,
});

test('sin actividad no hay mensaje', () => {
  assert.equal(construirDigestVocacionalCalendario('2026-12-20', datos()), null);
});

test('el mensaje resume test y calendario con sus clics a otras páginas y WhatsApp', () => {
  const texto = construirDigestVocacionalCalendario('2026-12-20', datos({
    embudo: [
      { test: 'general', evento: 'vocacional-iniciado', veces: 5 },
      { test: 'general', evento: 'vocacional-pregunta', veces: 20 },
      { test: 'general', evento: 'vocacional-completado', veces: 2 },
      { test: 'teclab', evento: 'vocacional-iniciado', veces: 1 },
      { test: 'teclab', evento: 'vocacional-completado', veces: 1 },
    ],
    ctas: [
      { test: 'general', destino: 'carrera', etapa: 'preguntas', veces: 2 },
      { test: 'general', destino: 'inscripcion', etapa: 'resultado', veces: 1 },
      { test: 'general', destino: 'whatsapp', etapa: 'resultado', veces: 1 },
      { test: 'general', destino: 'oferta', etapa: 'resultado', veces: 1 },
      { test: 'teclab', destino: 'carrera', etapa: 'resultado', veces: 1 },
      { test: 'teclab', destino: 'oferta', etapa: 'resultado', veces: 1 },
    ],
    salidas: [
      { destino: 'oferta', salidas: 3 },
      { destino: 'teclab', salidas: 1 },
    ],
    whatsapp: [
      { origen: '/test-vocacional', movil: 1, clicks: 2 },
      { origen: '/test-vocacional/', movil: 0, clicks: 1 },
      { origen: '/calendario-academico', movil: 0, clicks: 1 },
    ],
  }));
  assert.equal(texto, [
    '📅 *Test vocacional y calendario del 20/12/2026*',
    '',
    '*Test vocacional Siglo 21*',
    'Iniciaron: 5 · Completaron: 2',
    'A otras páginas: ficha 2, preinscripción 1, oferta 1',
    'WhatsApp: 3 (2 desde el celular)',
    '',
    '*Test vocacional Teclab*',
    'Iniciaron: 1 · Completaron: 1',
    'A otras páginas: ficha 1, oferta 1',
    '',
    '*Calendario académico*',
    'Salidas: oferta 3, Teclab 1',
    'WhatsApp: 1',
  ].join('\n'));
});

test('sólo aparece la sección que tuvo actividad', () => {
  const soloCalendario = construirDigestVocacionalCalendario('2026-12-20', datos({
    salidas: [{ destino: 'carrera', salidas: 2 }],
  }));
  assert.equal(soloCalendario, [
    '📅 *Test vocacional y calendario del 20/12/2026*',
    '',
    '*Calendario académico*',
    'Salidas: ficha 2',
  ].join('\n'));

  const soloTest = construirDigestVocacionalCalendario('2026-12-20', datos({
    embudo: [{ test: 'general', evento: 'vocacional-iniciado', veces: 1 }],
  }));
  assert.equal(soloTest, [
    '📅 *Test vocacional y calendario del 20/12/2026*',
    '',
    '*Test vocacional Siglo 21*',
    'Iniciaron: 1 · Completaron: 0',
  ].join('\n'));
});

test('el resumen diario suma el mensaje una vez y sale igual si una tabla falla', async t => {
  const { db } = await crearD1(t);
  const fecha = '2026-12-19';
  await db.batch([
    db.prepare(`INSERT INTO vocacional_embudo(fecha, test, evento, pregunta, veces)
      VALUES (?1, 'general', 'vocacional-iniciado', 1, 3),
             (?1, 'general', 'vocacional-completado', 10, 1)`).bind(fecha),
    db.prepare(`INSERT INTO vocacional_ctas(fecha, test, destino, etapa, veces)
      VALUES (?1, 'general', 'carrera', 'preguntas', 1)`).bind(fecha),
    db.prepare(`INSERT INTO calendario_salidas(fecha, destino, salidas)
      VALUES (?1, 'oferta', 2)`).bind(fecha),
    db.prepare(`INSERT INTO whatsapp_clicks(fecha, origen, movil, canal, clicks)
      VALUES (?1, '/test-vocacional', 1, 'directo', 1),
             (?1, '/calendario-academico', 0, 'directo', 1)`).bind(fecha),
  ]);

  const mensajes = [];
  const telegram = async texto => { mensajes.push(texto); return 'enviado'; };
  const primero = await enviarDigest({ db, telegram, fecha });
  assert.equal(primero.vocacionalCalendario, true);
  assert.equal(primero.enviados, 2);
  assert.equal(mensajes.length, 2);
  assert.match(mensajes[1], /Test vocacional y calendario del 19\/12\/2026/);
  assert.match(mensajes[1], /A otras páginas: ficha 1/);
  assert.match(mensajes[1], /Salidas: oferta 2/);

  // El bloque ya enviado no se repite.
  const segundo = await enviarDigest({ db, telegram, fecha });
  assert.equal(segundo.enviados, 0);
  assert.equal(mensajes.length, 2);

  // Sin la tabla, el resumen de siempre sale igual.
  await db.prepare('DROP TABLE vocacional_ctas').run();
  mensajes.length = 0;
  const caida = await enviarDigest({ db, telegram, fecha: '2026-12-20' });
  assert.equal(caida.vocacionalCalendario, false);
  assert.equal(caida.enviados, 1);
});

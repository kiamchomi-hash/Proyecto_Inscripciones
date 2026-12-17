import test from 'node:test';
import assert from 'node:assert/strict';
import { registrarAlias } from './helpers/alias.mjs';
import { crearD1 } from './helpers/d1.mjs';

registrarAlias();
const { configEnvios, transportesProduccion, manejarColaProduccion,
  manejarProgramado, CRONES, COLA_EFECTOS } = await import('../src/operativa/produccion.ts');

test('sin credenciales no se arma ningún transporte: nada sale por defecto', () => {
  assert.deepEqual(configEnvios({}), {});
  assert.deepEqual(configEnvios({ APP_STAGE: 'produccion' }), {});
  // Un chat sin token tampoco habilita el canal, y la credencial del robot
  // retirado (GitHub) ya no arma ningún transporte aunque llegue en el entorno.
  assert.deepEqual(configEnvios({ TELEGRAM_CHAT_ID: '1' }), {});
  assert.deepEqual(configEnvios({ GITHUB_REPO: 'x/y', GITHUB_TOKEN: 'g' }), {});
  assert.deepEqual(transportesProduccion({}, {}), {});
});

test('cada canal aparece sólo con su credencial completa', () => {
  assert.deepEqual(configEnvios({ TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: 'c' }),
    { telegram: { token: 't', chatId: 'c' } });
  assert.deepEqual(configEnvios({ SMTP2GO_API_KEY: 'k' }), {});
  assert.deepEqual(configEnvios({ HUBSPOT_HABILITADO: 'no' }), {});
  assert.deepEqual(configEnvios({ HUBSPOT_HABILITADO: 'si' }), { hubspot: { habilitado: true } });
});

test('el binding de correo es el único camino: habilita el canal y nada más', () => {
  const email = { send: async () => ({ messageId: 'x' }) };
  assert.deepEqual(configEnvios({ EMAIL: email }), { email });
  // Una clave vieja de SMTP2GO ya no arma ningún canal.
  assert.deepEqual(configEnvios({ EMAIL: email, SMTP2GO_API_KEY: 'k' }), { email });
});

test('la operativa exige etapa de producción y la cola autorizada', async () => {
  const db = { prepare() { throw new Error('no debe consultar'); } };
  const lote = { queue: COLA_EFECTOS, messages: [] };
  for (const entorno of [{}, { DB: db }, { APP_STAGE: 'staging', DB: db },
    { APP_STAGE: 'local', DB: db }]) {
    await assert.rejects(manejarColaProduccion(lote, entorno), /sin configurar/);
  }
  await assert.rejects(
    manejarColaProduccion({ queue: 'otra-cola', messages: [] }, { APP_STAGE: 'produccion', DB: db }),
    /no autorizada/,
  );
});

test('un lote vacío no envía nada aunque haya credenciales', async () => {
  const db = {};
  let red = 0;
  const resumen = await manejarColaProduccion(
    { queue: COLA_EFECTOS, messages: [] },
    { APP_STAGE: 'produccion', DB: db, EMAIL: { send: async () => ({}) } },
    async () => { red += 1; return new Response('{}'); },
  );
  assert.equal(red, 0);
  assert.equal(resumen.total, 0);
});

test('los programados se despachan por expresión y una desconocida falla', async () => {
  const contexto = {
    db: null,
    secretoCron: 'secreto-de-prueba',
    origen: 'https://ensayo.invalid',
    buscar: async () => new Response('{}'),
  };
  await assert.rejects(manejarProgramado('7 3 * * *', contexto), /Cron no autorizado/);
  // El barrido sin base falla cerrado antes de tocar la cola.
  await assert.rejects(manejarProgramado(CRONES.efectos, contexto), /Barrido sin base/);

  // Sin transporte de vigilancia el handler responde 503 en vez de correr.
  const sinTransporte = await manejarProgramado(CRONES.vigilancia, { ...contexto, buscar: undefined });
  assert.equal(sinTransporte.tarea, 'vigilancia');
  assert.equal(sinTransporte.status, 503);

  // Con transporte simulado corre contra el doble: no hay red real.
  const vigilancia = await manejarProgramado(CRONES.vigilancia, contexto);
  assert.equal(vigilancia.status, 200);

  // Sin `CRON_SECRET` el handler falla cerrado (503) antes de tocar datos o red.
  const sinSecreto = await manejarProgramado(CRONES.newsletter, { ...contexto, secretoCron: undefined });
  assert.equal(sinSecreto.status, 503);
  assert.match(JSON.stringify(sinSecreto.cuerpo), /CRON_SECRET/);

  // El aviso a IndexNow tampoco corre sin base.
  await assert.rejects(manejarProgramado(CRONES.indexnow, contexto), /IndexNow sin base/);
});

test('los recordatorios de planes de ambas instituciones se envían en las tres fechas locales previstas', async () => {
  assert.equal(CRONES.recordatorioPlanesMarzoAgosto, '0 20 1 3,8 *');
  assert.equal(CRONES.recordatorioPlanesDiciembre, '0 20 15 12 *');

  const mensajes = [];
  for (const cron of [
    CRONES.recordatorioPlanesMarzoAgosto,
    CRONES.recordatorioPlanesDiciembre,
  ]) {
    const resultado = await manejarProgramado(cron, {
      db: null,
      secretoCron: 'secreto-de-prueba',
      origen: 'https://ensayo.invalid',
      buscar: async () => new Response('{}'),
      telegram: async texto => { mensajes.push(texto); return 'enviado'; },
    });
    assert.equal(resultado.status, 200);
    assert.deepEqual(resultado.cuerpo.avisos.map(aviso => aviso.status), [200, 200]);
  }

  assert.equal(mensajes.length, 4);
  assert.equal(mensajes.filter(texto => /planes de estudio.*Teclab/.test(texto)).length, 2);
  assert.equal(mensajes.filter(texto => /planes de estudio.*Siglo 21/.test(texto)).length, 2);
});

test('un fallo de un aviso no impide intentar ni reportar el otro', async () => {
  const mensajes = [];
  const resultado = await manejarProgramado(CRONES.recordatorioPlanesMarzoAgosto, {
    db: null,
    secretoCron: 'secreto-de-prueba',
    origen: 'https://ensayo.invalid',
    buscar: async () => new Response('{}'),
    telegram: async texto => {
      mensajes.push(texto);
      return texto.includes('Teclab') ? 'error HTTP 502' : 'enviado';
    },
  });

  assert.equal(mensajes.length, 2);
  assert.equal(resultado.status, 502);
  assert.deepEqual(resultado.cuerpo.avisos.map(aviso => aviso.status), [502, 200]);
});

test('el cron de vigilancia lee los precios de la base en vez de darlos por ausentes', async () => {
  const consultas = [];
  const db = {
    prepare(sql) {
      consultas.push(sql);
      return { all: async () => ({ results: [{ institucion: 'teclab', vigente_hasta: '2099-12-31' }] }) };
    },
  };
  const { status, cuerpo } = await manejarProgramado(CRONES.vigilancia, {
    db,
    secretoCron: 'secreto-de-prueba',
    origen: 'https://ensayo.invalid',
    buscar: async () => new Response('{}'),
  });
  assert.equal(status, 200);
  assert.ok(consultas.some(sql => sql.includes('precios_privados')),
    'el cron tiene que consultar precios_privados');
  const fallos = JSON.stringify(cuerpo.fallos ?? []);
  assert.ok(!fallos.includes('sin lector'), `la corrida no puede informar un lector ausente: ${fallos}`);
});

const { construirDigest, construirDigestDirectas, enviarDigest, fechaArgentina } = await import('../src/operativa/digest.ts');

test('el digest reproduce el texto del contrato, incluidos los bordes', () => {
  assert.equal(construirDigest('2026-10-25', []),
    '📊 *Resumen del 25/10/2026*\n\nSin aperturas de tarjetas ese día.');

  const uno = construirDigest('2026-10-25', [{ carrera: 'Abogacía', clicks: 1 }]);
  assert.match(uno, /👆 \*1\* apertura desde tarjetas en \*1\* carrera/);
  assert.match(uno, /🥇 Abogacía — \*1\*/);

  const muchos = construirDigest('2026-10-25', Array.from({ length: 12 }, (_, i) => ({
    carrera: i === 3 ? 'Gestión (RRHH) *especial*' : `Carrera ${i + 1}`,
    clicks: 12 - i,
  })));
  assert.match(muchos, /👆 \*78\* aperturas desde tarjetas en \*12\* carreras/);
  assert.match(muchos, /🥉 /);
  assert.match(muchos, /_y 2 carreras más_/);
  assert.ok(muchos.includes('Gestión (RRHH) \\*especial\\*'), 'el Markdown se escapa');
  assert.ok(!muchos.includes('13. '), 'no lista más de diez');
});

test('las aperturas directas usan su propio encabezado y lista completa', () => {
  const dos = construirDigestDirectas('2026-10-25', [
    { carrera: 'A', clicks: 1 }, { carrera: 'B', clicks: 1 },
  ]);
  assert.match(dos, /\*Aperturas directas del 25\/10\/2026\*/);
  assert.match(dos, /\*2\* aperturas directas en \*2\* carreras/);
  assert.match(dos, /1\. A — \*1\*/);
});

test('la fecha por defecto es ayer en Buenos Aires, no el día UTC', () => {
  // 2026-10-26T02:30Z todavía es 25/10 en Buenos Aires.
  const ahora = new Date('2026-10-26T02:30:00Z');
  assert.equal(fechaArgentina(0, ahora), '2026-10-25');
  assert.equal(fechaArgentina(-1, ahora), '2026-10-24');
});

test('el digest pide Markdown al canal y el resto sigue en texto plano', async t => {
  const { db } = await crearD1(t);
  const llamadas = [];
  const resultado = await manejarProgramado(CRONES.digest, {
    db, secretoCron: 's', origen: 'https://ensayo.invalid',
    buscar: async () => new Response('{}'),
    telegram: async (...args) => { llamadas.push(args); return 'enviado'; },
  });
  assert.equal(resultado.status, 200);
  assert.ok(llamadas.length > 0);
  assert.equal(llamadas[0][3], 'Markdown');
});

test('el digest no repite bloques ya enviados y reintenta sólo el faltante', async t => {
  const { db } = await crearD1(t);
  const fecha = '2026-10-25';
  await db.prepare(`INSERT INTO career_clicks(fecha, carrera, clicks, origen)
    VALUES (?1, 'Carrera A', 2, 'modal'), (?1, 'Carrera B', 1, 'directa')`).bind(fecha).run();
  const textos = [];
  let fallarDirecta = true;
  const telegram = async texto => {
    if (texto.includes('Aperturas directas') && fallarDirecta) return 'error';
    textos.push(texto);
    return 'enviado';
  };
  const primero = await enviarDigest({ db, telegram, fecha });
  assert.equal(primero.completo, false);
  assert.equal(primero.enviados, 1);
  assert.ok(textos.some(texto => texto.includes('Resumen del 25/10/2026')));

  fallarDirecta = false;
  const segundo = await enviarDigest({ db, telegram, fecha });
  assert.equal(segundo.completo, true);
  assert.equal(segundo.enviados, 1);
  assert.equal(textos.filter(texto => texto.includes('Resumen del 25/10/2026')).length, 1,
    'el resumen ya enviado no se repite');
  assert.equal(textos.filter(texto => texto.includes('Aperturas directas')).length, 1);

  const tercero = await enviarDigest({ db, telegram, fecha });
  assert.equal(tercero.completo, true);
  assert.equal(tercero.enviados, 0);
  assert.equal(textos.length, 2);
});

test('el cron del digest devuelve 503 si un bloque no salió', async t => {
  const { db } = await crearD1(t);
  const resultado = await manejarProgramado(CRONES.digest, {
    db, secretoCron: 's', origen: 'https://ensayo.invalid',
    buscar: async () => new Response('{}'),
    telegram: async () => 'error',
  });
  assert.equal(resultado.status, 503);
});

test('el cron del digest sin base o sin canal falla en vez de avisar vacío', async () => {
  const contexto = { db: null, secretoCron: 's', origen: 'https://ensayo.invalid', buscar: async () => new Response('{}') };
  await assert.rejects(manejarProgramado(CRONES.digest, contexto), /sin base/);
  await assert.rejects(manejarProgramado(CRONES.digest, { ...contexto, db: {} }), /sin canal/);
});

const { usuariosActivos: leerVisitantes } = await import('../src/operativa/analytics.ts');

test('visitantes: sólo con token, cuenta y sitio; nunca inventa un cero', async () => {
  const base = { token: 't', cuenta: 'c', siteTag: 's' };
  assert.equal(await leerVisitantes('2026-10-25', { ...base, token: '' }), null);
  assert.equal(await leerVisitantes('25/10/2026', base), null);

  const sinDatos = await leerVisitantes('2026-10-25', { ...base, buscar: async () => Response.json({ data: { viewer: { accounts: [{ rumPageloadEventsAdaptiveGroups: [] }] } } }) });
  assert.equal(sinDatos, null);

  const conDatos = await leerVisitantes('2026-10-25', { ...base, buscar: async () => Response.json({ data: { viewer: { accounts: [{ rumPageloadEventsAdaptiveGroups: [{ count: 40, sum: { visits: 12 }, dimensions: { date: '2026-10-25' } }] }] } } }) });
  assert.equal(conDatos, 12);

  const caida = await leerVisitantes('2026-10-25', { ...base, buscar: async () => { throw new Error('red'); } });
  assert.equal(caida, null);

  // La consulta pide la ventana explícita en UTC que corresponde al día
  // argentino (UTC−3): de 03:00Z a 03:00Z del día siguiente.
  let cuerpo = null;
  await leerVisitantes('2026-10-25', { ...base, buscar: async (_u, init) => { cuerpo = JSON.parse(init.body); return Response.json({ data: { viewer: { accounts: [{ rumPageloadEventsAdaptiveGroups: [] }] } } }); } });
  assert.equal(cuerpo.variables.desde, '2026-10-25T03:00:00Z');
  assert.equal(cuerpo.variables.hasta, '2026-10-26T03:00:00Z');
  assert.equal(cuerpo.variables.desdeFecha, '2026-10-25');
  assert.equal(cuerpo.variables.hastaFecha, '2026-10-26');
  assert.match(cuerpo.query, /rumPageloadEventsAdaptiveGroups/);
  assert.match(cuerpo.query, /datetime_geq: \$desde/);
  assert.match(cuerpo.query, /datetime_leq: \$hasta/);
});

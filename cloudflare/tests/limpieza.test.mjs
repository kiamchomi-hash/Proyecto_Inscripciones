import test from 'node:test';
import assert from 'node:assert/strict';
import { crearD1 } from './helpers/d1.mjs';
import { limpiarAnalitica } from '../src/operativa/limpieza.ts';

test('la limpieza borra analítica vieja y cupos vencidos y conserva lo reciente', async t => {
  const { db } = await crearD1(t);
  const hoy = await db.prepare("SELECT date('now') AS d").first('d');
  const ahora = await db.prepare("SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now') AS a").first('a');

  await db.batch([
    db.prepare('INSERT INTO career_clicks(fecha,carrera,clicks,origen) VALUES (?1,?2,1,?3)').bind('2000-01-01', 'Vieja', 'modal'),
    db.prepare('INSERT INTO career_clicks(fecha,carrera,clicks,origen) VALUES (?1,?2,1,?3)').bind(hoy, 'Nueva', 'modal'),
    db.prepare('INSERT INTO whatsapp_clicks(fecha,origen,movil,clicks) VALUES (?1,?2,0,1)').bind('2000-01-01', '/viejo'),
    db.prepare('INSERT INTO whatsapp_clicks(fecha,origen,movil,clicks) VALUES (?1,?2,0,1)').bind(hoy, '/nuevo'),
    db.prepare('INSERT INTO calendario_salidas(fecha,destino,salidas) VALUES (?1,?2,1)').bind('2000-01-01', 'oferta'),
    db.prepare('INSERT INTO calendario_salidas(fecha,destino,salidas) VALUES (?1,?2,1)').bind(hoy, 'oferta'),
    db.prepare('INSERT INTO vocacional_embudo(fecha,test,evento,pregunta,veces) VALUES (?1,?2,?3,1,1)').bind('2000-01-01', 'general', 'vocacional-iniciado'),
    db.prepare('INSERT INTO vocacional_embudo(fecha,test,evento,pregunta,veces) VALUES (?1,?2,?3,1,1)').bind(hoy, 'general', 'vocacional-iniciado'),
    db.prepare('INSERT INTO vocacional_ctas(fecha,test,destino,etapa,veces) VALUES (?1,?2,?3,?4,1)').bind('2000-01-01', 'general', 'carrera', 'resultado'),
    db.prepare('INSERT INTO vocacional_ctas(fecha,test,destino,etapa,veces) VALUES (?1,?2,?3,?4,1)').bind(hoy, 'general', 'carrera', 'resultado'),
    db.prepare('INSERT INTO hero_ab(fecha,casa,variante,momento,veces) VALUES (?1,?2,?3,?4,1)').bind('2000-01-01', 'teclab', 'b', 'visto'),
    db.prepare('INSERT INTO hero_ab(fecha,casa,variante,momento,veces) VALUES (?1,?2,?3,?4,1)').bind(hoy, 'teclab', 'b', 'visto'),
    db.prepare('INSERT INTO teclab_embudo(fecha,superficie,carrera,evento,paso,movil,veces) VALUES (?1,?2,?3,?4,?5,0,1)').bind('2000-01-01', 'modal', 'programacion', 'alcanzado', 'portada'),
    db.prepare('INSERT INTO teclab_embudo(fecha,superficie,carrera,evento,paso,movil,veces) VALUES (?1,?2,?3,?4,?5,0,1)').bind(hoy, 'modal', 'programacion', 'alcanzado', 'portada'),
    db.prepare('INSERT INTO form_rate_limits(key,window_started_at,request_count) VALUES (?1,?2,1)').bind('viejo', '2000-01-01T00:00:00.000Z'),
    db.prepare('INSERT INTO form_rate_limits(key,window_started_at,request_count) VALUES (?1,?2,1)').bind('nuevo', ahora),
  ]);

  assert.deepEqual(await limpiarAnalitica(db), { retencionDias: 400, cuposDias: 1 });

  for (const tabla of ['career_clicks', 'whatsapp_clicks', 'calendario_salidas', 'vocacional_embudo', 'vocacional_ctas', 'hero_ab', 'teclab_embudo']) {
    assert.equal(await db.prepare(`SELECT count(*) AS n FROM ${tabla} WHERE fecha = '2000-01-01'`).first('n'), 0, tabla);
    assert.equal(await db.prepare(`SELECT count(*) AS n FROM ${tabla} WHERE fecha = ?1`).bind(hoy).first('n'), 1, tabla);
  }
  assert.equal(await db.prepare("SELECT count(*) AS n FROM form_rate_limits WHERE key = 'viejo'").first('n'), 0);
  assert.equal(await db.prepare("SELECT count(*) AS n FROM form_rate_limits WHERE key = 'nuevo'").first('n'), 1);
});

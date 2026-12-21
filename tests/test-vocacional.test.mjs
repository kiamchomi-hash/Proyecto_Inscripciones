import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { puntuarRespuestas, ordenarAreas, recomendarPorArea, alternarSeleccion, porcentajeAfinidad, avanzarRespuestas, nombreVisible } from '../components/test-vocacional/resultado.ts';
import { getAreaForCarrera } from '../components/index/types.ts';

const preguntas = [
  { opciones: [{ areas: { tecnologia: 5 } }, { areas: { salud: 5 } }, { areas: { negocios: 5 } }] },
  { opciones: [{ areas: { tecnologia: 4 }, terminos: ['software'] }, { areas: { salud: 4 }, terminos: ['terapia'] }] },
];
const carreras = [
  { id: 1, area: 'tecnologia', nombre: 'Software', orden: 2 },
  { id: 2, area: 'tecnologia', nombre: 'Redes', orden: 1 },
  { id: 3, area: 'salud', nombre: 'Terapia', orden: 3 },
  { id: 4, area: 'negocios', nombre: 'Gestión', orden: 4 },
];

test('una selección múltiple conserva el peso total de una pregunta', () => {
  const { areas } = puntuarRespuestas(preguntas, [[0, 1, 2], [0, 1]]);
  assert.equal(areas.tecnologia, 5 / 3 + 2);
  assert.equal(areas.salud, 5 / 3 + 2);
  assert.equal(areas.negocios, 5 / 3);
});

test('volver y cambiar respuesta elimina afinidad y términos anteriores', () => {
  const antes = puntuarRespuestas(preguntas, [[0], [0]]);
  const despues = puntuarRespuestas(preguntas, [[1], [1]]);
  assert.deepEqual(antes.terminos, ['software']);
  assert.deepEqual(despues.areas, { salud: 9 });
  assert.deepEqual(despues.terminos, ['terapia']);
});

test('volver y avanzar sin cambios conserva la selección posterior', () => {
  const borrador = avanzarRespuestas([[0]], 1, [0, 2]);
  assert.deepEqual(borrador, [[0], [0, 2]]);
  const guardadas = [[0], [0, 2], [1]];
  assert.deepEqual(avanzarRespuestas(guardadas, 0, [0]), guardadas);
  assert.deepEqual(avanzarRespuestas(guardadas, 0, [1]), [[1]]);
  assert.deepEqual(puntuarRespuestas(preguntas, guardadas.slice(0, 1)).areas, { tecnologia: 5 });
});

test('el límite de selección se aplica también por teclado/clic repetido', () => {
  assert.deepEqual(alternarSeleccion([0, 1, 2], 3, 3), [0, 1, 2]);
  assert.deepEqual(alternarSeleccion([0, 1], 1, 3), [0]);
});

test('el porcentaje de afinidad es consistente entre cifra y medidor', () => {
  assert.equal(porcentajeAfinidad(0), 0);
  assert.equal(porcentajeAfinidad(12.5), 50);
  assert.equal(porcentajeAfinidad(30), 100);
});

test('las preguntas mantienen ambos botones y la última concluye al elegir', () => {
  const componente = readFileSync(new URL('../components/test-vocacional/test-vocacional.tsx', import.meta.url), 'utf8');
  const estilos = readFileSync(new URL('../estilos/test-vocacional/test-vocacional.css', import.meta.url), 'utf8');
  assert.match(componente, /const ultimaPregunta = paso === PREGUNTAS\.length - 1/);
  assert.match(componente, /setSeleccion\(\[indice\]\)/);
  assert.match(componente, /ultimaPregunta \? avanzar\(\[indice\]\)/);
  assert.match(componente, /disabled=\{ultimaPregunta \|\| seleccion\.length === 0\}/);
  assert.match(componente, /disabled=\{paso === 0\}/);
  assert.match(componente, /respuestas\.slice\(0, paso\)/);
  assert.match(componente, /siguientes\[paso \+ 1\] \?\? \[\]/);
  assert.match(componente, /setRespuestas\(avanzarRespuestas\(respuestas, paso, seleccion\)\)/);
  assert.doesNotMatch(estilos, /vocacional-back:disabled\s*\{\s*visibility: hidden/);
  assert.match(estilos, /\.vocacional-back:disabled/);
  assert.match(estilos, /\.vocacional-continue:disabled/);
});

test('muestra carreras de varias áreas de afinidad sin forzar una principal', () => {
  const afinidad = puntuarRespuestas(preguntas, [[0, 1], [0, 1]]);
  const ranking = ordenarAreas(afinidad.areas, carreras, carrera => carrera.area);
  const grupos = recomendarPorArea(ranking, carreras, carrera => carrera.area, afinidad.terminos, [], 3);
  assert.deepEqual(grupos.map(grupo => grupo.area), ['tecnologia', 'salud']);
  assert.deepEqual(grupos[0].carreras.map(carrera => carrera.id), [1, 2]);
  assert.deepEqual(grupos[1].carreras.map(carrera => carrera.id), [3]);
});

test('la selección múltiple usa casillas visibles y avanza con Siguiente', () => {
  const componente = readFileSync(new URL('../components/test-vocacional/test-vocacional.tsx', import.meta.url), 'utf8');
  const estilos = readFileSync(new URL('../estilos/test-vocacional/test-vocacional.css', import.meta.url), 'utf8');
  assert.doesNotMatch(componente, /Elegí hasta .* opciones y después continuá/);
  assert.match(componente, /aria-pressed=\{seleccion\.includes\(indice\)\}/);
  assert.match(componente, /vocacional-option-check/);
  assert.match(componente, />Siguiente<\/button>/);
  assert.match(estilos, /\.vocacional-option \.vocacional-option-check\s*\{/);
  assert.match(estilos, /\.vocacional-option\.is-selected \.vocacional-option-check\s*\{/);
  assert.match(estilos, /\.vocacional-option\.vocacional-option--multiple > \.vocacional-option-check\s*\{\s*display: grid;/);
});

test('el resultado conserva la tarjeta con áreas seleccionables, carreras y acciones', () => {
  const componente = readFileSync(new URL('../components/test-vocacional/test-vocacional.tsx', import.meta.url), 'utf8');
  const estilos = readFileSync(new URL('../estilos/test-vocacional/test-vocacional.css', import.meta.url), 'utf8');
  for (const clase of ['vocacional-areas', 'vocacional-area-nav', 'vocacional-careers-heading', 'vocacional-careers', 'vocacional-career-actions', 'vocacional-actions']) {
    assert.match(componente, new RegExp(`className=["\\x60]${clase}`));
    assert.match(estilos, new RegExp(`\\.${clase}\\s*\\{`));
  }
  assert.match(componente, /setAreaSeleccionada\(area\)/);
  assert.match(componente, /setCarreraPrincipalId\(carrera\.id\)/);
  assert.doesNotMatch(componente, /resultadoIntervenido|setInterval\(\(\) =>\s*\{\s*setAreaSeleccionada/);
  assert.doesNotMatch(estilos, /\.vocacional-result\s*\{\s*display: block; width: min\(1120px/);
});

test('el nombre visible no repite el prefijo de las tecnicaturas de Teclab', () => {
  assert.equal(
    nombreVisible({ nombre: 'Tecnicatura Superior en Gestión de Inteligencia Artificial y Transformación Digital', prefix: 'Tecnicatura Superior en' }),
    'Tecnicatura Superior en Gestión de Inteligencia Artificial y Transformación Digital',
  );
  assert.equal(nombreVisible({ nombre: 'Administración', prefix: 'Grado / Licenciatura en' }), 'Licenciatura en Administración');
  assert.equal(nombreVisible({ nombre: 'Abogacía', prefix: 'Grado' }), 'Abogacía');
});

test('la duración elegida manda sobre las coincidencias de términos', () => {
  const carreras = [
    { id: 1, nombre: 'Tecnicatura Superior en Redes Informáticas', nivel: 'Teclab - Tecnología', prefix: 'Tecnicatura Superior en', orden: 1 },
    { id: 2, nombre: 'Informática', nivel: 'Grado', prefix: 'Grado / Licenciatura en', orden: 2 },
  ];
  const grupos = recomendarPorArea(
    [['tecnologia', 10]], carreras, () => 'tecnologia', ['redes', 'informática'], ['Grado', 'Licenciatura'], 3,
  );
  assert.deepEqual(grupos[0].carreras.map(c => c.id), [2, 1]);
});

test('Antropología tiene área, Gestión Deportiva tiene opciones y no queda un «Menos de un año» sin oferta', () => {
  assert.equal(getAreaForCarrera({ nombre: 'Antropología Organizacional' }), 'rrhh');
  const componente = readFileSync(new URL('../components/test-vocacional/test-vocacional.tsx', import.meta.url), 'utf8');
  assert.match(componente, /deporte:\s*\d/);
  assert.match(componente, /'deportiv'/);
  assert.match(componente, /'antropología'/);
  assert.doesNotMatch(componente, /Menos de un año/);
});

test('la portada conserva la línea central y no la de la izquierda', () => {
  const css = readFileSync(new URL('../estilos/test-vocacional/test-vocacional.css', import.meta.url), 'utf8');
  const componente = readFileSync(new URL('../components/test-vocacional/test-vocacional.tsx', import.meta.url), 'utf8');
  const bloque = css.match(/\.vocacional-intro-copy\s*\{[^}]*\}/)?.[0] ?? '';
  assert.match(bloque, /border-right\s*:/);
  assert.doesNotMatch(bloque, /border-left\s*:/);
  const badges = css.match(/\.vocacional-lead-underline\s*\{[^}]*\}/)?.[0] ?? '';
  assert.match(badges, /background:\s*var\(--tv-cream\)/);
  assert.match(badges, /color:\s*#123b36/);
  assert.match(componente, />Empezar el test<\/button>/);
  assert.doesNotMatch(componente, /Empezar el test[^<]*<span/);
  assert.match(css, /\.vocacional-intro \.vocacional-button\s*\{[^}]*clip-path:\s*none/);
  assert.match(css, /\.vocacional-intro \.vocacional-button\s*\{\s*width:\s*100%/);
  assert.match(css, /\.vocacional-meta span\s*\{[^}]*flex:\s*1 1 0/);
  assert.match(css, /\.vocacional-meta span\s*\{[^}]*background:\s*var\(--tv-cyan\)/);
});

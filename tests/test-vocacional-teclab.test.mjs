import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PREGUNTAS, PERFILES, perfilDe, puntuar, hayEmpateEnPrimero,
} from '../components/test-vocacional-teclab/puntaje.ts';

// Las 27 carreras activas de Teclab (D1, 20/12/2026). El test no puede leer
// producción: esta lista fija que cada una tenga un perfil propio y que no
// queden perfiles de carreras dadas de baja.
const VIGENTES = [
  'Tecnicatura Superior en Programación',
  'Tecnicatura Superior en Data Science',
  'Tecnicatura Superior en Quality Assurance',
  'Tecnicatura Superior en Redes Informáticas',
  'Tecnicatura Superior en Seguridad Informática',
  'Tecnicatura Superior en Cloud Administration',
  'Tecnicatura Superior en Desarrollo de Videojuegos',
  'Tecnicatura Superior en Diseño de Producto Digital',
  'Tecnicatura Superior en Gestión de Inteligencia Artificial y Transformación Digital',
  'Tecnicatura Superior en Diseño y Desarrollo de Inteligencia Artificial',
  'Tecnicatura Superior en Marketing Digital',
  'Tecnicatura Superior en Inbound Marketing',
  'Tecnicatura Superior en Experiencia del Cliente',
  'Tecnicatura Superior en Gestión Contable',
  'Tecnicatura Superior en Administración de Negocios Digitales Financieros',
  'Tecnicatura Superior en Seguros',
  'Tecnicatura Superior en Gestión Agraria',
  'Tecnicatura Superior en Relaciones Laborales',
  'Tecnicatura Superior en Gestión Hotelera',
  'Tecnicatura Superior en Planificación y Organización de Eventos',
  'Tecnicatura Superior en Periodismo y Nuevas Tecnologías',
  'Tecnicatura Superior en Gestión de Proyectos Mineros',
  'Tecnicatura Superior en Gestión Ambiental',
  'Tecnicatura Superior en Higiene y Seguridad en el Trabajo',
  'Tecnicatura Superior en Administración de Empresas',
  'Tecnicatura Superior en Logística',
  'Tecnicatura Superior en Comercio Electrónico (e-commerce)',
];

const BAJAS = [
  'Tecnicatura Superior en Energías Renovables',
  'Tecnicatura Superior en Gestión de Alimentos',
  'Tecnicatura Superior en Comercio Exterior',
  'Tecnicatura Superior en Administración de Riesgos Empresariales',
  'Tecnicatura Superior en Diseño de Experiencia de Usuario (User Experience)',
  'Tecnicatura Superior en Agile Coaching',
  'Tecnicatura Superior en Recursos Humanos',
];

test('cada carrera vigente tiene un perfil propio y las dadas de baja no tienen perfil', () => {
  const perfiles = VIGENTES.map(nombre => perfilDe({ nombre }));
  perfiles.forEach((perfil, i) => assert.ok(perfil, `${VIGENTES[i]} sin perfil`));
  assert.equal(new Set(perfiles).size, VIGENTES.length);
  assert.equal(PERFILES.length, VIGENTES.length);
  for (const nombre of BAJAS) assert.equal(perfilDe({ nombre }), null, nombre);
});

test('las dos carreras de IA no comparten perfil', () => {
  assert.equal(
    perfilDe({ nombre: 'Tecnicatura Superior en Gestión de Inteligencia Artificial y Transformación Digital' }),
    'gestion-inteligencia-artificial',
  );
  assert.equal(
    perfilDe({ nombre: 'Tecnicatura Superior en Diseño y Desarrollo de Inteligencia Artificial' }),
    'diseno-inteligencia-artificial',
  );
});

test('todos los perfiles pueden ganar solos, con reparto parejo y sin perfiles fantasma', () => {
  const ids = new Set(PERFILES.map(p => p.id));
  const usados = new Set();
  for (const pregunta of PREGUNTAS) {
    for (const opcion of pregunta.opciones) {
      for (const id of Object.keys(opcion.puntos)) {
        assert.ok(ids.has(id), `perfil inexistente en una opción: ${id}`);
        usados.add(id);
      }
    }
  }
  assert.deepEqual([...ids].filter(id => !usados.has(id)), []);

  const ganadores = new Set();
  const primera = new Map();
  const perfilPorNombre = new Map(VIGENTES.map(nombre => [nombre, perfilDe({ nombre })]));
  let total = 0, empates = 0;
  const respuestas = [];
  function recorrer(paso) {
    if (paso < PREGUNTAS.length) {
      PREGUNTAS[paso].opciones.forEach((_, i) => {
        respuestas[paso] = i;
        recorrer(paso + 1);
      });
      return;
    }
    total++;
    const puntos = puntuar(respuestas);
    const maximo = Math.max(...PERFILES.map(({ id }) => puntos[id] ?? 0));
    const mejores = PERFILES.filter(({ id }) => (puntos[id] ?? 0) === maximo);
    if (mejores.length === 1) ganadores.add(mejores[0].id);
    if (mejores.length > 1) empates++;
    let elegida = VIGENTES[0];
    let mejorPuntaje = -1;
    for (const nombre of VIGENTES) {
      const p = puntos[perfilPorNombre.get(nombre)] ?? 0;
      if (p > mejorPuntaje) { mejorPuntaje = p; elegida = nombre; }
    }
    primera.set(elegida, (primera.get(elegida) ?? 0) + 1);
  }
  recorrer(0);
  assert.deepEqual(PERFILES.map(({ id }) => id).filter(id => !ganadores.has(id)), []);
  assert.ok(empates / total < 0.2, `demasiados empates: ${(empates / total * 100).toFixed(1)}%`);
  for (const nombre of VIGENTES) {
    const share = (primera.get(nombre) ?? 0) / total;
    assert.ok(share >= 0.02 && share <= 0.06, `${nombre} queda fuera de rango: ${(share * 100).toFixed(2)}%`);
  }
});

test('hayEmpateEnPrimero no marca mayor afinidad si el segundo empató', () => {
  assert.equal(hayEmpateEnPrimero([]), false);
  assert.equal(hayEmpateEnPrimero([{ puntos: 5 }]), false);
  assert.equal(hayEmpateEnPrimero([{ puntos: 5 }, { puntos: 4 }]), false);
  assert.equal(hayEmpateEnPrimero([{ puntos: 5 }, { puntos: 5 }]), true);
});

test('la letra de cada opción se calcula y no se corta en la séptima', () => {
  const componente = readFileSync(new URL('../components/test-vocacional-teclab/test-vocacional-teclab.tsx', import.meta.url), 'utf8');
  assert.match(componente, /String\.fromCharCode\(65 \+ indice\)/);
  assert.doesNotMatch(componente, /const LETRAS = 'ABCDEF'/);
  assert.ok(PREGUNTAS.some(p => p.opciones.length === 7));
});

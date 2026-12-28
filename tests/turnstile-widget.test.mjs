import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const fuente = readFileSync(new URL('../components/turnstile-widget.tsx', import.meta.url), 'utf8');
const codigo = ts.transpileModule(fuente, { compilerOptions: {
  jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS,
} }).outputText;

// Ejecuta el componente y sus efectos con un iframe controlado, sin red.
function montar({ inmediato = true, ancho = 320, invisible = false } = {}) {
  const estados = [];
  const efectos = [];
  const timers = new Map();
  const eventos = new Map();
  let cursor = 0;
  let iframePresente = inmediato;
  let observar;
  let opciones;
  let redimensionar;
  let dibujos = 0;
  let vencidos = 0;
  let removido = false;
  let desconectado = false;
  const iframe = {
    addEventListener: (nombre, fn) => eventos.set(nombre, fn),
    removeEventListener: (nombre) => eventos.delete(nombre),
  };
  const contenedor = { clientWidth: ancho, querySelector: () => iframePresente ? iframe : null };
  const react = {
    useRef: (valor) => ({ current: valor === null ? contenedor : valor }),
    useState: (inicial) => {
      const indice = cursor++;
      if (!(indice in estados)) estados[indice] = inicial;
      return [estados[indice], (valor) => { estados[indice] = valor; }];
    },
    useEffect: (fn) => efectos.push(fn),
  };
  const jsx = (tipo, props) => ({ tipo, props });
  const exports = {};
  const contexto = {
    exports,
    require: (nombre) => nombre === 'react' ? react : nombre === 'react/jsx-runtime' ? { jsx, jsxs: jsx } : { default: () => null },
    process: { env: { NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'prueba' } },
    window: { turnstile: { render: (_, config) => { opciones = config; dibujos++; return 'widget'; }, remove: () => { removido = true; } } },
    document: { getElementById: () => null },
    MutationObserver: class {
      constructor(fn) { observar = fn; }
      observe() {}
      disconnect() { desconectado = true; }
    },
    ResizeObserver: class {
      constructor(fn) { redimensionar = fn; }
      observe() {}
      disconnect() {}
    },
    setTimeout: (fn) => { timers.set(1, fn); return 1; },
    clearTimeout: (id) => timers.delete(id),
  };
  vm.runInNewContext(codigo, contexto);
  const render = () => { cursor = 0; efectos.length = 0; return exports.default({ onVerify() {}, onExpire() { vencidos++; }, invisible }); };
  const inicial = render();
  const limpiezas = efectos.map(fn => fn());
  return {
    inicial, render, timers, eventos,
    insertar: () => { iframePresente = true; observar(); },
    cargar: () => eventos.get('load')?.(),
    cambiarAncho: (nuevo) => { contenedor.clientWidth = nuevo; redimensionar?.(); },
    limpiar: () => limpiezas.forEach(fn => fn?.()),
    get dibujos() { return dibujos; },
    get vencidos() { return vencidos; },
    get opciones() { return opciones; },
    get removido() { return removido; },
    get desconectado() { return desconectado; },
  };
}

function widget(arbol) { return arbol.props.children[1]; }

for (const ancho of [150, 250, 320]) {
  test(`el widget de ${ancho}px queda oculto hasta cargar, usa siempre la barra horizontal y se escala si no entra`, () => {
    const caso = montar({ ancho });
    assert.equal(caso.inicial.props.className, 'relative min-h-[71px]');
    const marcador = caso.inicial.props.children[0];
    assert.match(marcador.props.className, /\bz-10\b/);
    assert.match(marcador.props.className, /\binset-0\b/);
    assert.doesNotMatch(marcador.props.className, /w-\[150px\]|146px/);
    assert.equal(widget(caso.inicial).props.style?.visibility, 'hidden');
    assert.equal(widget(caso.inicial).props.style?.opacity, 0);
    caso.cargar();
    const listo = caso.render();
    assert.equal(listo.props.children[0], false);
    assert.equal(widget(listo).props.style.visibility, 'visible');
    assert.equal(widget(listo).props.style.opacity, 1);
    if (ancho < 300) {
      assert.equal(widget(listo).props.style.width, 300);
      assert.ok(Math.abs(widget(listo).props.style.zoom - ancho / 300) < 1e-9);
    } else {
      assert.equal(widget(listo).props.style.width, undefined);
      assert.equal(widget(listo).props.style.zoom, undefined);
    }
    assert.equal(caso.opciones.size, 'flexible');
    caso.limpiar();
  });
}

test('al cambiar el ancho se escala la misma barra sin volver a dibujar el widget ni descartar el token', () => {
  const caso = montar({ ancho: 320 });
  assert.equal(widget(caso.render()).props.style.zoom, undefined);
  caso.cambiarAncho(238);
  const angosto = caso.render();
  assert.equal(widget(angosto).props.style.width, 300);
  assert.ok(Math.abs(widget(angosto).props.style.zoom - 238 / 300) < 1e-9);
  assert.equal(caso.dibujos, 1);
  assert.equal(caso.vencidos, 0);
  assert.equal(caso.removido, false);
  caso.cambiarAncho(420);
  const ancho = caso.render();
  assert.equal(widget(ancho).props.style.width, undefined);
  assert.equal(widget(ancho).props.style.zoom, undefined);
  assert.equal(caso.dibujos, 1);
  caso.limpiar();
});

test('el componente no vuelve al tamaño compacto en ningún ancho', () => {
  assert.doesNotMatch(fuente, /['"]compact['"]/);
  assert.doesNotMatch(fuente, /146px/);
  assert.doesNotMatch(fuente, /ANCHO_MINIMO_FLEXIBLE/);
});

test('el fallback también revela un iframe insertado inmediatamente que nunca emite load', () => {
  const caso = montar();
  assert.equal(caso.timers.size, 1);
  caso.timers.get(1)();
  assert.equal(widget(caso.render()).props.style.visibility, 'visible');
  caso.limpiar();
});

test('un iframe tardío revela el widget y limpia la espera al cargar', () => {
  const caso = montar({ inmediato: false });
  caso.insertar();
  caso.cargar();
  assert.equal(caso.desconectado, true);
  assert.equal(caso.timers.size, 0);
  caso.limpiar();
  assert.equal(caso.eventos.size, 0);
  assert.equal(caso.removido, true);
});

test('el modo invisible no oculta los desafíos interactivos ni reserva marcador', () => {
  const caso = montar({ invisible: true });
  assert.equal(caso.inicial.props.style, undefined);
  assert.equal(caso.inicial.props.children, undefined);
  assert.equal(caso.opciones.appearance, 'interaction-only');
  caso.limpiar();
});

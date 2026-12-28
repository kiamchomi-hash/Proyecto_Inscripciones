import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function cargarWidget({ ancho = 320 } = {}) {
  const fuente = readFileSync(new URL('../src/entrega/TurnstileWidget.tsx', import.meta.url), 'utf8');
  const codigo = ts.transpileModule(fuente, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS } }).outputText;
  const efectos = [];
  const estados = [];
  const refs = [];
  let cursor = 0;
  let cursorRef = 0;
  let opciones;
  let redimensionar;
  const contenedor = {};
  const raiz = { clientWidth: ancho };
  const react = {
    useContext: () => ({ sitio: 'clave-publica-ficticia', demo: false }),
    useState: inicial => {
      const i = cursor++;
      if (!(i in estados)) estados[i] = typeof inicial === 'function' ? inicial() : inicial;
      return [estados[i], valor => { estados[i] = typeof valor === 'function' ? valor(estados[i]) : valor; }];
    },
    useRef: valor => {
      const i = cursorRef++;
      if (!(i in refs)) refs[i] = { current: valor ?? (i === 0 ? contenedor : i === 1 ? raiz : {}) };
      return refs[i];
    },
    useEffect: fn => efectos.push(fn),
  };
  const jsx = (tipo, props) => ({ tipo, props });
  const exports = {};
  const contexto = {
    exports,
    require: nombre => nombre === 'react' ? react : nombre === 'react/jsx-runtime' ? { jsx, jsxs: jsx } :
      nombre === './turnstile' ? { montarTurnstile: valor => { opciones = valor; return { desmontar() {} }; } } : {},
    ResizeObserver: class {
      constructor(fn) { redimensionar = fn; }
      observe() {}
      disconnect() {}
    },
    document: {}, window: {},
  };
  vm.runInNewContext(codigo, contexto);
  return {
    fuente,
    Exportado: props => { cursor = 0; cursorRef = 0; efectos.length = 0; return exports.default(props); },
    ejecutarEfectos: () => efectos.forEach(efecto => efecto()),
    redimensionar: nuevo => { raiz.clientWidth = nuevo; redimensionar?.(); },
    get opciones() { return opciones; },
  };
}

test('el componente publicado transmite el modo invisible y no usa el tamaño compacto', () => {
  const widget = cargarWidget();
  widget.Exportado({ onVerify() {}, invisible: true });
  widget.ejecutarEfectos();
  assert.equal(widget.opciones.invisible, true);
  assert.equal('medirCompacto' in widget.opciones, false);
  assert.equal('onDibujado' in widget.opciones, false);
});

test('el componente publicado pinta siempre la barra horizontal de 71 px', () => {
  const widget = cargarWidget();
  const arbol = widget.Exportado({ onVerify() {} });
  assert.equal(arbol.props.className, 'relative min-h-[71px]');
  const marcador = arbol.props.children[0];
  assert.match(marcador.props.className, /\binset-0\b/);
  assert.doesNotMatch(marcador.props.className, /w-\[150px\]|146px/);
  assert.doesNotMatch(widget.fuente, /['"]compact['"]|146px|ANCHO_MINIMO_FLEXIBLE/);
});

test('el componente publicado escala la barra cuando la tarjeta mide menos de 300 px', () => {
  const widget = cargarWidget({ ancho: 238 });
  widget.Exportado({ onVerify() {} });
  widget.ejecutarEfectos();
  const angosto = widget.Exportado({ onVerify() {} });
  const caja = angosto.props.children[1];
  assert.equal(caja.props.style.width, 300);
  assert.ok(Math.abs(caja.props.style.zoom - 238 / 300) < 1e-9);
  widget.redimensionar(320);
  const ancho = widget.Exportado({ onVerify() {} });
  assert.equal(ancho.props.children[1].props.style.width, undefined);
  assert.equal(ancho.props.children[1].props.style.zoom, undefined);
});

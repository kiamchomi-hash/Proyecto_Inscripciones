import test from 'node:test';
import assert from 'node:assert/strict';
import { cargarTypescript } from './helpers/cargar-typescript.mjs';

function cargarConJsPDFFalso() {
  const documentos = [];
  class JsPDFFalso {
    constructor() {
      this.llamadas = [];
      this.internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } };
      documentos.push(this);
    }
    setFont(...args) { this.llamadas.push(['setFont', ...args]); }
    setFontSize(...args) { this.llamadas.push(['setFontSize', ...args]); }
    setTextColor(...args) { this.llamadas.push(['setTextColor', ...args]); }
    setDrawColor(...args) { this.llamadas.push(['setDrawColor', ...args]); }
    setLineWidth(...args) { this.llamadas.push(['setLineWidth', ...args]); }
    setFillColor(...args) { this.llamadas.push(['setFillColor', ...args]); }
    line(...args) { this.llamadas.push(['line', ...args]); }
    rect(...args) { this.llamadas.push(['rect', ...args]); }
    circle(...args) { this.llamadas.push(['circle', ...args]); }
    addPage() { this.llamadas.push(['addPage']); }
    save(nombre) { this.llamadas.push(['save', nombre]); }
    splitTextToSize(texto, ancho) {
      // Parte en palabras para no superar el ancho pedido (~4,5 mm por carácter).
      const limite = Math.max(10, Math.floor(ancho / 4.5));
      const lineas = [];
      let actual = '';
      for (const palabra of texto.split(' ')) {
        const candidata = actual ? `${actual} ${palabra}` : palabra;
        if (candidata.length > limite && actual) {
          lineas.push(actual);
          actual = palabra;
        } else {
          actual = candidata;
        }
      }
      if (actual) lineas.push(actual);
      return lineas;
    }
    text(texto, x, y, opciones) {
      this.llamadas.push(['text', texto, x, y, opciones]);
    }
  }
  const { descargarPlanPDF } = cargarTypescript(
    new URL('../lib/plan-pdf.ts', import.meta.url),
    { jspdf: { default: JsPDFFalso, __esModule: true } },
  );
  return { descargarPlanPDF, documentos };
}

test('el título largo del plan se parte en varias líneas y corre el rótulo de abajo', async () => {
  const { descargarPlanPDF, documentos } = cargarConJsPDFFalso();
  await descargarPlanPDF([], 'Tecnicatura Superior en Gestión de Energías Renovables y Eficiencia Energética');
  const doc = documentos[0];
  const titulo = doc.llamadas.find(([metodo, texto]) => metodo === 'text' && Array.isArray(texto));
  assert.ok(titulo, 'el título debe escribirse como líneas devueltas por splitTextToSize');
  assert.ok(titulo[1].length > 1, 'el nombre largo debe ocupar más de una línea');
  assert.equal(titulo[3], 20, 'el título arranca en y=20');
  const rotulo = doc.llamadas.find(([metodo, texto]) => metodo === 'text' && texto === 'PLAN DE ESTUDIOS');
  assert.ok(rotulo);
  assert.equal(rotulo[3], 20 + 8 * titulo[1].length, 'PLAN DE ESTUDIOS baja tantas líneas como ocupe el título');
});

test('el título corto conserva el mismo espaciado de antes', async () => {
  const { descargarPlanPDF, documentos } = cargarConJsPDFFalso();
  await descargarPlanPDF([], 'Marketing Digital');
  const doc = documentos[0];
  const titulo = doc.llamadas.find(([metodo, texto]) => metodo === 'text' && Array.isArray(texto));
  assert.deepEqual(titulo[1], ['MARKETING DIGITAL']);
  const rotulo = doc.llamadas.find(([metodo, texto]) => metodo === 'text' && texto === 'PLAN DE ESTUDIOS');
  assert.equal(rotulo[3], 28, 'con una línea el rótulo sigue en y=28');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { ErrorCuerpoGrande, leerJsonAcotado } from '../src/api/cuerpo.ts';

const pedir = (body, headers = {}) => new Request('https://local.test/api', {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...headers },
  body,
});

test('lee un JSON dentro del tope, incluido el límite exacto', async () => {
  assert.deepEqual(await leerJsonAcotado(pedir('{"a":1}'), 100), { a: 1 });
  assert.deepEqual(await leerJsonAcotado(pedir('{"a":1}'), 7), { a: 1 });
});

test('rechaza antes de leer cuando Content-Length ya supera el tope', async () => {
  const request = pedir('{}', { 'content-length': '999' });
  await assert.rejects(leerJsonAcotado(request, 100), ErrorCuerpoGrande);
});

test('corta el stream cuando el cuerpo crece sin Content-Length', async () => {
  const cuerpo = new ReadableStream({
    start(controlador) {
      controlador.enqueue(new TextEncoder().encode('{"relleno":"'));
      controlador.enqueue(new TextEncoder().encode('x'.repeat(200)));
      controlador.enqueue(new TextEncoder().encode('"}'));
      controlador.close();
    },
  });
  const request = new Request('https://local.test/api', {
    method: 'POST', body: cuerpo, duplex: 'half',
  });
  await assert.rejects(leerJsonAcotado(request, 50), ErrorCuerpoGrande);
});

test('un Content-Length chico no saltea el corte del stream', async () => {
  const cuerpo = new ReadableStream({
    start(controlador) {
      controlador.enqueue(new TextEncoder().encode('{"relleno":"' + 'x'.repeat(200) + '"}'));
      controlador.close();
    },
  });
  const request = new Request('https://local.test/api', {
    method: 'POST', body: cuerpo, duplex: 'half', headers: { 'content-length': '10' },
  });
  await assert.rejects(leerJsonAcotado(request, 50), ErrorCuerpoGrande);
});

test('un Content-Length chico no saltea el corte del stream', async () => {
  const cuerpo = new ReadableStream({
    start(controlador) {
      controlador.enqueue(new TextEncoder().encode('{"relleno":"' + 'x'.repeat(200) + '"}'));
      controlador.close();
    },
  });
  const request = new Request('https://local.test/api', {
    method: 'POST', body: cuerpo, duplex: 'half', headers: { 'content-length': '10' },
  });
  await assert.rejects(leerJsonAcotado(request, 50), ErrorCuerpoGrande);
});

test('un JSON inválido sigue siendo SyntaxError', async () => {
  await assert.rejects(leerJsonAcotado(pedir('{"a":'), 100), SyntaxError);
});

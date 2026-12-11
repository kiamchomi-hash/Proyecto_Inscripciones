import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import qrcode from 'qrcode-generator';
import { numeroLegible, trazoQr } from '../lib/whatsapp-qr.ts';

test('el número del QR se lee como un teléfono argentino', () => {
  assert.equal(numeroLegible('5491132973801'), '+54 9 11 3297-3801');
  assert.equal(numeroLegible('12025550123'), '+12025550123');
  // La otra forma de la casa, con el + adelante, no puede quedar con dos comienzos.
  assert.equal(numeroLegible('+5491132973801'), '+54 9 11 3297-3801');
});

test('el trazo dibuja un cuadrado por módulo oscuro y nada más', () => {
  assert.equal(trazoQr([[true, false], [false, true]]), 'M0 0h1v1h-1zM1 1h1v1h-1z');
  assert.equal(trazoQr([[false]]), '');
});

test('un enlace de WhatsApp con mensaje entra en un QR legible', () => {
  const enlace = 'https://wa.me/5491132973801?text=' + encodeURIComponent('Hola, quiero inscribirme en la carrera *TECNICATURA SUPERIOR EN ADMINISTRACIÓN DE NEGOCIOS DIGITALES FINANCIEROS*');
  const qr = qrcode(0, 'M');
  qr.addData(enlace);
  qr.make();
  const n = qr.getModuleCount();
  // Versión 10 o menos (57 módulos): con 13,5rem de lado cada módulo sigue
  // midiendo más de 3 px.
  assert.ok(n >= 21 && n <= 57, String(n));
  // Patrón de ubicación arriba a la izquierda.
  assert.equal(qr.isDark(0, 0), true);
  assert.equal(qr.isDark(6, 6), true);
});

test('en la computadora el clic abre WhatsApp Web y muestra el QR', () => {
  const reparto = readFileSync('components/whatsapp-reparto.tsx', 'utf8');
  assert.match(reparto, /if \(!esDispositivoMovil\(\)\) \{[\s\S]*window\.open\(destino, '_blank', 'noopener,noreferrer'\);[\s\S]*setQr\(\{\s*enlace: destino,/);
  // En las superficies de Teclab la tarjeta toma sus colores.
  assert.match(reparto, /teclab: Boolean\(enlace\.closest\(SUPERFICIES_TECLAB\)/);
  // El QR se baja aparte, sólo cuando hace falta.
  assert.match(reparto, /import\('\.\/whatsapp-qr'\)\.catch\(/);
});

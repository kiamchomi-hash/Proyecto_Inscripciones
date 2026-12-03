import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildConsultaMessage, buildFaqMessage, buildSolicitudClaseMessage, formatDate,
} from '../cloudflare/src/operativa/mensajes.ts';
import { buildAperturasDirectasDigest } from '../lib/apertura-directa.ts';

const base = { created_at: '2026-08-23T22:00:00Z', nombre: 'Ana', apellido: 'Diaz', email: 'ana@x.com' };

test('los valores del lead no rompen el Markdown ni fabrican enlaces', () => {
  const mensaje = buildConsultaMessage({
    ...base, casa: 'siglo21', tipo_formulario: 'contacto',
    nombre: '[Ver legajo](https://evil.example)',
    carrera: 'Contador *urgente*',
    localidad: 'CABA\n📧 Email: falso@example.com',
  });

  // El `[` escapado impide que Telegram arme un enlace; el `*` queda literal.
  assert.ok(mensaje.includes('\\[Ver legajo](https://evil.example)'), mensaje);
  assert.ok(mensaje.includes('\\*urgente\\*'), mensaje);
  // El salto de línea no puede forjar un renglón nuevo en el aviso.
  assert.ok(!mensaje.includes('\n📧 Email: falso'), mensaje);
  // Las etiquetas propias siguen en Markdown.
  assert.ok(mensaje.includes('*Nombre:*') && mensaje.includes('*Carrera:*'), mensaje);
});

test('las preguntas y las clases también escapan los valores', () => {
  const faq = buildFaqMessage({
    created_at: base.created_at, titulo: '[*Título*]', descripcion: 'a_b', contacto: 'x@y.com', modo: 'publica',
  });
  assert.ok(faq.includes('\\[\\*Título\\*]'), faq);
  assert.ok(faq.includes('a\\_b'), faq);

  const clase = buildSolicitudClaseMessage({
    created_at: base.created_at, nombre: '_Ana_', telefono: '1122334455',
    dias: ['*Lunes*'], horarios: ['[9:00-10:00]'], bloqueo_semanal: false,
  });
  assert.ok(clase.includes('\\_Ana\\_'), clase);
  assert.ok(clase.includes('\\*Lunes\\*'), clase);
  assert.ok(clase.includes('\\[9:00-10:00]'), clase);
});

test('la carrera del precio visto también se escapa y cae al fallback si queda vacía', () => {
  const fila = { ...base, casa: 'teclab', tipo_formulario: 'preinscripcion', carrera: 'Tecnicatura en Programación' };
  const conEnlace = buildConsultaMessage(fila, {
    precioVisto: { carrera: '[Programación](https://evil.example)\n📧 Email: falso', created_at: '2026-08-22T18:30:00Z' },
  });
  assert.ok(conEnlace.includes('\\[Programación](https://evil.example)'), conEnlace);
  assert.ok(!conEnlace.includes('\n📧 Email: falso'), conEnlace);

  const soloControl = buildConsultaMessage(fila, {
    precioVisto: { carrera: '\u0007', created_at: '2026-08-22T18:30:00Z' },
  });
  assert.ok(soloControl.includes('*Vio el precio:* carrera no especificada'), soloControl);
});

test('un valor de sólo controles cae en los fallbacks del aviso', () => {
  const mensaje = buildConsultaMessage({
    ...base, casa: 'siglo21', tipo_formulario: 'contacto', carrera: '\u0007', localidad: '\u001b\u0007',
  });
  assert.ok(mensaje.includes('🎓 *Carrera:* No especificada'), mensaje);
  assert.ok(mensaje.includes('📍 *Localidad:* —'), mensaje);
});

test('el aviso dice de una si es preinscripcion y de que casa', () => {
  const pre = buildConsultaMessage({ ...base, casa: 'teclab', tipo_formulario: 'preinscripcion' });
  assert.ok(pre.startsWith('📝 *PREINSCRIPCIÓN — Teclab*'), pre.split('\n')[0]);

  const consulta = buildConsultaMessage({ ...base, casa: 'siglo21', tipo_formulario: 'contacto' });
  assert.ok(consulta.startsWith('💬 *Consulta — Siglo 21*'), consulta.split('\n')[0]);
});

test('el legajo para el usuario de Teclab se distingue de la preinscripción', () => {
  const usuario = buildConsultaMessage({
    ...base, casa: 'teclab', tipo_formulario: 'usuario',
    dni: '30111222', direccion: 'Mariano Moreno', colegio: 'Normal 5',
  });
  assert.ok(usuario.startsWith('🪪 *GENERAR USUARIO — Teclab*'), usuario.split('\n')[0]);
  assert.match(usuario, /📝 \*Datos del postulante\*/);
  assert.match(usuario, /🏠 \*Domicilio\*/);
  assert.match(usuario, /🎓 \*Estudios previos\*/);

  const corta = buildConsultaMessage({ ...base, casa: 'teclab', tipo_formulario: 'preinscripcion', provincia: 'Cordoba' });
  assert.match(corta, /🗺 \*Provincia:\* Cordoba/);
});

test('«Ver precio» y la autoinscripción no llegan como consulta', () => {
  const precio = buildConsultaMessage({ ...base, casa: 'teclab', tipo_formulario: 'precio' });
  assert.ok(precio.startsWith('👀 *Vio el precio — Teclab*'), precio.split('\n')[0]);

  const auto = buildConsultaMessage({ ...base, casa: 'teclab', tipo_formulario: 'autoinscripcion' });
  assert.ok(auto.startsWith('✅ *AUTOINSCRIPCIÓN — Teclab*'), auto.split('\n')[0]);
});

test('las filas viejas, sin casa, conservan el titulo de siempre', () => {
  // Anteriores al 23/08/2026: no sabemos de que casa vinieron y no se inventa.
  const viejo = buildConsultaMessage(base);
  assert.ok(viejo.startsWith('📚 *Nueva consulta de carrera*'));
});

test('el legajo se arma con lo que trajo la fila, no con una lista fija', () => {
  const mensaje = buildConsultaMessage({
    ...base, casa: 'siglo21', tipo_formulario: 'preinscripcion',
    dni: '30111222', barrio: 'Lugano', torre: 'B',
    // Una columna que hoy no existe: el aviso tiene que mostrarla igual, en vez
    // de tragarsela por no estar en una lista.
    columna_futura: 'un dato nuevo',
  });
  assert.match(mensaje, /🪪 \*Documento:\* 30111222/);
  assert.match(mensaje, /📍 \*Barrio:\* Lugano/);
  assert.match(mensaje, /🏢 \*Torre:\* B/);
  assert.match(mensaje, /\*columna_futura:\* un dato nuevo/);
});

test('la preinscripción muestra nacimiento en día/mes/año y ordena los datos como el formulario', () => {
  const mensaje = buildConsultaMessage({
    ...base, casa: 'teclab', tipo_formulario: 'preinscripcion',
    carrera: 'Gestión de la Empresa Agraria',
    fecha_nacimiento: '2008-10-13', localidad_nacimiento: 'Correa, Santa Fe',
    nacionalidad: 'Argentina', tipo_documento: 'DNI', dni: '35250845',
    sexo: 'Masculino', estado_civil: 'Soltero', direccion: 'Mariano Moreno',
    direccion_numero: '1357', localidad: 'Villa Lugano', nivel_estudios: 'Secundario',
    colegio_localidad: 'Correa, Santa Fe', colegio: 'Escuela de Enseñanza Media',
  });
  const orden = [
    '📝 *Datos del postulante*',
    '👤 *Nombre:* Ana',
    '👤 *Apellido:* Diaz',
    '🎂 *Nacimiento:* 13/10/2008',
    '🌎 *Lugar de nacimiento:* Correa, Santa Fe',
    '🏳 *Nacionalidad:* Argentina',
    '🪪 *Tipo de doc.:* DNI',
    '🪪 *Documento:* 35250845',
    '⚧ *Sexo:* Masculino',
    '💍 *Estado civil:* Soltero',
    '📧 *Email:* ana@x.com',
    '📱 *Teléfono:* —',
    '🎓 *Carrera:* Gestión de la Empresa Agraria',
    '🏠 *Domicilio*',
    '🏠 *Calle:* Mariano Moreno',
    '🔢 *Número:* 1357',
    '📍 *Localidad:* Villa Lugano',
    '🎓 *Estudios previos*',
    '🎓 *Nivel de estudios:* Secundario',
    '🏫 *Localidad del colegio:* Correa, Santa Fe',
    '🏫 *Colegio:* Escuela de Enseñanza Media',
  ];
  let anterior = -1;
  for (const linea of orden) {
    const indice = mensaje.indexOf(linea);
    assert.ok(indice > anterior, `Orden incorrecto o falta «${linea}»:\n${mensaje}`);
    anterior = indice;
  }
  assert.doesNotMatch(mensaje, /Nacimiento:.*2008-10-13/);
});

test('lo vacio no ensucia el aviso', () => {
  const mensaje = buildConsultaMessage({ ...base, casa: 'siglo21', tipo_formulario: 'contacto', dni: null, torre: '' });
  assert.ok(!mensaje.includes('Documento'));
  assert.ok(!mensaje.includes('Torre'));
  // Un contacto pelado no trae seccion de legajo.
  assert.ok(!mensaje.includes('Datos del legajo'));
});

test('el lead que ya vio el precio llega marcado, con la carrera y cuándo', () => {
  const fila = { ...base, casa: 'teclab', tipo_formulario: 'preinscripcion', carrera: 'Tecnicatura en Programación' };
  const precioVisto = { carrera: 'Tecnicatura en Programación', created_at: '2026-08-22T18:30:00Z' };
  const mensaje = buildConsultaMessage(fila, { precioVisto });
  const lineas = mensaje.split('\n');
  assert.equal(lineas[0], '🔥 *YA VIO EL PRECIO*');
  // La cabecera de siempre sigue ahí, abajo de la marca.
  assert.equal(lineas[1], '📝 *PREINSCRIPCIÓN — Teclab*');
  assert.ok(lineas.includes(`👀 *Vio el precio:* Tecnicatura en Programación el ${formatDate(precioVisto.created_at)}`), mensaje);
});

test('sin precio visto el aviso sale idéntico al de siempre', () => {
  const fila = { ...base, casa: 'siglo21', tipo_formulario: 'contacto', carrera: 'Abogacía' };
  const deSiempre = buildConsultaMessage(fila);
  assert.equal(buildConsultaMessage(fila, { precioVisto: null }), deSiempre);
  assert.equal(buildConsultaMessage(fila, {}), deSiempre);
  assert.ok(!deSiempre.includes('YA VIO EL PRECIO'));
  assert.ok(!deSiempre.includes('*Vio el precio:*'));
});

test('el aviso de aperturas directas agrupa y cuenta por carrera', () => {
  const mensaje = buildAperturasDirectasDigest('2026-09-01', [
    { carrera: 'Licenciatura en Administración', clicks: 3 },
    { carrera: 'Abogacía', clicks: 1 },
  ]);
  assert.match(mensaje, /Aperturas directas del 01\/09\/2026/);
  assert.match(mensaje, /Licenciatura en Administración/);
  assert.match(mensaje, /\*3\*/);
  assert.match(mensaje, /\*4\* aperturas directas en \*2\* carreras/);
  assert.doesNotMatch(mensaje, /URL/);
});

test('los avisos usan singular cuando corresponde', () => {
  const mensaje = buildAperturasDirectasDigest('2026-09-01', [
    { carrera: 'Abogacía', clicks: 1 },
  ]);
  assert.match(mensaje, /\*1\* apertura directa en \*1\* carrera/);
  assert.doesNotMatch(mensaje, /aperturas directas/);
  assert.doesNotMatch(mensaje, /carreras/);
});

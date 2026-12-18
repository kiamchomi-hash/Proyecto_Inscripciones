#!/usr/bin/env node
// Corre uno de los chequeos automaticos sin ventana ni preguntas, guarda el log
// y deja un aviso en el escritorio SOLO si encontro algo.
//
// La idea es que esto salga gratis: los tres chequeos son programas de Node que
// no llaman a ningun modelo. El agente de Claude Code entra despues, a mano y
// solo cuando hay algo que interpretar.
//
//   node herramientas/vigilancia.mjs deps        (npm audit)
//   node herramientas/vigilancia.mjs smoke       (produccion)
//   node herramientas/vigilancia.mjs contenido   (D1)

import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { lookup } from 'node:dns/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

import { mandarAlTema } from './telegram-temas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const LOGS = path.join(RAIZ, 'herramientas', 'vigilancia-logs');
const ESTADO = path.join(LOGS, 'estado.json');
const AVISO = path.join(resolverEscritorio(), 'REVISAR-SITIO.txt');

// El escritorio no se llama igual en todos lados: en Windows es Desktop y en un
// Linux en espanol, Escritorio. La ruta real la declara XDG en user-dirs.dirs;
// si no hay nada de eso, cae al home, que siempre existe. Un aviso que nadie ve
// es lo mismo que no avisar, asi que esto no puede quedar hardcodeado.
function resolverEscritorio() {
  const home = os.homedir();

  if (process.env.XDG_DESKTOP_DIR) return process.env.XDG_DESKTOP_DIR;

  const config = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
  const userDirs = path.join(config, 'user-dirs.dirs');
  if (existsSync(userDirs)) {
    const linea = readFileSync(userDirs, 'utf8').match(/^\s*XDG_DESKTOP_DIR="(.+)"\s*$/m);
    if (linea) {
      const dir = linea[1].replace('$HOME', home);
      if (existsSync(dir)) return dir;
    }
  }

  for (const nombre of ['Desktop', 'Escritorio']) {
    const dir = path.join(home, nombre);
    if (existsSync(dir)) return dir;
  }

  return home;
}

const CHEQUEOS = {
  calidad: {
    titulo: 'Calidad web (accesibilidad, SEO y recorridos)',
    comando: 'npm run calidad -- --solo-web --visual',
    agente: 'auditor-web',
    necesitaRed: true,
    interpretar: interpretarCalidad,
  },
  deps: {
    titulo: 'Dependencias (npm audit)',
    comando: 'npm audit --json',
    agente: 'auditor-dependencias',
    necesitaRed: true,
    interpretar: interpretarAudit,
  },
  smoke: {
    titulo: 'Produccion (smoke)',
    comando: 'npm run smoke',
    agente: 'verificador-produccion',
    // El aviso por Telegram de este lo manda el cron del Worker
    // (cloudflare/src/api/vigilancia.ts), que corre cada 6 horas y no depende
    // de que esta máquina esté prendida. Repite el mensaje en cada corrida
    // mientras el fallo siga, a propósito (ver docs/herramientas.md); avisar
    // también desde acá duplicaría el mensaje en cada corrida. El archivo del
    // escritorio sí se sigue escribiendo: el smoke local mide además el peso
    // comprimido del HTML, que el cron no mira.
    avisaCron: true,
    necesitaRed: true,
  },
  contenido: {
    titulo: 'Contenido (D1)',
    comando: 'npm run auditar',
    agente: 'auditor-contenido',
    necesitaRed: true,
  },
  // Este deja informe siempre, avise o no: las sugerencias de SEO no son fallas
  // y no tienen que encender la alarma del escritorio todas las semanas. Solo
  // sale con codigo 1 ante algo que se rompio (una pagina que se cayo del
  // indice, una caida fuerte de trafico). El informe queda en
  // vigilancia-logs/seo-ultimo.md y lo lee el agente cuando se lo pide.
  seo: {
    titulo: 'SEO (Search Console)',
    comando: 'npm run seo',
    agente: 'estratega-seo',
    necesitaRed: true,
  },
};

const sello = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
};

const fechaLegible = () => new Date().toLocaleString('es-AR', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

// npm audit sale con codigo 1 por cualquier vulnerabilidad, asi que el codigo
// solo no distingue "una moderada en una devDependency" de "un RCE en produccion".
// Leemos el JSON para que el aviso diga algo util.
function interpretarAudit(salida) {
  let datos;
  try {
    datos = JSON.parse(salida);
  } catch {
    return { estado: 'indeterminado', resumen: 'npm audit no devolvio JSON (registro sin conexion o error de red).' };
  }
  if (datos.error) {
    return { estado: 'indeterminado', resumen: `npm audit fallo: ${datos.error.summary ?? 'error desconocido'}` };
  }

  const vulnerabilidades = Object.entries(datos.vulnerabilities ?? {});
  if (!vulnerabilidades.length) {
    return { estado: 'ok', resumen: 'Sin vulnerabilidades.' };
  }

  const lineas = vulnerabilidades.map(([nombre, v]) => {
    const titulos = (v.via ?? [])
      .filter((x) => typeof x === 'object')
      .map((x) => x.title)
      .slice(0, 2);
    const detalle = titulos.length ? ` — ${titulos.join(' / ')}` : '';
    return `  - ${nombre} (${v.severity})${detalle}`;
  });

  return {
    estado: 'problema',
    resumen: `${vulnerabilidades.length} paquete(s) con vulnerabilidades:\n${lineas.join('\n')}`,
  };
}

// `npm run calidad` corre once revisiones y la cola del log son las ultimas
// lineas de la ultima, que casi nunca es la que fallo. Leemos la linea de
// veredicto de cada una para que el aviso diga que se rompio y no un pedazo de
// log suelto. El nombre tecnico no le sirve a nadie en el telefono, asi que cada
// uno tiene su version en castellano.
const NOMBRES_CALIDAD = {
  'codigo': 'el codigo (lint, tipos y tests)',
  'dependencias': 'las dependencias',
  'contenido': 'el contenido de la base',
  'SEO Search Console': 'el informe de Search Console',
  'medicion': 'la medicion de leads',
  'produccion': 'produccion (rutas, cabeceras y redirects)',
  'SEO de paginas': 'el SEO de las paginas',
  'Chromium': 'la revision en Chromium (accesibilidad, recorridos y diseno)',
  'firefox': 'la revision en Firefox',
  'webkit': 'la revision en WebKit (Safari)',
};

// Se comparan sin acentos porque calidad.mjs los escribe y el log puede volver
// con otra codificacion segun la consola que lo haya corrido.
const sinAcentos = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '');

function nombreLegible(nombre) {
  const buscado = sinAcentos(nombre).toLowerCase();
  for (const [clave, legible] of Object.entries(NOMBRES_CALIDAD)) {
    if (sinAcentos(clave).toLowerCase() === buscado) return legible;
  }
  return nombre;
}

// Une con comas y una "y" al final, como se escribe de verdad.
function enumerar(partes) {
  if (partes.length === 1) return partes[0];
  return `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
}

function interpretarCalidad(salida) {
  const veredictos = [...(salida ?? '').matchAll(/^(.+?): (ok|fallo|no-verificado)\./gm)]
    .map(([, nombre, estado]) => ({ nombre: nombreLegible(nombre.trim()), estado }));

  if (!veredictos.length) {
    return { estado: 'indeterminado', resumen: 'La revision de calidad no llego a informar ninguna verificacion (mira el log).' };
  }

  const fallaron = veredictos.filter((v) => v.estado === 'fallo').map((v) => v.nombre);
  const sinVerificar = veredictos.filter((v) => v.estado === 'no-verificado').map((v) => v.nombre);
  const pasaron = veredictos.filter((v) => v.estado === 'ok').map((v) => v.nombre);

  if (!fallaron.length && !sinVerificar.length) {
    return { estado: 'ok', resumen: `Pasaron las ${veredictos.length} revisiones.` };
  }

  const lineas = [];
  if (fallaron.length) lineas.push(`Fallo ${enumerar(fallaron)}.`);
  // Falta una fuente o no se pudo mirar. No es una falla, pero tampoco un
  // aprobado: se nombra aparte para que no se lea como que esta todo bien.
  if (sinVerificar.length) lineas.push(`No se pudo verificar ${enumerar(sinVerificar)}.`);
  if (pasaron.length) lineas.push(`El resto paso bien: ${enumerar(pasaron)}.`);

  return {
    estado: fallaron.length ? 'problema' : 'indeterminado',
    resumen: lineas.join('\n'),
  };
}

// Se exporta solo para que tests/vigilancia.test.mjs pueda probar el texto del
// aviso sin correr ningun chequeo. main() sigue arrancando igual al importarse
// como script, que es como lo llaman las tareas programadas.
export { interpretarCalidad };

async function hayInternet() {
  // Host neutral a proposito: si preguntamos por el dominio propio, una caida
  // del sitio se confunde con una caida de la conexion.
  try {
    await lookup('github.com');
    return true;
  } catch {
    return false;
  }
}

function leerEstado() {
  if (!existsSync(ESTADO)) return {};
  try {
    return JSON.parse(readFileSync(ESTADO, 'utf8'));
  } catch {
    return {};
  }
}

// El archivo del escritorio se reconstruye entero en cada corrida a partir del
// estado de los tres chequeos: asi desaparece solo cuando ya no queda ninguno
// fallando, sin que haya que acordarse de borrarlo.
function escribirAviso(estado) {
  const fallando = Object.entries(estado).filter(([, v]) => v.estado === 'problema');

  if (!fallando.length) {
    if (existsSync(AVISO)) rmSync(AVISO);
    return;
  }

  const bloques = fallando.map(([clave, v]) => [
    `## ${CHEQUEOS[clave]?.titulo ?? clave}`,
    `Detectado: ${v.fecha}`,
    '',
    v.resumen,
    '',
    `Log completo: ${v.log}`,
    `Para que lo revise Claude Code: abrir el proyecto y pedirle el agente "${CHEQUEOS[clave]?.agente ?? clave}".`,
  ].join('\n'));

  const texto = [
    'REVISAR EL SITIO',
    '='.repeat(60),
    '',
    'Los chequeos automaticos encontraron algo. Este archivo se borra solo',
    'cuando vuelven a dar limpio.',
    '',
    bloques.join('\n\n' + '-'.repeat(60) + '\n\n'),
    '',
  ].join('\n');

  writeFileSync(AVISO, texto, 'utf8');
}

// Telegram avisa solo en los cambios de estado: cuando un chequeo pasa a fallar
// y cuando vuelve a dar limpio. Mientras se mantiene igual no manda nada. El
// archivo del escritorio si se reescribe en cada corrida, porque se mira cuando
// uno quiere; el mensaje al telefono interrumpe, asi que un chequeo diario que
// falla una semana tiene que ser un mensaje, no siete.
//
// "indeterminado" no dispara nada: no saber si hay un problema no es un problema.
function transicion(previo, ahora) {
  if (previo !== 'problema' && ahora === 'problema') return 'cayo';
  if (previo === 'problema' && ahora === 'ok') return 'recupero';
  return null;
}

// Telegram corta los mensajes en 4096 caracteres y el resumen puede ser la cola
// de un log largo.
function recortar(texto, tope) {
  const t = texto ?? '';
  return t.length <= tope ? t : `${t.slice(0, tope)}\n[...] (ver el log completo)`;
}

// Nunca cambia el codigo de salida ni corta el chequeo: el veredicto no puede
// depender de que Telegram conteste. Si falta la credencial no hay aviso y ya
// esta, el archivo del escritorio sigue siendo la red de abajo.
async function avisarTelegram(clave, veredicto, cambio) {
  if (!cambio) return;

  if (CHEQUEOS[clave]?.avisaCron) {
    console.log('El aviso por Telegram de este chequeo lo manda el cron del Worker.');
    return;
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) {
    console.log('Sin TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID: el aviso queda solo en el escritorio.');
    return;
  }

  const titulo = CHEQUEOS[clave]?.titulo ?? clave;
  const agente = CHEQUEOS[clave]?.agente ?? clave;

  const texto = cambio === 'cayo'
    ? [
        `FALLA: ${titulo}`,
        `siglo21sur.com`,
        fechaLegible(),
        '',
        recortar(veredicto.resumen, 3000),
        '',
        `Para revisarlo: abrir el proyecto en Claude Code y pedir el agente "${agente}".`,
      ].join('\n')
    : [
        `RESUELTO: ${titulo}`,
        `siglo21sur.com`,
        fechaLegible(),
        '',
        'El chequeo volvio a dar limpio.',
      ].join('\n');

  try {
    // Sin parse_mode a proposito: el resumen es la cola de un log y trae
    // guiones bajos, asteriscos y corchetes que romperian el Markdown.
    const r = await mandarAlTema({ token, chat, texto, tema: 'sistema' });
    if (!r.ok) {
      console.log(`Telegram respondio ${r.status}. El aviso quedo en el escritorio.`);
    }
  } catch (e) {
    console.log(`No se pudo avisar por Telegram (${e.message}). El aviso quedo en el escritorio.`);
  }
}

async function main() {
  const clave = process.argv[2];
  const chequeo = CHEQUEOS[clave];

  if (!chequeo) {
    console.error(`Chequeo desconocido: ${clave ?? '(ninguno)'}`);
    console.error(`Opciones: ${Object.keys(CHEQUEOS).join(', ')}`);
    process.exit(2);
  }

  mkdirSync(LOGS, { recursive: true });
  const log = path.join(LOGS, `${sello()}-${clave}.log`);

  if (chequeo.necesitaRed && !(await hayInternet())) {
    // Sin conexion no se puede concluir nada. Salteamos en vez de avisar: si no,
    // cada vez que la maquina arranca fuera de linea aparece una alarma falsa.
    writeFileSync(log, `${fechaLegible()}\nSin conexion a internet. Chequeo salteado.\n`, 'utf8');
    console.log('Sin conexion. Salteado.');
    process.exit(0);
  }

  const resultado = spawnSync(chequeo.comando, {
    cwd: RAIZ,
    shell: true,
    encoding: 'utf8',
    windowsHide: true,
  });

  const salida = `${resultado.stdout ?? ''}${resultado.stderr ?? ''}`;
  const codigo = resultado.status ?? 1;

  let veredicto;
  if (chequeo.interpretar) {
    veredicto = chequeo.interpretar(resultado.stdout ?? '');
  } else if (codigo === 0) {
    veredicto = { estado: 'ok', resumen: 'Todo en orden.' };
  } else {
    const cola = salida.trim().split('\n').slice(-15).join('\n');
    veredicto = { estado: 'problema', resumen: cola || `Salio con codigo ${codigo}.` };
  }

  writeFileSync(log, [
    `${chequeo.titulo} — ${fechaLegible()}`,
    `Comando: ${chequeo.comando}`,
    `Codigo de salida: ${codigo}`,
    `Veredicto: ${veredicto.estado}`,
    '='.repeat(60),
    '',
    salida,
  ].join('\n'), 'utf8');

  const estado = leerEstado();
  // El estado anterior se mira antes de pisarlo: de ahi sale si esto es una
  // novedad o el mismo problema de ayer.
  const cambio = transicion(estado[clave]?.estado, veredicto.estado);
  estado[clave] = { estado: veredicto.estado, resumen: veredicto.resumen, fecha: fechaLegible(), log };
  writeFileSync(ESTADO, JSON.stringify(estado, null, 2), 'utf8');

  escribirAviso(estado);
  await avisarTelegram(clave, veredicto, cambio);

  console.log(`${chequeo.titulo}: ${veredicto.estado}`);
  // Tres codigos, como el resto de los controles: 1 es una falla real, 2 es que
  // no se pudo verificar (no es un aprobado) y 0 es todo en orden.
  process.exit(veredicto.estado === 'problema' ? 1 : veredicto.estado === 'indeterminado' ? 2 : 0);
}

// Solo corre cuando se lo invoca como script. Importarlo (lo hace el test) no
// dispara ningun chequeo ni el process.exit del final.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

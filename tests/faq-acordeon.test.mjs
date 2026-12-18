import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { cargarTypescript } from './helpers/cargar-typescript.mjs';

const icono = props => React.createElement('svg', props);
const { default: FaqPage } = cargarTypescript('components/faq-page.tsx', {
  './icons': {
    WhatsAppIcon: icono,
    FacebookIcon: icono,
    InstagramIcon: icono,
    ChevronDownIcon: icono,
  },
  '@/components/turnstile-widget': { default: () => null, __esModule: true },
  '@/lib/sede': { MAPS_URL: 'https://example.test/mapa', MAPS_EMBED_SRC: 'https://example.test/embed', MAPS_TITLE: 'Mapa' },
  '@/lib/analytics': { trackPreguntaFaq: () => {} },
  '@/components/formularios/idempotencia': {
    useIdempotencia: () => ({ actual: () => 'idempotencia-sintetica', limpiar: () => {} }),
  },
});

test('cada pregunta del FAQ controla un panel que existe', () => {
  const html = renderToStaticMarkup(React.createElement(FaqPage));
  const controles = [...html.matchAll(/aria-controls="([^"]+)"/g)].map(m => m[1]);
  assert.ok(controles.length > 3, `se esperaban varios paneles, hay ${controles.length}`);
  for (const id of controles) {
    assert.ok(html.includes(`id="${id}"`), `falta el panel ${id}`);
  }
  const gatillos = [...html.matchAll(/aria-expanded="[^"]*"/g)].length;
  assert.equal(controles.length, gatillos);
});

test('el atajo al acordeón guarda el timeout en una ref, lo limpia al desmontar y abre con forma funcional', () => {
  const fuente = readFileSync(new URL('../components/faq-page.tsx', import.meta.url), 'utf8');
  assert.match(fuente, /const scrollTimerRef = useRef<ReturnType<typeof setTimeout> \| null>\(null\)/);
  const scrollToItem = fuente.match(/function scrollToItem[\s\S]*?\n  \}/)?.[0] ?? '';
  assert.ok(scrollToItem, 'no se encontró scrollToItem');
  assert.match(scrollToItem, /clearTimeout\(scrollTimerRef\.current\)/);
  assert.match(scrollToItem, /scrollTimerRef\.current = setTimeout\(/);
  assert.match(scrollToItem, /setOpenItems\(prev => \(prev\.has\(index\) \? prev : new Set\(prev\)\.add\(index\)\)\)/);
  assert.doesNotMatch(scrollToItem, /if \(!openItems\.has\(index\)\)/, 'no debe leer openItems del cierre');
  const limpieza = fuente.match(/useEffect\(\(\) => \(\) => \{[\s\S]*?\}, \[\]\);/)?.[0] ?? '';
  assert.ok(limpieza, 'no se encontró el efecto de limpieza');
  assert.match(limpieza, /clearTimeout\(scrollTimerRef\.current\)/);
});

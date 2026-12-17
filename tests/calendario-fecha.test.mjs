import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const fuente = readFileSync(new URL('../components/formularios/calendario-fecha.tsx', import.meta.url), 'utf8');

test('los años del calendario se calculan al montar y no al importar el módulo', () => {
  assert.doesNotMatch(fuente, /const ANIOS\s*=\s*Array\.from/, 'no debe haber una lista de años a nivel de módulo');
  assert.match(fuente, /function aniosHasta\(anioActual: number\)/);
  assert.match(fuente, /useEffect\(\(\) => \{\s*setAnioActual\(new Date\(\)\.getFullYear\(\)\);/);
  assert.match(fuente, /useMemo\(\s*\(\) => anioActual === null \? \[\] : aniosHasta\(anioActual\)/);
  assert.match(fuente, /\{anios\.map\(anio => <option/);
});

// D1 sobre bun:sqlite para los modelos de Tear. Sólo pruebas: nunca entra al Worker.
//
// Cada sentencia cede el turno antes de ejecutarse, como un round-trip a D1: así
// dos consumidores que corren a la vez se intercalan entre sentencia y sentencia,
// que es el grano real de una carrera en producción (D1 serializa cada sentencia,
// pero no lo que un Worker hace entre dos `await`).
import { Database } from 'bun:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MIGRACIONES = new URL('../../migrations/', import.meta.url).pathname;

type Valor = string | number | bigint | boolean | null | Uint8Array;
type Mutador = (sql: string) => string;

const ceder = () => new Promise<void>(resolve => queueMicrotask(resolve));

export function crearD1Sqlite({ mutar = (sql: string) => sql }: { mutar?: Mutador } = {}) {
  const sqlite = new Database(':memory:', { strict: false });
  sqlite.exec('PRAGMA foreign_keys = ON;');
  for (const archivo of readdirSync(MIGRACIONES).filter(a => a.endsWith('.sql')).sort()) {
    sqlite.exec(readFileSync(join(MIGRACIONES, archivo), 'utf8'));
  }

  const ejecutar = (sql: string, valores: Valor[]) => {
    const filas = sqlite.query(mutar(sql)).all(...(valores as never[])) as Record<string, unknown>[];
    const { c, id } = sqlite.query('SELECT changes() AS c, last_insert_rowid() AS id').get() as { c: number; id: number };
    // Como D1: una lectura informa 0 cambios, no el valor que quedó de la escritura anterior.
    const escribe = /^\s*(insert|update|delete|replace)\b/i.test(sql);
    return { results: filas, success: true, meta: { changes: escribe ? c : 0, last_row_id: id } };
  };

  const sentencia = (sql: string, valores: Valor[] = []) => ({
    sql,
    valores,
    bind: (...nuevos: Valor[]) => sentencia(sql, nuevos.map(v => (v === undefined ? null : v))),
    async all() { await ceder(); return ejecutar(sql, valores); },
    async run() { await ceder(); return ejecutar(sql, valores); },
    async first(columna?: string) {
      await ceder();
      const fila = ejecutar(sql, valores).results[0] ?? null;
      if (!fila) return null;
      return columna === undefined ? fila : (fila[columna] ?? null);
    },
    async raw() { await ceder(); return ejecutar(sql, valores).results.map(f => Object.values(f)); },
  });

  type Sentencia = ReturnType<typeof sentencia>;

  const db = {
    prepare: (sql: string) => sentencia(sql),
    async batch(sentencias: Sentencia[]) {
      await ceder();
      return sqlite.transaction(() => sentencias.map(s => ejecutar(s.sql, s.valores)))();
    },
    async exec(sql: string) { await ceder(); sqlite.exec(sql); return { count: 0, duration: 0 }; },
  };

  return { db: db as unknown as D1Database, sqlite };
}
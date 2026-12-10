// Modelo de Tear del outbox: avisos de leads consumidos por la cola y por el
// barrido del cron, a la vez. Corre con `npm run test:tear` (necesita Bun).
//
// Qué tiene que valer siempre, con cualquier orden y superposición de acciones:
// - un aviso que ya salió (`enviado`) o que pudo salir (`ambiguo`) no se vuelve a mandar;
// - cada llamada al proveedor quedó contada antes en `intentos`;
// - el estado de la fila cuenta lo que pasó en la última llamada;
// - en reposo no queda ningún reclamo puesto (la D1 de prueba no falla).
import { assert, choice, expect, host, test, type Choice } from '@anomaly/tear/mbt';
import { sentenciaInsertConsulta } from '../../src/api/filas.ts';
import { sentenciaEfectos, reintentar } from '../../src/operativa/outbox.ts';
import {
  consumirEfecto, consumirPendientes, ErrorAmbiguo, type PedidoTelegram, type Transportes,
} from '../../src/operativa/consumidores.ts';
import { crearD1Sqlite } from './d1-sqlite.ts';

type Resultado = 'enviado' | 'rechazado' | 'ambiguo' | 'sin-configurar';
type Act =
  | { op: 'cola'; efecto: number; resultado: Resultado }
  | { op: 'barrido'; resultado: Resultado }
  | { op: 'reintentar'; efecto: number };

interface Llamada { consulta: number; resultado: Resultado }
/** Llamadas al proveedor y reintentos aceptados, en el orden en que pasaron. */
type Evento = Llamada | { consulta: number; resultado: 'reintento' };
interface App { db: D1Database; llamadas: Llamada[]; historial: Evento[] }
interface Fila { id: number; consulta_id: number; estado: string; intentos: number }
interface Snap { filas: Fila[]; reclamos: number; llamadas: Llamada[]; historial: Evento[] }

const EFECTOS = [1, 2];
const RESULTADOS: Resultado[] = ['enviado', 'rechazado', 'ambiguo', 'sin-configurar'];

/**
 * Mutante para probar que el modelo detecta algo: el reclamo deja de excluir
 * (un segundo consumidor se lo roba) y el intento deja de exigir el token.
 */
const reclamoSinExclusion = (sql: string) => sql
  .replace('ON CONFLICT(efecto_id) DO NOTHING', 'ON CONFLICT(efecto_id) DO UPDATE SET token = excluded.token')
  .replace('?3 IS NULL OR EXISTS', '1 OR EXISTS');

function transportes(app: App, resultado: Resultado): Transportes {
  return {
    telegram: async (pedido: PedidoTelegram) => {
      app.llamadas.push({ consulta: Number(pedido.id), resultado });
      app.historial.push({ consulta: Number(pedido.id), resultado });
      if (resultado === 'ambiguo') throw new ErrorAmbiguo('timeout');
      return resultado;
    },
  };
}

const outbox = host<App, Act, string | null, Snap>({
  open: async ctx => {
    const { db } = crearD1Sqlite(ctx.bug === 'reclamo-sin-exclusion' ? { mutar: reclamoSinExclusion } : {});
    for (const n of EFECTOS) {
      await db.batch([
        sentenciaInsertConsulta(db, {
          carrera: 'Carrera sintética', casa: 'teclab', tipo_formulario: 'preinscripcion',
          email: `lead${n}@example.invalid`, telefono: '1111111111',
        }, false),
        sentenciaEfectos(db, [{ tipo: 'aviso-lead' }])!,
      ]);
    }
    return { db, llamadas: [], historial: [] };
  },
  act: async (app, a) => {
    if (a.op === 'cola') return consumirEfecto(app.db, a.efecto, transportes(app, a.resultado));
    if (a.op === 'barrido') {
      const r = await consumirPendientes(app.db, transportes(app, a.resultado));
      return `leidos:${r.leidos}`;
    }
    // En este modelo el efecto N es el aviso de la consulta N.
    if (!(await reintentar(app.db, a.efecto))) return 'sin-cambio';
    app.historial.push({ consulta: a.efecto, resultado: 'reintento' });
    return 'reintentado';
  },
  observe: async app => ({
    filas: (await app.db.prepare('SELECT id, consulta_id, estado, intentos FROM outbox ORDER BY id').all<Fila>()).results,
    reclamos: Number(await app.db.prepare('SELECT count(*) AS n FROM outbox_reclamos').first('n')),
    llamadas: [...app.llamadas],
    historial: [...app.historial],
  }),
});

export default test<Act, Record<string, never>, { outbox: typeof outbox }>({
  id: 'outbox-avisos',
  bug: 'reclamo-sin-exclusion',
  maxSteps: 10,
  concurrency: 2,
  hosts: { outbox },
  state: () => ({}),
  choices(): Choice<Act>[] {
    const opciones: Choice<Act>[] = [];
    for (const efecto of EFECTOS) {
      for (const resultado of RESULTADOS) opciones.push(choice<Act>({ op: 'cola', efecto, resultado }, 2));
      opciones.push(choice<Act>({ op: 'reintentar', efecto }));
    }
    for (const resultado of RESULTADOS) opciones.push(choice<Act>({ op: 'barrido', resultado }));
    return opciones;
  },
  act(w, a) {
    w.hosts.outbox.send(a);
  },
  check(w) {
    const { filas, reclamos, llamadas, historial } = w.snapshots.outbox;
    expect(reclamos, 'sin-reclamos-huerfanos').toEqual(0);
    for (const fila of filas) {
      const propias = llamadas.filter(l => l.consulta === fila.consulta_id);
      const cerrada = propias.findIndex(l => l.resultado === 'enviado' || l.resultado === 'ambiguo');
      assert(cerrada === -1 || cerrada === propias.length - 1, 'sin-envio-duplicado',
        `efecto ${fila.id}: ${propias.map(l => l.resultado).join(' → ')}`);
      expect(fila.intentos, 'intentos-cuentan-llamadas').toEqual(propias.length);
      // Un rechazo deja `error`; sólo un `reintentar` aceptado lo devuelve a `pendiente`.
      const ultimo = historial.filter(e => e.consulta === fila.consulta_id).at(-1)?.resultado;
      const esperado = ultimo === undefined || ultimo === 'sin-configurar' || ultimo === 'reintento' ? 'pendiente'
        : ultimo === 'rechazado' ? 'error' : ultimo;
      assert(fila.estado === esperado, 'estado-cuenta-el-ultimo-evento',
        `efecto ${fila.id}: estado ${fila.estado}, último evento ${ultimo ?? 'ninguno'}`);
    }
  },
});
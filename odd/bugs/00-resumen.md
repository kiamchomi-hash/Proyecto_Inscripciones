# Bugs del código — índice y estado (actualizado 18/12/2026)

Diez sesiones exploraron el repo por sectores; los hallazgos viven en los informes `01` a `10`.
Cada hallazgo cerrado lleva su línea de estado dentro del informe; el coordinador cotejó cada arreglo contra el código, corrió las pruebas del área y lo publicó.

## Informes

| # | Sector | Informe | Hallazgos |
| --- | --- | --- | --- |
| 1 | Formularios (escritura a D1) | `01-formularios.md` | 9 |
| 2 | API admin, auth y tracking | `02-api-auth.md` | 6 |
| 3 | Newsletter y bajas | `03-newsletter.md` | 7 |
| 4 | Vigilancia y recordatorios | `04-vigilancia-recordatorios.md` | 6 |
| 5 | Operativa, colas y outbox | `05-operativa.md` | 8 |
| 6 | Datos/D1 y migraciones | `06-datos-d1.md` | 6 |
| 7 | Entrega, routing y páginas | `07-entrega-routing.md` | 7 |
| 8 | Componentes React y `paginas/` | `08-componentes.md` | 9 |
| 9 | `lib/` transversal | `09-lib.md` | 8 |
| 10 | Herramientas y scripts | `10-herramientas.md` | 12 |

**Total: 78 hallazgos.**

## Estado

- **Arreglados: 70.** Verificación local y despliegue según el área; los cambios de datos/D1 tienen migración aplicada en producción (`0019` a `0024`).
- **Refutados: 4.** `01#6` (marca de agua), `07#1` (CSP duplicada), `07#5` (Oratoria `.md`, verificado que topykly redirige `/index.md` a `/`) y `09#1` (`unescapeHTML`).
- **No aplicados por decisión: 2.** `01#5` (el contacto de Siglo 21 mantiene celular obligatorio y teléfono mal escrito rebota) y `02#6` (el estado de configuración de la alerta se conserva).
- **Cerrados como política/histórico: 2.** `04#6` (el cron de vigilancia repite el aviso cada 6 h a propósito; comentario alineado con `docs/herramientas.md`) y `06#5` (SQL histórico de altas Teclab marcado «NO re-ejecutar»).

No quedan hallazgos abiertos en los informes.

## Migraciones aplicadas en D1 producción

- `0019_digest_envios.sql`: marca de bloques enviados del digest.
- `0020_indice_catalogo_nullslast.sql`: índice de expresión para `ORDER BY ifnull(orden, 2147483647), id`.
- `0021_baja_token.sql`: token de baja renovable con vencimiento (90 días) y ventana legada.
- `0022_newsletter_barrido.sql`: cursor rotativo del barrido del newsletter.
- `0023_normalizar_email_newsletter.sql`: normalización, índice único case-insensitive y triggers de email.
- `0024_formularios_idempotencia.sql`: claves de idempotencia por intento de envío.

## Cómo consultar los hallazgos

```bash
ls odd/bugs
rg -n '^## Hallazgo|Arreglado|No aplicado|Refutado|Parcial|Cerrado|Estado:' odd/bugs
```

Los hallazgos no tienen el mismo formato de estado en todos los archivos (algunos usan `- **Estado: arreglado …**` y otros `- **Arreglado …**`). Si surge uno nuevo: reproducirlo, agregar `## Hallazgo N` en el informe del sector con ubicación/qué falla/cómo se dispara/arreglo propuesto, y al cerrarlo actualizar la línea de estado y este resumen.

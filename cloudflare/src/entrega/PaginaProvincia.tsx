'use client';

import type { Articulo } from '../datos/novedades';
import FormularioProvincia from './FormularioProvincia';
import type { ConfigTurnstile } from './turnstile-contexto';

export interface SeccionProvincia {
  titulo: string;
  cuerpo: string;
}

function slugSeccion(i: number) {
  return 'seccion-' + (i + 1);
}

export default function PaginaProvincia({ novedad, provincia, intro, secciones, turnstile }: {
  novedad: Pick<Articulo, 'titulo' | 'extracto' | 'slug'>;
  provincia: string;
  intro: string;
  secciones: SeccionProvincia[];
  turnstile: ConfigTurnstile;
}) {
  return (
    <main className="prov-page">
      <header className="prov-header">
        <div className="prov-header-inner">
          <div className="prov-head">
            <div className="prov-head-copy">
              <p className="prov-kicker">Universidad Siglo 21 · {provincia}</p>
              <h1>{novedad.titulo}</h1>
              {novedad.extracto && <p className="prov-lede">{novedad.extracto}</p>}
            </div>
            <FormularioProvincia provincia={provincia} turnstile={turnstile} />
          </div>
        </div>
      </header>

      <div className="prov-layout">
        <aside className="prov-rail" aria-label="Secciones">
          <nav className="prov-toc">
            {secciones.map((s, i) => (
              <a key={i} href={'#' + slugSeccion(i)}>
                <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                {s.titulo}
              </a>
            ))}
          </nav>
        </aside>

        <main className="prov-main">
          {intro && (
            <div className="prov-intro prov-prose" dangerouslySetInnerHTML={{ __html: intro }} />
          )}
          {secciones.map((s, i) => (
            <section key={i} id={slugSeccion(i)} className="prov-section">
              <div className="prov-bignum" aria-hidden="true">{String(i + 1).padStart(2, '0')}</div>
              <div className="prov-sec-body">
                <h2>{s.titulo}</h2>
                <div className="prov-prose" dangerouslySetInnerHTML={{ __html: s.cuerpo }} />
                {/carreras/i.test(s.titulo) && (
                  <a className="prov-carreras-btn" href="/#carreras">
                    <span>Ver todas las carreras</span>
                    <span aria-hidden="true">→</span>
                  </a>
                )}
              </div>
            </section>
          ))}
        </main>
      </div>
    </main>
  );
}

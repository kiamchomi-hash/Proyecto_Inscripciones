'use client';

import type { Articulo } from '../datos/novedades';
import ImagenResponsiva from '@/components/imagenes/imagen-responsiva';
import { clasePortada } from '@/components/novedades/portada';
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
  novedad: Pick<Articulo, 'titulo' | 'extracto' | 'slug' | 'imagen_url'>;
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
              <div className="prov-kicker">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/imagenes/imagenes_cau/siglo21-marca.svg" alt="Universidad Siglo 21" />
                <span>{provincia}</span>
              </div>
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
          {novedad.imagen_url && (
            <div className="relative aspect-[3/1] overflow-hidden rounded-xl mb-6">
              <ImagenResponsiva ruta={novedad.imagen_url} alt={`Provincia de ${provincia}`} fill className={clasePortada(novedad.imagen_url)} sizes="(max-width: 960px) 100vw, 800px" />
            </div>
          )}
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
                  <div className="prov-oferta-btns">
                    <a className="prov-oferta-btn prov-oferta-btn--siglo" href="/#carreras">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="prov-oferta-logo prov-oferta-logo--siglo" src="/imagenes/imagenes_cau/siglo21-marca.svg" alt="Universidad Siglo 21" />
                      <span>Ver oferta Siglo 21</span>
                    </a>
                    <a className="prov-oferta-btn prov-oferta-btn--teclab" href="/teclab">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="prov-oferta-logo prov-oferta-logo--teclab" src="/imagenes/teclab/logo-teclab-oficial.svg" alt="Teclab" />
                      <span>Ver oferta Teclab</span>
                    </a>
                  </div>
                )}
              </div>
            </section>
          ))}
        </main>
      </div>
    </main>
  );
}

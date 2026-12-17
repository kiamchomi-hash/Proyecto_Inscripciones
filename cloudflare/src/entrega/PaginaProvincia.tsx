import type { Articulo } from '../datos/novedades';

export interface SeccionProvincia {
  titulo: string;
  cuerpo: string;
}

const WHATSAPP = 'https://wa.me/5491132973801';
const WA_PATH = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z';

function slugSeccion(i: number) {
  return 'seccion-' + (i + 1);
}

function WaIcon() {
  return (
    <svg className="prov-btn__icono" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d={WA_PATH} />
      <path d="M12 0C5.373 0 0 5.373 0 12c0 2.025.504 3.935 1.395 5.608L.054 23.395a.5.5 0 0 0 .611.611l5.787-1.341A11.94 11.94 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22a9.94 9.94 0 0 1-5.39-1.583l-.386-.232-3.437.797.813-3.437-.232-.386A9.94 9.94 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg className="prov-btn__icono" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export default function PaginaProvincia({ novedad, provincia, intro, secciones }: {
  novedad: Pick<Articulo, 'titulo' | 'extracto' | 'slug'>;
  provincia: string;
  intro: string;
  secciones: SeccionProvincia[];
}) {
  return (
    <main className="prov-page">
      <header className="prov-header">
        <div className="prov-header-inner">
          <nav className="prov-migas" aria-label="Migas de pan">
            <a href="/">Inicio</a>
            <span aria-hidden="true">/</span>
            <span>Estudiar online</span>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{provincia}</span>
          </nav>
          <div className="prov-header-main">
            <div className="prov-header-copy">
              <p className="prov-kicker">Universidad Siglo 21 · Cursada a distancia</p>
              <h1>{novedad.titulo}</h1>
              {novedad.extracto && <p className="prov-lede">{novedad.extracto}</p>}
            </div>
            <div className="prov-header-actions">
              <a className="prov-btn prov-btn--wa" href={WHATSAPP} target="_blank" rel="noopener nofollow"><WaIcon />Consultanos por WhatsApp</a>
              <a className="prov-btn prov-btn--line" href="/contacto">Dejar una consulta<ArrowIcon /></a>
            </div>
          </div>
          <ul className="prov-pills" aria-label="Datos de la guía">
            <li><span className="prov-pill-dot" aria-hidden="true" />Cursada a distancia</li>
            <li><span className="prov-pill-dot" aria-hidden="true" />Título oficial de validez nacional</li>
            <li><span className="prov-pill-dot" aria-hidden="true" />Guía de {provincia}</li>
          </ul>
        </div>
      </header>

      <div className="prov-layout">
        <div className="prov-content">
          {intro && (
            <div className="prov-intro prov-prose" dangerouslySetInnerHTML={{ __html: intro }} />
          )}
          {secciones.map((s, i) => (
            <section key={i} id={slugSeccion(i)} className={'prov-section prov-tono-' + (i % 5)}>
              <div className="prov-section-head">
                <span className="prov-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <h2>{s.titulo}</h2>
              </div>
              <div className="prov-prose" dangerouslySetInnerHTML={{ __html: s.cuerpo }} />
            </section>
          ))}
        </div>

        <aside className="prov-aside" aria-label="Secciones y consultas">
          <div className="prov-aside-inner">
            <nav className="prov-toc" aria-label="Secciones de la guía">
              <p className="prov-aside-title">En esta guía</p>
              {secciones.map((s, i) => (
                <a key={i} href={'#' + slugSeccion(i)} className={'prov-tono-' + (i % 5)}>
                  <span className="prov-toc-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  <span>{s.titulo}</span>
                </a>
              ))}
            </nav>
            <div className="prov-cta">
              <p className="prov-cta-title">¿Querés estudiar a distancia?</p>
              <p className="prov-cta-text">Consultá por las carreras de Siglo 21 y la inscripción desde tu provincia.</p>
              <a className="prov-btn prov-btn--wa" href={WHATSAPP} target="_blank" rel="noopener nofollow"><WaIcon />Consultanos por WhatsApp</a>
              <a className="prov-btn prov-btn--ghost" href="/contacto">Dejar una consulta<ArrowIcon /></a>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

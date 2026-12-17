import type { Articulo } from '../datos/novedades';

export interface SeccionProvincia {
  titulo: string;
  cuerpo: string;
}

const WHATSAPP = 'https://wa.me/5491132973801';

function slugSeccion(i: number) {
  return 'seccion-' + (i + 1);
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
              <a className="prov-btn prov-btn--wa" href={WHATSAPP} target="_blank" rel="noopener nofollow">Consultanos por WhatsApp</a>
              <a className="prov-btn prov-btn--line" href="/contacto">Dejar una consulta</a>
            </div>
          </div>
          <ul className="prov-pills" aria-label="Datos de la guía">
            <li>Cursada a distancia</li>
            <li>Título oficial de validez nacional</li>
            <li>Guía de {provincia}</li>
          </ul>
        </div>
      </header>

      <div className="prov-layout">
        <div className="prov-content">
          {intro && (
            <div className="prov-intro prov-prose" dangerouslySetInnerHTML={{ __html: intro }} />
          )}
          {secciones.map((s, i) => (
            <section key={i} id={slugSeccion(i)} className="prov-section">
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
                <a key={i} href={'#' + slugSeccion(i)}>{s.titulo}</a>
              ))}
            </nav>
            <div className="prov-cta">
              <p className="prov-cta-title">¿Querés estudiar a distancia?</p>
              <p className="prov-cta-text">Consultá por las carreras de Siglo 21 y la inscripción desde tu provincia.</p>
              <a className="prov-btn prov-btn--wa" href={WHATSAPP} target="_blank" rel="noopener nofollow">Consultanos por WhatsApp</a>
              <a className="prov-btn prov-btn--ghost" href="/contacto">Dejar una consulta</a>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

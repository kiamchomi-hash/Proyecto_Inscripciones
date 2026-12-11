//! Videos pendientes como app de escritorio: una ventana con el motor web del
//! sistema (WebKitGTK, vía wry) y nada más. La página la sigue armando
//! `herramientas/videos-pendientes.mjs`; acá sólo se abre, se guardan los
//! favoritos en `contenidos/favoritos.json` y se avisa cuando aparecen o
//! cambian archivos en `contenidos/<casa>/en-curso/`.

use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{Duration, Instant, SystemTime};

use tao::event::{Event, StartCause, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::window::WindowBuilder;
use wry::WebViewBuilder;

const CASAS: [&str; 4] = ["teclab", "siglo21", "cau", "identidad"];
const CADA: Duration = Duration::from_secs(3);

enum Aviso {
    Favoritos(String),
    Recargar,
}

/// Raíz del repo: el crate vive en herramientas/pendientes-app.
fn raiz() -> PathBuf {
    let manifiesto = Path::new(env!("CARGO_MANIFEST_DIR"));
    manifiesto.join("../..").canonicalize().unwrap_or_else(|_| manifiesto.join("../.."))
}

/// El node del sistema puede ser viejo (el script usa import.meta.dirname, de
/// Node 20.11): se prefiere el más nuevo de nvm.
fn node() -> PathBuf {
    let home = std::env::var("HOME").unwrap_or_default();
    let nvm = Path::new(&home).join(".nvm/versions/node");
    let mut versiones: Vec<(Vec<u32>, PathBuf)> = fs::read_dir(&nvm)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| {
            let nombre = e.file_name().to_string_lossy().trim_start_matches('v').to_string();
            let numeros: Vec<u32> = nombre.split('.').filter_map(|n| n.parse().ok()).collect();
            let bin = e.path().join("bin/node");
            bin.exists().then_some((numeros, bin))
        })
        .collect();
    versiones.sort();
    versiones.pop().map(|(_, b)| b).unwrap_or_else(|| PathBuf::from("node"))
}

fn salida() -> PathBuf {
    let base = std::env::var("XDG_RUNTIME_DIR").map(PathBuf::from).unwrap_or_else(|_| std::env::temp_dir());
    base.join("videos-pendientes-app.html")
}

/// Regenera la página con el script de siempre.
fn generar(raiz: &Path) {
    let estado = Command::new(node())
        .arg(raiz.join("herramientas/videos-pendientes.mjs"))
        .arg("--app")
        .arg(salida())
        .status();
    if let Err(e) = estado {
        let html = format!("<h1>No se pudo correr node</h1><p>{e}</p>");
        let _ = fs::write(salida(), html);
    }
}

/// URL file:// con cada byte fuera de lo seguro codificado (hay rutas con tildes).
fn url_de(ruta: &Path) -> String {
    let mut url = String::from("file://");
    for b in ruta.to_string_lossy().bytes() {
        if b.is_ascii_alphanumeric() || b"/-_.~".contains(&b) {
            url.push(b as char);
        } else {
            url.push_str(&format!("%{b:02X}"));
        }
    }
    url
}

/// Huella de en-curso: cantidad de archivos y fecha más nueva. Si cambia, hay novedades.
fn huella(raiz: &Path) -> (usize, SystemTime) {
    fn recorrer(dir: &Path, total: &mut usize, ultima: &mut SystemTime) {
        let Ok(entradas) = fs::read_dir(dir) else { return };
        for e in entradas.flatten() {
            let Ok(meta) = e.metadata() else { continue };
            if meta.is_dir() {
                recorrer(&e.path(), total, ultima);
            } else {
                *total += 1;
                if let Ok(m) = meta.modified() {
                    *ultima = (*ultima).max(m);
                }
            }
        }
    }
    let (mut total, mut ultima) = (0, SystemTime::UNIX_EPOCH);
    for casa in CASAS {
        recorrer(&raiz.join("contenidos").join(casa).join("en-curso"), &mut total, &mut ultima);
    }
    (total, ultima)
}

fn main() -> wry::Result<()> {
    // Con el renderizador DMABUF de WebKitGTK la mitad de la ventana quedaba en
    // blanco (30/11/2026); es el arreglo conocido de wry y Tauri en Linux.
    if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
        // SAFETY: todavía no hay otros hilos
        unsafe { std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1") };
    }
    // Al reproducir, la ventana se ponía verde y el video se tildaba
    // (1/12/2026): GStreamer elegía el decodificador por hardware VA-API
    // (vah264dec, rango primary+1), y sin el renderizador DMABUF sus cuadros
    // no llegan bien a la vista. Se bajan los decodificadores VA a rango 0
    // para que use el de software (avdec_h264), que para estos videos sobra.
    // Además, el video se sigue trabando con el sink de OpenGL sin DMABUF
    // (1/12/2026): WebKit usa entonces el sink común, que copia los cuadros
    // por CPU (de sobra para estos videos).
    if std::env::var_os("WEBKIT_GST_DISABLE_GL_SINK").is_none() {
        // SAFETY: todavía no hay otros hilos
        unsafe { std::env::set_var("WEBKIT_GST_DISABLE_GL_SINK", "1") };
    }
    if std::env::var_os("GST_PLUGIN_FEATURE_RANK").is_none() {
        // SAFETY: todavía no hay otros hilos
        unsafe {
            std::env::set_var(
                "GST_PLUGIN_FEATURE_RANK",
                "vah264dec:0,vah265dec:0,vavp8dec:0,vavp9dec:0,vampeg2dec:0,vajpegdec:0,vaapidecodebin:0",
            )
        };
    }
    let raiz = raiz();
    generar(&raiz);

    let event_loop = EventLoopBuilder::<Aviso>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    let window = WindowBuilder::new()
        .with_title("Videos pendientes")
        .with_inner_size(tao::dpi::LogicalSize::new(1300.0, 900.0))
        .build(&event_loop)
        .expect("no se pudo abrir la ventana");

    let builder = WebViewBuilder::new()
        .with_url(url_de(&salida()))
        // La página le habla a la app cambiando el título del documento
        // («app:favs:{…}» o «app:recargar»). El IPC de wry no sirve con
        // páginas file://: arma la petición con la URL de la página, no la
        // acepta y descarta el mensaje en silencio (30/11/2026).
        .with_document_title_changed_handler(move |titulo| {
            eprintln!("DEBUG titulo {titulo:?}");
            let Some(cuerpo) = titulo.strip_prefix("app:") else { return };
            // el sufijo « #n» sólo fuerza el cambio de título si se repite el mensaje
            let cuerpo = cuerpo.rsplit_once(" #").map_or(cuerpo, |(c, _)| c);
            let aviso = match cuerpo.strip_prefix("favs:") {
                Some(json) => Aviso::Favoritos(json.to_string()),
                None if cuerpo == "recargar" => Aviso::Recargar,
                None => return,
            };
            let _ = proxy.send_event(aviso);
        });
    let webview = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        builder.build_gtk(window.default_vbox().expect("sin vbox de GTK"))?
    };

    let favoritos = raiz.join("contenidos/favoritos.json");
    let titulo = "Videos pendientes";
    let mut vista = huella(&raiz);
    // plazo fijo: si se recalculara en cada evento, el movimiento del mouse lo
    // postergaba y el aviso de novedades no llegaba nunca
    let mut proxima = Instant::now() + CADA;
    event_loop.run(move |evento, _, control| {
        *control = ControlFlow::WaitUntil(proxima);
        match evento {
            Event::NewEvents(StartCause::ResumeTimeReached { .. }) => {
                proxima = Instant::now() + CADA;
                *control = ControlFlow::WaitUntil(proxima);
                let ahora = huella(&raiz);
                if std::env::var_os("PRUEBA").is_some() {
                    let _ = webview.evaluate_script_with_callback("typeof window.aApp", |r| eprintln!("DEBUG aApp {r}"));
                    let _ = webview.evaluate_script("window.aApp && window.aApp('recargar')");
                }
                if ahora != vista {
                    vista = ahora;
                    let _ = webview.evaluate_script("window.hayNovedades && window.hayNovedades()");
                }
            }
            Event::UserEvent(Aviso::Favoritos(json)) => {
                window.set_title(titulo);
                // se valida antes de pisar el archivo
                if serde_json::from_str::<serde_json::Value>(&json).is_ok() {
                    let _ = fs::write(&favoritos, json);
                }
            }
            Event::UserEvent(Aviso::Recargar) => {
                window.set_title(titulo);
                generar(&raiz);
                vista = huella(&raiz);
                // load_url con la misma URL no recargaba (30/11/2026): se
                // recarga desde la página, que vuelve a leer el archivo
                let _ = webview.evaluate_script("location.reload()");
            }
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => *control = ControlFlow::Exit,
            _ => {}
        }
    });
}

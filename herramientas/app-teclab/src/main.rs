// App de escritorio del material de Teclab: ventana con webview propia, servidor local para el
// material pesado (videos con rangos), papelera con restaurar y sincronización del dashboard
// comercial. Sin dependencias de escritorio más allá de las que ya trae wry/tao (webkit2gtk).
use serde::Serialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

use tao::dpi::{LogicalSize, PhysicalPosition};
use tao::event_loop::{ControlFlow, EventLoop};
use tao::window::WindowBuilder;
use wry::WebViewBuilder;

const UI: &str = include_str!("../ui/index.html");

struct Estado {
    base: PathBuf,   // contenidos/teclab
    raiz: PathBuf,   // contenidos
}

#[derive(Serialize)]
struct Archivo {
    rel: String,
    nombre: String,
    ext: String,
    tipo: String,
    tam: u64,
    modi: u64,
    carpeta: String,
}

fn tipo_de(ext: &str) -> &'static str {
    match ext {
        "mp4" | "webm" | "mov" | "m4v" => "video",
        "png" | "jpg" | "jpeg" | "webp" | "gif" | "avif" => "imagen",
        "svg" => "svg",
        "pdf" => "pdf",
        "mp3" | "wav" | "m4a" | "ogg" | "flac" => "audio",
        _ => "otro",
    }
}

fn recorrer(dir: &Path, base: &Path, salida: &mut Vec<Archivo>) {
    let Ok(entradas) = fs::read_dir(dir) else { return };
    for e in entradas.flatten() {
        let ruta = e.path();
        let nombre = e.file_name().to_string_lossy().to_string();
        if nombre.starts_with('.') || nombre == "node_modules" { continue }
        let Ok(meta) = e.metadata() else { continue };
        if meta.is_dir() {
            recorrer(&ruta, base, salida);
        } else {
            let ext = ruta.extension().map(|x| x.to_string_lossy().to_lowercase()).unwrap_or_default();
            let tipo = tipo_de(&ext);
            if tipo == "otro" { continue }
            let rel = ruta.strip_prefix(base).unwrap_or(&ruta).to_string_lossy().replace('\\', "/");
            let carpeta = rel.split('/').next().unwrap_or("").to_string();
            let modi = meta.modified().ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_secs()).unwrap_or(0);
            salida.push(Archivo { rel, nombre, ext, tipo: tipo.into(), tam: meta.len(), modi, carpeta });
        }
    }
}

fn papelera(raiz: &Path) -> PathBuf { raiz.join(".papelera") }

fn ahora() -> (String, u64) {
    let s = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    // fecha legible sin dependencias: se arma en el cliente con el timestamp
    (format!("{s}"), s)
}

fn seguro(base: &Path, rel: &str) -> Option<PathBuf> {
    let limpio: PathBuf = rel.split('/').filter(|s| !s.is_empty() && *s != "." && *s != "..").collect();
    let ruta = base.join(limpio);
    let canon_base = base.canonicalize().ok()?;
    let canon = ruta.canonicalize().ok()?;
    if canon.starts_with(&canon_base) { Some(canon) } else { None }
}

fn a_papelera(est: &Arc<Estado>, rel: &str) -> Result<Value, String> {
    let origen = seguro(&est.base, rel).ok_or("ruta inválida")?;
    if !origen.is_file() { return Err("no es un archivo".into()) }
    let (sello, _) = ahora();
    let destino_dir = papelera(&est.raiz).join(&sello);
    let destino = destino_dir.join(rel.split('/').filter(|s| !s.is_empty()).collect::<PathBuf>());
    fs::create_dir_all(destino.parent().unwrap()).map_err(|e| e.to_string())?;
    fs::rename(&origen, &destino).map_err(|e| e.to_string())?;
    let log = papelera(&est.raiz).join("papelera.jsonl");
    let linea = json!({"rel": rel, "sello": sello, "nombre": origen.file_name().map(|x| x.to_string_lossy().to_string()).unwrap_or_default()});
    if let Ok(mut f) = fs::OpenOptions::new().create(true).append(true).open(&log) {
        let _ = writeln!(f, "{}", linea);
    }
    Ok(json!({"ok": true, "sello": sello}))
}

fn de_papelera(est: &Arc<Estado>, rel: &str) -> Result<Value, String> {
    let log = papelera(&est.raiz).join("papelera.jsonl");
    let f = fs::File::open(&log).map_err(|e| e.to_string())?;
    let mut ultimo: Option<String> = None;
    for l in BufReader::new(f).lines().map_while(Result::ok) {
        if let Ok(v) = serde_json::from_str::<Value>(&l) {
            if v["rel"].as_str() == Some(rel) { ultimo = v["sello"].as_str().map(|s| s.to_string()); }
        }
    }
    let sello = ultimo.ok_or("no está en la papelera")?;
    let desde = papelera(&est.raiz).join(&sello).join(rel.split('/').filter(|s| !s.is_empty()).collect::<PathBuf>());
    let hacia = est.base.join(rel.split('/').filter(|s| !s.is_empty()).collect::<PathBuf>());
    if !desde.exists() { return Err("no se encontró el archivo en la papelera".into()) }
    fs::create_dir_all(hacia.parent().unwrap()).map_err(|e| e.to_string())?;
    fs::rename(&desde, &hacia).map_err(|e| e.to_string())?;
    Ok(json!({"ok": true}))
}

fn listar_papelera(est: &Arc<Estado>) -> Value {
    let log = papelera(&est.raiz).join("papelera.jsonl");
    let mut items: Vec<Value> = Vec::new();
    if let Ok(f) = fs::File::open(&log) {
        for l in BufReader::new(f).lines().map_while(Result::ok) {
            if let Ok(v) = serde_json::from_str::<Value>(&l) {
                let rel = v["rel"].as_str().unwrap_or("").to_string();
                let sello = v["sello"].as_str().unwrap_or("").to_string();
                let existe = papelera(&est.raiz).join(&sello).join(rel.split('/').filter(|s| !s.is_empty()).collect::<PathBuf>()).exists();
                if existe { items.push(json!({"rel": rel, "sello": sello})); }
            }
        }
    }
    json!(items)
}

fn sync_dashboard(est: &Arc<Estado>) -> Value {
    let proyecto = est.raiz.parent().map(|p| p.to_path_buf()).unwrap_or_default();
    let script = proyecto.join("herramientas/app-teclab/sincronizar-dashboard.mjs");
    let salida = Command::new("node").arg(&script).current_dir(&proyecto).output();
    match salida {
        Ok(o) => json!({"ok": o.status.success(), "salida": String::from_utf8_lossy(&o.stdout).to_string(), "error": String::from_utf8_lossy(&o.stderr).to_string()}),
        Err(e) => json!({"ok": false, "salida": "", "error": e.to_string()}),
    }
}

fn leer_dashboard(est: &Arc<Estado>) -> Value {
    let p = est.raiz.parent().map(|x| x.join("carreras/teclab/dashboard-comercial.json")).unwrap_or_default();
    match fs::read_to_string(p).ok().and_then(|t| serde_json::from_str::<Value>(&t).ok()) {
        Some(v) => {
            // el dashboard completo son 11 MB; a la vista le alcanza con las guías y las carreras
            let carreras: Vec<Value> = v["GUIAS"].as_array().cloned().unwrap_or_default();
            json!({"ok": true, "bajado": v["_bajado"], "carreras": carreras, "docs": v["DOCS"], "materias": v["MATERIAS"]})
        }
        None => json!({"ok": false}),
    }
}

fn responder(mut s: TcpStream, est: &Arc<Estado>) {
    let mut buf = Vec::new();
    let mut tmp = [0u8; 8192];
    let n = match s.read(&mut tmp) { Ok(n) => n, Err(_) => return };
    buf.extend_from_slice(&tmp[..n]);
    while !buf.windows(4).any(|w| w == b"\r\n\r\n") && buf.len() < 65536 {
        let n = match s.read(&mut tmp) { Ok(n) => n, Err(_) => break };
        if n == 0 { break }
        buf.extend_from_slice(&tmp[..n]);
    }
    let texto = String::from_utf8_lossy(&buf).to_string();
    let mut lineas = texto.lines();
    let primera = lineas.next().unwrap_or("");
    let mut partes = primera.split_whitespace();
    let metodo = partes.next().unwrap_or("GET").to_string();
    let ruta_raw = partes.next().unwrap_or("/").to_string();
    let ruta = ruta_raw.split('?').next().unwrap_or("/").to_string();
    let ruta = url_decode(&ruta);

    let mut cabeceras: HashMap<String, String> = HashMap::new();
    for l in lineas { if let Some((k, v)) = l.split_once(':') { cabeceras.insert(k.trim().to_lowercase(), v.trim().to_string()); } }
    let cuerpo_pos = texto.find("\r\n\r\n").map(|i| i + 4).unwrap_or(texto.len());

    let json_out = |s: &mut TcpStream, v: Value| {
        let c = v.to_string();
        let _ = write!(s, "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: *\r\nConnection: close\r\n\r\n{}", c.len(), c);
    };

    if metodo == "POST" {
        // el cuerpo puede seguir en el socket: se lee completo según Content-Length
        let largo: usize = cabeceras.get("content-length").and_then(|v| v.parse().ok()).unwrap_or(0);
        // lo que ya vino en el mismo paquete, más lo que falte del socket
        let mut cuerpo_completo = texto[cuerpo_pos.min(texto.len())..].to_string();
        while cuerpo_completo.len() < largo {
            let n = match s.read(&mut tmp) { Ok(0) | Err(_) => break, Ok(n) => n };
            cuerpo_completo.push_str(&String::from_utf8_lossy(&tmp[..n]));
        }
        let datos: Value = serde_json::from_str(&cuerpo_completo).unwrap_or_else(|_| json!({}));
        let rel = datos["rel"].as_str().unwrap_or("").to_string();
        let v = match ruta.as_str() {
            "/api/papelera" => match a_papelera(est, &rel) { Ok(v) => v, Err(e) => json!({"ok": false, "error": e}) },
            "/api/restaurar" => match de_papelera(est, &rel) { Ok(v) => v, Err(e) => json!({"ok": false, "error": e}) },
            "/api/abrir" => {
                let p = seguro(&est.base, &rel);
                match p { Some(p) => { let _ = Command::new("xdg-open").arg(p).spawn(); json!({"ok": true}) }, None => json!({"ok": false, "error": "ruta inválida"}) }
            }
            "/api/sync" => sync_dashboard(est),
            "/api/log" => { eprintln!("[ui] {}", cuerpo_completo.chars().take(400).collect::<String>()); json!({"ok": true}) }
            _ => json!({"ok": false, "error": "ruta desconocida"}),
        };
        json_out(&mut s, v);
        return;
    }

    let v = match ruta.as_str() {
        "/" | "/index.html" => {
            let _ = write!(s, "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", UI.len(), UI);
            return;
        }
        "/api/catalogo" => {
            let mut archivos = Vec::new();
            recorrer(&est.base, &est.base, &mut archivos);
            archivos.sort_by(|a, b| b.modi.cmp(&a.modi));
            json!({"ok": true, "archivos": archivos})
        }
        "/api/papelera" => listar_papelera(est),
        "/api/dashboard" => leer_dashboard(est),
        p if p.starts_with("/m/") => {
            let rel = url_decode(&p[3..]);
            match seguro(&est.base, &rel) {
                Some(ruta) => { servir_archivo(&mut s, &ruta, &cabeceras); return; }
                None => json!({"ok": false, "error": "ruta inválida"}),
            }
        }
        _ => json!({"ok": false, "error": "no encontrado"}),
    };
    json_out(&mut s, v);
}

fn servir_archivo(s: &mut TcpStream, ruta: &Path, cabeceras: &HashMap<String, String>) {
    let Ok(meta) = fs::metadata(ruta) else {
        let _ = write!(s, "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
        return;
    };
    let mut arch = match fs::File::open(ruta) { Ok(f) => f, Err(_) => return };
    let total = meta.len();
    let mime = match ruta.extension().and_then(|x| x.to_str()).map(|x| x.to_lowercase()).as_deref() {
        Some("mp4") => "video/mp4", Some("webm") => "video/webm", Some("mov") => "video/quicktime",
        Some("png") => "image/png", Some("jpg") | Some("jpeg") => "image/jpeg", Some("webp") => "image/webp",
        Some("gif") => "image/gif", Some("svg") => "image/svg+xml", Some("pdf") => "application/pdf",
        Some("mp3") => "audio/mpeg", Some("wav") => "audio/wav", Some("m4a") => "audio/mp4",
        _ => "application/octet-stream",
    };
    // rangos: sin esto el video no busca y en algunos casos ni arranca
    if let Some(r) = cabeceras.get("range") {
        if let Some(esp) = r.strip_prefix("bytes=") {
            let mut it = esp.split('-');
            let desde: u64 = it.next().and_then(|x| x.parse().ok()).unwrap_or(0);
            let hasta: u64 = it.next().and_then(|x| if x.is_empty() { None } else { x.parse().ok() }).unwrap_or(total - 1).min(total - 1);
            let largo = hasta.saturating_sub(desde) + 1;
            let _ = write!(s, "HTTP/1.1 206 Partial Content\r\nContent-Type: {}\r\nContent-Length: {}\r\nContent-Range: bytes {}-{}/{}\r\nAccept-Ranges: bytes\r\nConnection: close\r\n\r\n", mime, largo, desde, hasta, total);
            use std::io::{Seek, SeekFrom};
            if arch.seek(SeekFrom::Start(desde)).is_ok() {
                let mut tomado = 0u64;
                let mut buf = vec![0u8; 64 * 1024];
                while tomado < largo {
                    let quiere = ((largo - tomado) as usize).min(buf.len());
                    match arch.read(&mut buf[..quiere]) { Ok(0) | Err(_) => break, Ok(n) => { let _ = s.write_all(&buf[..n]); tomado += n as u64; } }
                }
            }
            return;
        }
    }
    let _ = write!(s, "HTTP/1.1 200 OK\r\nContent-Type: {}\r\nContent-Length: {}\r\nAccept-Ranges: bytes\r\nConnection: close\r\n\r\n", mime, total);
    let mut buf = vec![0u8; 64 * 1024];
    loop { match arch.read(&mut buf) { Ok(0) | Err(_) => break, Ok(n) => { if s.write_all(&buf[..n]).is_err() { break } } } }
}

fn url_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::new();
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let Ok(v) = u8::from_str_radix(&s[i + 1..i + 3], 16) { out.push(v); i += 3; continue }
        }
        out.push(b[i]); i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

fn main() {
    // WebKitGTK en equipos sin GPU dedicada o por control remoto a veces no pinta la ventana:
    // con estas dos variables usa el camino de render por software.
    if std::env::var("WEBKIT_DISABLE_COMPOSITING_MODE").is_err() { std::env::set_var("WEBKIT_DISABLE_COMPOSITING_MODE", "1"); }
    if std::env::var("WEBKIT_DISABLE_DMABUF_RENDERER").is_err() { std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1"); }
    let mut args = std::env::args().skip(1);
    let arg = args.next();
    let cwd = std::env::current_dir().unwrap_or_default();
    let hogar = std::env::var("HOME").unwrap_or_default();
    let candidatos = [
        arg.map(PathBuf::from),
        Some(cwd.join("contenidos/teclab")),
        Some(cwd.join("../contenidos/teclab")),
        Some(PathBuf::from(&hogar).join("Escritorio/proyecto-cau/contenidos/teclab")),
    ];
    let base = candidatos.into_iter().flatten().find(|p| p.is_dir()).expect("no encontré contenidos/teclab (pasalo como argumento)");
    let base = base.canonicalize().unwrap();
    let raiz = base.parent().unwrap().to_path_buf();
    let est = Arc::new(Estado { base, raiz });

    let oyente = TcpListener::bind("127.0.0.1:0").expect("no pude abrir el puerto local");
    let puerto = oyente.local_addr().unwrap().port();
    let est_hilo = est.clone();
    std::thread::spawn(move || {
        for conexion in oyente.incoming().flatten() {
            let e = est_hilo.clone();
            std::thread::spawn(move || responder(conexion, &e));
        }
    });

    let url = format!("http://127.0.0.1:{puerto}/");
    // modo de prueba / servidor suelto: imprime el puerto y no abre ventana
    if std::env::args().any(|a| a == "--servidor") {
        println!("{url}");
        loop { std::thread::park(); }
    }
    // Ventana: por defecto se abre el navegador instalado en modo aplicación (ventana sin
    // pestañas ni barra de direcciones): WebKitGTK no pinta la página en algunas máquinas
    // (probado el 4/12/2026: la ventana queda gris aunque el JavaScript corre). Con --webview
    // se usa la ventana nativa de WebKit.
    if !std::env::args().any(|a| a == "--webview") {
        let perfil = std::env::var("XDG_CACHE_HOME").map(std::path::PathBuf::from).unwrap_or_else(|_| std::path::PathBuf::from(std::env::var("HOME").unwrap_or_default()).join(".cache")).join("app-teclab");
        let mut hijo = None;
        for navegador in ["brave-browser", "google-chrome", "vivaldi-stable", "chromium", "chromium-browser"] {
            if Command::new("sh").arg("-c").arg(format!("command -v {navegador}")).output().map(|o| o.status.success()).unwrap_or(false) {
                hijo = Some(Command::new(navegador)
                    .arg(format!("--app={url}"))
                    .arg("--window-size=1440,920")
                    .arg(format!("--user-data-dir={}", perfil.display()))
                    .arg("--no-first-run")
                    .arg("--no-default-browser-check")
                    .spawn());
                break;
            }
        }
        match hijo {
            Some(Ok(mut proceso)) => { let _ = proceso.wait(); }
            _ => { println!("{url}"); loop { std::thread::park(); } }
        }
        return;
    }
    let evento = EventLoop::new();
    let ventana = WindowBuilder::new()
        .with_title("Material de Teclab")
        .with_inner_size(LogicalSize::new(1440.0, 920.0))
        .build(&evento)
        .expect("no pude abrir la ventana");
    // centrada en la pantalla: sin esto el gestor de ventanas la puede abrir fuera del área visible
    let tam_ventana = ventana.outer_size();
    if let Some(monitor) = ventana.current_monitor() {
        let area = monitor.size();
        let x = ((area.width as i64 - tam_ventana.width as i64) / 2).max(0) as i32;
        let y = ((area.height as i64 - tam_ventana.height as i64) / 2).max(0) as i32;
        ventana.set_outer_position(PhysicalPosition::new(x, y));
    }
    let _web = WebViewBuilder::new().with_url(&url).build(&ventana).expect("no pude crear el webview");
    evento.run(move |_, _, control| { *control = ControlFlow::Wait; });
}
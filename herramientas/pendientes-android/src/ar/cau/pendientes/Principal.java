package ar.cau.pendientes;

import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/* Videos pendientes en el celular (1/12/2026).
 * Abre la página que sirve la compu (herramientas/videos-pendientes-servidor.mjs).
 * La primera vez pide el enlace con la clave (?k=…), que se obtiene en la compu
 * con «node herramientas/videos-pendientes-servidor.mjs --enlace». El servidor
 * deja una cookie de sesión y la app guarda sólo la dirección, sin la clave.
 * La clave no va dentro del APK. */
public class Principal extends Activity {
    private static final String PREFS = "pendientes";
    private WebView web;
    private FrameLayout raiz;
    private View pantallaCompleta;
    private WebChromeClient.CustomViewCallback alSalir;
    private WebChromeClient cromo; // getWebChromeClient() no existe antes de Android 8
    private String origenPendiente; // se guarda recién cuando la página carga bien
    private boolean fallo;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        raiz = new FrameLayout(this);
        raiz.setBackgroundColor(Color.parseColor("#013729"));
        setContentView(raiz);
        String origen = prefs().getString("origen", "");
        if (origen.isEmpty()) pedirEnlace(""); else abrir(origen);
    }

    private SharedPreferences prefs() { return getSharedPreferences(PREFS, MODE_PRIVATE); }

    private void pedirEnlace(String previo) {
        raiz.removeAllViews();
        LinearLayout caja = new LinearLayout(this);
        caja.setOrientation(LinearLayout.VERTICAL);
        caja.setGravity(Gravity.CENTER);
        caja.setPadding(64, 64, 64, 64);
        TextView t = new TextView(this);
        t.setText("Pegá el enlace que muestra la compu");
        t.setTextColor(Color.WHITE);
        t.setTextSize(18);
        EditText campo = new EditText(this);
        campo.setText(previo);
        campo.setTextColor(Color.WHITE);
        campo.setHint("http://…:8787/?k=…");
        campo.setHintTextColor(Color.GRAY);
        campo.setSingleLine(true);
        Button listo = new Button(this);
        listo.setText("Abrir");
        listo.setOnClickListener(v -> {
            String enlace = campo.getText().toString().trim();
            if (!enlace.startsWith("http://") && !enlace.startsWith("https://")) { t.setText("El enlace tiene que empezar con http://"); return; }
            Uri u = Uri.parse(enlace);
            if (u.getHost() == null || u.getUserInfo() != null) { t.setText("Ese enlace no es válido"); return; }
            origenPendiente = u.getScheme() + "://" + u.getAuthority() + "/";
            abrir(enlace); // con ?k=… la primera vez: el servidor deja la sesión
        });
        caja.addView(t);
        caja.addView(campo);
        caja.addView(listo);
        raiz.addView(caja, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private void abrir(String url) {
        raiz.removeAllViews();
        CookieManager.getInstance().setAcceptCookie(true);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        fallo = false;
        web.setBackgroundColor(Color.parseColor("#013729"));
        web.setWebViewClient(new WebViewClient() {
            /* Sólo se navega dentro de la compu configurada; cualquier otro
             * destino se bloquea. */
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                String base = origenPendiente != null ? origenPendiente : prefs().getString("origen", "");
                Uri b = Uri.parse(base), d = r.getUrl();
                boolean mismo = b.getScheme() != null && b.getScheme().equals(d.getScheme())
                    && b.getAuthority() != null && b.getAuthority().equals(d.getAuthority());
                return !mismo;
            }
            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                // sin conexión con la compu: se ofrece cambiar el enlace
                if (r.isForMainFrame()) { fallo = true; pedirEnlace(prefs().getString("origen", "")); }
            }
            @Override
            public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) {
                // sesión vencida o clave cambiada: pedir el enlace de nuevo
                if (r.isForMainFrame() && e.getStatusCode() == 401) { fallo = true; pedirEnlace(""); }
            }
            @Override
            public void onPageFinished(WebView v, String u) {
                if (!fallo && origenPendiente != null) {
                    prefs().edit().putString("origen", origenPendiente).apply();
                    origenPendiente = null;
                }
                CookieManager.getInstance().flush();
            }
        });
        cromo = new WebChromeClient() {
            @Override
            public void onShowCustomView(View vista, CustomViewCallback cb) {
                pantallaCompleta = vista; alSalir = cb;
                web.setVisibility(View.GONE);
                raiz.addView(vista, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                if (android.os.Build.VERSION.SDK_INT >= 30) getWindow().getInsetsController().hide(WindowInsets.Type.systemBars());
            }
            @Override
            public void onHideCustomView() {
                if (pantallaCompleta == null) return;
                raiz.removeView(pantallaCompleta);
                pantallaCompleta = null;
                web.setVisibility(View.VISIBLE);
                if (alSalir != null) alSalir.onCustomViewHidden();
                if (android.os.Build.VERSION.SDK_INT >= 30) getWindow().getInsetsController().show(WindowInsets.Type.systemBars());
            }
        };
        web.setWebChromeClient(cromo);
        raiz.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.loadUrl(url);
    }

    @Override
    public void onBackPressed() {
        if (pantallaCompleta != null && web != null) { cromo.onHideCustomView(); return; }
        if (web != null && web.canGoBack()) { web.goBack(); return; }
        super.onBackPressed();
    }

    @Override
    protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); }
}

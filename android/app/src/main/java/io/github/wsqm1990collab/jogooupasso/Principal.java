package io.github.wsqm1990collab.jogooupasso;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.webkit.ConsoleMessage;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * O app é o site do Jogo ou Passo? numa janela própria. Ele abre direto, guarda os dados no
 * aparelho, funciona sem internet depois da primeira vez e se atualiza junto com o site:
 * este APK só precisa ser instalado uma vez.
 */
public class Principal extends Activity {
    static final String TAG = "JOP";
    static final String HOST = "wsqm1990-collab.github.io";
    static final String CAMINHO = "/jogo-ou-passo/";
    static final String INICIO = "https://" + HOST + CAMINHO;
    static final int ESCOLHER_ARQUIVO = 7;

    private WebView web;
    private ValueCallback<Uri[]> escolha;

    @Override
    protected void onCreate(Bundle salvo) {
        super.onCreate(salvo);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setSupportMultipleWindows(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setUserAgentString(s.getUserAgentString() + " JogoOuPassoApp/1");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return abrirFora(r.getUrl());
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                Log.i(TAG, "carregada " + url);
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) {
                    Log.w(TAG, "erro " + e.getErrorCode() + " " + e.getDescription());
                    semInternet();
                }
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                    Log.w(TAG, "console " + m.message() + " (linha " + m.lineNumber() + ")");
                }
                return true;
            }

            // "Carregar arquivo de resultados" (modo demonstração) abre o seletor de arquivos do Android
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (escolha != null) escolha.onReceiveValue(null);
                escolha = cb;
                try {
                    startActivityForResult(p.createIntent(), ESCOLHER_ARQUIVO);
                    return true;
                } catch (ActivityNotFoundException e) {
                    escolha = null;
                    return false;
                }
            }
        });

        if (salvo == null || web.restoreState(salvo) == null) web.loadUrl(INICIO);
    }

    /** Páginas do próprio app ficam aqui; o resto (site e app da CAIXA) abre fora. */
    private boolean abrirFora(Uri u) {
        String esquema = u.getScheme() == null ? "" : u.getScheme();
        String caminho = u.getPath() == null ? "" : u.getPath();
        if (esquema.equals("https") && HOST.equalsIgnoreCase(u.getHost())
                && (caminho.startsWith(CAMINHO) || caminho.equals("/jogo-ou-passo"))) {
            return false;
        }
        try {
            Intent i;
            if (esquema.equals("intent")) {
                i = Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME);
                i.setComponent(null);
                i.setSelector(null);
            } else {
                i = new Intent(Intent.ACTION_VIEW, u);
            }
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(i);
        } catch (Exception e) {
            Log.w(TAG, "não abriu " + u + ": " + e);
        }
        return true;
    }

    /** Só aparece se a primeira abertura for sem internet (depois o app abre do que guardou). */
    private void semInternet() {
        String html = "<!doctype html><html lang='pt-BR'><head><meta charset='utf-8'>"
                + "<meta name='viewport' content='width=device-width,initial-scale=1'><style>"
                + "body{font-family:sans-serif;margin:0;min-height:100vh;display:flex;flex-direction:column;"
                + "align-items:center;justify-content:center;text-align:center;padding:24px;box-sizing:border-box;"
                + "background:#fff;color:#111}@media (prefers-color-scheme:dark){body{background:#0d0f12;color:#eee}}"
                + "b{font-size:22px}p{opacity:.75;max-width:320px;line-height:1.45}"
                + "a{display:inline-block;margin-top:16px;background:#d4371f;color:#fff;text-decoration:none;"
                + "padding:14px 22px;border-radius:12px;font-weight:600}</style></head><body>"
                + "<b>Sem internet</b><p>Na primeira vez, o Jogo ou Passo? precisa de internet para trazer os "
                + "concursos. Depois ele abre mesmo sem conexão.</p><a href='" + INICIO + "'>Tentar de novo</a>"
                + "</body></html>";
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    @Override
    protected void onActivityResult(int pedido, int resultado, Intent dados) {
        if (pedido == ESCOLHER_ARQUIVO) {
            if (escolha != null) {
                escolha.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultado, dados));
            }
            escolha = null;
            return;
        }
        super.onActivityResult(pedido, resultado, dados);
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        if (web != null) web.saveState(b);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}

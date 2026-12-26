package es.nido.hogar;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.lang.ref.WeakReference;

public final class MainActivity extends Activity {
    private static WeakReference<MainActivity> current = new WeakReference<>(null);
    private WebView web;
    private boolean returningFromSettings;
    private AlertDialog options;
    private TextView status;

    static MainActivity foreground() {
        MainActivity a = current.get();
        return a == null || a.isFinishing() || a.isDestroyed() ? null : a;
    }

    @Override public void onCreate(Bundle bundle) {
        super.onCreate(bundle);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(247,247,244));
        web = new WebView(this);
        root.addView(web);
        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(edges.left,edges.top,edges.right,edges.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setSupportMultipleWindows(false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest request) {
                if (!request.isForMainFrame() || !request.hasGesture()) return true;
                Uri uri = request.getUrl();
                if ("nido://updates".equals(uri.toString())) showUpdates();
                else if (("https".equals(uri.getScheme()) || "http".equals(uri.getScheme()))
                       && uri.getHost()!=null && !uri.getHost().equals("nido.invalid")) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (ActivityNotFoundException e) { message("No hay navegador disponible"); }
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest req) {
                if ("http://nido.invalid/".equals(req.getUrl().toString()) && req.isForMainFrame()) {
                    try {
                        return new WebResourceResponse("text/html", "UTF-8", getAssets().open("Nido.html"));
                    } catch(IOException ignored) {}
                }
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", null, null);
            }
        });
        // Only the bundled page is loaded. It connects to Home Assistant over WebSocket.
        web.loadUrl("http://nido.invalid/");
        Updates.schedule(this);
    }

    @Override protected void onResume() {
        super.onResume();
        current = new WeakReference<>(this);
        if(returningFromSettings) {
            returningFromSettings=false;
            if(getPackageManager().canRequestPackageInstalls()) Updates.check(this,true,null);
            else showUpdates();
        } else if(Updates.automatic(this)) Updates.check(this,false,null);
    }

    @Override protected void onPause() {
        if(current.get()==this) current.clear();
        super.onPause();
    }

    @Override protected void onDestroy() {
        if (options!=null) options.dismiss();
        web.destroy();
        super.onDestroy();
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(!d)return false;d.dispatchEvent(new Event('cancel',{cancelable:true}));return true})()",
            handled->{ if(!"true".equals(handled)) moveTaskToBack(true); });
    }

    void message(String text) {
        if(options!=null && options.isShowing()) status.setText(text);
        else Toast.makeText(this,text,Toast.LENGTH_LONG).show();
    }

    void askPermission() {
        new AlertDialog.Builder(this).setTitle("Actualización de Nido")
            .setMessage("La nueva versión se ha verificado. Para actualizar desde GitHub, permite a Nido instalar aplicaciones. Android puede pedirte otra confirmación.")
            .setNegativeButton("Más tarde",null)
            .setPositiveButton("Abrir ajustes",(d,i)->openPermission()).show();
    }

    private void openPermission() {
        try {
            returningFromSettings=true;
            startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:"+getPackageName())));
        } catch(ActivityNotFoundException e) {
            returningFromSettings=false;
            message("Busca «Instalar aplicaciones desconocidas» en los ajustes de Android.");
        }
    }

    private void showUpdates() {
        if(options!=null) options.dismiss();
        LinearLayout layout=new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        int px=Math.round(22*getResources().getDisplayMetrics().density);
        layout.setPadding(px,px/2,px,px/2);
        TextView info=new TextView(this);
        info.setText("Nido "+BuildInfo.VERSION+" · GitHub Releases\n"+BuildInfo.REPO+
            "\n\nSe comprueban las versiones estables al abrir y periódicamente. Solo se instalan APK de Nido con la misma firma. Android puede solicitar confirmación.");
        layout.addView(info);
        Switch enabled=new Switch(this);
        enabled.setPadding(0,px,0,px);
        enabled.setText("Actualización automática  ");
        enabled.setChecked(Updates.automatic(this));
        enabled.setOnCheckedChangeListener((button,checked)->{
            Updates.prefs(this).edit().putBoolean("automatic",checked).apply();
            Updates.schedule(this);
        });
        layout.addView(enabled);
        status=new TextView(this);
        status.setText(Updates.prefs(this).getString("message",""));
        layout.addView(status);
        ScrollView scroll=new ScrollView(this);
        scroll.addView(layout);
        AlertDialog.Builder builder=new AlertDialog.Builder(this)
            .setTitle("Actualizaciones").setView(scroll)
            .setNegativeButton("Cerrar",null).setPositiveButton("Buscar ahora",null);
        if(!getPackageManager().canRequestPackageInstalls())
            builder.setNeutralButton("Permitir instalación",(d,i)->openPermission());
        options=builder.create();
        options.show();
        options.getButton(DialogInterface.BUTTON_POSITIVE).setOnClickListener(v->{
            status.setText("Buscando versiones…");
            Updates.check(this,true,null);
        });
    }
}

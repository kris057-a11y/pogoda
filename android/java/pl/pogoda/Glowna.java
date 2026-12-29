package pl.pogoda;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.*;
import android.provider.Settings;
import android.webkit.*;

public class Glowna extends Activity {
    private WebView w;

    public class Most {
        @JavascriptInterface public boolean wlaczone() { return Strona.wlaczone(Glowna.this); }
        @JavascriptInterface public boolean bezOszczedzania() { return Strona.bezOszczedzania(Glowna.this); }
        @JavascriptInterface public void powiadom(int id, String a, String b) { Strona.powiadom(Glowna.this, id, a, b); }
        @JavascriptInterface public void popros() { runOnUiThread(() -> otworz(Strona.prosbaOTlo(Glowna.this))); }
        @JavascriptInterface public void wlacz() {
            runOnUiThread(() -> {
                SharedPreferences p = getSharedPreferences("p", 0);
                boolean brak = Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED;
                // Po dwóch odmowach system już nie pyta, wtedy zostają ustawienia.
                if (brak && (!p.getBoolean("pytano", false) || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) {
                    p.edit().putBoolean("pytano", true).apply();
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
                } else otworz(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
            });
        }
    }

    private void otworz(Intent i) { try { startActivity(i); } catch (ActivityNotFoundException ignored) { } }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Strona.kanal(this);
        StrazBurz.zaplanuj(this);
        w = Strona.nowa(this, new Most());
        w.setBackgroundColor(getColor(R.color.tlo));
        setContentView(w);
        w.loadUrl(Strona.ADRES + (zPowiadomienia(getIntent()) ? "#burze" : ""));
    }

    private boolean zPowiadomienia(Intent i) { return i != null && "burze".equals(i.getStringExtra("widok")); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (zPowiadomienia(i)) w.evaluateJavascript("location.hash='burze'", null); }
    @Override protected void onResume() { super.onResume(); w.onResume(); w.evaluateJavascript("window.poPowrocie&&poPowrocie()", null); }
    @Override protected void onPause() { w.onPause(); super.onPause(); }
    @Override protected void onDestroy() { w.destroy(); super.onDestroy(); }
    @Override public void onRequestPermissionsResult(int k, String[] p, int[] r) {
        w.evaluateJavascript("window.poPowrocie&&poPowrocie()", null);
        if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED && !Strona.bezOszczedzania(this)) otworz(Strona.prosbaOTlo(this));
    }
    @Override public void onBackPressed() { if (w.canGoBack()) w.goBack(); else super.onBackPressed(); }
}

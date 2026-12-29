package pl.pogoda;

import android.annotation.SuppressLint;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;
import android.webkit.*;
import java.io.*;

/** Strona z plików aplikacji pod bezpiecznym adresem oraz most do powiadomień. */
class Strona {
    static final String HOST = "appassets.androidplatform.net", ADRES = "https://" + HOST + "/";
    static final String KANAL = "burze";

    @SuppressLint("SetJavaScriptEnabled")
    static WebView nowa(Context c, Object most) {
        WebView w = new WebView(c);
        w.getSettings().setJavaScriptEnabled(true);
        w.getSettings().setDomStorageEnabled(true);
        w.getSettings().setAllowFileAccess(false);
        w.getSettings().setAllowContentAccess(false);
        w.addJavascriptInterface(most, "Android");
        w.setWebViewClient(new Klient());
        return w;
    }

    static class Klient extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String p = u.getPath() == null ? "" : u.getPath().replaceFirst("^/+", "");
            if (p.isEmpty()) p = "index.html";
            String typ = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".svg") ? "image/svg+xml" : "application/octet-stream";
            try { return new WebResourceResponse(typ, "utf-8", w.getContext().getAssets().open(p)); }
            catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Brak", null, new ByteArrayInputStream(new byte[0])); }
        }
        /** Do okna aplikacji wpuszczamy tylko własne strony, bo tylko one mogą używać mostu. */
        @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
            if (HOST.equals(r.getUrl().getHost())) return false;
            if ("https".equals(r.getUrl().getScheme())) try {
                w.getContext().startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (ActivityNotFoundException ignored) { }
            return true;
        }
    }

    static void kanal(Context c) {
        NotificationChannel k = new NotificationChannel(KANAL, "Burze i ulewy", NotificationManager.IMPORTANCE_HIGH);
        k.setDescription("Ostrzeżenie, gdy burza idzie na Posadę albo Radom");
        k.enableVibration(true);
        c.getSystemService(NotificationManager.class).createNotificationChannel(k);
    }

    static boolean wlaczone(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        NotificationChannel k = m.getNotificationChannel(KANAL);
        return m.areNotificationsEnabled() && (k == null || k.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    static boolean bezOszczedzania(Context c) {
        return c.getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(c.getPackageName());
    }

    static void powiadom(Context c, int id, String tytul, String tresc) {
        if (!wlaczone(c)) return;
        kanal(c);
        PendingIntent p = PendingIntent.getActivity(c, 0, new Intent(c, Glowna.class).putExtra("widok", "burze"), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        c.getSystemService(NotificationManager.class).notify(id, new Notification.Builder(c, KANAL).setSmallIcon(R.drawable.burza).setColor(0xFFC9184A)
            .setContentTitle(tytul).setContentText(tresc).setStyle(new Notification.BigTextStyle().bigText(tresc)).setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC).setAutoCancel(true).setContentIntent(p).build());
    }

    @SuppressLint("BatteryLife")
    static Intent prosbaOTlo(Context c) {
        return new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + c.getPackageName()));
    }
}

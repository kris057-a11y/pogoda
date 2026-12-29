package pl.pogoda;

import android.app.job.*;
import android.content.*;
import android.os.*;
import android.util.Log;
import android.view.View;
import android.webkit.*;

/** Co ok. 15 minut otwiera niewidoczną stronę tlo.html, która liczy, czy idzie burza. */
public class StrazBurz extends JobService {
    private WebView w;
    private final Handler h = new Handler(Looper.getMainLooper());

    static void zaplanuj(Context c) {
        JobScheduler s = c.getSystemService(JobScheduler.class);
        if (s.getPendingJob(1) != null) return;
        s.schedule(new JobInfo.Builder(1, new ComponentName(c, StrazBurz.class)).setPeriodic(15 * 60000L)
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }

    public class Most {
        private final JobParameters p;
        Most(JobParameters p) { this.p = p; }
        @JavascriptInterface public void powiadom(int id, String a, String b) { Strona.powiadom(StrazBurz.this, id, a, b); }
        @JavascriptInterface public void koniec() { h.post(() -> zamknij(p)); }
    }

    @Override public boolean onStartJob(JobParameters p) {
        if (!Strona.wlaczone(this)) return false;
        try {
            w = Strona.nowa(this, new Most(p));
            w.setWebViewClient(new Strona.Klient() {
                @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { zamknij(p); return true; }
            });
            w.measure(View.MeasureSpec.makeMeasureSpec(200, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(200, View.MeasureSpec.EXACTLY));
            w.layout(0, 0, 200, 200);
            w.loadUrl(Strona.ADRES + "tlo.html");
        } catch (RuntimeException e) { Log.w("StrazBurz", "nie udało się uruchomić", e); w = null; return false; }
        h.postDelayed(() -> zamknij(p), 150000);
        return true;
    }

    private void zamknij(JobParameters p) {
        if (w == null) return;
        h.removeCallbacksAndMessages(null);
        w.destroy(); w = null;
        Log.i("StrazBurz", "sprawdzone");
        jobFinished(p, false);
    }

    @Override public boolean onStopJob(JobParameters p) {
        h.removeCallbacksAndMessages(null);
        if (w != null) { w.destroy(); w = null; }
        return false;
    }
}

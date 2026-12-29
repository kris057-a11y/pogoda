// Sprawdzanie burz przy zamkniętej aplikacji. Uruchamia je StrazBurz.java co ok. 15 minut.
// Najpierw 2 małe kafle radaru; pełny radar i pioruny dopiero, gdy w okolicy mocno pada.
(async () => {
  const pam = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { localStorage.setItem(k, JSON.stringify(v)); } };
  const teraz = () => Date.now() / 1000, zapisz = (ok, co) => pam.set("pg-tlo", { t: teraz(), ok, co });
  // Wiatr na ok. 3 km z ostatnio pobranej prognozy, jeśli nie jest starsza niż doba.
  function wiatr(id) {
    const c = pam.get("pg-m2-" + id), domysl = { x: 35, y: 15 }; if (!c || teraz() - c.kiedy > 86400) return domysl;
    const i = c.d.t.findIndex(t => t + 1800 > teraz()), v = [];
    if (i >= 0) for (const m of Object.values(c.d.m)) { const s = m.wind_speed_700hPa?.[i], k = m.wind_direction_700hPa?.[i] * Math.PI / 180; if (L.ok(s) && L.ok(k)) v.push([-s * Math.sin(k), -s * Math.cos(k)]); }
    return v.length ? { x: L.mediana(v.map(a => a[0])), y: L.mediana(v.map(a => a[1])) } : domysl;
  }
  try {
    const wl = { posada: true, radom: true, ...pam.get("pg-powiad") }, M = Object.entries(ZR.MIEJSCA).filter(([id]) => wl[id]);
    if (!M.length) return zapisz(true, "oba miejsca wyłączone");
    const j = await ZR.json("https://api.rainviewer.com/public/weather-maps.json"), past = j.radar.past;
    if (teraz() - past.at(-1).time > 1800) throw new Error("stary radar");
    const szkic = await ZR.klatka(j.host, past.at(-1), ZR.ZGRUBNA);
    const blisko = szkic.pkt.some(a => M.some(([, m]) => { const q = L.km(a.lat, a.lon, m); return Math.hypot(q.x, q.y) < 200; }));
    if (!blisko) return zapisz(true, "nic nie szło");
    const pior = []; let zyje = false, ws = null;
    try { ws = ZR.strumien(Math.floor(teraz() / 900), (p, b) => { zyje = true; if (b) pior.push(p); }); } catch { }
    const [kl] = await Promise.all([Promise.all(past.slice(-4).map(f => ZR.klatka(j.host, f))), new Promise(r => setTimeout(r, 50000))]);
    if (ws) ws.close();
    const n = teraz(), rad = kl.flatMap(k => k.pkt), hist = pam.get("pg-wyslane") || {}; let wyslano = 0;
    for (const [id, m] of M) {
      const lok = a => ({ ...L.km(a.lat, a.lon, m), wiek: Math.max(0, (n - a.t) / 60), dbz: a.dbz });
      const w = L.werdykt(pior.map(lok), rad.map(lok), wiatr(id), { pioruny: { ok: zyje, minut: .8 }, radar: { ok: true, wiek: (n - kl.at(-1).t) / 60 } });
      if (L.czyPowiadomic(w, hist[id], n)) { Android.powiadom(id === "posada" ? 1 : 2, ...L.tekstPowiadomienia(w, m)); hist[id] = { t: n, poz: w.poz }; wyslano++; }
    }
    pam.set("pg-wyslane", hist); zapisz(true, wyslano ? "wysłałem ostrzeżenie" : "pada w okolicy, ale nic groźnego nie idzie");
  } catch { zapisz(false, ""); }
})().finally(() => Android.koniec());

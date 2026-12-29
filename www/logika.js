// Czysta logika pogody i burz, bez DOM i bez sieci. Testy: node testy/logika.mjs
(function (G) {
  // ---------- statystyka ----------
  const ok = v => v !== null && v !== undefined && Number.isFinite(v);
  function kwantyl(a, q) {
    const s = a.filter(ok).sort((x, y) => x - y);
    if (!s.length) return null;
    const p = (s.length - 1) * q, i = Math.floor(p);
    return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (p - i);
  }
  const mediana = a => kwantyl(a, .5);
  const suma = a => a.filter(ok).reduce((x, y) => x + y, 0);

  // Wagi modeli: gęsta siatka nad Polską i sprawdzalność ECMWF. Nieznany model ma wagę 1.
  const WAGI = { ecmwf_ifs: 2, ecmwf_aifs025_single: 1.2, chmi_aladin_central_europe_2km: 1.5, dmi_harmonie_arome_europe: 1.5, knmi_harmonie_arome_europe: 1.2, icon_eu: 1.5, meteofrance_arpege_europe: 1.2, ukmo_global_deterministic_10km: 1.3, gfs_global: 1, gem_global: .8 };
  let NAUKA = {};
  const waga = id => (WAGI[id] || 1) * (NAUKA[id] || 1);
  const udzialy = ids => { const w = ids.map(waga), W = suma(w); return Object.fromEntries(ids.map((id, i) => [id, w[i] / W])); };
  // Pamięć błędów: { model: [średni błąd °C, liczba porównań] }. Od 8 porównań model lepszy od
  // średniej zyskuje do 1,5 raza, gorszy traci do 0,6 raza.
  function dopiszBledy(pamiec, bledy) {
    const p = { ...pamiec };
    for (const [id, e] of Object.entries(bledy)) if (ok(e)) { const [s, n] = p[id] || [0, 0], m = Math.min(n + 1, 40); p[id] = [s + (e - s) / m, n + 1]; }
    return p;
  }
  function ucz(pamiec) {
    const d = Object.entries(pamiec || {}).filter(([, v]) => v[1] >= 8), sr = d.length ? suma(d.map(x => x[1][0])) / d.length : 0;
    NAUKA = d.length < 3 ? {} : Object.fromEntries(d.map(([id, [e]]) => [id, Math.max(.6, Math.min(1.5, (sr + .5) / (e + .5)))]));
    return NAUKA;
  }
  // Mediana ważona z interpolacją (przy równych wagach to zwykła mediana). Pary: [wartość, waga].
  function medW(par) {
    const s = par.filter(p => ok(p[0])).sort((a, b) => a[0] - b[0]);
    if (!s.length) return null;
    const W = s.reduce((a, p) => a + p[1], 0); let c = 0, px = null, pc = 0;
    for (const [v, w] of s) { const sr = c + w / 2; if (sr >= W / 2 - 1e-9) return px === null ? v : px + (v - px) * (W / 2 - pc) / (sr - pc); px = v; pc = sr; c += w; }
    return px;
  }
  const pary = (d, z, i) => Object.entries(d.m).map(([id, m]) => [m[z]?.[i], waga(id)]);

  // Kierunek to średnia wektorowa (350° i 10° dają 0°, nie 180°); zgoda 1 = modele jednomyślne.
  function kierunek(par) {
    let x = 0, y = 0, W = 0;
    for (const [k, w] of par) if (ok(k)) { x += w * Math.sin(k * Math.PI / 180); y += w * Math.cos(k * Math.PI / 180); W += w; }
    return W ? { kier: (Math.atan2(x, y) * 180 / Math.PI + 360) % 360, zgoda: Math.hypot(x, y) / W } : { kier: null, zgoda: null };
  }
  const SKAD = ["północny", "północno-wschodni", "wschodni", "południowo-wschodni", "południowy", "południowo-zachodni", "zachodni", "północno-zachodni"];
  const skadWieje = k => ok(k) ? SKAD[Math.round(k / 45) % 8] : "–";
  // Szacunek na wys. 2 m w ogrodzie: nad otwartym polem profil logarytmiczny (z0 = 5 cm) daje 0,7 wiatru z 10 m,
  // za ścianą lasu od wschodu ok. 0,35. Między nimi płynne przejście.
  function przyRoslinach(v, k) {
    if (!ok(v) || !ok(k)) return null;
    const odch = Math.abs((k - 90 + 540) % 360 - 180), o = Math.max(0, Math.min(1, (75 - odch) / 30));
    return v * (.7 - .35 * o);
  }

  // ---------- czas (zawsze polski, niezależnie od telefonu) ----------
  const fDzien = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit" });
  const fGodz = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", hourCycle: "h23" });
  const dzien = t => fDzien.format(t * 1000);
  const godz = t => +fGodz.format(t * 1000);

  // ---------- odpowiedź Open-Meteo -> { t, m: { model: { zmienna: [] } } } ----------
  // Przy kilku modelach klucze mają dopisek _model, przy jednym nie mają.
  function rozbierz(json, modele, zmienne) {
    const h = json.hourly || {}, out = { t: h.time || [], m: {} };
    for (const m of modele) {
      const w = {};
      for (const z of zmienne) {
        const a = h[z + "_" + m] || (modele.length === 1 ? h[z] : null);
        if (a && a.some(ok)) w[z] = a;
      }
      if (Object.keys(w).length) out.m[m] = w;
    }
    return out;
  }
  // Dokłada dane z drugiego zapytania, wyrównując po czasie.
  function polacz(a, b) {
    const poz = new Map(b.t.map((t, i) => [t, i]));
    for (const m in b.m) {
      a.m[m] = a.m[m] || {};
      for (const z in b.m[m]) a.m[m][z] = a.t.map(t => poz.has(t) ? b.m[m][z][poz.get(t)] : null);
    }
    return a;
  }
  const wartosci = (d, z, i) => Object.values(d.m).map(m => m[z] ? m[z][i] : null).filter(ok);
  const zbierz = (d, zz, i) => zz.flatMap(z => wartosci(d, z, i));

  // ---------- serie godzinowe ----------
  const GRUNT = ["soil_temperature_0cm", "surface_temperature"];
  const W1 = ["soil_temperature_6cm", "soil_temperature_0_to_7cm", "soil_temperature_0_to_10cm"];
  const W2 = ["soil_temperature_18cm", "soil_temperature_7_to_28cm", "soil_temperature_10_to_40cm"];
  const W3 = ["soil_temperature_54cm", "soil_temperature_28_to_100cm", "soil_temperature_40_to_100cm"];
  function godziny(d) {
    return d.t.map((t, i) => {
      const T = wartosci(d, "temperature_2m", i), R = wartosci(d, "precipitation", i);
      // Rosa: porównanie w obrębie jednego modelu, potem głosowanie modeli.
      let za = 0, ile = 0;
      for (const m of Object.values(d.m)) {
        const g = m.soil_temperature_0cm?.[i] ?? m.surface_temperature?.[i], td = m.dew_point_2m?.[i];
        if (ok(g) && ok(td)) { ile++; if (g <= td + .3) za++; }
      }
      const grunt = mediana(zbierz(d, GRUNT, i)), rain = medW(pary(d, "precipitation", i));
      const osad = ile > 0 && za / ile >= .5 && (rain ?? 0) < .1;
      return {
        t, n: T.length, temp: medW(pary(d, "temperature_2m", i)), tMin: kwantyl(T, 0), tMax: kwantyl(T, 1),
        rosy: medW(pary(d, "dew_point_2m", i)), rh: medW(pary(d, "relative_humidity_2m", i)),
        opad: rain, opadN: R.filter(v => v >= .1).length, opadZ: R.length,
        wiatr: medW(pary(d, "wind_speed_10m", i)), poryw: medW(pary(d, "wind_gusts_10m", i)),
        porywMax: kwantyl(wartosci(d, "wind_gusts_10m", i), 1),
        chmury: medW(pary(d, "cloud_cover", i)), cape: mediana(wartosci(d, "cape", i)),
        et0: mediana(wartosci(d, "et0_fao_evapotranspiration", i)),
        ...kierunek(pary(d, "wind_direction_10m", i)), jasno: mediana(wartosci(d, "is_day", i)),
        grunt, w1: mediana(zbierz(d, W1, i)), w2: mediana(zbierz(d, W2, i)), w3: mediana(zbierz(d, W3, i)),
        osad: osad ? (grunt < 0 ? "szron" : "rosa") : null, osadZa: za, osadZ: ile,
        ...burzaGodz(d, i)
      };
    });
  }
  function burzaGodz(d, i) {
    let za = 0, z = 0;
    for (const m of Object.values(d.m)) {
      const c = m.cape?.[i], r = m.precipitation?.[i], k = m.weather_code?.[i];
      if (!ok(c) && !ok(k)) continue;
      z++;
      if ((ok(k) && k >= 95) || (ok(c) && c >= 500 && r >= .3)) za++;
    }
    return { burzaZa: za, burzaZ: z };
  }

  // ---------- doby ----------
  function doby(d, H) {
    const klucze = [...new Set(d.t.map(dzien))];
    return klucze.map(k => {
      const idx = d.t.map((t, i) => dzien(t) === k ? i : -1).filter(i => i >= 0);
      const model = {};
      for (const [id, m] of Object.entries(d.m)) {
        const w = z => idx.map(i => m[z]?.[i]).filter(ok);
        const T = w("temperature_2m"), R = w("precipitation");
        if (T.length < 20) continue;               // niepełna doba zaniżałaby maksimum
        const P = w("wind_gusts_10m");
        model[id] = { min: Math.min(...T), max: Math.max(...T), opad: R.length >= 20 ? suma(R) : null, poryw: P.length ? Math.max(...P) : null };
      }
      const M = Object.values(model), mw = z => medW(Object.entries(model).map(([id, x]) => [x[z], waga(id)])), h = idx.map(i => H[i]);
      const opady = M.map(x => x.opad).filter(ok), et = h.map(x => x.et0).filter(ok);
      const gr = h.map(x => x.grunt).filter(ok);
      const osad = h.filter(x => x.osad);
      const bz = h.reduce((a, x) => x.burzaZ && x.burzaZa / x.burzaZ > a.p ? { p: x.burzaZa / x.burzaZ, za: x.burzaZa, z: x.burzaZ, t: x.t } : a, { p: 0 });
      return {
        k, h, model, n: M.length,
        min: mw("min"), max: mw("max"),
        minL: kwantyl(M.map(x => x.min), 0), maxH: kwantyl(M.map(x => x.max), 1),
        minH: kwantyl(M.map(x => x.min), 1), maxL: kwantyl(M.map(x => x.max), 0),
        opad: mw("opad"), opadL: kwantyl(opady, 0), opadH: kwantyl(opady, 1),
        opadN: opady.filter(v => v >= 1).length, opadZ: opady.length,
        poryw: mw("poryw"), kier: kierunek(h.map(x => [x.kier, x.wiatr || 0])).kier, wiatr: mediana(h.map(x => x.wiatr)), porywH: kwantyl(M.map(x => x.poryw), 1),
        mrozN: M.filter(x => x.min < 0).length,
        grMin: gr.length ? Math.min(...gr) : null, et0: et.length >= 20 ? suma(et) : null,
        w1: gr.length ? mediana(h.map(x => x.w1)) : null,
        osad, mokro: h.filter(x => (x.rh ?? 0) >= 90 || x.osad === "rosa" || (x.opad ?? 0) >= .1).length,
        rh90: h.filter(x => (x.rh ?? 0) >= 90).length, burza: bz
      };
    });
  }

  // Kryterium Huttona dla zarazy: dwie kolejne doby z min. >= 10 st. i >= 6 h wilgotności >= 90%.
  function hutton(D) {
    const zle = x => ok(x.min) && x.min >= 10 && x.rh90 >= 6;
    return D.filter((x, i) => i && zle(x) && zle(D[i - 1])).map(x => x.k);
  }

  // Okna na gnojówkę i podlewanie dolistne: jasno, słaby wiatr, 8–25 st., 6 h bez deszczu.
  function okna(H, teraz) {
    const out = []; let o = null;
    const start = H.findIndex(x => x.t + 3600 > teraz);
    for (let i = start; i >= 0 && i < Math.min(H.length, start + 96); i++) {
      const x = H[i], nast = H.slice(i, i + 7);
      const dobre = x.jasno === 1 && ok(x.temp) && x.temp >= 8 && x.temp <= 25 && x.wiatr <= 18 && (x.poryw ?? 0) <= 35 &&
        nast.length === 7 && suma(nast.map(y => y.opad)) < .5;
      if (dobre) { if (!o) o = { od: x.t }; o.do = x.t + 3600; }
      if ((!dobre || i === Math.min(H.length, start + 96) - 1) && o) { if (o.do - o.od >= 7200) out.push(o); o = null; }
    }
    return out;
  }

  // ---------- SYNTEZA: jedna prognoza z wielu modeli ----------
  // Zgodność 0–100: połowa z rozrzutu temperatur (środkowe 50% modeli), połowa z jednomyślności co do deszczu.
  function zgodnosc(x) {
    const M = Object.values(x.model); if (M.length < 3) return null;
    const roz = z => kwantyl(M.map(m => m[z]), .75) - kwantyl(M.map(m => m[z]), .25);
    const t = Math.max(0, 1 - (roz("min") + roz("max")) / 2 / 5), d = x.opadZ ? Math.abs(x.opadN / x.opadZ - .5) * 2 : 0;
    return Math.round(50 * t + 50 * d);
  }
  // Modele, które wyraźnie odstają od wspólnej prognozy.
  function odstajace(x) {
    return Object.entries(x.model).map(([id, m]) => {
      const dt = Math.abs(m.max - x.max) > Math.abs(m.min - x.min) ? m.max - x.max : m.min - x.min, dr = ok(m.opad) && ok(x.opad) ? m.opad - x.opad : 0;
      return Math.abs(dt) >= 3 ? { id, co: "temp", o: dt } : Math.abs(dr) >= Math.max(5, x.opad) ? { id, co: "opad", o: dr } : null;
    }).filter(Boolean).sort((a, b) => Math.abs(b.o) - Math.abs(a.o));
  }
  // Godziny, w których deszcz widzi co najmniej połowa modeli, sklejone w przedziały.
  function poryDeszczu(h, od = 0) {
    const out = [];
    for (const x of h) {
      if (x.t + 3600 <= od || !x.opadZ || x.opadN / x.opadZ < .5) continue;
      const o = out.at(-1); if (o && x.t - o.do <= 3600) o.do = x.t + 3600; else out.push({ od: x.t, do: x.t + 3600 });
    }
    return out;
  }
  function stan(x) {
    if (x.burzaZ && x.burzaZa / x.burzaZ >= .4) return "burza";
    if (x.opad >= .1 && x.opadN / x.opadZ >= .4) return x.temp <= .5 ? "snieg" : "deszcz";
    if (!ok(x.chmury)) return "chmura";
    return x.chmury < 25 ? (x.jasno === 0 ? "ksiezyc" : "slonce") : x.chmury < 75 ? "przejasnienia" : "chmura";
  }
  function stanDoby(x) {
    const d = x.h.filter(h => godz(h.t) >= 7 && godz(h.t) < 20), l = z => d.filter(h => stan(h) === z).length;
    if (l("burza")) return "burza"; if (l("snieg") >= 2) return "snieg"; if (l("deszcz") >= 3 || (l("deszcz") && x.opad >= 2)) return "deszcz";
    const c = mediana(d.map(h => h.chmury)); return !ok(c) ? "chmura" : c < 25 ? "slonce" : c < 75 ? "przejasnienia" : "chmura";
  }

  // ---------- BURZE ----------
  // Układ lokalny w km: x na wschód, y na północ, cel w (0,0). Punkt: { x, y, wiek } (wiek w minutach).
  const km = (lat, lon, c) => ({ x: (lon - c.lon) * 111.32 * Math.cos(c.lat * Math.PI / 180), y: (lat - c.lat) * 110.57 });

  // Skupienia: punkty łączone, gdy po cofnięciu ruchu leżą bliżej niż `prog` km.
  function skupienia(p, v, prog = 14) {
    const q = p.map(a => ({ x: a.x + v.x * a.wiek / 60, y: a.y + v.y * a.wiek / 60 }));
    const kr = new Map(), kl = (x, y) => x + "," + y;
    q.forEach((a, i) => { const k = kl(Math.floor(a.x / prog), Math.floor(a.y / prog)); (kr.get(k) || kr.set(k, []).get(k)).push(i); });
    const gr = new Array(p.length).fill(-1); let n = 0;
    for (let i = 0; i < p.length; i++) {
      if (gr[i] >= 0) continue;
      const st = [i]; gr[i] = n;
      while (st.length) {
        const a = st.pop(), cx = Math.floor(q[a].x / prog), cy = Math.floor(q[a].y / prog);
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const b of kr.get(kl(cx + dx, cy + dy)) || [])
          if (gr[b] < 0 && Math.hypot(q[a].x - q[b].x, q[a].y - q[b].y) <= prog) { gr[b] = n; st.push(b); }
      }
      n++;
    }
    return Array.from({ length: n }, (_, g) => p.filter((_, i) => gr[i] === g));
  }

  // Ruch (km/h): szukamy prędkości, przy której starsze punkty przesunięte do teraz najlepiej
  // nakładają się na nowe. `wst` to wiatr ok. 3 km z modeli, używany, gdy historia jest za krótka.
  function ruch(p, wst) {
    const wiek = p.map(a => a.wiek), roz = Math.max(...wiek) - Math.min(...wiek);
    if (p.length < 12 || roz < 10) return { ...wst, pewny: false };
    const krok = Math.max(1, Math.ceil(p.length / 130)), s = [...p].sort((a, b) => a.wiek - b.wiek).filter((_, i) => i % krok === 0);
    const ocena = (vx, vy) => {
      let w = 0;
      for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
        const dt = (s[i].wiek - s[j].wiek) / 60;
        if (Math.abs(dt) < .05) continue;          // punkty z tej samej chwili nic nie mówią o ruchu
        const dx = s[i].x - s[j].x + vx * dt, dy = s[i].y - s[j].y + vy * dt;
        w += Math.exp(-(dx * dx + dy * dy) / 128);
      }
      return w * (1 - .12 * Math.min(1, Math.hypot(vx - wst.x, vy - wst.y) / 80));
    };
    let b = { w: -1 };
    for (let x = -110; x <= 110; x += 10) for (let y = -110; y <= 110; y += 10) { const w = ocena(x, y); if (w > b.w) b = { w, x, y }; }
    for (const k of [4, 2]) { const c = { ...b }; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = c.x + i * k, y = c.y + j * k, w = ocena(x, y); if (w > b.w) b = { w, x, y }; } }
    return { x: b.x, y: b.y, pewny: true };
  }

  // Szansa trafienia: wachlarz możliwych kierunków i prędkości, promień 8 km wokół celu, 2 godziny naprzód.
  function trafienie(p, v, R = 8, max = 120) {
    const sig = v.pewny ? 12 : 22, pr = v.pewny ? [.8, 1, 1.2] : [.6, 1, 1.4];
    const minPkt = Math.max(1, Math.ceil(p.length * .03));
    let W = 0, T = 0; const czasy = [];
    for (let k = -2; k <= 2; k += .5) for (const m of pr) {
      const a = k * sig * Math.PI / 180, waga = Math.exp(-k * k / 2) * (m === 1 ? 1 : .6);
      const vx = (v.x * Math.cos(a) - v.y * Math.sin(a)) * m / 60, vy = (v.x * Math.sin(a) + v.y * Math.cos(a)) * m / 60;
      const t = [];
      for (const q of p) {
        const x = q.x + v.x * q.wiek / 60, y = q.y + v.y * q.wiek / 60, c = x * x + y * y - R * R;
        if (c <= 0) { t.push(0); continue; }
        const A = vx * vx + vy * vy, B = 2 * (x * vx + y * vy), D = B * B - 4 * A * c;
        if (A < 1e-6 || D < 0 || B >= 0) continue;
        const s = (-B - Math.sqrt(D)) / (2 * A);
        if (s <= max) t.push(s);
      }
      W += waga;
      if (t.length >= minPkt) { T += waga; czasy.push([t.sort((a, b) => a - b)[minPkt - 1], waga]); }
    }
    czasy.sort((a, b) => a[0] - b[0]);
    let c = 0, eta = null; for (const [t, w] of czasy) { c += w; if (c >= T / 2) { eta = t; break; } }
    return { p: T / W, eta };
  }

  const STRONY = ["północ", "północny wschód", "wschód", "południowy wschód", "południe", "południowy zachód", "zachód", "północny zachód"];
  const strona = (x, y) => STRONY[Math.round((Math.atan2(x, y) * 180 / Math.PI + 360) % 360 / 45) % 8];

  // pioruny i radar: punkty z wiekiem; `wst`: ruch wstępny; zasięg 200 km, starsze niż 40 min pomijamy
  function komorki(punkty, wst, typ) {
    const p = punkty.filter(a => a.wiek <= 40 && Math.hypot(a.x, a.y) < 230);
    const minN = typ === "radar" ? 4 : 3;
    return skupienia(p, wst).filter(g => g.length >= minN).map(g => {
      const v = ruch(g, wst), mlode = Math.min(...g.map(a => a.wiek));
      const sw = g.filter(a => a.wiek <= mlode + (typ === "radar" ? 1 : 15));
      const q = sw.map(a => ({ x: a.x + v.x * a.wiek / 60, y: a.y + v.y * a.wiek / 60 }));
      const x = suma(q.map(a => a.x)) / q.length, y = suma(q.map(a => a.y)) / q.length;
      return {
        typ, x, y, v, n: g.length, mlode, odl: Math.min(...q.map(a => Math.hypot(a.x, a.y))), skad: strona(x, y),
        dbz: typ === "radar" ? Math.max(...sw.map(a => a.dbz || 0)) : null, ...trafienie(sw, v)
      };
    }).filter(c => c.mlode <= 25);
  }

  /* zrodla: { pioruny: { ok, minut }, radar: { ok, wiek } }
     Zasada: „spokój” wolno powiedzieć tylko wtedy, gdy jakieś źródło naprawdę patrzy. */
  function werdykt(pioruny, radar, wst, zrodla) {
    const patrzyP = zrodla.pioruny.ok && zrodla.pioruny.minut >= 5, patrzyR = zrodla.radar.ok && zrodla.radar.wiek <= 25;
    const P = zrodla.pioruny.ok || pioruny.length ? komorki(pioruny, wst, "pioruny") : [], R = patrzyR ? komorki(radar, wst, "radar") : [];
    const K = [...P, ...R].sort((a, b) => b.p - a.p || a.odl - b.odl);
    const nad = pioruny.filter(a => a.wiek <= 10 && Math.hypot(a.x, a.y) <= 10);
    const g = K[0], blisko = [...K].sort((a, b) => a.odl - b.odl)[0];
    const burza = P.length > 0;          // bez wyładowań radar pokazuje tylko silny deszcz
    if (nad.length) return { poz: 4, K, g: P[0] || g, burza: true };
    if (g && g.p >= .55) return { poz: 3, K, g, burza };
    if (g && g.p >= .2) return { poz: 2, K, g, burza };
    if (blisko) return { poz: 1, K, g: blisko, burza };
    if (!patrzyP && !patrzyR) return { poz: -1, K, g: null, burza: false };
    return { poz: 0, K, g: null, burza: false };
  }

  // Czy wysłać powiadomienie z tła. `prev`: ostatnie dla tego miejsca { t, poz }.
  // Zwykły deszcz nie budzi; powtórka dopiero po 90 min albo gdy zrobi się groźniej.
  function czyPowiadomic(w, prev, teraz) {
    if (w.poz < 3 || !(w.burza || (w.g?.dbz || 0) >= 50)) return false;
    return !prev || teraz - prev.t > 5400 || w.poz > prev.poz;
  }
  function tekstPowiadomienia(w, m) {
    if (w.poz === 4) return [`Burza jest nad ${m.n6}`, "Wyładowania w promieniu 10 km. Schowaj się w budynku albo aucie."];
    const eta = ok(w.g.eta) ? Math.max(5, Math.round(w.g.eta / 5) * 5) : null;
    return [`${w.burza ? "Burza" : "Ulewa"} idzie na ${m.n4}${eta ? `, za ok. ${eta} min` : ""}`,
      `Teraz ${Math.max(1, Math.round(w.g.odl))} km na ${w.g.skad} stąd, szansa ok. ${Math.round(w.g.p * 100)}%. Schowaj rzeczy.${(w.g.dbz || 0) >= 55 ? " Możliwy grad." : ""}`];
  }

  // Dekoder strumienia Blitzortung (odmiana LZW na znakach).
  function rozpakuj(b) {
    const d = [...Array(b.length).keys()].map(i => b[i]), e = {}; let c = d[0], f = c, o = 256; const g = [c];
    for (let i = 1; i < d.length; i++) {
      const k = d[i].charCodeAt(0), a = k < 256 ? d[i] : e[k] ? e[k] : f + c;
      g.push(a); c = a.charAt(0); e[o++] = f + c; f = a;
    }
    return g.join("");
  }

  // Skala „Universal Blue” RainViewera: kolor -> przybliżone dBZ (interesuje nas od 35 w górę).
  const SKALA = [[35, 255, 238, 0], [40, 255, 170, 0], [45, 255, 68, 0], [50, 193, 0, 0], [55, 255, 170, 255], [60, 255, 119, 255], [65, 255, 255, 255]];
  function dbz(r, g, b, a) {
    if (a < 100 || (b > r + 25 && r < 160)) return 0;   // niebieskie = słaby opad
    let n = 0, w = 1e9;
    for (const [z, R, Gz, B] of SKALA) { const q = (r - R) ** 2 + (g - Gz) ** 2 + (b - B) ** 2; if (q < w) { w = q; n = z; } }
    return w < 9000 ? n : 0;
  }

  G.L = { ok, czyPowiadomic, tekstPowiadomienia, waga, udzialy, dopiszBledy, ucz, zgodnosc, odstajace, poryDeszczu, stan, stanDoby, medW, kierunek, skadWieje, przyRoslinach, kwantyl, mediana, suma, dzien, godz, rozbierz, polacz, godziny, doby, hutton, okna, km, skupienia, ruch, trafienie, komorki, werdykt, rozpakuj, dbz, strona };
})(typeof window === "undefined" ? globalThis : window);

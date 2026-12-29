{
const $ = i => document.getElementById(i), { ok, dzien, godz } = L, { MIEJSCA, json, kaf, klatka, X0, Y0, NK } = ZR;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const MODELE = [
  ["ecmwf_ifs", "ECMWF IFS", "Europa, 9 km"], ["ecmwf_aifs025_single", "ECMWF AIFS", "AI, 25 km"],
  ["chmi_aladin_central_europe_2km", "ALADIN", "Czechy, 2 km"], ["dmi_harmonie_arome_europe", "HARMONIE DMI", "Dania, 2 km"],
  ["knmi_harmonie_arome_europe", "HARMONIE KNMI", "Holandia, 5,5 km"], ["icon_eu", "ICON-EU", "Niemcy, 7 km"],
  ["meteofrance_arpege_europe", "ARPEGE", "Francja, 11 km"], ["ukmo_global_deterministic_10km", "UKMO", "Wielka Brytania, 10 km"],
  ["gfs_global", "GFS", "USA, 13 km"], ["gem_global", "GEM", "Kanada, 15 km"]
];
const NAZWA = Object.fromEntries(MODELE.map(m => [m[0], m])); NAZWA.metno = ["metno", "MET Norway", "źródło zapasowe"];
const Z1 = ["temperature_2m", "relative_humidity_2m", "dew_point_2m", "precipitation", "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m", "cloud_cover", "cape", "weather_code", "surface_temperature", "et0_fao_evapotranspiration", "is_day"];
const Z2 = ["soil_temperature_0cm", "soil_temperature_6cm", "soil_temperature_18cm", "soil_temperature_54cm", "soil_temperature_0_to_7cm", "soil_temperature_7_to_28cm", "soil_temperature_28_to_100cm", "soil_temperature_0_to_10cm", "soil_temperature_10_to_40cm", "soil_temperature_40_to_100cm", "wind_speed_700hPa", "wind_direction_700hPa"];
const M2 = ["ecmwf_ifs", "ecmwf_aifs025_single", "icon_eu", "gfs_global"];
// Progi temperatury wierzchniej warstwy gleby (orientacyjne, podręcznikowe).
const SIEW = [["Bób, groszek, szpinak", 5], ["Marchew, pietruszka, cebula", 7], ["Buraki, sałata", 8], ["Fasola", 12], ["Pomidory (sadzenie)", 13], ["Ogórki", 15]];
const MIASTA = [["Radom", 51.40, 21.15], ["Przytyk", 51.47, 20.90], ["Warszawa", 52.23, 21.01], ["Łódź", 51.76, 19.46], ["Kielce", 50.87, 20.63], ["Lublin", 51.25, 22.57], ["Opoczno", 51.38, 20.28], ["Grójec", 51.87, 20.87], ["Kozienice", 51.58, 21.55], ["Ostrowiec Św.", 50.93, 21.39], ["Piotrków", 51.41, 19.70], ["Puławy", 51.42, 21.97], ["Skarżysko", 51.11, 20.87], ["Siedlce", 52.17, 22.29], ["Kraków", 50.06, 19.94]];

const pam = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
const S = { gdzie: MIEJSCA[pam.get("pg-gdzie")] ? pam.get("pg-gdzie") : "posada", zakres: 48, zoom: 100, dzien: null, d: null, H: [], D: [], pobrano: 0, stacja: null, ostrz: null, blad: {} };
const B = { p: [], start: 0, ost: 0, ws: null, nr: 0, radar: [], klatki: [], radarT: 0, w: { poz: -1, K: [], g: null } };
const mc = () => MIEJSCA[S.gdzie], teraz = () => Date.now() / 1000;
const n0 = v => ok(v) ? String(Math.round(v)).replace("-", "−").replace(/^−0$/, "0") : "–";
const n1 = v => ok(v) ? (Math.round(v * 10) / 10 || 0).toFixed(1).replace("-", "−").replace(".", ",") : "–";
const hh = t => String(godz(t)).padStart(2, "0") + ":00";
const fD = (o) => new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", ...o });
const DT = fD({ weekday: "short", day: "numeric", month: "numeric" }), DL = fD({ weekday: "long" }), HM = fD({ hour: "2-digit", minute: "2-digit" });
const polud = k => Date.parse(k + "T11:00:00Z");
const nazwaDnia = k => k === dzien(teraz()) ? "dziś" : k === dzien(teraz() + 86400) ? "jutro" : DL.format(polud(k));
const weekend = k => [0, 6].includes(new Date(polud(k)).getUTCDay());
const jeden = (n, a, b, c) => n + " " + (n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c);

// ---------- ikony i opis ----------
const IK = (() => {
  const d = `<defs><linearGradient id="gc" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#8fb6ff"/><stop offset=".55" stop-color="#c3b0ff"/><stop offset="1" stop-color="#ffb3cf"/></linearGradient><linearGradient id="gs" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffd27a"/><stop offset="1" stop-color="#ff8fa8"/></linearGradient><linearGradient id="gm" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#c3b0ff"/><stop offset="1" stop-color="#6d8df0"/></linearGradient></defs>`;
  document.body.insertAdjacentHTML("afterbegin", `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${d}</svg>`);
  const ch = (y = 0) => `<path transform="translate(0 ${y})" fill="url(#gc)" d="M11 29a7.5 7.5 0 0 1-.6-15 10 10 0 0 1 18.8-1.4A8.3 8.3 0 0 1 28.5 29z"/>`, kr = x => `<path d="M${x} 29l-2 5" stroke="#4a7bf0" stroke-width="2.6" stroke-linecap="round"/>`;
  return { slonce: `<circle cx="19" cy="19" r="11" fill="url(#gs)"/>`, ksiezyc: `<path fill="url(#gm)" d="M23 7a12.5 12.5 0 1 0 8 17A11 11 0 0 1 23 7z"/>`, przejasnienia: `<circle cx="26" cy="13" r="8.5" fill="url(#gs)"/>${ch(3)}`, chmura: ch(), deszcz: ch(-4) + kr(13) + kr(20) + kr(27), snieg: ch(-4) + [12, 19, 26].map(x => `<circle cx="${x}" cy="32" r="2" fill="#7fa4ff"/>`).join(""), burza: ch(-4) + `<path fill="#ff9d2e" d="M21 20l-6 9h4l-2 7 8-10h-4.5l3-6z"/>` };
})();
const NAZWY = { slonce: "słonecznie", ksiezyc: "pogodna noc", przejasnienia: "trochę chmur", chmura: "pochmurno", deszcz: "deszcz", snieg: "śnieg", burza: "burza" };
const ikona = z => `<svg class="ik" viewBox="0 0 38 38" role="img" aria-label="${NAZWY[z]}">${IK[z]}</svg>`;
function opisDoby(x) {
  const n = nazwaDnia(x.k), N = n[0].toUpperCase() + n.slice(1), p = L.poryDeszczu(x.h, teraz()), z = L.stanDoby(x), sn = z === "snieg" ? "Śnieg" : "Deszcz";
  const jaki = { slonce: "słonecznie", przejasnienia: "słońce z chmurami", chmura: "pochmurno", deszcz: "deszczowo", snieg: "śnieżnie", burza: "możliwa burza" }[z];
  const d = p.length ? `${sn} najpewniej ${p.slice(0, 2).map(o => `${hh(o.od)}–${hh(o.do)}`).join(" i ")}, razem ok. ${n1(x.opad)} mm.` : x.opadN / x.opadZ >= .5 ? `Przelotny opad, pora niepewna, ok. ${n1(x.opad)} mm.` : x.opadN ? `Raczej bez deszczu, choć widzi go ${x.opadN} z ${x.opadZ} modeli.` : "Bez deszczu.";
  return `${N} ${jaki}, od ${n0(x.min)}° do ${n0(x.max)}°. ${d} ${ok(x.wiatr) ? `Wiatr ${L.skadWieje(x.kier)} ${n0(x.wiatr)} km/h${ok(x.poryw) ? `, w porywach ${n0(x.poryw)}` : ""}.` : ""}${x.grMin < 0 && x.min >= 0 ? ` Przy gruncie mróz do ${n0(x.grMin)}°.` : ""}`;
}
// Porównanie każdego modelu z pomiarem IMGW, najwyżej raz na 3 godziny. Zostaje w pamięci telefonu.
function uczSie() {
  const s = S.stacja, p = pam.get("pg-nauka") || { t: 0, b: {} }; L.ucz(p.b); S.nauka = p; S.bl = {};
  if (!S.d || !s || !ok(s.temp) || !s.t || S.d.m.metno) return;
  let i = 0; S.d.t.forEach((t, j) => { if (Math.abs(t - s.t) < Math.abs(S.d.t[i] - s.t)) i = j; });
  if (Math.abs(S.d.t[i] - s.t) > 2400) return;
  for (const [id, m] of Object.entries(S.d.m)) if (ok(m.temperature_2m?.[i])) S.bl[id] = m.temperature_2m[i] - s.temp;
  if (s.t - p.t >= 10800) { p.t = s.t; p.b = L.dopiszBledy(p.b, Object.fromEntries(Object.entries(S.bl).map(([k, v]) => [k, Math.abs(v)]))); pam.set("pg-nauka", p); L.ucz(p.b); }
}

// ---------- pobieranie ----------
async function openMeteo(m, modele, zmienne) {
  const u = x => `https://api.open-meteo.com/v1/forecast?latitude=${m.lat}&longitude=${m.lon}&timezone=Europe%2FWarsaw&timeformat=unixtime&past_days=7&forecast_days=7&hourly=${zmienne}&models=${x}`;
  try { return L.rozbierz(await json(u(modele)), modele, zmienne); }
  catch (e) {
    if (e.kod !== 400) throw e;             // jeden wycofany model nie może zabrać pozostałych
    const w = await Promise.allSettled(modele.map(async x => L.rozbierz(await json(u(x)), [x], zmienne)));
    const d = w.filter(x => x.status === "fulfilled").map(x => x.value);
    if (!d.length) throw e;
    return d.slice(1).reduce(L.polacz, d[0]);
  }
}
async function metNorway(m) {
  const j = await json(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${m.lat}&lon=${m.lon}`);
  const s = j.properties.timeseries, od = Date.parse(s[0].time) / 1000, map = new Map(s.map(x => [Date.parse(x.time) / 1000, x.data]));
  const t = Array.from({ length: 60 }, (_, i) => od + i * 3600), q = (f) => t.map(x => { const v = map.get(x) && f(map.get(x)); return ok(v) ? v : null; }), d = k => q(x => x.instant.details[k]);
  return { t, m: { metno: { temperature_2m: d("air_temperature"), relative_humidity_2m: d("relative_humidity"), dew_point_2m: d("dew_point_temperature"), cloud_cover: d("cloud_area_fraction"), precipitation: q(x => x.next_1_hours?.details.precipitation_amount), wind_speed_10m: q(x => x.instant.details.wind_speed * 3.6), wind_direction_10m: d("wind_from_direction"), wind_gusts_10m: q(x => x.instant.details.wind_speed_of_gust * 3.6) } } };
}
async function pobierzModele(sila) {
  const id = S.gdzie, k = "pg-m2-" + id, c = pam.get(k);
  if (c && !(sila && teraz() - c.kiedy > 300)) { ustaw(c); if (teraz() - c.kiedy < 2700) return; }
  try {
    const d = await openMeteo(MIEJSCA[id], MODELE.map(m => m[0]), Z1);
    try { L.polacz(d, await openMeteo(MIEJSCA[id], M2, Z2)); } catch { S.blad.gleba = "Brak temperatury gleby, spróbuję ponownie później."; }
    if (!Object.keys(d.m).length) throw new Error("pusta odpowiedź");
    const p = { d, kiedy: teraz() }; pam.set(k, p); delete S.blad.modele; if (id === S.gdzie) ustaw(p);
  } catch (e) {
    const limit = e.kod === 429;
    if (c && teraz() - c.kiedy < 43200) { S.blad.modele = `${limit ? "Limit zapytań Open-Meteo wyczerpany" : "Nie udało się odświeżyć modeli"}. Pokazuję prognozę z ${HM.format(c.kiedy * 1000)}.`; ustaw(c); }
    else try {
      const d = await metNorway(MIEJSCA[id]);
      S.blad.modele = `${limit ? "Limit zapytań Open-Meteo na dziś wyczerpany" : "Open-Meteo nie odpowiada"}. Pokazuję tylko jedną prognozę zapasową (MET Norway), bez gleby i porównania modeli.`;
      if (id === S.gdzie) ustaw({ d, kiedy: teraz() });
    } catch { S.blad.modele = "Nie udało się pobrać żadnej prognozy. Sprawdź internet i naciśnij Odśwież."; rysuj(); }
  }
}
function ustaw(p) { S.d = p.d; S.pobrano = p.kiedy; uczSie(); S.H = L.godziny(p.d); S.D = L.doby(p.d, S.H).filter(x => x.n || x.h.some(h => ok(h.temp))); rysuj(); }

async function pobierzImgw() {
  try {
    const [s] = await json("https://danepubliczne.imgw.pl/api/data/meteo/id/251200150");
    const cz = x => Date.parse(x.replace(" ", "T") + "Z") / 1000, w = (a) => ok(parseFloat(s[a])) && teraz() - cz(s[a + "_data"]) < 7200 ? parseFloat(s[a]) : null;
    S.stacja = { temp: w("temperatura_powietrza"), grunt: w("temperatura_gruntu"), rh: w("wilgotnosc_wzgledna"), wiatr: w("wiatr_srednia_predkosc"), kier: w("wiatr_kierunek"), t: s.temperatura_powietrza_data ? cz(s.temperatura_powietrza_data) : null };
  } catch { S.stacja = null; }
  try { const o = await json("https://danepubliczne.imgw.pl/api/data/warningsmeteo"); S.ostrz = Array.isArray(o) ? o : []; } catch (e) { S.ostrz = e.kod === 404 ? [] : null; }
  if (S.d) ustaw({ d: S.d, kiedy: S.pobrano }); else rysuj();
}

// ---------- wyładowania na żywo ----------
function pioruny() {
  if (B.ws) { B.ws.onclose = null; B.ws.close(); }
  let ws; try {
    ws = B.ws = ZR.strumien(B.nr++, (p, blisko) => {
      const n = teraz(); if (n - B.ost > 60) B.start = n;   // po przerwie obserwacja zaczyna się od nowa
      B.ost = n; if (blisko) B.p.push(p);
    });
  } catch { return; }
  ws.onclose = () => { if (B.ws === ws) { B.ws = null; setTimeout(() => { if (!B.ws && !document.hidden) pioruny(); }, 5000); } };
}

// ---------- radar RainViewer: kafle z=7, piksele zamieniane na dBZ ----------
async function radar() {
  try {
    const j = await json("https://api.rainviewer.com/public/weather-maps.json"), f = j.radar.past.slice(-4);
    const kl = await Promise.all(f.map(x => B.klatki.find(k => k.path === x.path) || klatka(j.host, x)));
    B.klatki = kl; B.radarT = kl.at(-1)?.t || 0; delete S.blad.radar;
  } catch { S.blad.radar = 1; }
  burze();
}

function wstepny() {                        // wiatr na ok. 3 km steruje burzami, zanim policzymy ruch z obserwacji
  const i = S.H.findIndex(h => h.t + 1800 > teraz()), v = [];
  if (i >= 0) for (const m of Object.values(S.d.m)) { const s = m.wind_speed_700hPa?.[i], k = m.wind_direction_700hPa?.[i]; if (ok(s) && ok(k)) v.push([-s * Math.sin(k * Math.PI / 180), -s * Math.cos(k * Math.PI / 180)]); }
  return v.length ? { x: L.mediana(v.map(a => a[0])), y: L.mediana(v.map(a => a[1])) } : { x: 35, y: 15 };
}
function burze() {
  const n = teraz(); B.p = B.p.filter(a => n - a.t < 3600);
  const lok = a => ({ ...L.km(a.lat, a.lon, mc()), wiek: Math.max(0, (n - a.t) / 60), dbz: a.dbz });
  B.zr = { pioruny: { ok: n - B.ost < 60, minut: (n - B.start) / 60 }, radar: { ok: B.radarT > 0, wiek: (n - B.radarT) / 60 } };
  B.w = L.werdykt(B.p.map(lok), B.klatki.flatMap(k => k.pkt).map(lok), wstepny(), B.zr);
  rysujBurze();
}

// ---------- widoki ----------
function opisBurzy() {
  const { poz, g, burza } = B.w, co = burza ? "Burza" : "Ulewa", eta = g && ok(g.eta) ? Math.max(5, Math.round(g.eta / 5) * 5) : null;
  const gdzie = g ? `${Math.max(1, Math.round(g.odl))} km na ${g.skad} stąd` : "", o = eta ? HM.format((teraz() + eta * 60) * 1000) : "";
  const naKogo = mc().n === "Posada" ? "na Posadę" : "na Radom";
  if (poz === 4) return ["Burza jest nad nami", "Wyładowania w promieniu 10 km. Schowaj się w budynku albo aucie i odczekaj 30 minut od ostatniego grzmotu."];
  if (poz === 3) return [`${co} idzie ${naKogo}${eta ? `, za ok. ${eta} min` : ""}`, `Teraz ${gdzie}${o ? `, możliwe wejście ok. ${o}` : ""}. Szansa ok. ${Math.round(g.p * 100)}%. Chowaj rzeczy.`];
  if (poz === 2) return [`${co} może nas zahaczyć`, `Teraz ${gdzie}, szansa ok. ${Math.round(g.p * 100)}%${o ? `, najwcześniej ok. ${o}` : ""}. Przygotuj się do chowania.`];
  if (poz === 1 && !burza && B.zr.pioruny.ok && B.zr.pioruny.minut >= 5) return ["Nie ma burz w okolicy", `Jest tylko silniejszy deszcz ${gdzie} i mija nas. Nic nie trzeba chować.`];
  if (poz === 1 && !burza) return ["Silny deszcz przejdzie bokiem", `Najbliższy ${gdzie}. Na razie nic nie trzeba chować.`];
  if (poz === 1) return [`${co} przejdzie bokiem`, `Najbliższa ${gdzie}. Na razie nic nie trzeba chować.`];
  if (poz === 0) return ["Nie ma burz ani ulew w okolicy", "Czysto w promieniu ok. 200 km. Nic nie trzeba chować."];
  return ["Jeszcze nie wiem, czy idzie burza", S.blad.radar ? (B.zr?.pioruny.ok ? "Radar nie odpowiada. Zbieram wyładowania na żywo, to zajmie ok. 5 minut." : "Radar i wykrywacz piorunów nie odpowiadają. Sprawdź Monitor Burz.") : "Łączę się z radarem i wykrywaczem piorunów."];
}
function rysujBurze() {
  const [t, o] = opisBurzy(), p = B.w.poz, w = $("werdykt");
  w.dataset.p = p; w.children[1].innerHTML = `<b>${esc(t)}</b>${esc(o)}`; $("bT").textContent = t; $("bO").textContent = o;
  const z = B.zr || { pioruny: {}, radar: {} };
  $("zrodla").textContent = `Punkty to wyładowania: czerwone świeże, fioletowe starsze. ${z.pioruny.ok ? `Wyładowania na żywo od ${jeden(Math.max(1, Math.round(z.pioruny.minut)), "minuty", "minut", "minut")}.` : "Wyładowania: brak połączenia."} ${z.radar.ok ? `Radar z ${HM.format(B.radarT * 1000)}${z.radar.wiek > 25 ? " (za stary, nie biorę go pod uwagę)" : ""}.` : "Radar: brak danych."}`;
  // co schować
  const i = S.H.findIndex(h => h.t + 3600 > teraz()), por = i < 0 ? null : Math.max(0, ...S.H.slice(i, i + 4).map(h => h.porywMax).filter(ok));
  const dbz = Math.max(0, ...B.w.K.filter(k => k.p >= .2).map(k => k.dbz || 0)), grad = dbz >= 55, wies = S.gdzie === "posada";
  const L1 = [];
  if (p >= 2) {
    if (wies) L1.push("Agrowłóknina, folia i daszek nad brzoskwinią: dociąż albo zdejmij.", "Krzesła, wiadra, konewki i narzędzia: pod wiatę albo do budynku.");
    else L1.push("Balkon: zdejmij doniczki, suszarkę i lekkie krzesła.", "Zamknij okna i odłącz ładowarki.");
    L1.push(grad ? "Radar pokazuje bardzo silne echo, możliwy grad: auto pod dach, rozsadę i donice do środka." : "Gradu radar na razie nie pokazuje, ale rozsadę i donice lepiej wstawić pod dach.");
    if (wies) L1.push("Sam nie stój przy brzozach, metalowej siatce ani pod wiatą na słupach. Bezpieczny jest budynek albo auto.");
  }
  $("chowaj").hidden = p < 2; $("chowaj").innerHTML = p >= 2 ? `<h2>${p >= 3 ? "Schowaj teraz" : "Miej na oku"}</h2>${por ? `<p>Porywy w najbliższych godzinach do ok. ${n0(por)} km/h według modeli. W samej burzy mogą być mocniejsze.</p>` : ""}<ul>${L1.map(x => `<li>${x}</li>`).join("")}</ul>` : "";
  $("kom").innerHTML = B.w.K.length ? `<tr><th>Gdzie</th><th>Ruch</th><th>Dojdzie?</th></tr>` + B.w.K.slice(0, 8).map(k => `<tr><td>${k.typ === "radar" ? "Silny deszcz" : "Wyładowania"}<small>${n0(k.odl)} km na ${k.skad}</small></td><td>${n0(Math.hypot(k.v.x, k.v.y))} km/h<small>${k.v.pewny ? "zmierzony" : "z wiatru w modelach"}</small></td><td>${n0(k.p * 100)}%<small>${ok(k.eta) ? "za " + n0(k.eta) + " min" : "mija nas"}</small></td></tr>`).join("") : `<tr><td>${p < 0 ? "Brak danych." : "Nic nie ma."}</td></tr>`;
  mapa();
}
function mapa() {
  const c = $("mapa"), r = c.getBoundingClientRect(); if (!r.width) return;
  const dp = Math.min(3, devicePixelRatio || 1); c.width = r.width * dp; c.height = r.height * dp;
  const g = c.getContext("2d"), W = r.width, Hh = r.height; g.scale(dp, dp); g.imageSmoothingEnabled = false;
  const m = mc(), sr = kaf(m.lat, m.lon), kmK = 40075 * Math.cos(m.lat * Math.PI / 180) / 128, sk = Math.min(W, Hh) / 2 / S.zoom * .96, P = (la, lo) => { const k = kaf(la, lo); return [W / 2 + (k.x - sr.x) * kmK * sk, Hh / 2 + (k.y - sr.y) * kmK * sk]; };
  const kl = B.klatki.at(-1); if (kl) { const [x, y] = [W / 2 + (X0 - sr.x) * kmK * sk, Hh / 2 + (Y0 - sr.y) * kmK * sk], s = NK * kmK * sk; g.globalAlpha = .75; g.drawImage(kl.c, x, y, s, s); g.globalAlpha = 1; }
  g.font = "500 13px Onest,sans-serif"; g.lineWidth = 1;
  for (const R of [25, 50, 100, 200].filter(x => x <= S.zoom)) { g.strokeStyle = "#17141d26"; g.beginPath(); g.arc(W / 2, Hh / 2, R * sk, 0, 7); g.stroke(); g.fillStyle = "#696474"; g.fillText(R + " km", W / 2 - R * sk * .707 + 4, Hh / 2 - R * sk * .707 + 4); }
  const zaj = [[W / 2 - 34, Hh / 2 - 12, 100, 32]];
  for (const [n, la, lo] of MIASTA) { if (n === m.n) continue; const [x, y] = P(la, lo), sz = g.measureText(n).width; if (x < 4 || y < 14 || x + sz + 10 > W || y > Hh - 6) continue; if (zaj.some(b => x < b[0] + b[2] && x + sz + 8 > b[0] && y - 8 < b[1] + b[3] && y + 8 > b[1])) continue; zaj.push([x, y - 8, sz + 8, 16]); g.fillStyle = "#4b4657"; g.fillRect(x - 1.5, y - 1.5, 3, 3); g.fillText(n, x + 5, y + 4); }
  const n = teraz();
  for (const a of B.p) { const [x, y] = P(a.lat, a.lon), w = (n - a.t) / 60; g.fillStyle = w < 5 ? "#d6103f" : w < 15 ? "#ff6a3d" : w < 30 ? "#e08bd0" : "#b9a6f5"; g.beginPath(); g.arc(x, y, w < 5 ? 4 : 2.6, 0, 7); g.fill(); }
  for (const k of B.w.K) { const x = W / 2 + k.x * sk, y = Hh / 2 - k.y * sk, dx = k.v.x / 2 * sk, dy = -k.v.y / 2 * sk, d = Math.hypot(dx, dy); if (d < 6) continue; g.strokeStyle = g.fillStyle = "#17141d"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); const a = Math.atan2(dy, dx); g.beginPath(); g.moveTo(x + dx + 7 * Math.cos(a), y + dy + 7 * Math.sin(a)); for (const s of [2.4, -2.4]) g.lineTo(x + dx + 7 * Math.cos(a + s), y + dy + 7 * Math.sin(a + s)); g.fill(); }
  g.font = "600 14px Onest,sans-serif"; const pw = g.measureText(m.n).width + 34; g.fillStyle = "#17141d"; g.beginPath(); g.roundRect(W / 2 - 13, Hh / 2 - 14, pw, 28, 14); g.fill(); g.fillStyle = "#ff9ec4"; g.beginPath(); g.arc(W / 2, Hh / 2, 5, 0, 7); g.fill(); g.fillStyle = "#fff"; g.fillText(m.n, W / 2 + 11, Hh / 2 + 5);
}

function synteza(D) {
  const Dn = D.filter(x => x.n), x = godz(teraz()) >= 18 && Dn[0]?.k === dzien(teraz()) ? Dn[1] : Dn[0]; if (!x) { $("synt").innerHTML = "<h2>Prognoza z modeli</h2><p class='p'>Za mało danych.</p>"; return; }
  const z = L.zgodnosc(x), od = L.odstajace(x), O = 2 * Math.PI * 42, ile = Object.keys(x.model).length;
  $("synt").innerHTML = `${z === null ? "" : `<svg id="ring" viewBox="0 0 104 104" role="img" aria-label="Zgodność modeli ${z} na 100"><defs><linearGradient id="gr"><stop stop-color="#7fb0ff"/><stop offset=".5" stop-color="#b8a1ff"/><stop offset="1" stop-color="#ff8fb8"/></linearGradient></defs><circle cx="52" cy="52" r="42" fill="none" stroke="#efeef3" stroke-width="11"/><circle cx="52" cy="52" r="42" fill="none" stroke="url(#gr)" stroke-width="11" stroke-linecap="round" stroke-dasharray="${O * z / 100} ${O}" transform="rotate(-90 52 52)"/><text x="52" y="55" text-anchor="middle">${z}%</text><text class="s" x="52" y="71" text-anchor="middle">zgodne</text></svg>`}<h2>${ile > 1 ? `Prognoza wyciągnięta z ${ile} modeli` : "Prognoza zapasowa"}</h2><p class="p">${opisDoby(x)}</p>
  ${z === null ? "" : `<div class="dol"><span class="tag">${z >= 75 ? "Modele mówią to samo" : z >= 45 ? "Modele częściowo zgodne" : "Prognoza niepewna, sprawdź później"}</span>${od.length ? od.slice(0, 2).map(o => `<span class="tag u">${NAZWA[o.id][1]} odstaje: ${o.o > 0 ? "+" : "−"}${n0(Math.abs(o.o))}${o.co === "temp" ? "°" : " mm"}</span>`).join("") : `<span class="tag">Żaden nie odstaje</span>`}</div>`}`;
}
function pasmo(H) {
  const T = H.map(h => h.temp).filter(ok), a = Math.min(...T), b = Math.max(...T);
  $("pasmo").innerHTML = H.filter(h => ok(h.temp)).map((h, i) => `<div><small>${i ? hh(h.t) : "teraz"}</small>${ikona(L.stan(h))}<div class="sl"><i style="height:${26 + 66 * (h.temp - a) / Math.max(4, b - a)}px"></i></div><b>${n0(h.temp)}°</b><small>${strz(h.kier)} ${n0(h.wiatr)}</small><small class="o">${h.opad >= .05 ? n1(h.opad) + " mm" : "&nbsp;"}</small></div>`).join("");
}

function rysuj() {
  $("miejsca").innerHTML = Object.entries(MIEJSCA).map(([k, m]) => `<button data-m="${k}" aria-pressed="${k === S.gdzie}">${m.n}</button>`).join("");
  $("blad").innerHTML = Object.values(S.blad).filter(x => typeof x === "string").map(x => `<div>${esc(x)}</div>`).join("");
  const i = S.H.findIndex(h => h.t + 3600 > teraz()); if (i < 0) { $("glTresc").innerHTML = `<div class="big">–</div><p>${S.blad.modele ? "Brak prognozy." : "Pobieram prognozę z 10 modeli."}</p>`; $("synt").innerHTML = "<h2>Prognoza z modeli</h2>"; return; }
  const h = S.H[i], dz = dzien(teraz()), D = S.D.filter(x => x.k >= dz), s = S.stacja;
  const z = L.stan(h); BRYLA?.ustaw(z === "snieg" ? "deszcz" : z);
  const st = NAZWY[z]; $("glTresc").innerHTML = `<p class="stan">Teraz, ${st}</p><div class="big">${n0(h.temp)}°</div><p class="m">${h.n > 1 ? `${jeden(h.n, "model", "modele", "modeli")}: od ${n0(h.tMin)}° do ${n0(h.tMax)}°.` : "Prognoza z jednego źródła."}${s && ok(s.temp) ? ` Stacja IMGW Łaziska, 15–18 km stąd, o ${HM.format(s.t * 1000)}: ${n1(s.temp)}°.` : ""}</p>
  <div class="kaf"><div><b>${n0(h.rosy)}°</b><span>punkt rosy</span></div><div><b>${n0(h.rh)}%</b><span>wilgotność</span></div><div><b>${ok(h.poryw) ? n0(h.poryw) : n0(h.wiatr)}</b><span>${ok(h.poryw) ? "porywy km/h" : "wiatr km/h"}</span></div><div><b>${n1(h.opad)}</b><span>mm teraz</span></div></div>`;
  synteza(D); pasmo(S.H.slice(i, i + 24));
  const war = (n, o, v) => `<div class="war"><span>${n}<small>${o}</small></span><b>${ok(v) ? n0(v) + "°" : "–"}</b></div>`;
  $("gleba").innerHTML = war("Powierzchnia gruntu", h.osad ? `siada ${h.osad}` : s && ok(s.grunt) ? `zmierzone w Łaziskach: ${n1(s.grunt)}°` : "z modeli", h.grunt) + war("Gleba 0–10 cm", "tu kiełkują nasiona", h.w1) + war("Gleba 10–30 cm", "strefa korzeni", h.w2) + war("Gleba 30–100 cm", "głęboko, zmienia się powoli", h.w3);
  rysujWiatr(h, s);
  // alerty
  const A = [], lato = +dz.slice(5, 7) >= 4 && +dz.slice(5, 7) <= 10;
  if (S.ostrz === null) A.push(["Ostrzeżenia IMGW", "Nie udało się ich pobrać. Sprawdź meteo.imgw.pl."]);
  for (const o of S.ostrz || []) if ((o.teryt || []).map(String).includes(mc().teryt)) A.push([`IMGW, stopień ${esc(o.stopien)}: ${esc(o.nazwa_zdarzenia)}`, `${esc(o.obowiazuje_od)} do ${esc(o.obowiazuje_do)}. ${esc(o.tresc)}`]);
  for (const x of D.slice(0, 5)) {
    const n = nazwaDnia(x.k), N = n[0].toUpperCase() + n.slice(1);
    if (x.burza.p >= .3) A.push([`${N}: możliwe burze`, `Tak widzi ${x.burza.za} z ${jeden(x.burza.z, "modelu", "modeli", "modeli")}, najbardziej ok. ${hh(x.burza.t)}.`]);
    if (x.poryw >= 55) A.push([`${N}: silny wiatr`, `Porywy ok. ${n0(x.poryw)} km/h, najostrzejszy model daje ${n0(x.porywH)}.`]);
    if (x.opad >= 15) A.push([`${N}: dużo deszczu`, `Ok. ${n0(x.opad)} mm, modele od ${n0(x.opadL)} do ${n0(x.opadH)} mm.`]);
    if (x.max >= 30) A.push([`${N}: upał`, `Do ${n0(x.max)}°C.`]);
    if (lato && (x.mrozN || x.grMin <= 1)) A.push([`${N}: ryzyko przymrozku`, `${x.mrozN} z ${jeden(x.n, "modelu", "modeli", "modeli")} daje mróz na 2 m, przy gruncie minimum ok. ${n0(x.grMin)}°. Lekka gleba stygnie szybciej, więc na Posadzie może być chłodniej.`]);
    if (!lato && x.min <= -10) A.push([`${N}: silny mróz`, `Minimum ok. ${n0(x.min)}°C, najzimniejszy model ${n0(x.minL)}°C.`]);
  }
  $("alerty").innerHTML = (A.length ? A : [["Spokojnie przez najbliższe dni", D.some(x => ok(x.poryw)) ? `Bez silnego wiatru, dużego deszczu i ${lato ? "przymrozków" : "silnego mrozu"}.` : "Bez dużego deszczu i silnego mrozu. Porywów wiatru, burz i temperatury gruntu zapasowe źródło nie podaje."]]).map(a => `<li><b>${a[0]}</b>${a[1]}</li>`).join("");
  // dni
  const lo = Math.min(...D.map(x => x.minL).filter(ok)), hi = Math.max(...D.map(x => x.maxH).filter(ok)), q = v => (v - lo) / (hi - lo || 1) * 100;
  $("dni").innerHTML = D.filter(x => x.n).map(x => `<div class="dzien${weekend(x.k) ? " we" : ""}">${ikona(L.stanDoby(x))}<div><b>${nazwaDnia(x.k)}</b><small>${DT.format(polud(x.k)).replace(/^.*?, /, "")}</small></div><div><div class="pasek"><u style="left:${q(x.minL)}%;right:${100 - q(x.maxH)}%"></u><i style="left:${q(x.min)}%;right:${100 - q(x.max)}%"></i></div><small>${n0(x.min)}° do ${n0(x.max)}°<br>${strz(x.kier)} ${krotko(x.kier)} ${n0(x.wiatr)}${ok(x.poryw) ? `–${n0(x.poryw)}` : ""}</small></div><div class="o"><b>${n1(x.opad)} mm</b><small>${x.opadZ > 1 ? `${x.opadN} z ${x.opadZ}` : ""}</small></div></div>`).join("");
  wykresy(); godzinowa(D); rolnik(D, h, i); modele(D); rysujBurze();
}

// Strzałka pokazuje, dokąd wieje.
const strz = k => ok(k) ? `<i class="st" style="transform:rotate(${Math.round(k + 180)}deg)">↑</i>` : "";
const krotko = k => ok(k) ? ["płn.", "płn.-wsch.", "wsch.", "płd.-wsch.", "płd.", "płd.-zach.", "zach.", "płn.-zach."][Math.round(k / 45) % 8] : "";
function rysujWiatr(h, s) {
  const p = S.gdzie === "posada", v = L.przyRoslinach(h.wiatr, h.kier), r = L.przyRoslinach(h.poryw, h.kier), las = p && ok(h.kier) && Math.abs(h.kier - 90) <= 60;
  const t = (x, y, a) => `<text x="${x}" y="${y}" text-anchor="middle">${a}</text>`;
  const kr = Array.from({ length: 36 }, (_, i) => `<path d="M80 ${i % 9 ? 25 : 22}V30" stroke="#cfcadb" stroke-width="2" stroke-linecap="round" transform="rotate(${i * 10} 80 80)"/>`).join("");
  $("roza").innerHTML = `<defs><linearGradient id="gw" x1="0" y1="1" x2="0" y2="0"><stop stop-color="#7fb0ff"/><stop offset=".5" stop-color="#b8a1ff"/><stop offset="1" stop-color="#e0457b"/></linearGradient></defs><circle cx="80" cy="80" r="63" fill="var(--pas)"/>${p ? `<path d="M124.5 35.5A63 63 0 0 1 124.5 124.5Q112 80 124.5 35.5Z" fill="#9fdcc4"/>` : ""}${kr}${t(80, 12, "N")}${t(80, 157, "S")}${t(8, 85, "W")}${t(152, 85, "E")}${p ? t(130, 85, "las") : ""}${ok(h.kier) ? `<g transform="rotate(${h.kier + 180} 80 80)"><path d="M80 43L97 113Q80 101 63 113Z" fill="url(#gw)" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></g>` : ""}`;
  $("wiatrO").innerHTML = ok(h.wiatr) ? `<b class="wi">${n0(h.wiatr)} km/h, ${L.skadWieje(h.kier)}</b><p>${ok(h.poryw) ? `Porywy ${n0(h.poryw)} km/h, na wysokości 10 m.` : "Na wysokości 10 m."} ${h.n > 1 ? (h.zgoda > .9 ? "Modele zgadzają się co do kierunku." : h.zgoda > .6 ? "Kierunek jest dość pewny." : "Modele nie zgadzają się co do kierunku.") : ""}</p>${p ? `<p><b>Przy roślinach ok. ${n0(v)} km/h</b>${ok(r) ? `, w porywach ${n0(r)}` : ""}. ${las ? "Las od wschodu osłania ogród." : "Wieje od otwartego pola, bez osłony."}</p>` : ""}${s && ok(s.wiatr) ? `<p class="m">Zmierzone w Łaziskach: ${n0(s.wiatr * 3.6)} km/h, ${L.skadWieje(s.kier)}.</p>` : ""}` : "Brak danych o wietrze.";
}
const slowo = x => NAZWY[L.stan(x)];
function godzinowa(D) {
  const dn = D.filter(x => x.h.some(h => ok(h.temp))), x = dn.find(a => a.k === S.dzien) || dn[0]; if (!x) { $("tGodz").innerHTML = ""; return; }
  $("dzienGodz").innerHTML = dzienPrzyc(dn, x);
  $("tGodz").innerHTML = `<tr><th>Godz.</th><th>Temp.</th><th>Deszcz</th><th>Wiatr, porywy</th></tr>` + x.h.filter(h => ok(h.temp) && h.t + 3600 > teraz()).map(h => `<tr><td>${hh(h.t)}<small>${slowo(h)}</small></td><td>${n0(h.temp)}°<small class="nw">rosa ${n0(h.rosy)}°</small></td><td>${n1(h.opad)}<small>${h.opadZ > 1 ? `${h.opadN} z ${h.opadZ}` : "mm"}</small></td><td>${strz(h.kier)} ${n0(h.wiatr)}${ok(h.poryw) ? `–${n0(h.poryw)}` : ""} km/h<small>${L.skadWieje(h.kier)}${S.gdzie === "posada" && ok(h.wiatr) ? `, przy roślinach ${n0(L.przyRoslinach(h.wiatr, h.kier))}` : ""}</small></td></tr>`).join("");
}
const dzienPrzyc = (dn, x) => dn.map(a => `<button data-d="${a.k}" aria-pressed="${a === x}">${nazwaDnia(a.k).slice(0, a.k <= dzien(teraz() + 86400) ? 9 : 3)}</button>`).join("");

function rolnik(D, h, i) {
  const D7 = D.filter(x => x.n).slice(0, 7), dz = dzien(teraz());
  $("tRosa").innerHTML = `<tr><th>Doba</th><th>Rosa lub szron</th><th>Grunt min.</th><th>Mróz na 2 m</th></tr>` + D7.map(x => { const o = x.osad; return `<tr><td>${nazwaDnia(x.k)}</td><td>${o.length ? `${[...new Set(o.map(y => y.osad))].join(" i ")}<small>${jeden(o.length, "godzina", "godziny", "godzin")}, schodzi ${(() => { const r = o.filter(y => godz(y.t) < 14); return r.length ? "ok. " + hh(r.at(-1).t + 3600) : "następnego dnia"; })()}</small>` : ok(x.grMin) ? "sucho" : "–"}</td><td>${n0(x.grMin)}${ok(x.grMin) ? "°" : ""}</td><td>${x.mrozN} z ${x.n}<small>modeli</small></td></tr>`; }).join("");
  const sr = L.mediana(S.H.slice(i, i + 72).map(y => y.w1));
  $("glOpis").textContent = ok(sr) ? `Średnio ${n1(sr)}° w warstwie 0–10 cm przez najbliższe 3 doby. Modele nie znają Twojego piasku ani ściółki, więc przed siewem sprawdź termometrem.` : "Brak danych o glebie.";
  $("tSiew").innerHTML = `<tr><th>Co</th><th>Potrzeba</th><th>Teraz</th></tr>` + SIEW.map(([n, p]) => `<tr><td>${n}</td><td>${p}°</td><td>${!ok(sr) ? "–" : sr >= p ? "gleba gotowa" : `brakuje ${n0(Math.max(1, p - sr))}°`}</td></tr>`).join("");
  const W = S.D.filter(x => x.k < dz && ok(x.opad)).slice(-7), F = D7.filter(x => ok(x.et0)), o7 = L.suma(W.map(x => x.opad)), e7 = L.suma(W.map(x => x.et0)), oF = L.suma(F.map(x => x.opad)), eF = L.suma(F.map(x => x.et0)), bil = o7 - e7 + oF - eF;
  $("woda").innerHTML = W.length ? [[n0(o7) + " mm", "spadło przez 7 dni"], [n0(e7) + " mm", "wyparowało przez 7 dni"], [n0(oF) + " mm", `spadnie w ${jeden(F.length, "dzień", "dni", "dni")}`], [n0(eF) + " mm", "wyparuje w tym czasie"]].map(a => `<div><b>${a[0]}</b><span>${a[1]}</span></div>`).join("") : "";
  $("wodaO").textContent = !W.length || !F.length ? "Bez pełnych danych z modeli nie policzę bilansu." : bil < -15 ? `Bilans ${n0(bil)} mm: lekka gleba przeschnie, przyda się głębokie podlewanie w weekend, ok. ${n0(-bil)} litrów na metr kwadratowy.` : bil < 0 ? `Bilans ${n0(bil)} mm: lekki niedobór. Sprawdź palcem 5 cm pod ściółką.` : `Bilans +${n0(bil)} mm: wody jest dość, podlewanie zbędne.`;
  const ok4 = L.okna(S.H, teraz());
  $("okna").innerHTML = ok4.length ? ok4.slice(0, 5).map(o => `<li><b>${nazwaDnia(dzien(o.od))}, ${hh(o.od)}–${hh(o.do)}</b></li>`).join("") : S.H.slice(i).some(x => ok(x.jasno)) ? "<li>W ciągu 4 dni nie ma takiej pory.</li>" : "<li>Zapasowe źródło nie ma potrzebnych danych.</li>";
  const hu = L.hutton(D7), zimno = D7.every(x => x.min < 10);
  $("grzyb").textContent = hu.length ? `Warunki dla zarazy na pomidorach: ${hu.map(nazwaDnia).join(", ")}. Dwie doby z rzędu są ciepłe i wilgotne. Zadbaj o przewiew, zdejmij dolne liście i nie mocz krzaków.` : zimno ? "Noce są chłodniejsze niż 10°C, więc zaraza ziemniaczana nie ma warunków." : `Ryzyko zarazy małe. Najdłużej liście będą mokre: ${(() => { const m = [...D7].sort((a, b) => b.mokro - a.mokro)[0]; return `${nazwaDnia(m.k)}, ok. ${m.mokro} h`; })()}.`;
}

function modele(D) {
  const Dn = D.filter(x => x.n); if (!Dn.length) { $("tMod").innerHTML = ""; $("dzienWyb").innerHTML = ""; $("mOpis").textContent = "Za mało danych na pełną dobę."; return; }
  const x = Dn.find(a => a.k === S.dzien) || Dn[1] || Dn[0];
  $("dzienWyb").innerHTML = dzienPrzyc(Dn, x);
  $("mOpis").textContent = opisDoby(x);
  const lista = S.d.m.metno ? [NAZWA.metno] : MODELE, u = L.udzialy(Object.keys(x.model)), um = Math.max(...Object.values(u)), maBl = Object.keys(S.bl || {}).length;
  $("tMod").innerHTML = `<tr><th>Model</th><th>Temp.</th><th>Deszcz</th><th>Porywy</th>${maBl ? "<th>Błąd teraz</th>" : ""}</tr><tr><td>Prognoza<small>ze wszystkich</small></td><td class="nw">${n0(x.min)}…${n0(x.max)}°</td><td>${n1(x.opad)}</td><td>${n0(x.poryw)}</td>${maBl ? "<td></td>" : ""}</tr>` + lista.map(([id, n, o]) => { const m = x.model[id], e = S.bl?.[id]; return `<tr><td>${n}<small>${o}</small>${m ? `<span class="udz" title="udział ${n0(u[id] * 100)}%"><i style="width:${u[id] / um * 100}%"></i></span>` : ""}</td>${m ? `<td class="nw">${n0(m.min)}…${n0(m.max)}°</td><td>${n1(m.opad)}</td><td>${n0(m.poryw)}</td>` : `<td colspan="3"><small>${S.d.m[id] ? "nie sięga tego dnia" : "brak danych"}</small></td>`}${maBl ? `<td>${ok(e) ? (e > .05 ? "+" : "") + n1(e) + "°" : "–"}</td>` : ""}</tr>`; }).join("");
  const np = Math.max(0, ...Object.values(S.nauka?.b || {}).map(v => v[1]));
  $("nauka").textContent = `Co kilka godzin porównuję modele z temperaturą na stacji IMGW w Łaziskach. ${np >= 8 ? `Po ${np} porównaniach trafniejsze modele mają już większy udział.` : `Porównań do tej pory: ${np}. Od ośmiu zacznę zmieniać wagi.`} Pobrano o ${HM.format(S.pobrano * 1000)}.`;
}

// ---------- wykresy ----------
function wykres(id, H, { linie = [], pas, slup, tlo, strz: st, od0, jedn, minZ = 4 }, naPkt) {
  const s = $(id), W = s.clientWidth, Hh = s.clientHeight; if (!W || !H.length) { s.innerHTML = ""; return; }
  const l = 34, r = 6, g = 14, d = 24, wsz = [...linie.flatMap(a => H.map(h => h[a.z])), ...(pas ? H.flatMap(h => [h[pas[0]], h[pas[1]]]) : []), ...(slup ? H.map(h => h[slup]) : [])].filter(ok);
  if (!wsz.length) { s.innerHTML = `<text x="0" y="30">Brak danych w tym źródle.</text>`; return; }
  let a = od0 ? 0 : Math.min(...wsz), b = Math.max(...wsz) * (st ? 1.35 : 1); if (b - a < minZ) b = a + minZ;
  const k = [1, 2, 5, 10, 20, 50].find(k => (b - a) / k <= 4) || 100; a = Math.floor(a / k) * k; b = Math.ceil(b / k) * k;
  const kr = (W - l - r) / H.length, X = i => l + (i + .5) * kr, Y = v => g + (b - v) / (b - a) * (Hh - g - d);
  let o = ""; if (tlo) H.forEach((h, i) => { if (h[tlo]) o += `<rect x="${l + i * kr}" y="${g}" width="${kr + .5}" height="${Hh - g - d}" fill="var(--D)" opacity=".2"/>`; });
  for (let v = a; v <= b; v += k) o += `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 0 && !od0 ? "var(--mut)" : "var(--lin)"}"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end">${n0(v)}</text>`;
  const co = H.length > 60 ? 24 : W < 500 ? 12 : 6;
  H.forEach((h, i) => { const q = godz(h.t); if (q % co) return; const x = X(i) - kr / 2; o += `<line x1="${x}" x2="${x}" y1="${g}" y2="${Hh - d + (q ? 0 : 4)}" stroke="var(--lin)"/>`; if (x < W - 46) o += `<text x="${x + 3}" y="${Hh - 7}">${q ? q + ":00" : DT.format(h.t * 1000).split(",")[0]}</text>`; });
  o += `<text x="${l + 3}" y="11">${jedn}</text>`;
  const sc = z => { let p = "", pis = 0; H.forEach((h, i) => { if (!ok(h[z])) { pis = 0; return; } p += (pis ? "L" : "M") + X(i).toFixed(1) + " " + Y(h[z]).toFixed(1); pis = 1; }); return p; };
  if (pas) { const q = H.map((h, i) => [i, h]).filter(([, h]) => ok(h[pas[0]])); o += `<path d="M${q.map(([i, h]) => X(i).toFixed(1) + " " + Y(h[pas[1]]).toFixed(1)).join("L")}L${q.reverse().map(([i, h]) => X(i).toFixed(1) + " " + Y(h[pas[0]]).toFixed(1)).join("L")}Z" fill="var(--T)" opacity=".18"/>`; }
  if (slup) H.forEach((h, i) => { if (h[slup] > .04) o += `<rect x="${X(i) - Math.max(1, kr - 2) / 2}" y="${Y(h[slup])}" width="${Math.max(1, kr - 2)}" height="${Y(0) - Y(h[slup])}" rx="${Math.min(5, kr / 3)}" fill="var(--R)"/>`; });
  for (const q of linie) o += `<path d="${sc(q.z)}" fill="none" stroke="${q.c}" stroke-width="2.5" stroke-linejoin="round"/>`;
  if (st) { const co = Math.max(1, Math.ceil(26 / kr)); H.forEach((h, i) => { if (i % co === co >> 1 && ok(h.kier)) o += `<path transform="translate(${X(i)} ${g + 9}) rotate(${h.kier + 180})" d="M0-8L5 1H1.5V8H-1.5V1H-5Z" fill="var(--ink)"/>`; }); }
  s.innerHTML = o + `<line class="kur" y1="${g}" y2="${Hh - d}" stroke="var(--ink)" visibility="hidden"/>`;
  s.onpointermove = s.onpointerdown = e => { const i = Math.max(0, Math.min(H.length - 1, Math.floor((e.clientX - s.getBoundingClientRect().left - l) / kr))), c = s.querySelector(".kur"); c.setAttribute("x1", X(i)); c.setAttribute("x2", X(i)); c.setAttribute("visibility", "visible"); naPkt(H[i]); };
}
function wykresy() {
  $("zakres").innerHTML = [[48, "48 godzin"], [168, "7 dni"]].map(([v, n]) => `<button data-z="${v}" aria-pressed="${v === S.zakres}">${n}</button>`).join("");
  const i = S.H.findIndex(h => h.t + 3600 > teraz()); if (i < 0) return;
  const H = S.H.slice(i, i + S.zakres).filter(h => ok(h.temp)), kiedy = h => `${nazwaDnia(dzien(h.t))}, ${hh(h.t)}`;
  const naP = h => { $("odczyt").innerHTML = `<b>${kiedy(h)}</b>: ${n1(h.temp)}° (modele ${n0(h.tMin)}° do ${n0(h.tMax)}°), opad ${n1(h.opad)} mm (${h.opadN} z ${h.opadZ} modeli), wiatr ${L.skadWieje(h.kier)} ${n0(h.wiatr)} km/h, porywy ${n0(h.poryw)}, chmury ${n0(h.chmury)}%`; };
  const naR = h => { $("odczytR").innerHTML = `<b>${kiedy(h)}</b>: grunt ${n1(h.grunt)}°, punkt rosy ${n1(h.rosy)}°, wilgotność ${n0(h.rh)}%${h.osad ? `, siada ${h.osad} (${h.osadZa} z ${h.osadZ} modeli)` : ""}`; };
  wykres("wT", H, { linie: [{ z: "temp", c: "var(--T)" }], pas: ["tMin", "tMax"], jedn: "°C" }, naP);
  wykres("wO", H, { slup: "opad", od0: 1, jedn: "mm", minZ: 2 }, naP);
  wykres("wW", H, { linie: [{ z: "poryw", c: "var(--T)" }, { z: "wiatr", c: "var(--R)" }], strz: 1, od0: 1, jedn: "km/h", minZ: 30 }, naP);
  wykres("wR", S.H.slice(i, i + 72), { linie: [{ z: "grunt", c: "var(--T)" }, { z: "rosy", c: "var(--D)" }], tlo: "osad", jedn: "°C" }, naR);
  if (H[0]) { naP(H[0]); naR(H[0]); }
}
const bDni = () => { $("bDni").innerHTML = S.D.filter(x => x.k >= dzien(teraz()) && x.n).map(x => `<div class="dzien b"><div><b>${nazwaDnia(x.k)}</b></div><div class="pasek"><i style="left:0;width:${x.burza.p * 100}%"></i></div><div class="o"><small>${x.burza.za ? `${x.burza.za} z ${x.burza.z}, ok. ${hh(x.burza.t)}` : x.h.some(h => h.burzaZ) ? "brak burz" : "brak danych"}</small></div></div>`).join(""); };

// ---------- powiadomienia (tylko w aplikacji na Androida) ----------
function powiadomienia() {
  const A = window.Android, k = $("powiad"); k.hidden = !A; if (!A) return;
  const p = { posada: true, radom: true, ...pam.get("pg-powiad") }, t = pam.get("pg-tlo"), wl = A.wlaczone();
  k.innerHTML = `<h2>Powiadomienia o burzach</h2><p>${wl ? "Co ok. 15 minut sprawdzam radar i pioruny, także przy zamkniętej aplikacji. Napiszę, gdy burza albo silna ulewa będzie szła na:" : "Są wyłączone. Po włączeniu aplikacja sama sprawdzi co ok. 15 minut, czy idzie burza, i da znać."}</p>
  ${wl ? `<div class="seg">${Object.entries(MIEJSCA).map(([id, m]) => `<button data-p="${id}" aria-pressed="${p[id]}">${m.n}</button>`).join("")}</div><div class="kl"><button class="btn" id="proba">Wyślij próbne</button>${A.bezOszczedzania() ? "" : `<button class="btn" id="bateria">Pozwól działać w tle</button>`}</div><p class="m">${t ? `Ostatnie sprawdzenie w tle: ${nazwaDnia(dzien(t.t))}, ${HM.format(t.t * 1000)}, ${t.ok ? t.co : "nieudane, brak danych z radaru"}.` : "Jeszcze nie było sprawdzenia w tle."} ${A.bezOszczedzania() ? "" : "Bez zgody na działanie w tle telefon może uśpić aplikację i ostrzeżenie nie przyjdzie."}</p>` : `<button class="btn cz" id="wlacz">Włącz powiadomienia</button>`}`;
}

// ---------- sterowanie ----------
function widok() {
  const v = ["teraz", "prognoza", "burze", "rolnik", "modele"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "teraz";
  for (const s of document.querySelectorAll("section")) s.classList.toggle("on", s.id === v);
  for (const a of document.querySelectorAll("nav a")) a.hash === "#" + v ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  scrollTo(0, 0); powiadomienia(); if (S.H.length) { wykresy(); bDni(); } mapa();
}
const zoomy = () => { $("zoom").innerHTML = [50, 100, 200].map(z => `<button data-k="${z}" aria-pressed="${z === S.zoom}">${z} km</button>`).join(""); };
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.m) { S.gdzie = b.dataset.m; pam.set("pg-gdzie", S.gdzie); S.H = []; S.D = []; S.blad = S.blad.radar ? { radar: 1 } : {}; rysuj(); pobierzModele().then(() => { burze(); bDni(); }); }
  else if (b.dataset.z) { S.zakres = +b.dataset.z; wykresy(); }
  else if (b.dataset.k) { S.zoom = +b.dataset.k; zoomy(); mapa(); }
  else if (b.dataset.d) { S.dzien = b.dataset.d; const D = S.D.filter(x => x.k >= dzien(teraz())); modele(D); godzinowa(D); }
  else if (b.id === "werdykt") location.hash = "burze";
  else if (b.id === "odswiez") wszystko(true);
  else if (b.dataset.p) { const p = { posada: true, radom: true, ...pam.get("pg-powiad") }; p[b.dataset.p] = !p[b.dataset.p]; pam.set("pg-powiad", p); powiadomienia(); }
  else if (b.id === "wlacz") Android.wlacz();
  else if (b.id === "bateria") Android.popros();
  else if (b.id === "proba") Android.powiadom(9, "Próba: burza idzie na Posadę", "Tak będzie wyglądać ostrzeżenie. Teraz nic nie trzeba chować.");
});
addEventListener("hashchange", widok);
let zw; addEventListener("resize", () => { clearTimeout(zw); zw = setTimeout(() => { wykresy(); mapa(); }, 150); });
async function wszystko(sila) { $("odswiez").disabled = true; await Promise.allSettled([pobierzModele(sila), pobierzImgw(), radar()]); $("odswiez").disabled = false; burze(); bDni(); }
document.addEventListener("visibilitychange", () => { if (!document.hidden) { if (teraz() - B.ost > 30) pioruny(); wszystko(); } });
window.poPowrocie = powiadomienia;
powiadomienia(); zoomy(); rysuj(); burze(); widok(); pioruny(); wszystko();
setInterval(() => { if (!document.hidden) burze(); }, 15000);
setInterval(() => { if (!document.hidden) { if (teraz() - B.ost > 60) pioruny(); radar(); } }, 180000);
setInterval(() => { if (!document.hidden) { pobierzModele(); pobierzImgw(); } }, 900000);
}

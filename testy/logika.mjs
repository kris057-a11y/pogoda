// Testy logiki pogody: node testy/logika.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
(0, eval)(readFileSync(new URL("../www/logika.js", import.meta.url), "utf8"));
const L = globalThis.L;
let z = 7; const los = () => (z = (z * 16807) % 2147483647) / 2147483647, g = s => (los() + los() + los() - 1.5) * s;
// burza: środek teraz (x,y), prędkość v, obserwowana przez `min` minut
const burza = (x, y, v, min = 30, n = 90, s = 7) => Array.from({ length: n }, () => { const w = los() * min; return { x: x - v.x * w / 60 + g(s), y: y - v.y * w / 60 + g(s), wiek: w }; });
const Z = { pioruny: { ok: true, minut: 30 }, radar: { ok: true, wiek: 8 } }, wst = { x: 35, y: 15 };
const test = (n, f) => { f(); console.log("ok  " + n); };

test("wykrywa ruch mimo błędnego wiatru z modeli", () => {
  const v = L.ruch(burza(-50, 0, { x: 50, y: 0 }), { x: 10, y: 40 });
  assert(v.pewny && Math.abs(v.x - 50) < 12 && Math.abs(v.y) < 12, JSON.stringify(v));
});
test("burza idąca prosto na nas: poziom 3 i czas ok. 50 min", () => {
  const w = L.werdykt(burza(-50, 0, { x: 50, y: 0 }), [], wst, Z);
  assert.equal(w.poz, 3); assert(w.g.eta > 30 && w.g.eta < 60, w.g.eta); assert.equal(w.g.skad, "zachód");
});
test("burza przechodząca 50 km na północ: bokiem", () => assert.equal(L.werdykt(burza(-50, 50, { x: 55, y: 0 }), [], wst, Z).poz, 1));
test("burza oddalająca się: bokiem", () => assert.equal(L.werdykt(burza(40, 10, { x: 50, y: 5 }), [], wst, Z).poz, 1));
test("burza mijająca o 18 km: niepewna, nie spokój", () => assert.equal(L.werdykt(burza(-55, 24, { x: 50, y: 0 }), [], wst, Z).poz, 2));
test("wyładowanie 5 km stąd: nad nami", () => assert.equal(L.werdykt([{ x: 3, y: 4, wiek: 2 }], [], wst, Z).poz, 4));
test("dwie burze liczone osobno, wygrywa groźniejsza", () => {
  const w = L.werdykt([...burza(-60, 0, { x: 50, y: 0 }), ...burza(90, 90, { x: 50, y: 0 })], [], wst, Z);
  assert.equal(w.K.length, 2); assert.equal(w.poz, 3);
});
test("sam radar: idzie ulewa, ale nie nazywamy jej burzą", () => {
  const r = []; for (let w = 8; w <= 38; w += 10) for (let i = -4; i <= 4; i += 2) for (let j = -4; j <= 4; j += 2) r.push({ x: -40 - 50 * (w - 8) / 60 + i, y: j, wiek: w, dbz: 50 });
  const v = L.werdykt([], r, wst, Z); assert.equal(v.poz, 3); assert.equal(v.burza, false);
});
test("brak źródeł to „nie wiem”, nigdy „spokój”", () => {
  assert.equal(L.werdykt([], [], wst, { pioruny: { ok: false, minut: 0 }, radar: { ok: false, wiek: 0 } }).poz, -1);
  assert.equal(L.werdykt([], [], wst, { pioruny: { ok: true, minut: 1 }, radar: { ok: true, wiek: 60 } }).poz, -1);
  assert.equal(L.werdykt([], [], wst, Z).poz, 0);
});
test("dekoder LZW", () => {
  const pak = s => { const d = new Map(); let o = 256, w = s[0], out = ""; const kod = x => x.length === 1 ? x : String.fromCharCode(d.get(x));
    for (const c of s.slice(1)) { if (d.has(w + c)) w += c; else { out += kod(w); d.set(w + c, o++); w = c; } } return out + kod(w); };
  const s = '{"time":1798546165000000000,"lat":51.43,"lon":20.8,"sig":[{"sta":111},{"sta":111},{"sta":111}]}aaaaaaa';
  assert.equal(L.rozpakuj(pak(s)), s);
});
test("rosa, szron, mediana i zgodność modeli", () => {
  const t0 = Date.UTC(2027, 4, 9, 22) / 1000, t = Array.from({ length: 24 }, (_, i) => t0 + i * 3600), c = v => t.map(() => v);
  const j = { hourly: { time: t, temperature_2m_a: c(4), temperature_2m_b: c(-1), temperature_2m_c: c(6), surface_temperature_a: c(-2), dew_point_2m_a: c(-1), precipitation_a: c(0), precipitation_b: c(1), precipitation_c: c(null) } };
  const d = L.rozbierz(j, ["a", "b", "c"], ["temperature_2m", "surface_temperature", "dew_point_2m", "precipitation"]), H = L.godziny(d);
  assert.equal(H[0].temp, 4); assert.equal(H[0].opadZ, 2);
  H[0].opad = 0; const D = L.doby(d, H);
  assert.equal(D.length, 1); assert.equal(D[0].k, "2027-05-10"); assert.equal(D[0].mrozN, 1); assert.equal(D[0].opad, 12); assert.equal(D[0].opadN, 1);
  delete d.m.b; assert.equal(L.godziny(d)[0].osad, "szron");
});
test("kolory radaru", () => { assert.equal(L.dbz(255, 238, 0, 255), 35); assert.equal(L.dbz(193, 0, 0, 255), 50); assert.equal(L.dbz(0, 119, 170, 255), 0); });
test("mediana ważona: równe wagi jak zwykła, cięższy model przyciąga", () => {
  assert.equal(L.medW([[1, 1], [2, 1], [4, 1], [9, 1]]), 3); assert.equal(L.medW([[5, 1], [1, 1], [2, 1]]), 2);
  assert(L.medW([[0, 1], [10, 3]]) > 5); assert.equal(L.medW([[null, 5], [7, 1]]), 7); assert.equal(L.medW([]), null);
});
test("kierunek wiatru przez północ i osłona lasu od wschodu", () => {
  const k = L.kierunek([[350, 1], [10, 1]]); assert(k.kier < 1 || k.kier > 359); assert(k.zgoda > .95); assert(L.kierunek([[0, 1], [180, 1]]).zgoda < .01);
  assert.equal(L.skadWieje(355), "północny"); assert.equal(L.skadWieje(230), "południowo-zachodni");
  assert(Math.abs(L.przyRoslinach(20, 270) - 14) < .01); assert(Math.abs(L.przyRoslinach(20, 90) - 7) < .01); assert(Math.abs(L.przyRoslinach(20, 0) - 14) < .01);
});
test("uczenie wag: lepszy model zyskuje dopiero po 8 porównaniach", () => {
  let p = {}; for (let i = 0; i < 7; i++) p = L.dopiszBledy(p, { gfs_global: 3, icon_eu: .3, ecmwf_ifs: 1 });
  L.ucz(p); assert.equal(L.waga("gfs_global"), 1);
  p = L.dopiszBledy(p, { gfs_global: 3, icon_eu: .3, ecmwf_ifs: 1 }); L.ucz(p);
  assert(L.waga("gfs_global") < .7 && L.waga("icon_eu") > 2); assert(Math.abs(p.gfs_global[0] - 3) < 1e-9);
  L.ucz({}); const u = L.udzialy(["ecmwf_ifs", "gfs_global"]); assert(Math.abs(u.ecmwf_ifs - 2 / 3) < 1e-9);
});
test("zgodność i modele odstające", () => {
  const m = (min, max, opad) => ({ min, max, opad }), z = (M, N) => ({ model: M, min: 5, max: 15, opad: 0, opadN: N, opadZ: Object.keys(M).length });
  assert.equal(L.zgodnosc(z({ a: m(5, 15, 0), b: m(5, 15, 0), c: m(5, 15, 0), d: m(5, 15, 0) }, 0)), 100);
  const x = z({ a: m(5, 15, 0), b: m(5, 15, 0), c: m(5, 20, 0), d: m(5, 15, 9) }, 2);
  assert(L.zgodnosc(x) < 55); assert.deepEqual(L.odstajace(x).map(o => o.id + o.co), ["dopad", "ctemp"]);
});
test("pory deszczu sklejają kolejne godziny", () => {
  const h = [0, 1, 2, 3, 4, 5].map(i => ({ t: i * 3600, opadZ: 10, opadN: [9, 8, 1, 0, 6, 2][i] }));
  assert.deepEqual(L.poryDeszczu(h), [{ od: 0, do: 7200 }, { od: 14400, do: 18000 }]);
});
test("powiadomienia: tylko burza lub ulewa, bez powtórek, chyba że groźniej", () => {
  const b = { poz: 3, burza: true, g: { eta: 33, odl: 36.6, skad: "zachód", p: .9, dbz: 55 } }, m = { n4: "Posadę", n6: "Posadą" };
  assert(L.czyPowiadomic(b, null, 1e4)); assert(!L.czyPowiadomic(b, { t: 9000, poz: 3 }, 1e4)); assert(L.czyPowiadomic(b, { t: 9000, poz: 3 }, 2e4));
  assert(L.czyPowiadomic({ ...b, poz: 4 }, { t: 9000, poz: 3 }, 1e4)); assert(!L.czyPowiadomic({ ...b, poz: 2 }, null, 1e4));
  assert(!L.czyPowiadomic({ poz: 3, burza: false, g: { dbz: 40 } }, null, 1e4)); assert(L.czyPowiadomic({ poz: 3, burza: false, g: { dbz: 50 } }, null, 1e4));
  assert.deepEqual(L.tekstPowiadomienia(b, m), ["Burza idzie na Posadę, za ok. 35 min", "Teraz 37 km na zachód stąd, szansa ok. 90%. Schowaj rzeczy. Możliwy grad."]);
});

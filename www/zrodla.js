// Wspólne źródła danych: używa ich aplikacja (aplikacja.js) i sprawdzanie w tle (tlo.js).
(function (G) {
  // Współrzędne celowo zaokrąglone do ok. 1 km, bo repozytorium jest publiczne.
  const MIEJSCA = {
    posada: { n: "Posada", n4: "Posadę", n6: "Posadą", lat: 51.43, lon: 20.80, teryt: "1425" },
    radom: { n: "Radom", n4: "Radom", n6: "Radomiem", lat: 51.40, lon: 21.15, teryt: "1463" }
  };
  async function json(u, ms = 20000) {
    const r = await fetch(u, { signal: AbortSignal.timeout(ms) });
    const j = await r.json().catch(() => null);
    if (!r.ok || j?.error) throw Object.assign(new Error(j?.reason || "HTTP " + r.status), { kod: r.status });
    return j;
  }

  // Wyładowania na żywo. naPunkt(punkt, czyBlisko) dla każdego, także odległego: to znak, że strumień żyje.
  function strumien(nr, naPunkt) {
    const ws = new WebSocket(`wss://${["ws1", "ws8"][nr % 2]}.blitzortung.org/`);
    ws.onopen = () => ws.send('{"a":111}');
    ws.onmessage = e => {
      try {
        const j = JSON.parse(L.rozpakuj(e.data)), t = j.time / 1e9;
        if (L.ok(j.lat) && L.ok(j.lon) && L.ok(t)) naPunkt({ t, lat: j.lat, lon: j.lon }, Math.abs(j.lat - 51.4) < 3 && Math.abs(j.lon - 21) < 4.5);
      } catch { }
    };
    return ws;
  }

  // Radar RainViewer: kafle, których piksele zamieniamy na dBZ. Domyślnie z=7, 3×3 kafle (ok. 580 km).
  const X0 = 70, Y0 = 41, NK = 3, SIATKA = { z: 7, x: X0, y: Y0, nx: NK, ny: NK, krok: 3 }, ZGRUBNA = { z: 5, x: 17, y: 10, nx: 2, ny: 1, krok: 1 };
  const kaf = (lat, lon, n = 128) => ({ x: (lon + 180) / 360 * n, y: (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n });
  const odkaf = (x, y, n) => ({ lon: x / n * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI });
  async function klatka(host, f, s = SIATKA) {
    const c = document.createElement("canvas"); c.width = 256 * s.nx; c.height = 256 * s.ny; const g = c.getContext("2d", { willReadFrequently: true });
    await Promise.all(Array.from({ length: s.nx * s.ny }, (_, i) => new Promise((da, nie) => {
      const im = new Image(), x = i % s.nx, y = i / s.nx | 0; im.crossOrigin = "anonymous";
      im.onload = () => { g.drawImage(im, x * 256, y * 256); da(); }; im.onerror = () => nie(new Error("kafel"));
      im.src = `${host}${f.path}/256/${s.z}/${s.x + x}/${s.y + y}/2/0_0.png`;
    })));
    const px = g.getImageData(0, 0, c.width, c.height).data, kr = new Map(), n = 2 ** s.z;
    for (let i = 0; i < px.length; i += 4) {
      const z = L.dbz(px[i], px[i + 1], px[i + 2], px[i + 3]); if (z < 40) continue;
      const x = (i / 4) % c.width, y = i / 4 / c.width | 0, k = (x / s.krok | 0) + "," + (y / s.krok | 0), q = kr.get(k);
      if (!q || q.dbz < z) kr.set(k, { ...odkaf(s.x + (x + .5) / 256, s.y + (y + .5) / 256, n), dbz: z, t: f.time });
    }
    return { t: f.time, path: f.path, c, pkt: [...kr.values()] };
  }
  G.ZR = { MIEJSCA, json, strumien, kaf, klatka, X0, Y0, NK, ZGRUBNA };
})(window);

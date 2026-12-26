// Dedicated Web Worker for 60fps Spatial Grid & Wind/Isovist Simulations — FormAtlas v2

function pointInRing(px, py, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = (yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function buildSpatialIndex(buildings, cellSize = 60) {
  const bGrid = new Map();
  for (const b of buildings) {
    const cx0 = Math.floor(b.minX / cellSize), cx1 = Math.floor(b.maxX / cellSize);
    const cy0 = Math.floor(b.minY / cellSize), cy1 = Math.floor(b.maxY / cellSize);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const k = `${cx},${cy}`;
        if (!bGrid.has(k)) bGrid.set(k, []);
        bGrid.get(k).push(b);
      }
    }
  }
  return { bGrid, cellSize };
}

function queryNearby(idx, x, y, range = 55) {
  const cs = idx.cellSize;
  const cx0 = Math.floor((x - range) / cs), cx1 = Math.floor((x + range) / cs);
  const cy0 = Math.floor((y - range) / cs), cy1 = Math.floor((y + range) / cs);
  const seen = new Set();
  const out = [];
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cy = cy0; cy <= cy1; cy++) {
      const list = idx.bGrid.get(`${cx},${cy}`);
      if (!list) continue;
      for (const b of list) {
        if (!seen.has(b)) { seen.add(b); out.push(b); }
      }
    }
  }
  return out;
}

function computeUTCI(ta, rh, va, tmrt) {
  const v = Math.max(0.5, Math.min(17, va));
  const dT = tmrt - ta;
  const pa = (rh / 100) * 0.61094 * Math.exp((17.625 * ta) / (ta + 243.04));
  return ta + 0.32 * dT + (1.4 * pa - 1.2) - 1.18 * Math.sqrt(v) + 0.008 * dT * Math.max(0, ta - 25);
}

self.onmessage = (ev) => {
  const { jobId, type, payload } = ev.data;
  if (type === 'spatial-grid') {
    const { mode, radiusM, buildings, roads, greens, waters, params } = payload;
    const N = 46;
    const cellM = (radiusM * 2) / N;
    const values = new Float32Array(N * N);
    const idx = buildSpatialIndex(buildings, 70);
    const trafficMult = Math.max(0.1, (params.trafficPercent ?? 100) / 100);
    let vmin = Infinity, vmax = -Infinity, vsum = 0, vcnt = 0;

    for (let gy = 0; gy < N; gy++) {
      const y = radiusM - (gy + 0.5) * cellM;
      for (let gx = 0; gx < N; gx++) {
        const x = -radiusM + (gx + 0.5) * cellM;
        if (Math.hypot(x, y) > radiusM * 1.04) {
          values[gy * N + gx] = NaN;
          continue;
        }
        const nearB = queryNearby(idx, x, y, 55);
        let inGreen = false;
        for (const g of greens) if (Math.hypot(x - g.cx, y - g.cy) < g.rad && pointInRing(x, y, g.ring)) { inGreen = true; break; }
        let inWater = false;
        for (const w of waters) if (Math.hypot(x - w.cx, y - w.cy) < w.rad && pointInRing(x, y, w.ring)) { inWater = true; break; }

        let obs = 0;
        for (const b of nearB) {
          const d = Math.max(4, Math.hypot(x - b.cx, y - b.cy));
          obs += (Math.atan2(b.h, d) / (Math.PI * 0.5)) * 0.22;
        }
        const skyOpen = Math.max(0.18, Math.min(0.98, 1 - obs));

        let val = 0;
        if (mode === 'skyview-2d') val = skyOpen;
        else if (mode === 'sunlight-2d') val = Math.min(12.5, Math.max(2.0, skyOpen * 11.2));
        else if (mode === 'radiation-2d') val = (2.1 + 3.6 * skyOpen) * (inWater ? 0.92 : 1.0);
        else if (mode === 'thermal-2d') {
          const shaded = skyOpen < 0.52 || inGreen;
          const tmrt = shaded ? Number(params.shadeMrt ?? 31.5) : Number(params.sunMrt ?? 45.5);
          val = computeUTCI(Number(params.ta ?? 31.5), Number(params.rh ?? 68), Number(params.va ?? 1.8) * (0.65 + 0.5 * skyOpen), tmrt);
          if (inGreen) val -= 2.2;
          if (inWater) val -= 2.8;
        } else if (mode === 'noise-2d' || mode === 'congestion-2d') {
          let energy = 0, minRoadD = 999;
          for (const r of roads) {
            const pts = r.pts;
            for (let k = 0; k < pts.length; k += Math.max(1, Math.floor(pts.length / 8))) {
              const d = Math.hypot(x - pts[k][0], y - pts[k][1]);
              if (d < minRoadD) minRoadD = d;
              if (d < 130) energy += 10 ** ((((r.pri ? 78 : 65) + 10 * Math.log10(trafficMult)) - 20 * Math.log10(Math.max(5, d) / 5)) / 10);
            }
          }
          val = mode === 'noise-2d'
            ? (energy > 0 ? Math.max(42, Math.min(86, 10 * Math.log10(energy))) : 42)
            : (minRoadD < 45 ? Math.min(100, (1 - minRoadD / 45) * 85 * trafficMult) : 8);
        } else if (mode === 'landsat') val = 33.5 - 3.6 * (inWater ? 1.2 : inGreen ? 0.9 : 0) + (1 - skyOpen) * 2.8;
        else if (mode === 'sentinel') val = inWater ? -0.15 : inGreen ? 0.68 : Math.max(0.05, 0.22 * skyOpen);
        else if (mode === 'flood') val = inWater ? 1.85 : Math.max(0, 0.65 - (Math.hypot(x, y) / radiusM) * 0.45);
        else if (mode === 'population') val = inWater || inGreen ? 15 : Math.min(480, 65 + nearB.reduce((a, b) => a + b.h * 2.4, 0));
        else val = mode === 'slope-2d' ? Math.abs(Math.cos(x / 180) * 3.5) + 0.8 : 8 + 3.2 * Math.sin(x / 180) + 2.4 * Math.cos(y / 210);

        values[gy * N + gx] = val;
        vsum += val;
        vcnt++;
        if (val < vmin) vmin = val;
        if (val > vmax) vmax = val;
      }
    }
    if (!Number.isFinite(vmin) || vmax <= vmin) { vmin = 0; vmax = 1; }
    self.postMessage({ jobId, result: { N, cellM, values, min: vmin, max: vmax, mean: vcnt ? vsum / vcnt : (vmin + vmax) * 0.5 } }, [values.buffer]);
  }
};

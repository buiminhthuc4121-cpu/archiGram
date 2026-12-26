// 2D Quantitative Spatial Simulations: Wind CFD, Isovist 360°, Shadows, Sun Hours,
// Solar Radiation, UTCI Thermal Comfort, SVF, Acoustic Noise, Congestion, Walkshed, Terrain

import { computeSolarPosition, projectShadowPolygon } from './solar.js';
import { computeUTCI } from './climate.js';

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

function buildSpatialIndex(features, cellSize = 60) {
  const bGrid = new Map();
  const buildings = [];
  const roads = [];
  const greens = [];
  const waters = [];
  const transits = [];

  for (const f of features) {
    if (f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') {
      const r = f.rings[0];
      if (!r || r.length < 3) continue;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const [x, y] of r) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      const item = { f, ring: r, minX, maxX, minY, maxY, h: f.height || 10 };
      buildings.push(item);
      const cx0 = Math.floor(minX / cellSize), cx1 = Math.floor(maxX / cellSize);
      const cy0 = Math.floor(minY / cellSize), cy1 = Math.floor(maxY / cellSize);
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cy = cy0; cy <= cy1; cy++) {
          const k = `${cx},${cy}`;
          if (!bGrid.has(k)) bGrid.set(k, []);
          bGrid.get(k).push(item);
        }
      }
    } else if (f.layer === 'roads' || f.layer === 'roads-primary') {
      roads.push(f);
    } else if (f.layer === 'green') {
      greens.push(f);
    } else if (f.layer === 'water') {
      waters.push(f);
    } else if (f.layer === 'transit') {
      transits.push(f);
    }
  }

  return { bGrid, cellSize, buildings, roads, greens, waters, transits };
}

function queryNearbyBuildings(idx, x, y, rangeM = 50) {
  const cs = idx.cellSize;
  const cx0 = Math.floor((x - rangeM) / cs), cx1 = Math.floor((x + rangeM) / cs);
  const cy0 = Math.floor((y - rangeM) / cs), cy1 = Math.floor((y + rangeM) / cs);
  const r2Max = rangeM * rangeM;
  const seen = new Set();
  const out = [];
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cy = cy0; cy <= cy1; cy++) {
      const list = idx.bGrid.get(`${cx},${cy}`);
      if (!list) continue;
      for (const b of list) {
        if (seen.has(b)) continue;
        seen.add(b);
        const bx = Math.max(b.minX, Math.min(b.maxX, x));
        const by = Math.max(b.minY, Math.min(b.maxY, y));
        const dx = x - bx, dy = y - by;
        if (dx * dx + dy * dy <= r2Max) out.push(b);
      }
    }
  }
  return out;
}

// 1. 360-degree Isovist Raycasting (1° high-precision, Emerald #34d399 / #059669)
export function computeIsovist360(features, origin = [0, 0], maxDist = 475, rays = 360) {
  const idx = buildSpatialIndex(features, 80);
  const [ox, oy] = origin;
  const pts = [];
  let sumD = 0;
  let maxHit = 0;

  for (let i = 0; i < rays; i++) {
    const ang = (i / rays) * Math.PI * 2;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let bestT = maxDist;

    for (const b of idx.buildings) {
      if (
        b.maxX < Math.min(ox, ox + dx * bestT) - 1 ||
        b.minX > Math.max(ox, ox + dx * bestT) + 1 ||
        b.maxY < Math.min(oy, oy + dy * bestT) - 1 ||
        b.minY > Math.max(oy, oy + dy * bestT) + 1
      ) continue;

      const r = b.ring;
      for (let k = 0; k < r.length; k++) {
        const [x1, y1] = r[k];
        const [x2, y2] = r[(k + 1) % r.length];
        const sx = x2 - x1;
        const sy = y2 - y1;
        const det = dx * -sy - dy * -sx;
        if (Math.abs(det) < 1e-9) continue;
        const rx = x1 - ox;
        const ry = y1 - oy;
        const t = (rx * -sy - ry * -sx) / det;
        const u = (dx * ry - dy * rx) / det;
        if (t > 0.5 && t < bestT && u >= -1e-5 && u <= 1 + 1e-5) bestT = t;
      }
    }

    sumD += bestT;
    if (bestT > maxHit) maxHit = bestT;
    pts.push([ox + dx * bestT, oy + dy * bestT]);
  }

  return {
    polygon: pts,
    origin,
    meanDist: Math.round(sumD / rays),
    maxDist: Math.round(maxHit),
  };
}

// 2. High-Detail Potential-Flow & Venturi Corridor CFD Streamlines + Scalar Speed Field (msndiagram.com grade)
export function computeWindField2D(features, radiusM, windFromDeg = 135, windSpeedMs = 2.6, gridRes = 24) {
  const idx = buildSpatialIndex(features, 70);
  // Wind blows FROM windFromDeg -> vector points opposite
  const toRad = ((windFromDeg + 180) * Math.PI) / 180;
  const vxBase = Math.sin(toRad);
  const vyBase = Math.cos(toRad);

  const perpBx = -vyBase;
  const perpBy = vxBase;

  function sampleVel(px, py, { macro = false } = {}) {
    // Organic atmospheric cross-drift + subtle street-scale meander
    const atmWave = macro
      ? Math.sin(px / 115 + py / 140) * 0.22 + Math.cos(py / 95 - px / 120) * 0.16
      : Math.sin(px / 95 + py / 125) * 0.12 + Math.cos(py / 85 - px / 105) * 0.09;
    let vx = vxBase + perpBx * atmWave;
    let vy = vyBase + perpBy * atmWave;
    let minClear = 999;
    let wakeFactor = 1.0;
    let corridorBoost = 1.0;
    const near = queryNearbyBuildings(idx, px, py, macro ? 78 : 56);

    for (const b of near) {
      if (!macro && px >= b.minX && px <= b.maxX && py >= b.minY && py <= b.maxY && pointInRing(px, py, b.ring)) {
        return { vx: vx * 0.2, vy: vy * 0.2, speed: windSpeedMs * 0.22, inside: true };
      }

      // Height-weighted aerodynamic blockage: tall towers deflect farther & shed natural leeward zigzag wakes
      const hVal = b.h || 8;
      const hScale = Math.max(0.85, Math.min(2.15, 0.78 + hVal / 18));
      const cxB = Math.max(b.minX, Math.min(b.maxX, px));
      const cyB = Math.max(b.minY, Math.min(b.maxY, py));
      const rx = px - cxB;
      const ry = py - cyB;
      const dist = Math.hypot(rx, ry);
      if (dist < minClear) minClear = dist;

      const infl = Math.max(18, Math.min(68, Math.max(b.maxX - b.minX, b.maxY - b.minY) * 0.9 * hScale));
      if (dist < infl && dist > 0.2) {
        const nx = rx / dist;
        const ny = ry / dist;
        const w = Math.pow(1 - dist / infl, 1.25);
        const vn = vx * nx + vy * ny;
        if (vn < 0) {
          vx -= vn * nx * Math.min(1.0, w * 1.55);
          vy -= vn * ny * Math.min(1.0, w * 1.55);
        }
        vx += nx * w * (macro ? 0.56 * hScale : 0.38 * Math.min(1.4, hScale));
        vy += ny * w * (macro ? 0.56 * hScale : 0.38 * Math.min(1.4, hScale));
      }

      // Wake shelter + von Karman alternating vortex street zigzag behind taller structures
      const bCx = (b.minX + b.maxX) * 0.5;
      const bCy = (b.minY + b.maxY) * 0.5;
      const bHalf = Math.max(5, Math.hypot(b.maxX - b.minX, b.maxY - b.minY) * 0.36);
      const along = (px - bCx) * vxBase + (py - bCy) * vyBase;
      const perpSigned = -(px - bCx) * vyBase + (py - bCy) * vxBase;
      const perp = Math.abs(perpSigned);
      const wakeLen = Math.max(24, Math.min(105, hVal * 3.4));
      if (along > 0 && along < wakeLen * 1.35 && perp < bHalf * 1.65) {
        const wf = (1 - along / (wakeLen * 1.35)) * (1 - perp / (bHalf * 1.65));
        if (along < wakeLen) {
          wakeFactor = Math.min(wakeFactor, Math.max(0.26, 1 - 0.70 * wf));
        }
        // Natural alternating S-vortex zigzag shedding in the wake of taller buildings
        const eddyPhase = (along / Math.max(18, 22 + hVal * 0.55)) * Math.PI + (bCx * 0.13 + bCy * 0.07);
        const zigAmp = wf * (macro ? 0.62 : 0.36) * Math.min(1.8, hVal / 12);
        const swirl = Math.sin(eddyPhase) * zigAmp;
        vx += perpBx * swirl;
        vy += perpBy * swirl;
      }
    }

    if (macro) {
      // Regional macro wind weaves smoothly past tall towers (h >= 12m or large blocks) without ever reversing upstream
      let lat = Math.sin(px / 110 + py / 135) * 0.24 + Math.cos(py / 90 - px / 115) * 0.18;
      for (const b of near) {
        const bCx = (b.minX + b.maxX) * 0.5;
        const bCy = (b.minY + b.maxY) * 0.5;
        const bRad = Math.max(8, Math.hypot(b.maxX - b.minX, b.maxY - b.minY) * 0.45);
        const hVal = b.h || 8;
        if (hVal < 11 && bRad < 14) continue;
        const dxB = px - bCx;
        const dyB = py - bCy;
        const d = Math.hypot(dxB, dyB);
        const infl = Math.min(95, bRad * 1.8 + hVal * 1.9);
        if (d < infl && d > 1) {
          const perpSigned = -dxB * vyBase + dyB * vxBase;
          const alongB = dxB * vxBase + dyB * vyBase;
          const w = Math.pow(1 - d / infl, 1.35) * Math.min(1.6, 0.45 + hVal / 26);
          const side = perpSigned >= 0 ? 1 : -1;
          // Deflect laterally around tall tower + leeward von Karman S-zig-zag wake
          lat += side * w * 0.42;
          if (alongB > 0) {
            lat += Math.sin((alongB / 34) * Math.PI + (bCx * 0.05)) * w * 0.34;
          }
        }
      }
      // Gentle bypass around central wind-rose core badge
      const dc = Math.hypot(px, py);
      const avoidCore = radiusM * 0.19;
      if (dc < avoidCore && dc > 1) {
        const perpC = -px * vyBase + py * vxBase;
        const sideC = perpC >= 0 ? 1 : -1;
        lat += sideC * Math.pow(1 - dc / avoidCore, 1.05) * 1.15;
      }
      lat = Math.max(-0.92, Math.min(0.92, lat));
      const fvx = vxBase + perpBx * lat;
      const fvy = vyBase + perpBy * lat;
      const fMag = Math.hypot(fvx, fvy) || 1;
      return { vx: fvx / fMag, vy: fvy / fMag, speed: windSpeedMs, inside: false };
    }

    if (minClear < 1.8) {
      return { vx: vx * 0.35, vy: vy * 0.35, speed: windSpeedMs * 0.28, inside: true };
    }

    // Venturi acceleration in open avenues / corridors aligned near wind flow vs sheltered narrow alleys
    if (near.length <= 1) corridorBoost = 1.24;
    else if (minClear > 11) corridorBoost = 1.32;
    else if (minClear > 4.5) corridorBoost = 1.06;
    else corridorBoost = 0.84;

    for (const w of idx.waters) {
      if (Math.hypot(px - w.center[0], py - w.center[1]) < Math.sqrt(w.area) * 0.92 && pointInRing(px, py, w.rings[0])) {
        corridorBoost = 1.46;
        wakeFactor = 1.0;
        break;
      }
    }

    const mag = Math.hypot(vx, vy) || 1;
    const spd = Math.max(0.25, Math.min(windSpeedMs * 1.65, windSpeedMs * wakeFactor * corridorBoost * Math.min(1.15, 0.85 + 0.15 * mag)));
    return { vx: vx / mag, vy: vy / mag, speed: spd, inside: false };
  }

  // Smooth 64x64 scalar velocity grid (Venturi corridors vs calm courtyards) for slate-blue base field
  const GN = 64;
  const gVals = new Float32Array(GN * GN);
  let gMin = Infinity, gMax = -Infinity;
  const stepG = (radiusM * 2) / GN;
  for (let row = 0; row < GN; row++) {
    const wy = radiusM - (row + 0.5) * stepG;
    for (let col = 0; col < GN; col++) {
      const wx = -radiusM + (col + 0.5) * stepG;
      if (Math.hypot(wx, wy) > radiusM * 1.06) {
        gVals[row * GN + col] = windSpeedMs * 0.5;
        continue;
      }
      const sv = sampleVel(wx, wy);
      const val = sv.inside ? windSpeedMs * 0.28 : sv.speed;
      gVals[row * GN + col] = val;
      if (val < gMin) gMin = val;
      if (val > gMax) gMax = val;
    }
  }

  // Dense precision-curved streamlines via RK2 integration
  const streamlines = [];
  const stepDist = Math.max(4.0, radiusM / 135);
  const gridN = Math.max(30, Math.min(36, Math.round(gridRes * 1.4)));
  const cellSpan = (radiusM * 2) / gridN;

  for (let gx = 0; gx < gridN; gx++) {
    for (let gy = 0; gy < gridN; gy++) {
      const seed = Math.abs(Math.sin(gx * 23.17 + gy * 51.83) * 43758.5453) % 1;
      const sx = -radiusM + (gx + 0.18 + seed * 0.64) * cellSpan;
      const sy = -radiusM + (gy + 0.18 + ((seed * 11.7) % 1) * 0.64) * cellSpan;
      if (Math.hypot(sx, sy) > radiusM * 0.98) continue;

      const s0 = sampleVel(sx, sy);
      if (s0.inside) continue;

      let x = sx;
      let y = sy;
      const pts = [];
      let totalS = 0;
      for (let s = 0; s < 64; s++) {
        if (Math.hypot(x, y) > radiusM * 1.01 && pts.length > 3) break;
        const v1 = sampleVel(x, y);
        if (v1.inside) break;
        const mx = x + v1.vx * stepDist * 0.5;
        const my = y + v1.vy * stepDist * 0.5;
        const v2 = sampleVel(mx, my);
        if (v2.inside) break;
        const spd = (v1.speed + v2.speed) * 0.5;
        pts.push([x, y, spd]);
        totalS += spd;
        x += v2.vx * stepDist;
        y += v2.vy * stepDist;
      }
      if (pts.length >= 6) {
        streamlines.push({
          pts,
          avgSpeed: totalS / pts.length,
          phase: seed,
        });
      }
    }
  }
  // Long Macro Aerodynamic Breeze Streamlines for Wind Rose overlay (deflecting & zigzagging organically past tall buildings)
  const macroFlows = [];
  const laneOffsets = [-0.58, -0.41, -0.24, -0.09, 0.09, 0.24, 0.41, 0.58];
  const mStep = Math.max(7.0, radiusM / 64);
  for (let li = 0; li < laneOffsets.length; li++) {
    const offFrac = laneOffsets[li];
    const startAlong = -radiusM * (0.74 - Math.abs(offFrac) * 0.28);
    const startPerp = radiusM * offFrac;
    let mx = vxBase * startAlong + perpBx * startPerp;
    let my = vyBase * startAlong + perpBy * startPerp;
    const rawPts = [];
    for (let s = 0; s < 110; s++) {
      if (Math.hypot(mx, my) > radiusM * 0.78 && rawPts.length > 10) break;
      const v1 = sampleVel(mx, my, { macro: true });
      const hx = mx + v1.vx * mStep * 0.5;
      const hy = my + v1.vy * mStep * 0.5;
      const v2 = sampleVel(hx, hy, { macro: true });
      rawPts.push([mx, my, v2.speed]);
      mx += v2.vx * mStep;
      my += v2.vy * mStep;
    }
    if (rawPts.length >= 16) {
      // 2 passes of gentle Laplacian smoothing so sharp corners become silky architectural wind curves
      let pts = rawPts.map((p) => [...p]);
      for (let pass = 0; pass < 2; pass++) {
        pts = pts.map((p, idx) => (idx === 0 || idx === pts.length - 1
          ? p
          : [0.22 * pts[idx - 1][0] + 0.56 * p[0] + 0.22 * pts[idx + 1][0], 0.22 * pts[idx - 1][1] + 0.56 * p[1] + 0.22 * pts[idx + 1][1], p[2]]));
      }
      macroFlows.push({ pts, weight: 2.0 + (1 - Math.abs(offFrac)) * 0.8 });
    }
  }

  return {
    streamlines,
    macroFlows,
    speedGrid: { N: GN, values: gVals, min: Number.isFinite(gMin) ? gMin : 0.4, max: Number.isFinite(gMax) ? gMax : windSpeedMs * 1.5 },
    windFromDeg,
    windSpeedMs,
  };
}

const _gridCache = new Map();

function bilinearSampleGrid(grid, rw, rh, fx, fy, nullAsZero = false, idwFill = false) {
  const x0 = Math.max(0, Math.min(rw - 1, Math.floor(fx)));
  const y0 = Math.max(0, Math.min(rh - 1, Math.floor(fy)));
  const x1 = Math.min(rw - 1, x0 + 1);
  const y1 = Math.min(rh - 1, y0 + 1);
  const tx = Math.max(0, Math.min(1, fx - x0));
  const ty = Math.max(0, Math.min(1, fy - y0));

  const read = (rx, ry) => {
    const v = grid[ry]?.[rx];
    if (v == null || !Number.isFinite(Number(v))) return nullAsZero ? 0 : NaN;
    return Number(v);
  };

  const corners = [
    [read(x0, y0), (1 - tx) * (1 - ty)],
    [read(x1, y0), tx * (1 - ty)],
    [read(x0, y1), (1 - tx) * ty],
    [read(x1, y1), tx * ty],
  ];

  let wSum = 0, vSum = 0;
  for (const [val, w] of corners) {
    if (Number.isFinite(val)) {
      vSum += val * w;
      wSum += w;
    }
  }
  if (wSum > 0.01) return vSum / (nullAsZero ? 1 : wSum);

  if (idwFill) {
    const cx = Math.round(fx), cy = Math.round(fy);
    let num = 0, den = 0;
    for (let rad = 2; rad <= 16 && den === 0; rad += 2) {
      for (let dy = -rad; dy <= rad; dy += 2) {
        for (let dx = -rad; dx <= rad; dx += 2) {
          const rx = cx + dx, ry = cy + dy;
          if (rx < 0 || ry < 0 || rx >= rw || ry >= rh) continue;
          const v = grid[ry]?.[rx];
          if (v == null || !Number.isFinite(Number(v))) continue;
          const w = 1 / (dx * dx + dy * dy + 1);
          num += Number(v) * w;
          den += w;
        }
      }
    }
    if (den > 0) return num / den;
  }
  return NaN;
}

// 3. Spatial Grid Heatmap Generator (Smooth Bilinear Env Rasters + Analytic Urban Physics Grids)
export function computeSpatialGrid(mode, features, radiusM, params = {}) {
  const cKey = `${mode}|${params.shape || 'circle'}|${features.length}|${radiusM}|${params.dateStr}|${params.hour}|${params.ta}|${params.rh}|${params.trafficPercent}|${params.tideLevel ?? 1.5}|${params.windDir ?? 135}|${params.customRoads?.length || 0}`;
  if (_gridCache.has(cKey)) return _gridCache.get(cKey);
  const N = 112;
  const cellM = (radiusM * 2) / N;
  const values = new Float32Array(N * N);
  const idx = buildSpatialIndex(features, 75);

  const envBundle = params.envBundle || {};
  const solar = params.solar || computeSolarPosition(params.dateStr || '2026-06-21', params.hour ?? 14, params.lat ?? 21.0288, params.lon ?? 105.8525);
  const trafficMult = Math.max(0.1, (params.trafficPercent ?? 100) / 100);
  const allRoads = [...idx.roads, ...(params.customRoads || [])];

  // Check if real environment raster exists for landsat / sentinel / flood / population / slope / terrain
  const rasterKey =
    mode === 'landsat' ? 'landsat'
      : mode === 'sentinel' ? 'sentinel'
        : mode === 'flood' ? 'flood'
          : mode === 'population' ? 'population'
            : (mode === 'slope-2d' || mode === 'terrain') ? 'gedtm30'
              : null;

  const srcRaster = rasterKey ? envBundle[rasterKey] : null;
  if (srcRaster && Array.isArray(srcRaster.grid) && srcRaster.bbox) {
    const [minLon, minLat, maxLon, maxLat] = srcRaster.bbox;
    const rw = srcRaster.width || srcRaster.grid[0]?.length || 1;
    const rh = srcRaster.height || srcRaster.grid.length || 1;
    const cosL = Math.cos(((params.lat || 21.0288) * Math.PI) / 180);
    const isFlood = mode === 'flood';
    const isDem = mode === 'slope-2d' || mode === 'terrain';
    let vmin = Infinity, vmax = -Infinity, vsum = 0, vcnt = 0;

    for (let gy = 0; gy < N; gy++) {
      const yM = radiusM - (gy + 0.5) * cellM;
      const lat = (params.lat || 21.0288) + yM / 111320;
      const fy = Math.max(0, Math.min(rh - 1, ((maxLat - lat) / Math.max(1e-6, maxLat - minLat)) * (rh - 1)));
      for (let gx = 0; gx < N; gx++) {
        const xM = -radiusM + (gx + 0.5) * cellM;
        const inBounds = params.shape === 'square'
          ? (Math.abs(xM) <= radiusM * 1.02 && Math.abs(yM) <= radiusM * 1.02)
          : (Math.hypot(xM, yM) <= radiusM * 1.04);
        if (!inBounds) {
          values[gy * N + gx] = NaN;
          continue;
        }

        const lon = (params.lon || 105.8525) + xM / (111320 * cosL);
        const fx = Math.max(0, Math.min(rw - 1, ((lon - minLon) / Math.max(1e-6, maxLon - minLon)) * (rw - 1)));
        let val = bilinearSampleGrid(srcRaster.grid, rw, rh, fx, fy, isFlood, isDem);
        if (!Number.isFinite(val)) {
          values[gy * N + gx] = NaN;
          continue;
        }

        let inWater = false;
        for (const w of idx.waters) {
          if (Math.hypot(xM - w.center[0], yM - w.center[1]) < Math.sqrt(w.area) * 0.9 && pointInRing(xM, yM, w.rings[0])) {
            inWater = true; break;
          }
        }

        if (isFlood) {
          // Clear, legible flood depth modulation anchored to low basin + lake without square artifacts
          if (inWater) val = Math.max(val, 0.55 + 0.18 * Math.sin(xM / 90 + yM / 110));
          else val = val * 0.92;
          if (val < 0.09) {
            values[gy * N + gx] = NaN;
            continue;
          }
        } else if (mode === 'population') {
          if (inWater) { values[gy * N + gx] = NaN; continue; }
          let inGreen = false;
          for (const g of idx.greens) {
            if (Math.hypot(xM - g.center[0], yM - g.center[1]) < Math.sqrt(g.area) * 0.8 && pointInRing(xM, yM, g.rings[0])) {
              inGreen = true; break;
            }
          }
          if (inGreen && queryNearbyBuildings(idx, xM, yM, 18).length === 0) {
            values[gy * N + gx] = NaN;
            continue;
          }
        } else if (mode === 'slope-2d') {
          if (inWater) {
            val = 0;
          } else {
            const right = bilinearSampleGrid(srcRaster.grid, rw, rh, Math.min(rw - 1, fx + 0.5), fy, false, true);
            const down = bilinearSampleGrid(srcRaster.grid, rw, rh, fx, Math.min(rh - 1, fy + 0.5), false, true);
            const rVal = Number.isFinite(right) ? right : val;
            const dVal = Number.isFinite(down) ? down : val;
            val = Math.min(35, (Math.hypot(rVal - val, dVal - val) / 15) * 100);
          }
        }

        values[gy * N + gx] = val;
        vsum += val;
        vcnt++;
        if (val < vmin) vmin = val;
        if (val > vmax) vmax = val;
      }
    }
    if (!Number.isFinite(vmin) || vmax <= vmin) { vmin = 0; vmax = (vmin || 0) + 1; }
    // Vivid, legible RP100 flood depth scale (0 -> max(1.6, vmax)) so 0.5–1.0m reads clearly in rich cerulean blue!
    const colorMin = isFlood ? 0 : vmin;
    const colorMax = isFlood ? Math.max(1.6, vmax) : vmax;
    const result = { N, cellM, values, min: vmin, max: vmax, colorMin, colorMax, mean: vcnt ? vsum / vcnt : (vmin + vmax) * 0.5 };
    if (_gridCache.size >= 24) _gridCache.delete(_gridCache.keys().next().value);
    _gridCache.set(cKey, result);
    return result;
  }

  // Compute analytic physics / urban morphology field from loaded vector geometry
  let vmin = Infinity, vmax = -Infinity, vsum = 0, vcnt = 0;
  const sunVecs = [];
  if (mode === 'sunlight-2d' || mode === 'radiation-2d' || mode === 'shadow-persist') {
    for (let h = 6; h <= 18; h += 1.5) {
      const sp = computeSolarPosition(params.dateStr || '2026-06-21', h, params.lat ?? 21.0288, params.lon ?? 105.8525);
      if (sp.up > 0.05) sunVecs.push(sp);
    }
  }
  const windToRad = (((params.windDir ?? 135) + 180) * Math.PI) / 180;
  const wUx = Math.sin(windToRad);
  const wUy = Math.cos(windToRad);

  for (let gy = 0; gy < N; gy++) {
    const y = radiusM - (gy + 0.5) * cellM;
    for (let gx = 0; gx < N; gx++) {
      const x = -radiusM + (gx + 0.5) * cellM;
      const inBounds = params.shape === 'square'
        ? (Math.abs(x) <= radiusM * 1.02 && Math.abs(y) <= radiusM * 1.02)
        : (Math.hypot(x, y) <= radiusM * 1.04);
      if (!inBounds) {
        values[gy * N + gx] = NaN;
        continue;
      }

      const nearB = queryNearbyBuildings(idx, x, y, 95);
      let inGreen = false;
      for (const g of idx.greens) {
        if (Math.hypot(x - g.center[0], y - g.center[1]) < Math.sqrt(g.area) * 0.8 && pointInRing(x, y, g.rings[0])) {
          inGreen = true; break;
        }
      }
      let inWater = false;
      for (const w of idx.waters) {
        if (Math.hypot(x - w.center[0], y - w.center[1]) < Math.sqrt(w.area) * 0.9 && pointInRing(x, y, w.rings[0])) {
          inWater = true; break;
        }
      }

      let skyOpen = 1.0;
      let maxObstruction = 0;
      for (const b of nearB) {
        const cx = (b.minX + b.maxX) * 0.5;
        const cy = (b.minY + b.maxY) * 0.5;
        const dist = Math.max(4, Math.hypot(x - cx, y - cy));
        if (dist >= 95) continue;
        const fade = (1 - dist / 95) ** 2;
        const ang = Math.atan2(b.h, dist) / (Math.PI * 0.5);
        maxObstruction += ang * 0.28 * fade;
      }
      skyOpen = Math.max(0.18, Math.min(0.98, 1 - maxObstruction));

      let val = 0;
      if (mode === 'skyview-2d') {
        val = nearB.some((b) => Math.hypot(x - (b.minX + b.maxX) * 0.5, y - (b.minY + b.maxY) * 0.5) < 6) ? 0.05 : skyOpen;
      } else if (mode === 'sunlight-2d') {
        let hrs = 0;
        for (const sp of sunVecs) {
          let maxShade = 0;
          for (const b of nearB) {
            const sx = (b.minX + b.maxX) * 0.5 + sp.shadowDxPerM * b.h * 0.5;
            const sy = (b.minY + b.maxY) * 0.5 + sp.shadowDyPerM * b.h * 0.5;
            const sRad = Math.max(12, Math.min(44, b.h * 0.95));
            const dS = Math.hypot(x - sx, y - sy);
            if (dS < sRad) {
              maxShade = Math.max(maxShade, Math.min(1, (1 - dS / sRad) * 1.35));
            }
          }
          hrs += 1.5 * (1 - maxShade);
        }
        val = Math.min(12.5, Math.max(1.5, hrs));
      } else if (mode === 'radiation-2d') {
        val = 2.1 + 3.6 * skyOpen; // kWh/m2/day
      } else if (mode === 'thermal-2d') {
        const ta = Number(params.ta ?? 31.5);
        const rh = Number(params.rh ?? 68);
        const va = Number(params.v ?? 1.8) * (inWater ? 1.5 : 0.65 + 0.5 * skyOpen);
        const shaded = skyOpen < 0.55 || inGreen || inWater;
        const tmrt = shaded ? Number(params.shadeMrt ?? 29.0) : Number(params.sunMrt ?? 45.5);
        let utci = computeUTCI(ta, rh, va, tmrt);
        if (inGreen) utci -= 3.2;
        if (inWater) utci -= 4.8; // Evaporative & breeze cooling over open lake
        val = utci;
      } else if (mode === 'noise-2d' || mode === 'congestion-2d') {
        let energy = 0;
        let minRoadD = 999;
        for (const r of allRoads) {
          const pts = r.rings?.[0] || [];
          const isPri = r.layer === 'roads-primary';
          for (let k = 0; k < pts.length; k += Math.max(1, Math.floor(pts.length / 8))) {
            const d = Math.hypot(x - pts[k][0], y - pts[k][1]);
            if (d < minRoadD) minRoadD = d;
            if (d < 140) {
              const fade = 1 - d / 140;
              const srcLv = (isPri ? 78 : 65) + 10 * Math.log10(trafficMult);
              energy += fade * 10 ** ((srcLv - 20 * Math.log10(Math.max(5, d) / 5)) / 10);
            }
          }
        }
        if (mode === 'noise-2d') {
          val = energy > 0 ? Math.max(42, Math.min(86, 10 * Math.log10(energy))) : 42;
        } else {
          val = minRoadD < 45 ? Math.min(100, (1 - minRoadD / 45) * 85 * trafficMult) : 8;
        }
      } else if (mode === 'shadow-persist') {
        let shadeHrs = 0;
        for (const sp of sunVecs) {
          let maxShade = 0;
          for (const b of nearB) {
            const sx = (b.minX + b.maxX) * 0.5 + sp.shadowDxPerM * b.h * 0.5;
            const sy = (b.minY + b.maxY) * 0.5 + sp.shadowDyPerM * b.h * 0.5;
            const sRad = Math.max(12, Math.min(48, b.h * 1.0));
            const dS = Math.hypot(x - sx, y - sy);
            if (dS < sRad) maxShade = Math.max(maxShade, Math.min(1, (1 - dS / sRad) * 1.35));
          }
          shadeHrs += 1.5 * maxShade;
        }
        val = Math.min(12.0, shadeHrs);
      } else if (mode === 'impervious') {
        if (inWater) { values[gy * N + gx] = NaN; continue; }
        let onBldg = false;
        for (const b of nearB) {
          if (x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY && pointInRing(x, y, b.ring)) { onBldg = true; break; }
        }
        let minRoadD = 999;
        for (const r of allRoads) {
          const pts = r.rings?.[0] || [];
          for (let k = 0; k < pts.length; k += Math.max(1, Math.floor(pts.length / 8))) {
            const d = Math.hypot(x - pts[k][0], y - pts[k][1]);
            if (d < minRoadD) minRoadD = d;
          }
        }
        if (onBldg || minRoadD < 8) val = 0.92;
        else if (inGreen) val = 0.16;
        else val = Math.max(0.28, Math.min(0.76, 0.35 + nearB.length * 0.04));
      } else if (mode === 'tide-surge') {
        const tideM = Number(params.tideLevel ?? 1.5);
        if (inWater) {
          val = tideM;
        } else {
          let minWDist = radiusM;
          for (const w of idx.waters) {
            const dW = Math.max(0, Math.hypot(x - w.center[0], y - w.center[1]) - Math.sqrt(w.area || 400) * 0.45);
            if (dW < minWDist) minWDist = dW;
          }
          const elev = 0.65 + Math.pow(minWDist / Math.max(260, radiusM * 0.38), 0.72) * 2.4 + Math.min(0.9, nearB.length * 0.03);
          const depth = tideM - elev;
          if (depth < 0.05) { values[gy * N + gx] = NaN; continue; }
          val = Math.min(2.4, depth);
        }
      } else if (mode === 'cooling-plume') {
        let bestCool = inWater ? 4.5 : inGreen ? 2.4 : 0;
        for (const w of idx.waters) {
          const dx = x - w.center[0];
          const dy = y - w.center[1];
          const along = dx * wUx + dy * wUy;
          const cross = Math.abs(-dx * wUy + dy * wUx);
          const wRad = Math.max(40, Math.sqrt(w.area || 1600) * 0.55);
          if (along > -wRad * 0.5 && along < radiusM * 0.65 && cross < wRad * 1.45) {
            const decay = Math.exp(-Math.max(0, along) / (radiusM * 0.35)) * (1 - cross / (wRad * 1.45));
            const blocked = Math.max(0.25, 1 - nearB.length * 0.06);
            bestCool = Math.max(bestCool, 4.2 * decay * blocked);
          }
        }
        val = Math.min(4.6, bestCool);
      } else if (mode === 'wind-comfort') {
        if (inWater) { val = 2.8; }
        else {
          let tallNear = 0;
          let totalNear = nearB.length;
          for (const b of nearB) if (b.h >= 18) tallNear++;
          const baseV = Number(params.v ?? 2.6);
          const venturi = tallNear >= 2 ? 1.0 + Math.min(1.65, tallNear * 0.32) : Math.max(0.32, 1.0 - totalNear * 0.055);
          val = Math.min(8.5, baseV * venturi);
        }
      } else if (mode === 'landsat') {
        val = 33.5 - 3.6 * (inWater ? 1.2 : inGreen ? 0.9 : 0) + (1 - skyOpen) * 2.8;
      } else if (mode === 'sentinel') {
        val = inWater ? -0.15 : inGreen ? 0.68 : Math.max(0.05, 0.22 * skyOpen);
      } else if (mode === 'flood') {
        if (inWater) {
          val = 1.95;
        } else {
          let minWDist = radiusM;
          for (const w of idx.waters) {
            const dW = Math.max(0, Math.hypot(x - w.center[0], y - w.center[1]) - Math.sqrt(w.area || 400) * 0.45);
            if (dW < minWDist) minWDist = dW;
          }
          const elevProx = Math.min(1, minWDist / Math.max(220, radiusM * 0.35));
          const bldgDrain = nearB.length > 0 ? 0.12 : 0;
          val = Math.max(0, (1 - elevProx) * 1.15 - bldgDrain);
          if (val < 0.08) { values[gy * N + gx] = NaN; continue; }
        }
      } else if (mode === 'population') {
        if (inWater || (inGreen && nearB.length === 0)) {
          values[gy * N + gx] = NaN;
          continue;
        }
        val = Math.min(480, 45 + nearB.reduce((a, b) => a + b.h * 2.4, 0));
      } else {
        // Water-distance-aware terrain / slope-2d (flat river basin -> gentle bank rise -> inland terrace)
        if (inWater) {
          val = mode === 'slope-2d' ? 0 : 0.4;
        } else {
          let minWDist = radiusM;
          for (const w of idx.waters) {
            const dW = Math.max(0, Math.hypot(x - w.center[0], y - w.center[1]) - Math.sqrt(w.area || 400) * 0.45);
            if (dW < minWDist) minWDist = dW;
          }
          const bankRise = Math.min(4.8, Math.pow(minWDist / Math.max(280, radiusM * 0.42), 0.72) * 3.8);
          const urbanGrade = Math.min(2.2, nearB.length * 0.08);
          const micro = 0.35 * Math.sin(x / 650 + y / 720) + 0.22 * Math.cos(y / 540 - x / 610);
          val = mode === 'slope-2d'
            ? Math.min(18, Math.max(0.4, (3.8 / Math.max(120, minWDist + 90)) * 95 + (nearB.length ? 0.6 : 0.2)))
            : Math.max(0.8, 1.4 + bankRise + urbanGrade + micro);
        }
      }

      values[gy * N + gx] = val;
      vsum += val;
      vcnt++;
      if (val < vmin) vmin = val;
      if (val > vmax) vmax = val;
    }
  }
  if (!Number.isFinite(vmin) || vmax <= vmin) { vmin = 0; vmax = 1; }
  const result = { N, cellM, values, min: vmin, max: vmax, mean: vcnt ? vsum / vcnt : (vmin + vmax) * 0.5 };
  if (_gridCache.size >= 24) _gridCache.delete(_gridCache.keys().next().value);
  _gridCache.set(cKey, result);
  return result;
}

export function buildContourLines(grid, radiusM) {
  if (!grid || !grid.values || !grid.N) return { minor: [], major: [], labels: [], step: 1 };
  const { N, values, min, max } = grid;
  const span = Math.max(0.5, max - min);
  // Choose crisp architectural contour interval (e.g. 0.5m, 1m, 2m, 5m) yielding ~14-24 levels
  const rawStep = span / 18;
  const niceSteps = [0.25, 0.5, 1, 2, 5, 10, 20];
  const step = niceSteps.find((s) => s >= rawStep) || Math.ceil(rawStep);
  const majorEvery = 4;

  // 1-pass 3x3 smoothing so Marching Squares contours curve organically without stair-stepping
  const sm = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let s = 0, w = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= N) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= N) continue;
          const v = values[yy * N + xx];
          if (!Number.isFinite(v)) continue;
          const wt = (dx === 0 && dy === 0) ? 4 : (dx === 0 || dy === 0) ? 2 : 1;
          s += v * wt;
          w += wt;
        }
      }
      sm[y * N + x] = w ? s / w : values[y * N + x];
    }
  }

  const toXY = (gx, gy) => [
    ((gx / (N - 1)) * 2 - 1) * radiusM,
    (1 - (gy / (N - 1)) * 2) * radiusM,
  ];

  const minor = [];
  const major = [];
  const labels = [];
  const startLvl = Math.ceil(min / step) * step;

  for (let lvl = startLvl, idx = 0; lvl < max; lvl += step, idx++) {
    const isMajor = Math.round(lvl / step) % majorEvery === 0;
    const target = isMajor ? major : minor;
    let labelPlaced = false;

    for (let y = 0; y < N - 1; y++) {
      for (let x = 0; x < N - 1; x++) {
        const v0 = sm[y * N + x];
        const v1 = sm[y * N + x + 1];
        const v2 = sm[(y + 1) * N + x + 1];
        const v3 = sm[(y + 1) * N + x];
        if (!Number.isFinite(v0) || !Number.isFinite(v1) || !Number.isFinite(v2) || !Number.isFinite(v3)) continue;

        const b0 = v0 >= lvl ? 8 : 0;
        const b1 = v1 >= lvl ? 4 : 0;
        const b2 = v2 >= lvl ? 2 : 0;
        const b3 = v3 >= lvl ? 1 : 0;
        const code = b0 | b1 | b2 | b3;
        if (code === 0 || code === 15) continue;

        const interp = (va, vb, ax, ay, bx, by) => {
          const d = vb - va;
          const t = Math.abs(d) < 1e-6 ? 0.5 : Math.max(0, Math.min(1, (lvl - va) / d));
          return [ax + (bx - ax) * t, ay + (by - ay) * t];
        };

        const pts = [];
        if ((b0 > 0) !== (b1 > 0)) pts.push(interp(v0, v1, x, y, x + 1, y));
        if ((b1 > 0) !== (b2 > 0)) pts.push(interp(v1, v2, x + 1, y, x + 1, y + 1));
        if ((b2 > 0) !== (b3 > 0)) pts.push(interp(v2, v3, x + 1, y + 1, x, y + 1));
        if ((b3 > 0) !== (b0 > 0)) pts.push(interp(v3, v0, x, y + 1, x, y));

        for (let k = 0; k + 1 < pts.length; k += 2) {
          const pA = toXY(pts[k][0], pts[k][1]);
          const pB = toXY(pts[k + 1][0], pts[k + 1][1]);
          target.push([pA, pB]);
          if (isMajor && !labelPlaced && Math.hypot(pA[0], pA[1]) < radiusM * 0.72 && ((x + y) % 13 === 0)) {
            labels.push({
              x: (pA[0] + pB[0]) * 0.5,
              y: (pA[1] + pB[1]) * 0.5,
              text: `${Number.isInteger(lvl) ? lvl : lvl.toFixed(1)}m`,
            });
            labelPlaced = true;
          }
        }
      }
    }
  }
  return { minor, major, labels, step };
}

export function computeRoadNodes(features, radiusM) {
  const nodeMap = new Map();
  for (const f of features) {
    if (f.layer !== 'roads' && f.layer !== 'roads-primary') continue;
    const line = f.rings?.[0];
    if (!line || line.length < 2) continue;
    for (let i = 0; i < line.length; i++) {
      const [x, y] = line[i];
      if (Math.hypot(x, y) > radiusM) continue;
      const k = `${Math.round(x / 6)},${Math.round(y / 6)}`;
      if (!nodeMap.has(k)) nodeMap.set(k, { x, y, deg: 0 });
      const inc = (i === 0 || i === line.length - 1) ? 1 : 2;
      nodeMap.get(k).deg += inc;
    }
  }
  const junctions4 = [], junctions3 = [], culDeSacs = [];
  for (const n of nodeMap.values()) {
    if (n.deg >= 4) junctions4.push(n);
    else if (n.deg === 3) junctions3.push(n);
    else if (n.deg === 1 && Math.hypot(n.x, n.y) < radiusM * 0.92) culDeSacs.push(n);
  }
  return { junctions4: junctions4.slice(0, 120), junctions3: junctions3.slice(0, 160), culDeSacs: culDeSacs.slice(0, 120) };
}

export function computeRunoffField(grid, radiusM) {
  if (!grid || !grid.values || !grid.N) return [];
  const { N, values } = grid;
  const arrows = [];
  const step = Math.max(3, Math.floor(N / 20));
  for (let gy = step; gy < N - step; gy += step) {
    for (let gx = step; gx < N - step; gx += step) {
      const xM = ((gx / (N - 1)) * 2 - 1) * radiusM;
      const yM = (1 - (gy / (N - 1)) * 2) * radiusM;
      if (Math.hypot(xM, yM) > radiusM * 0.94) continue;
      const dzdx = (values[gy * N + gx + 1] - values[gy * N + gx - 1]) * 0.5;
      const dzdy = (values[(gy - 1) * N + gx] - values[(gy + 1) * N + gx]) * 0.5;
      const mag = Math.hypot(dzdx, dzdy);
      if (mag < 1e-4) continue;
      arrows.push({ x: xM, y: yM, vx: -dzdx / mag, vy: -dzdy / mag, slope: mag });
    }
  }
  return arrows;
}

export function computePondingHotspots(grid, features, radiusM) {
  if (!grid || !grid.values || !grid.N) return [];
  const { N, values } = grid;
  const idx = buildSpatialIndex(features, 75);
  const spots = [];
  for (let gy = 3; gy < N - 3; gy += 4) {
    for (let gx = 3; gx < N - 3; gx += 4) {
      const xM = ((gx / (N - 1)) * 2 - 1) * radiusM;
      const yM = (1 - (gy / (N - 1)) * 2) * radiusM;
      if (Math.hypot(xM, yM) > radiusM * 0.88) continue;
      const cVal = values[gy * N + gx];
      if (!Number.isFinite(cVal)) continue;
      let inW = false;
      for (const w of idx.waters) {
        if (Math.hypot(xM - w.center[0], yM - w.center[1]) < Math.sqrt(w.area || 400) * 0.8 && pointInRing(xM, yM, w.rings[0])) { inW = true; break; }
      }
      if (inW) continue;
      let higherCnt = 0;
      for (let dy = -2; dy <= 2; dy += 2) {
        for (let dx = -2; dx <= 2; dx += 2) {
          if (dx === 0 && dy === 0) continue;
          const nv = values[(gy + dy) * N + (gx + dx)];
          if (Number.isFinite(nv) && nv > cVal + 0.03) higherCnt++;
        }
      }
      if (higherCnt >= 5) {
        spots.push({ x: xM, y: yM, severity: Math.min(1, higherCnt / 8), elev: cVal });
      }
    }
  }
  return spots.slice(0, 45);
}

export function computeRiparianBuffers(features, radiusM) {
  const waters = features.filter((f) => f.layer === 'water' && f.center);
  const encroach = [];
  for (const f of features) {
    if (f.layer !== 'buildings' && f.layer !== 'amenity-bldg' && f.layer !== 'heritage') continue;
    if (!f.center || Math.hypot(f.center[0], f.center[1]) > radiusM) continue;
    let minD = 999;
    for (const w of waters) {
      const rW = Math.sqrt(w.area || 400) * 0.45;
      const d = Math.max(0, Math.hypot(f.center[0] - w.center[0], f.center[1] - w.center[1]) - rW);
      if (d < minD) minD = d;
    }
    if (minD <= 50) encroach.push({ center: f.center, dist: minD, rings: f.rings });
  }
  return { waterCount: waters.length, encroachCount: encroach.length, encroach: encroach.slice(0, 220) };
}

export function computeNetworkIsochrone(features, origin = [0, 0], radiusM = 500) {
  const roads = features.filter((f) => (f.layer === 'roads' || f.layer === 'roads-primary' || f.layer === 'walk') && f.rings?.[0]?.length >= 2);
  const adj = new Map();
  const nodes = [];
  const snap = Math.max(12, Math.round(radiusM / 60));
  const getId = (x, y) => {
    const k = `${Math.round(x / snap)},${Math.round(y / snap)}`;
    if (!adj.has(k)) { adj.set(k, []); nodes.push({ k, x, y }); }
    return k;
  };
  for (const r of roads) {
    const pts = r.rings[0];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = getId(pts[i][0], pts[i][1]);
      const b = getId(pts[i + 1][0], pts[i + 1][1]);
      if (a === b) continue;
      const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      adj.get(a).push({ to: b, d });
      adj.get(b).push({ to: a, d });
    }
  }
  if (!nodes.length) return { p5: [], p10: [], p15: [] };
  let start = nodes[0];
  let bestD = Infinity;
  for (const n of nodes) {
    const d = Math.hypot(n.x - origin[0], n.y - origin[1]);
    if (d < bestD) { bestD = d; start = n; }
  }
  const distMap = new Map([[start.k, 0]]);
  const q = [{ k: start.k, d: 0 }];
  while (q.length) {
    q.sort((a, b) => a.d - b.d);
    const cur = q.shift();
    if (cur.d > 1250) break;
    if (cur.d > (distMap.get(cur.k) ?? Infinity)) continue;
    for (const e of adj.get(cur.k) || []) {
      const nd = cur.d + e.d;
      if (nd < (distMap.get(e.to) ?? Infinity) && nd <= 1250) {
        distMap.set(e.to, nd);
        q.push({ k: e.to, d: nd });
      }
    }
  }
  const p5 = [], p10 = [], p15 = [];
  for (const n of nodes) {
    const d = distMap.get(n.k);
    if (d == null) continue;
    if (d <= 400) p5.push([n.x, n.y]);
    else if (d <= 800) p10.push([n.x, n.y]);
    else if (d <= 1200) p15.push([n.x, n.y]);
  }
  return { p5, p10, p15 };
}

export function computeSwotSynthesis(features, plot, solar, wind, radiusM) {
  let cx = 0, cy = 0;
  if (plot?.placed && plot.ring?.length >= 3) {
    for (const [x, y] of plot.ring) { cx += x; cy += y; }
    cx /= plot.ring.length; cy /= plot.ring.length;
  }
  const waters = features.filter((f) => f.layer === 'water' && f.center);
  let bestWater = null, bestWD = Infinity;
  for (const w of waters) {
    const d = Math.hypot(w.center[0] - cx, w.center[1] - cy);
    if (d < bestWD) { bestWD = d; bestWater = w.center; }
  }
  const greens = features.filter((f) => f.layer === 'green' && (f.area || 0) >= 600 && f.center);
  let bestGreen = null, bestGD = Infinity;
  for (const g of greens) {
    const d = Math.hypot(g.center[0] - cx, g.center[1] - cy);
    if (d < bestGD) { bestGD = d; bestGreen = g.center; }
  }
  const priRoads = features.filter((f) => f.layer === 'roads-primary' && f.rings?.[0]?.length >= 2);
  let noisePt = null, bestRD = Infinity;
  for (const r of priRoads) {
    for (const pt of r.rings[0]) {
      const d = Math.hypot(pt[0] - cx, pt[1] - cy);
      if (d < bestRD) { bestRD = d; noisePt = pt; }
    }
  }
  const allRoads = features.filter((f) => (f.layer === 'roads' || f.layer === 'roads-primary') && f.rings?.[0]?.length >= 2);
  let accessPt = null, bestAD = Infinity;
  for (const r of allRoads) {
    for (const pt of r.rings[0]) {
      const d = Math.hypot(pt[0] - cx, pt[1] - cy);
      if (d >= 35 && d < bestAD) { bestAD = d; accessPt = pt; }
    }
  }
  return {
    origin: [cx, cy],
    windFromDeg: wind?.dominantDeg ?? 135,
    windSpeed: wind?.meanSpeed ?? 2.6,
    eastSunDeg: 92,
    westSunDeg: 258,
    solarAlt: solar?.alt ?? 42,
    viewTarget: bestWater,
    greenTarget: bestGreen,
    noiseSource: noisePt,
    accessPoint: accessPt,
    scaleSpan: Math.min(radiusM * 0.78, 720),
  };
}

export function computeSiteEdges(features, plot, radiusM) {
  const ring = (plot?.placed && plot.ring?.length >= 3)
    ? plot.ring
    : [[-radiusM * 0.22, -radiusM * 0.22], [radiusM * 0.22, -radiusM * 0.22], [radiusM * 0.22, radiusM * 0.22], [-radiusM * 0.22, radiusM * 0.22]];
  let cx = 0, cy = 0;
  for (const [x, y] of ring) { cx += x; cy += y; }
  cx /= ring.length; cy /= ring.length;
  const waters = features.filter((f) => f.layer === 'water' && f.center);
  const greens = features.filter((f) => f.layer === 'green' && (f.area || 0) >= 400 && f.center);
  const priRoads = features.filter((f) => f.layer === 'roads-primary' && f.rings?.[0]?.length >= 2);
  const secRoads = features.filter((f) => f.layer === 'roads' && f.rings?.[0]?.length >= 2);
  const edges = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const mx = (a[0] + b[0]) * 0.5, my = (a[1] + b[1]) * 0.5;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    if (len < 2) continue;
    let outX = -dy / len, outY = dx / len;
    if ((mx - cx) * outX + (my - cy) * outY < 0) { outX = -outX; outY = -outY; }

    let minWD = Infinity;
    for (const w of waters) minWD = Math.min(minWD, Math.hypot(mx - w.center[0], my - w.center[1]));
    let minGD = Infinity;
    for (const g of greens) minGD = Math.min(minGD, Math.hypot(mx - g.center[0], my - g.center[1]));
    let minPriD = Infinity;
    for (const r of priRoads) {
      for (const p of r.rings[0]) minPriD = Math.min(minPriD, Math.hypot(mx - p[0], my - p[1]));
    }
    let minSecD = Infinity;
    for (const r of secRoads) {
      for (const p of r.rings[0]) minSecD = Math.min(minSecD, Math.hypot(mx - p[0], my - p[1]));
    }

    const isWest = outX < -0.5;
    let kind = 'quiet', col = '#10b981', label = `Yên Tĩnh · ${Math.round(len)}m`, sub = 'Lùi 4m';
    if (minPriD < 85) { kind = 'noise'; col = '#dc2626'; label = `Ồn Trục Chính · ${Math.round(len)}m`; sub = 'Lùi ≥ 8m · Cây Cách Âm'; }
    else if (minWD < 220) { kind = 'view'; col = '#06b6d4'; label = `Hướng Mặt Nước · ${Math.round(len)}m`; sub = 'Mở Tầm Nhìn'; }
    else if (minGD < 160) { kind = 'green'; col = '#16a34a'; label = `Giáp Mảng Xanh · ${Math.round(len)}m`; sub = 'Kết Nối Cảnh Quan'; }
    else if (isWest) { kind = 'sun'; col = '#f97316'; label = `Đón Nắng Tây · ${Math.round(len)}m`; sub = 'Lam Che Nắng'; }
    else if (minSecD < 55) { kind = 'access'; col = '#475569'; label = `Mặt Đường Nội Bộ · ${Math.round(len)}m`; sub = 'Cổng Tiếp Cận'; }
    edges.push({ a, b, mx, my, outX, outY, len, kind, col, label, sub });
  }
  return edges;
}

export function computeSpaceSyntax(features, radiusM) {
  const roads = features.filter((f) => (f.layer === 'roads' || f.layer === 'roads-primary') && f.rings?.[0]?.length >= 2);
  const degMap = new Map();
  const snap = 18;
  for (const rd of roads) {
    for (const [x, y] of rd.rings[0]) {
      const k = `${Math.round(x / snap)},${Math.round(y / snap)}`;
      degMap.set(k, (degMap.get(k) || 0) + 1);
    }
  }
  return roads.slice(0, 1200).map((rd) => {
    const pts = rd.rings[0];
    let score = rd.layer === 'roads-primary' ? 0.55 : 0.15;
    for (const [x, y] of pts) {
      const k = `${Math.round(x / snap)},${Math.round(y / snap)}`;
      score += Math.min(0.15, ((degMap.get(k) || 1) - 1) * 0.05);
    }
    const mid = pts[Math.floor(pts.length / 2)];
    const centerBoost = Math.max(0, 1 - Math.hypot(mid[0], mid[1]) / Math.max(1, radiusM)) * 0.25;
    const norm = Math.min(1, score + centerBoost);
    return { pts, norm };
  });
}

export function computeCutFillGrid(terrainGrid, targetElev) {
  if (!terrainGrid?.values) return null;
  const N = terrainGrid.N;
  const values = new Float32Array(terrainGrid.values.length);
  let cutM3 = 0, fillM3 = 0, vmin = Infinity, vmax = -Infinity;
  const cellArea = (terrainGrid.cellM || 20) ** 2;
  for (let i = 0; i < terrainGrid.values.length; i++) {
    const z = terrainGrid.values[i];
    if (!Number.isFinite(z)) { values[i] = NaN; continue; }
    const diff = z - targetElev; // >0 = Cut (đào), <0 = Fill (đắp)
    values[i] = diff;
    if (diff > 0.05) cutM3 += diff * cellArea;
    else if (diff < -0.05) fillM3 += (-diff) * cellArea;
    if (diff < vmin) vmin = diff;
    if (diff > vmax) vmax = diff;
  }
  if (!Number.isFinite(vmin)) { vmin = -2; vmax = 2; }
  return { N, cellM: terrainGrid.cellM, values, min: vmin, max: vmax, mean: (vmin + vmax) * 0.5, cutM3: Math.round(cutM3), fillM3: Math.round(fillM3) };
}

export function computePsychrometricSummary(station) {
  const meanTa = station?.meanTa ?? 27.6;
  const meanRh = station?.meanRh ?? 76;
  const comfortPct = Math.max(12, Math.min(48, Math.round(38 - Math.abs(meanTa - 24.5) * 3.2)));
  const natVentPct = Math.max(18, Math.min(54, Math.round(42 - Math.max(0, meanRh - 78) * 0.9)));
  const shadingPct = Math.max(15, Math.min(45, Math.round((meanTa - 20) * 3.1)));
  const evapPct = Math.max(6, 100 - comfortPct - natVentPct - shadingPct);
  return { meanTa, meanRh, comfortPct, natVentPct, shadingPct, evapPct };
}

export function computeGreenCorridors(features, radiusM) {
  const hubs = [];
  for (const f of features) {
    if (f.layer === 'green' && (f.area || 0) >= 250 && f.center && Math.hypot(f.center[0], f.center[1]) <= radiusM) {
      hubs.push({ x: f.center[0], y: f.center[1], r: Math.min(45, Math.sqrt(f.area) * 0.45) });
    }
  }
  if (hubs.length < 2) {
    // Fallback to dense tree clusters if few park polygons exist
    const trees = features.filter((f) => f.layer === 'trees' && f.center);
    for (let i = 0; i < trees.length && hubs.length < 24; i += Math.max(1, Math.floor(trees.length / 18))) {
      hubs.push({ x: trees[i].center[0], y: trees[i].center[1], r: 12 });
    }
  }
  const links = [];
  const maxDist = Math.min(420, radiusM * 0.55);
  for (let i = 0; i < hubs.length; i++) {
    let best = [], second = null;
    for (let j = 0; j < hubs.length; j++) {
      if (i === j) continue;
      const d = Math.hypot(hubs[i].x - hubs[j].x, hubs[i].y - hubs[j].y);
      if (d < maxDist) best.push({ j, d });
    }
    best.sort((a, b) => a.d - b.d);
    for (const b of best.slice(0, 2)) {
      if (i < b.j) links.push({ a: hubs[i], b: hubs[b.j], dist: b.d });
    }
  }
  return { hubs: hubs.slice(0, 80), links: links.slice(0, 120) };
}

export function buildAllShadows(features, sun, ratio = 1.4) {
  if (!sun || sun.up <= 0.03) return [];
  const quads = [];
  for (const f of features) {
    if (f.layer !== 'buildings' && f.layer !== 'amenity-bldg' && f.layer !== 'heritage') continue;
    const hEff = f.height * Math.min(2.2, Math.max(0.4, ratio / Math.max(0.5, sun.ratio || 1)));
    const q = projectShadowPolygon(f.rings[0], hEff, sun);
    if (q && q.length) quads.push(...q);
  }
  return quads;
}

export function computeViewCorridors(features, radiusM, plot = null) {
  let ox = 0, oy = 0;
  if (plot?.placed && plot.ring?.length >= 3) {
    for (const [px, py] of plot.ring) { ox += px; oy += py; }
    ox /= plot.ring.length; oy /= plot.ring.length;
  }
  const targets = [];
  for (const f of features) {
    if (!f.center) continue;
    const d = Math.hypot(f.center[0] - ox, f.center[1] - oy);
    if (d < 45 || d > radiusM * 0.94) continue;
    if (f.layer === 'water' && (f.area || 0) >= 800) targets.push({ x: f.center[0], y: f.center[1], kind: 'water', label: 'TRỤC NHÌN SÔNG / HỒ', col: '#0284c7', score: d * 0.3 + Math.sqrt(f.area || 800) });
    else if (f.layer === 'green' && (f.area || 0) >= 1200) targets.push({ x: f.center[0], y: f.center[1], kind: 'green', label: 'TRỤC NHÌN CÔNG VIÊN', col: '#059669', score: d * 0.2 + Math.sqrt(f.area || 1200) });
    else if (f.layer === 'heritage') targets.push({ x: f.center[0], y: f.center[1], kind: 'heritage', label: 'TRỤC NHÌN DI SẢN', col: '#b45309', score: 260 });
  }
  targets.sort((a, b) => b.score - a.score);
  const picked = [];
  for (const t of targets) {
    const ang = Math.atan2(t.y - oy, t.x - ox);
    if (picked.some((p) => Math.abs(Math.atan2(Math.sin(ang - p.ang), Math.cos(ang - p.ang))) < 0.48)) continue;
    picked.push({ ...t, ang, dist: Math.hypot(t.x - ox, t.y - oy) });
    if (picked.length >= 4) break;
  }
  return { origin: [ox, oy], corridors: picked };
}

export function computePedestrianConflicts(features, radiusM) {
  const priPts = [];
  for (const f of features) {
    if (f.layer !== 'roads-primary' || !f.rings?.[0]) continue;
    const r = f.rings[0];
    for (let i = 0; i < r.length; i += Math.max(1, Math.floor(r.length / 8))) {
      if (Math.hypot(r[i][0], r[i][1]) <= radiusM * 0.92) priPts.push(r[i]);
    }
  }
  const conflicts = [];
  for (const f of features) {
    if ((f.layer !== 'walk' && f.layer !== 'cycle' && f.layer !== 'facility') || !f.center) continue;
    const [fx, fy] = f.center;
    if (Math.hypot(fx, fy) > radiusM * 0.92) continue;
    for (const [px, py] of priPts) {
      if (Math.hypot(fx - px, fy - py) < 42) {
        if (!conflicts.some((c) => Math.hypot(c.x - px, c.y - py) < 95)) {
          conflicts.push({ x: px, y: py, kind: f.layer === 'facility' ? 'Trường / Công Cộng' : 'Giao Cắt Đi Bộ' });
        }
        break;
      }
    }
    if (conflicts.length >= 16) break;
  }
  return conflicts;
}

export function computeRainGardens(features, radiusM, runoff = [], ponding = []) {
  const gardens = [];
  for (const sp of ponding) {
    if (Math.hypot(sp.x, sp.y) <= radiusM * 0.92) {
      gardens.push({ x: sp.x, y: sp.y, r: Math.max(18, 16 + sp.severity * 18), kind: sp.severity > 0.65 ? 'HỒ ĐIỀU HÒA' : 'VƯỜN MƯA' });
    }
  }
  if (gardens.length < 4) {
    for (const f of features) {
      if (f.layer === 'green' && f.center && (f.area || 0) >= 400 && Math.hypot(f.center[0], f.center[1]) <= radiusM * 0.9) {
        if (!gardens.some((g) => Math.hypot(g.x - f.center[0], g.y - f.center[1]) < 130)) {
          gardens.push({ x: f.center[0], y: f.center[1], r: 22, kind: 'VƯỜN MƯA' });
        }
      }
      if (gardens.length >= 8) break;
    }
  }
  return { gardens: gardens.slice(0, 10), runoff: runoff.slice(0, 60) };
}

export function computeParkingService(features, radiusM, plot = null) {
  let ox = 0, oy = 0;
  const ring = (plot?.placed && plot.ring?.length >= 3) ? plot.ring : [[-60, -45], [60, -45], [60, 45], [-60, 45]];
  for (const [px, py] of ring) { ox += px; oy += py; }
  ox /= ring.length; oy /= ring.length;
  const edges = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const mx = (a[0] + b[0]) * 0.5, my = (a[1] + b[1]) * 0.5;
    let dPri = 999, dSec = 999;
    for (const f of features) {
      if (!f.center) continue;
      const d = Math.hypot(f.center[0] - mx, f.center[1] - my);
      if (f.layer === 'roads-primary' && d < dPri) dPri = d;
      if (f.layer === 'roads' && d < dSec) dSec = d;
    }
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let outX = -(b[1] - a[1]) / len, outY = (b[0] - a[0]) / len;
    if ((mx - ox) * outX + (my - oy) * outY < 0) { outX = -outX; outY = -outY; }
    const isMain = dPri <= dSec && dPri < 120;
    edges.push({
      a, b, mx, my, outX, outY,
      role: isMain ? 'main' : 'service',
      label: isMain ? 'MẶT TIỀN CHÍNH' : 'LỐI VÀO HẦM / HẬU CẦN',
      sub: isMain ? 'Tránh Mở Cổng Xe Tải' : 'Ưu Tiên Tiếp Cận Bãi Xe',
      col: isMain ? '#e11d48' : '#4f46e5',
    });
  }
  return { origin: [ox, oy], edges };
}

export function computeSocialNodes(features, radiusM) {
  const hubs = [];
  for (const f of features) {
    if (!f.center) continue;
    const d = Math.hypot(f.center[0], f.center[1]);
    if (d > radiusM * 0.92) continue;
    const isSoc = f.layer === 'facility' || (f.layer === 'green' && (f.area || 0) >= 900) || (f.layer === 'amenity-bldg');
    if (!isSoc) continue;
    if (!hubs.some((h) => Math.hypot(h.x - f.center[0], h.y - f.center[1]) < 110)) {
      hubs.push({
        x: f.center[0], y: f.center[1],
        r: f.layer === 'green' ? 32 : 22,
        kind: f.layer === 'green' ? 'Quảng Trường / Công Viên' : 'Điểm Cộng Đồng',
        col: f.layer === 'green' ? '#10b981' : '#f97316',
      });
    }
    if (hubs.length >= 16) break;
  }
  return hubs;
}

// Exact Web v2 Architectural Section Engine (Mặt Cắt Địa Hình & Phẳng Đô Thị)
// True 1:1 section slicing, DEM & masonry flat modes, LOD slabs/glazing, botanical trees, entourage, street/water callouts, landcover barcode

import { filterBuildingsOutsidePlot } from '../data/catalog.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function sampleDemMeters(xM, yM, state) {
  const dem = state.envBundle?.gedtm30;
  if (dem && Array.isArray(dem.grid) && dem.bbox) {
    const [minLon, minLat, maxLon, maxLat] = dem.bbox;
    const rw = dem.width || dem.grid[0]?.length || 1;
    const rh = dem.height || dem.grid.length || 1;
    const cosL = Math.cos(((state.lat || 21.0288) * Math.PI) / 180);
    const lat = (state.lat || 21.0288) + yM / 111320;
    const lon = (state.lon || 105.8525) + xM / (111320 * cosL);
    const fx = clamp(((lon - minLon) / Math.max(1e-6, maxLon - minLon)) * (rw - 1), 0, rw - 1);
    const fy = clamp(((maxLat - lat) / Math.max(1e-6, maxLat - minLat)) * (rh - 1), 0, rh - 1);
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const v0 = dem.grid[y0]?.[x0];
    if (v0 != null && Number.isFinite(Number(v0))) return Number(v0);

    // Local IDW over valid DEM neighbors (mirrors urban center DEM smoothness ~12..23m)
    let num = 0, den = 0;
    for (let rad = 2; rad <= 16 && den === 0; rad += 2) {
      for (let dy = -rad; dy <= rad; dy += 2) {
        for (let dx = -rad; dx <= rad; dx += 2) {
          const rx = x0 + dx, ry = y0 + dy;
          if (rx < 0 || ry < 0 || rx >= rw || ry >= rh) continue;
          const v = dem.grid[ry]?.[rx];
          if (v == null || !Number.isFinite(Number(v))) continue;
          const w = 1 / (dx * dx + dy * dy + 1);
          num += Number(v) * w;
          den += w;
        }
      }
    }
    if (den > 0) return num / den;
  }
  // Gentle fallback river-terrace elevation if outside prebundled DEM
  return 14 + 3.2 * Math.sin(xM / 220) + 2.1 * Math.cos(yM / 260);
}

// Convert "Độ Bắc" bearing (0° = S->N, 90° = W->E) to unit tangent (ux, uy) and view-normal (nx, ny)
export function getSectionAxes(state) {
  const degNorth = Number.isFinite(state.sectionAngle) ? state.sectionAngle : 90;
  const azRad = (degNorth * Math.PI) / 180;
  // Section axis from A to A' pointing along azRad (azimuth clockwise from North)
  let ux = Math.sin(azRad);
  let uy = Math.cos(azRad);
  if (state.sectionFlipAA) {
    ux = -ux;
    uy = -uy;
  }
  // Normal points behind cut plane (view direction)
  let nx = -uy;
  let ny = ux;
  if (state.sectionInvertSide) {
    nx = -nx;
    ny = -ny;
  }
  return { degNorth, ux, uy, nx, ny };
}

function pointInRing(px, py, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi) inside = !inside;
  }
  return inside;
}

export function extractSectionData(state) {
  const r = state.radiusM || 500;
  const offset = clamp(Number(state.sectionOffset || 0), -r * 0.9, r * 0.9);
  const { degNorth, ux, uy, nx, ny } = getSectionAxes(state);
  const maxChordHalf = Math.sqrt(Math.max(400, r * r - offset * offset));
  const spanM = state.sectionSpanM && state.sectionSpanM < maxChordHalf * 2 ? state.sectionSpanM : maxChordHalf * 2;
  const centerU = clamp(Number(state.sectionCenterU || 0), -(maxChordHalf - spanM * 0.5), maxChordHalf - spanM * 0.5);
  const uStart = centerU - spanM * 0.5;
  const uEnd = centerU + spanM * 0.5;
  const terrainMode = state.sectionTerrainMode || 'dem';

  // Coordinates along cut: (ux * u + nx * offset, uy * u + ny * offset)
  const ox = nx * offset;
  const oy = ny * offset;
  const toXY = (u) => [ox + ux * u, oy + uy * u];
  const projU = (x, y) => (x - ox) * ux + (y - oy) * uy;
  // Positive v = behind the cut plane (in the viewed half!)
  const projV = (x, y) => (x - ox) * nx + (y - oy) * ny;

  const srcFeats = state.rawFeatures?.length ? state.rawFeatures : state.features;
  const waterPolys = srcFeats.filter((f) => f.layer === 'water' && f.rings?.[0]?.length >= 3);
  const greenPolys = srcFeats.filter((f) => f.layer === 'green' && f.rings?.[0]?.length >= 3);

  const isInsideWater = (x, y) => waterPolys.some((w) => Math.hypot(x - w.center[0], y - w.center[1]) < Math.sqrt(w.area) + 25 && pointInRing(x, y, w.rings[0]));
  const isInsideGreen = (x, y) => greenPolys.some((g) => Math.hypot(x - g.center[0], y - g.center[1]) < Math.sqrt(g.area) + 25 && pointInRing(x, y, g.rings[0]));
  const getWaterNameAt = (x, y) => {
    for (const w of waterPolys) {
      if (Math.hypot(x - w.center[0], y - w.center[1]) < Math.sqrt(w.area) + 25 && pointInRing(x, y, w.rings[0])) {
        const nm = w.name || w.tags?.name || w.tags?.['name:vi'] || '';
        if (nm) return nm;
      }
    }
    return 'Sông / Mặt Nước';
  };

  // Sample terrain profile
  const sampleCount = 140;
  const profile = [];
  let minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    const u = uStart + t * spanM;
    const [wx, wy] = toXY(u);
    const inW = isInsideWater(wx, wy);
    const inG = !inW && isInsideGreen(wx, wy);
    let z = terrainMode === 'flat' ? 0 : sampleDemMeters(wx, wy, state);
    if (terrainMode === 'dem' && inW) {
      // Gentle lake basin depression like Terrain Tiles over Hoàn Kiếm (~12m vs ~16-23m surrounding bank)
      z = Math.min(z, 12.2);
    }
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
    profile.push({ u, dist: u - uStart, z, inW, inG, wName: inW ? getWaterNameAt(wx, wy) : '' });
  }
  if (!Number.isFinite(minZ)) { minZ = 0; maxZ = 0; }

  // Water spans for continuous lake bands & label
  const waterSpans = [];
  let curW = null;
  for (const pt of profile) {
    if (pt.inW) {
      if (!curW) curW = { d0: pt.dist, d1: pt.dist, zWater: terrainMode === 'flat' ? 0 : Math.max(pt.z + 1.2, 13.5), name: pt.wName || 'Sông / Mặt Nước' };
      else curW.d1 = pt.dist;
    } else if (curW) {
      if (curW.d1 - curW.d0 > spanM * 0.015) waterSpans.push(curW);
      curW = null;
    }
  }
  if (curW && curW.d1 - curW.d0 > spanM * 0.015) waterSpans.push(curW);

  // Green spans
  const greenSpans = [];
  let curG = null;
  for (const pt of profile) {
    if (pt.inG) {
      if (!curG) curG = { d0: pt.dist, d1: pt.dist };
      else curG.d1 = pt.dist;
    } else if (curG) {
      if (curG.d1 - curG.d0 > 2) greenSpans.push(curG);
      curG = null;
    }
  }
  if (curG && curG.d1 - curG.d0 > 2) greenSpans.push(curG);

  const sampleGroundAt = (dist) => {
    const idx = clamp((dist / spanM) * sampleCount, 0, sampleCount);
    const i0 = Math.floor(idx), i1 = Math.min(sampleCount, i0 + 1);
    const f = idx - i0;
    return profile[i0].z * (1 - f) + profile[i1].z * f;
  };

  // Cut-intersected buildings vs background projected buildings
  const cutBldgs = [];
  const bgBldgs = [];
  let missingHeightCount = 0;

  const featsForSection = filterBuildingsOutsidePlot(srcFeats, state.plot);
  for (const f of featsForSection) {
    if (f.layer !== 'buildings' && f.layer !== 'amenity-bldg' && f.layer !== 'heritage') continue;
    const ring = f.rings?.[0];
    if (!ring || ring.length < 3) continue;
    let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
    for (const [px, py] of ring) {
      const pu = projU(px, py);
      const pv = projV(px, py);
      if (pu < uMin) uMin = pu;
      if (pu > uMax) uMax = pu;
      if (pv < vMin) vMin = pv;
      if (pv > vMax) vMax = pv;
    }
    if (uMax < uStart || uMin > uEnd) continue;

    // Intersect polygon directly with the v = 0 cut plane line for exact cross-section segments!
    const hits = [];
    for (let k = 0; k < ring.length; k++) {
      const a = ring[k], b = ring[(k + 1) % ring.length];
      const va = projV(a[0], a[1]), vb = projV(b[0], b[1]);
      if ((va <= 0 && vb >= 0) || (va >= 0 && vb <= 0)) {
        const denom = Math.abs(va) + Math.abs(vb);
        const t = denom > 1e-6 ? Math.abs(va) / denom : 0.5;
        hits.push(projU(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t));
      }
    }
    hits.sort((a, b) => a - b);

    const h = f.hasExplicitHeight && f.height > 0 ? f.height : (f.height > 0 ? f.height : 9.6);
    const hasH = Boolean(f.hasExplicitHeight);
    const floors = f.floors > 0 ? f.floors : Math.max(1, Math.round(h / 3.2));

    if (hits.length >= 2) {
      for (let k = 0; k + 1 < hits.length; k += 2) {
        const d0 = clamp(hits[k] - uStart, 0, spanM);
        const d1 = clamp(hits[k + 1] - uStart, 0, spanM);
        if (d1 - d0 < 1.2) continue;
        if (!hasH) missingHeightCount++;
        cutBldgs.push({
          d0, d1, w: d1 - d0,
          zBase: sampleGroundAt((d0 + d1) * 0.5),
          h, floors, hasH, layer: f.layer, name: f.name || '',
        });
      }
    } else if (vMax > 0 && vMin < 220) {
      // Background building in the viewed half (v > 0)
      const d0 = clamp(uMin - uStart, 0, spanM);
      const d1 = clamp(uMax - uStart, 0, spanM);
      if (d1 - d0 < 1.5) continue;
      const vMid = Math.max(1, (Math.max(0, vMin) + Math.max(0, vMax)) * 0.5);
      bgBldgs.push({
        d0, d1, w: d1 - d0,
        zBase: sampleGroundAt((d0 + d1) * 0.5),
        h,
        depth: vMid < 65 ? 'near' : vMid < 130 ? 'mid' : 'far',
      });
    }
  }

  // Sort background back-to-front so nearer facades paint cleanly over distant skyline
  bgBldgs.sort((a, b) => (a.depth === 'far' ? -1 : a.depth === 'mid' ? 0 : 1) - (b.depth === 'far' ? -1 : b.depth === 'mid' ? 0 : 1));

  // Road crossings (capture named streets along the cut)
  const roads = [];
  for (const f of featsForSection) {
    if (f.layer !== 'roads' && f.layer !== 'roads-primary') continue;
    const pts = f.rings?.[0] || [];
    for (let k = 0; k < pts.length - 1; k++) {
      const va = projV(pts[k][0], pts[k][1]);
      const vb = projV(pts[k + 1][0], pts[k + 1][1]);
      if ((va <= 0 && vb >= 0) || (va >= 0 && vb <= 0)) {
        const t = Math.abs(va) / Math.max(1e-4, Math.abs(va) + Math.abs(vb));
        const iu = projU(pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t);
        if (iu >= uStart && iu <= uEnd) {
          const dist = iu - uStart;
          roads.push({ dist, w: f.roadWidthM || 7, name: f.name || '', zBase: sampleGroundAt(dist), isPri: f.layer === 'roads-primary' });
        }
      }
    }
  }
  roads.sort((a, b) => a.dist - b.dist);

  // Deduplicate road callout labels so adjacent intersections never collide
  const labeledRoads = [];
  const minLabelGap = Math.max(18, spanM * 0.065);
  for (const rd of roads) {
    if (!rd.name) continue;
    const lastSame = labeledRoads.find((x) => x.name === rd.name && Math.abs(x.dist - rd.dist) < spanM * 0.25);
    const tooClose = labeledRoads.some((x) => Math.abs(x.dist - rd.dist) < minLabelGap);
    if (!lastSame && !tooClose) labeledRoads.push(rd);
  }

  // Trees (cut corridor |v| <= 14m foreground, 14m < v <= 75m background)
  const trees = [];
  for (const f of featsForSection) {
    if (f.layer !== 'trees') continue;
    const u = projU(f.center[0], f.center[1]);
    const v = projV(f.center[0], f.center[1]);
    if (u < uStart || u > uEnd || v < -8 || v > 75) continue;
    const dist = u - uStart;
    trees.push({
      dist,
      zBase: sampleGroundAt(dist),
      h: f.height || 8,
      cr: f.canopyR || 3.2,
      behind: v > 12,
      col: f.treeColor || '#7a9773',
    });
  }

  const maxBldgTop = cutBldgs.length ? Math.max(...cutBldgs.map((b) => b.zBase + b.h)) : maxZ;
  const maxBgTop = bgBldgs.length ? Math.max(...bgBldgs.map((b) => b.zBase + b.h)) : maxZ;

  return {
    spanM,
    uStart,
    uEnd,
    offset,
    degNorth,
    terrainMode,
    minZ: Math.round(minZ),
    maxZ: Math.round(maxZ),
    reliefM: Math.round(maxZ - minZ),
    peakY: Math.max(maxZ + 25, maxBldgTop + 12, maxBgTop + 10),
    profile,
    waterSpans,
    greenSpans,
    cutBldgs,
    bgBldgs,
    roads,
    labeledRoads,
    trees,
    missingHeightCount,
    scaleMeta: spanM >= 800
      ? { scaleLabel: '1:1000', tag: 'Đô thị' }
      : spanM >= 240
        ? { scaleLabel: '1:500', tag: 'Tuyến phố' }
        : spanM >= 110
          ? { scaleLabel: '1:250', tag: 'Chi tiết đường phố' }
          : { scaleLabel: '1:200', tag: 'Chi tiết đường phố' },
  };
}

function drawBotanicalTreeSvg(cx, baseY, hPx, rPx, col, behind = false) {
  const op = behind ? 0.42 : 0.92;
  const trunkH = hPx * 0.48;
  const topY = baseY - hPx;
  const midY = baseY - trunkH - rPx * 0.65;
  return `<g data-section-tree="simulation" opacity="${op}">
    <line x1="${cx.toFixed(1)}" y1="${baseY.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(baseY - trunkH * 1.05).toFixed(1)}" stroke="#5c574f" stroke-width="${Math.max(0.7, rPx * 0.14).toFixed(1)}"/>
    <circle cx="${(cx - rPx * 0.42).toFixed(1)}" cy="${(midY + rPx * 0.25).toFixed(1)}" r="${(rPx * 0.72).toFixed(1)}" fill="${col}" fill-opacity="0.72"/>
    <circle cx="${(cx + rPx * 0.45).toFixed(1)}" cy="${(midY + rPx * 0.18).toFixed(1)}" r="${(rPx * 0.68).toFixed(1)}" fill="#66825f" fill-opacity="0.76"/>
    <circle cx="${cx.toFixed(1)}" cy="${(topY + rPx * 0.88).toFixed(1)}" r="${(rPx * 0.88).toFixed(1)}" fill="#8da985" fill-opacity="0.88"/>
  </g>`;
}

export function buildSectionSvg(state, data, opts = {}) {
  const compact = Boolean(opts.compact);
  const W = compact ? 520 : 1360;
  const H = compact ? 140 : 450;
  const padL = compact ? 14 : 62;
  const padR = compact ? 14 : 44;
  const plotW = W - padL - padR;

  const groundBottomY = compact ? 104 : 334;
  const topPadY = compact ? 14 : 46;
  const barcodeY = compact ? 114 : 386;
  const barcodeH = compact ? 7 : 14;

  const spanM = data.spanM;
  const toX = (dist) => padL + (dist / spanM) * plotW;

  // Vertical scaling: true 1:1 m/px when terrain height permits cleanly, else gentle balanced scale
  const pxPerMeterX = plotW / spanM;
  const targetMaxM = Math.max(40, Math.min(115, data.peakY + 12));
  const rawPxPerM = compact ? 1.15 : Math.max(pxPerMeterX, (groundBottomY - topPadY - 38) / Math.max(38, targetMaxM));
  const minDisplayZ = data.terrainMode === 'flat' ? -6 : Math.max(0, data.minZ - 14);
  const maxDisplayZ = Math.max(minDisplayZ + 35, Math.ceil((Math.max(data.peakY, data.terrainMode === 'flat' ? 35 : 100)) / 10) * 10);
  const toY = (z) => {
    const availH = groundBottomY - topPadY - (compact ? 6 : 22);
    if (compact) return groundBottomY - ((z - minDisplayZ) / Math.max(20, maxDisplayZ - minDisplayZ)) * availH;
    // Keep 1:1 aspect ratio at street zoom (300m -> ~4.2 px/m, 150m -> ~8.4 px/m clamped safely inside height)
    const ySpanM = maxDisplayZ - minDisplayZ;
    const scaleY = Math.min(rawPxPerM, availH / ySpanM);
    const baseZeroY = groundBottomY - 30;
    return baseZeroY - (z - minDisplayZ) * scaleY;
  };

  const showGrid = state.secOpts?.grid !== false;
  const showBehind = state.secOpts?.behind !== false;
  const showTrees = state.secOpts?.trees !== false;
  const showStreetDetail = state.secOpts?.streetDetail !== false;
  const showEntourage = state.secOpts?.entourage !== false;

  // 1. Horizontal Gridlines & Left Elevation Ticks
  let gridSvg = '';
  if (showGrid && !compact) {
    const step = spanM <= 200 ? 10 : 50;
    const startZ = Math.ceil(minDisplayZ / step) * step;
    for (let z = startZ; z <= maxDisplayZ; z += step) {
      const y = toY(z);
      if (y < topPadY - 4 || y > groundBottomY - 6) continue;
      gridSvg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#efefef" stroke-width="1"/>`;
      gridSvg += `<text x="${padL - 8}" y="${(y + 3.5).toFixed(1)}" font-size="11" font-family="sans-serif" text-anchor="end" fill="#6b7280">${z} m</text>`;
    }
  }

  // 2. Subtle Sky Birds (matches Web v2 step_88)
  let birdsSvg = '';
  if (!compact && showEntourage) {
    const bx = [0.28, 0.35, 0.38, 0.62, 0.71];
    const by = [0.22, 0.16, 0.18, 0.24, 0.23];
    birdsSvg = bx.map((fx, i) => {
      const x = padL + fx * plotW;
      const y = topPadY + by[i] * (groundBottomY - topPadY);
      return `<path d="M${(x - 6).toFixed(1)},${y.toFixed(1)} q3,-4 6,0 q3,-4 6,0" fill="none" stroke="#9ca3af" stroke-width="0.9" stroke-linecap="round"/>`;
    }).join('');
  }

  // 3. Background Projected Buildings (Behind Cut Plane — translucent unstroked gray tiers)
  let bgSvg = '';
  if (showBehind) {
    const cols = { far: '#efefef', mid: '#e6e7e5', near: '#dadbd9' };
    bgSvg = data.bgBldgs.map((b) => {
      const bx = toX(b.d0);
      const bw = Math.max(1.5, toX(b.d1) - bx);
      const byTop = toY(b.zBase + b.h);
      const byBot = toY(b.zBase);
      return `<rect x="${bx.toFixed(1)}" y="${byTop.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, byBot - byTop).toFixed(1)}" fill="${cols[b.depth] || '#e6e7e5'}"/>`;
    }).join('');
  }

  // 4. Water Surface Bands, Embankment Retaining Walls & Reeds
  const waterBottomY = groundBottomY - 6;
  const waterSvg = data.waterSpans.map((ws) => {
    const wx0 = toX(ws.d0);
    const wx1 = toX(ws.d1);
    const ww = Math.max(2, wx1 - wx0);
    const wyTop = toY(ws.zWater);
    const depthPx = data.terrainMode === 'flat' ? 12 : 7;
    let emb = '';
    if (!compact && spanM <= 240 && data.terrainMode === 'flat') {
      // Stepped embankment wall + green reeds on shoreline
      emb = `<rect x="${(wx0 - 4).toFixed(1)}" y="${(wyTop - 2).toFixed(1)}" width="6" height="14" fill="#d1d5db" stroke="#4b5563" stroke-width="0.8"/>
             <rect x="${(wx1 - 2).toFixed(1)}" y="${(wyTop - 2).toFixed(1)}" width="6" height="14" fill="#d1d5db" stroke="#4b5563" stroke-width="0.8"/>
             <path d="M${(wx0 + 4).toFixed(1)},${wyTop.toFixed(1)} l-2,-8 m3,8 l1,-9 m3,9 l2,-7" stroke="#5c7d55" stroke-width="1"/>
             <path d="M${(wx1 - 4).toFixed(1)},${wyTop.toFixed(1)} l-2,-7 m3,7 l1,-9 m3,9 l2,-8" stroke="#5c7d55" stroke-width="1"/>`;
    }
    return `<g data-section-water-surface="true">
      <rect x="${wx0.toFixed(1)}" y="${wyTop.toFixed(1)}" width="${ww.toFixed(1)}" height="${depthPx}" fill="#81b9c4" fill-opacity="0.72"/>
      <line x1="${wx0.toFixed(1)}" y1="${wyTop.toFixed(1)}" x2="${wx1.toFixed(1)}" y2="${wyTop.toFixed(1)}" stroke="#4b94a7" stroke-width="1.6"/>
      ${!compact ? `<line x1="${(wx0 + 4).toFixed(1)}" y1="${(wyTop + depthPx * 0.5).toFixed(1)}" x2="${(wx1 - 4).toFixed(1)}" y2="${(wyTop + depthPx * 0.5).toFixed(1)}" stroke="#3b7f91" stroke-width="0.7" stroke-dasharray="14,8" opacity="0.65"/>` : ''}
      ${emb}
    </g>`;
  }).join('');

  // 5. Terrain Mass Polygon (Exact Web v2 Dark Charcoal DEM #4f545c OR Flat Masonry Datum #e8e9e7)
  let terrainSvg = '';
  const profilePts = data.profile.map((p) => `${toX(p.dist).toFixed(1)},${toY(p.z).toFixed(1)}`).join(' ');
  const yFloor = data.terrainMode === 'flat' ? toY(0) + (compact ? 8 : 22) : groundBottomY - 6;
  if (data.terrainMode === 'dem') {
    const polyPts = `${padL},${yFloor.toFixed(1)} ${profilePts} ${(W - padR).toFixed(1)},${yFloor.toFixed(1)}`;
    terrainSvg = `<polygon points="${polyPts}" fill="#4f545c"/>`;
  } else {
    const yZero = toY(0);
    const flatH = yFloor - yZero;
    terrainSvg = `
      <defs><pattern id="masonryFlat" width="22" height="10" patternUnits="userSpaceOnUse">
        <rect width="22" height="10" fill="#e6e7e5"/>
        <path d="M0,5 H22 M11,0 V5 M22,5 V10" stroke="#d0d3d1" stroke-width="0.7" stroke-dasharray="3,2"/>
      </pattern></defs>
      <rect x="${padL}" y="${yZero.toFixed(1)}" width="${plotW}" height="${Math.max(4, flatH).toFixed(1)}" fill="url(#masonryFlat)"/>
      <line x1="${padL}" y1="${yZero.toFixed(1)}" x2="${W - padR}" y2="${yZero.toFixed(1)}" stroke="#232426" stroke-width="1.3"/>`;
  }

  // Green parks top strip + Roadways + Streetlights/People/Cars at street zoom
  const greenTopSvg = data.greenSpans.map((gs) => {
    const gx = toX(gs.d0), gw = Math.max(1.5, toX(gs.d1) - gx);
    const gy = toY(data.terrainMode === 'flat' ? 0 : (data.profile.find((p) => p.dist >= gs.d0)?.z || data.minZ));
    return `<line x1="${gx.toFixed(1)}" y1="${gy.toFixed(1)}" x2="${(gx + gw).toFixed(1)}" y2="${gy.toFixed(1)}" stroke="#7b9670" stroke-width="2.5"/>`;
  }).join('');

  let streetEntourageSvg = '';
  if (!compact && showStreetDetail) {
    streetEntourageSvg = data.roads.map((rd, idx) => {
      const rx = toX(rd.dist);
      const ry = toY(rd.zBase);
      const rw = Math.max(4, (rd.w / spanM) * plotW);
      let items = `<line x1="${(rx - rw * 0.5).toFixed(1)}" y1="${ry.toFixed(1)}" x2="${(rx + rw * 0.5).toFixed(1)}" y2="${ry.toFixed(1)}" stroke="#1f2124" stroke-width="2"/>`;
      if (showEntourage && spanM <= 350 && idx % 2 === 0) {
        // Architectural lamppost + tiny pedestrian + compact car silhouette matching Web v2
        items += `<path d="M${(rx - rw * 0.45).toFixed(1)},${ry.toFixed(1)} v-11 h3" fill="none" stroke="#4b5563" stroke-width="0.9"/>
                  <circle cx="${(rx - rw * 0.25).toFixed(1)}" cy="${(ry - 4.5).toFixed(1)}" r="1.2" fill="#374151"/>
                  <line x1="${(rx - rw * 0.25).toFixed(1)}" y1="${(ry - 3.3).toFixed(1)}" x2="${(rx - rw * 0.25).toFixed(1)}" y2="${ry.toFixed(1)}" stroke="#374151" stroke-width="1.1"/>
                  <path d="M${(rx + 1).toFixed(1)},${ry.toFixed(1)} v-2.2 l1.5,-2 h5 l1.5,2 v2.2 z" fill="#6b7280"/>`;
      }
      return items;
    }).join('');
  }

  // 6. Botanical Multi-Layer Trees
  let treesSvg = '';
  if (showTrees) {
    treesSvg = data.trees.map((tr) => {
      const tx = toX(tr.dist);
      const ty = toY(tr.zBase);
      const pxScale = Math.abs(toY(10) - toY(0)) / 10;
      const hPx = clamp(tr.h * pxScale, compact ? 4 : 9, compact ? 12 : 34);
      const rPx = clamp(tr.cr * pxScale, compact ? 2 : 4, compact ? 6 : 14);
      return drawBotanicalTreeSvg(tx, ty, hPx, rPx, tr.col, tr.behind);
    }).join('');
  }

  // 7. Foreground Cut Buildings (Exact Web v2 Light Architectural Fill #f3f2ee + Crisp Dark Outline + Floor Slabs & Height Labels)
  const bldgSvg = data.cutBldgs.map((b) => {
    const bx = toX(b.d0);
    const bw = Math.max(2, toX(b.d1) - bx);
    const byTop = toY(b.zBase + b.h);
    const byBot = toY(b.zBase);
    const bh = Math.max(2, byBot - byTop);
    const strokeCol = b.hasH ? '#1f2124' : '#a6834b';
    const dash = b.hasH ? '' : 'stroke-dasharray="3,2"';
    const fillCol = b.layer === 'heritage' ? '#ede2d8' : '#f3f2ee';
    let lod = '';
    if (!compact && spanM <= 350 && bh >= 10 && bw >= 6) {
      const flH = bh / Math.max(1, b.floors);
      for (let k = 1; k < b.floors && flH >= 3.2; k++) {
        const sy = (byTop + k * flH).toFixed(1);
        lod += `<line x1="${(bx + 1).toFixed(1)}" y1="${sy}" x2="${(bx + bw - 1).toFixed(1)}" y2="${sy}" stroke="#b6b9be" stroke-width="0.6"/>`;
      }
      // Parapet line
      lod += `<line x1="${bx.toFixed(1)}" y1="${(byTop + 2).toFixed(1)}" x2="${(bx + bw).toFixed(1)}" y2="${(byTop + 2).toFixed(1)}" stroke="#52525b" stroke-width="0.6"/>`;
    }
    const hLabel = !compact && bw >= 12 && (b.h >= 12 || spanM <= 350)
      ? `<text x="${(bx + bw * 0.5).toFixed(1)}" y="${(byTop - 4).toFixed(1)}" font-size="10" font-family="sans-serif" text-anchor="middle" fill="#4b5563">${Number.isInteger(b.h) ? b.h : b.h.toFixed(1).replace('.', ',')} m</text>`
      : '';
    return `<g data-section-building="true">
      <rect x="${bx.toFixed(1)}" y="${byTop.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="${fillCol}" stroke="${strokeCol}" stroke-width="${compact ? 0.8 : 1.15}" ${dash}/>
      ${lod}${hLabel}
    </g>`;
  }).join('');

  // Empty-cut message if zero buildings intersect line (just like Web v2 step_88_shot_2)
  const emptyMsg = !compact && data.cutBldgs.length === 0
    ? `<text x="${(padL + plotW * 0.5).toFixed(1)}" y="${(toY(data.minZ) - 42).toFixed(1)}" font-size="12" font-family="sans-serif" text-anchor="middle" fill="#737373">Không có công trình giao đường cắt trong dữ liệu đã nạp.</text>`
    : '';

  // 8. Below-Ground Street & Water Leader Callouts
  let calloutsSvg = '';
  if (!compact) {
    const items = [];
    // Alternate stagger levels when labels sit close so zero text overlaps
    data.labeledRoads.forEach((rd, i) => {
      items.push({ x: toX(rd.dist), yDot: toY(rd.zBase) + 2, tier: i % 2, text: rd.name, col: '#a6834b' });
    });
    for (const ws of data.waterSpans) {
      items.push({ x: toX((ws.d0 + ws.d1) * 0.5), yDot: toY(ws.zWater) + 2, tier: 1, text: ws.name, col: '#5f89a6' });
    }
    calloutsSvg = items.map((c) => {
      const yEnd = groundBottomY + 12 + c.tier * 14;
      return `<g data-section-callout="below">
        <line x1="${c.x.toFixed(1)}" y1="${c.yDot.toFixed(1)}" x2="${c.x.toFixed(1)}" y2="${yEnd.toFixed(1)}" stroke="${c.col}" stroke-width="1"/>
        <circle cx="${c.x.toFixed(1)}" cy="${c.yDot.toFixed(1)}" r="2.2" fill="#ffffff" stroke="${c.col}" stroke-width="1.2"/>
        <text x="${(c.x + 4).toFixed(1)}" y="${(yEnd + 3).toFixed(1)}" font-size="10.5" font-weight="500" font-family="sans-serif" fill="${c.col}">${c.text}</text>
      </g>`;
    }).join('');
  }

  // 9. Landcover Barcode Strip & Bottom Distance Scale + Legend
  const barcodeBldgs = data.cutBldgs.map((b) => `<rect x="${toX(b.d0).toFixed(1)}" y="${barcodeY}" width="${Math.max(1.5, toX(b.d1) - toX(b.d0)).toFixed(1)}" height="${barcodeH}" fill="#d4d5d7"/>`).join('');
  const barcodeGreen = data.greenSpans.map((g) => `<rect x="${toX(g.d0).toFixed(1)}" y="${barcodeY}" width="${Math.max(1.5, toX(g.d1) - toX(g.d0)).toFixed(1)}" height="${barcodeH}" fill="#c5d1be"/>`).join('');
  const barcodeWater = data.waterSpans.map((w) => `<rect x="${toX(w.d0).toFixed(1)}" y="${barcodeY}" width="${Math.max(1.5, toX(w.d1) - toX(w.d0)).toFixed(1)}" height="${barcodeH}" fill="#9fc0d6"/>`).join('');
  const barcodeRoads = data.roads.map((rd) => `<line x1="${toX(rd.dist).toFixed(1)}" y1="${barcodeY}" x2="${toX(rd.dist).toFixed(1)}" y2="${barcodeY + barcodeH}" stroke="#7c8288" stroke-width="1.1"/>`).join('');

  let axisLabelsSvg = '';
  if (!compact) {
    const tickStep = spanM >= 800 ? 200 : spanM >= 240 ? 50 : 50;
    for (let d = tickStep; d < spanM; d += tickStep) {
      const xTick = toX(d);
      if (xTick - padL < 42 || (W - padR) - xTick < 78) continue;
      axisLabelsSvg += `<text x="${xTick.toFixed(1)}" y="${barcodeY + barcodeH + 14}" font-size="11" font-family="'Be Vietnam Pro', 'Segoe UI', Arial, sans-serif" text-anchor="middle" fill="#6b7280">${d} m</text>`;
    }
    axisLabelsSvg += `<text x="${padL}" y="${barcodeY + barcodeH + 14}" font-size="11" font-weight="700" font-family="'Be Vietnam Pro', 'Segoe UI', Arial, sans-serif" fill="#18181b">A</text>`;
    axisLabelsSvg += `<text x="${W - padR}" y="${barcodeY + barcodeH + 14}" font-size="11" font-weight="700" font-family="'Be Vietnam Pro', 'Segoe UI', Arial, sans-serif" text-anchor="end" fill="#18181b">${Math.round(spanM).toLocaleString('vi-VN')} m A'</text>`;

    // Bottom horizontal legend
    const legItems = [
      [data.terrainMode === 'dem' ? '#4f545c' : '#e6e7e5', data.terrainMode === 'dem' ? 'Địa hình' : 'Nền phẳng đô thị · 0 m'],
      ['#d4d5d7', 'Công trình'],
      ['#7c8288', 'Đường'],
      ['#c5d1be', 'Mảng xanh'],
      ['#9fc0d6', 'Mặt nước'],
      ['#5c7d55', 'Cây · mô phỏng'],
    ];
    let lx = W * 0.5 - 245;
    const ly = H - 10;
    axisLabelsSvg += legItems.map(([c, lbl]) => {
      const seg = `<rect x="${lx.toFixed(0)}" y="${ly - 8}" width="9" height="9" rx="1.5" fill="${c}" stroke="#94a3b8" stroke-width="0.4"/><text x="${(lx + 13).toFixed(0)}" y="${ly}" font-size="10.5" fill="#4b5563">${lbl}</text>`;
      lx += 48 + lbl.length * 4.5;
      return seg;
    }).join('');
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;background:#ffffff">
    <style>text { font-family: 'Be Vietnam Pro', 'Segoe UI', Arial, Helvetica, sans-serif; }</style>
    ${gridSvg}
    ${birdsSvg}
    ${bgSvg}
    ${terrainSvg}
    ${waterSvg}
    ${greenTopSvg}
    ${streetEntourageSvg}
    ${treesSvg}
    ${bldgSvg}
    ${emptyMsg}
    ${calloutsSvg}
    <rect x="${padL}" y="${barcodeY}" width="${plotW}" height="${barcodeH}" fill="#f1f2f0" data-section-landcover="combined"/>
    ${barcodeGreen}${barcodeBldgs}${barcodeWater}${barcodeRoads}
    ${axisLabelsSvg}
  </svg>`;
}

export function buildPlanThumbSvg(state, data, sizePx = 220) {
  const r = state.radiusM || 500;
  const cx = sizePx * 0.5, cy = sizePx * 0.5;
  const R = sizePx * 0.44;
  const scale = R / r;
  const toP = ([x, y]) => `${(cx + x * scale).toFixed(1)},${(cy - y * scale).toFixed(1)}`;
  const { ux, uy, nx, ny } = getSectionAxes(state);
  const off = clamp(Number(state.sectionOffset || 0), -r * 0.9, r * 0.9);
  const ox = nx * off, oy = ny * off;

  // Full chord points on circle
  const maxHalf = Math.sqrt(Math.max(100, r * r - off * off));
  const cA = toP([ox - ux * maxHalf, oy - uy * maxHalf]).split(',').map(Number);
  const cB = toP([ox + ux * maxHalf, oy + uy * maxHalf]).split(',').map(Number);

  // Active zoomed sub-segment endpoints A & A'
  const aXY = [ox + ux * data.uStart, oy + uy * data.uStart];
  const bXY = [ox + ux * data.uEnd, oy + uy * data.uEnd];
  const pA = toP(aXY).split(',').map(Number);
  const pB = toP(bXY).split(',').map(Number);

  // Viewed half tint arc
  const waters = state.features.filter((f) => f.layer === 'water' && f.rings?.[0]?.length >= 3).map((w) =>
    `<polygon points="${w.rings[0].map(toP).join(' ')}" fill="#c8dfe9"/>`
  ).join('');
  const greens = state.features.filter((f) => f.layer === 'green' && f.rings?.[0]?.length >= 3).map((g) =>
    `<polygon points="${g.rings[0].map(toP).join(' ')}" fill="#dbe6d6"/>`
  ).join('');
  const bldgs = state.features.filter((f) => (f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') && f.rings?.[0]?.length >= 3).map((b) =>
    `<polygon points="${b.rings[0].map(toP).join(' ')}" fill="#cfd2d6"/>`
  ).join('');

  return `<svg data-section-plan="true" viewBox="0 0 ${sizePx} ${sizePx}" style="width:100%;max-width:${sizePx}px;aspect-ratio:1/1;display:block;margin:0 auto;cursor:${state.sectionDrawStep > 0 ? 'crosshair' : 'pointer'}">
    <defs><clipPath id="secPlanClip_${sizePx}"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath></defs>
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="#f7f7f5" stroke="#cbd5e1" stroke-width="1"/>
    <g clip-path="url(#secPlanClip_${sizePx})">
      ${waters}${greens}${bldgs}
      <line x1="${cA[0]}" y1="${cA[1]}" x2="${cB[0]}" y2="${cB[1]}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3,2"/>
    </g>
    <text x="${cx}" y="${cy - R - 3}" font-size="9" font-weight="600" text-anchor="middle" fill="#475569">N ↑</text>
    <line data-section-handle="line" x1="${pA[0]}" y1="${pA[1]}" x2="${pB[0]}" y2="${pB[1]}" stroke="#dc2626" stroke-width="2" stroke-dasharray="4,2"/>
    <circle data-section-handle="A" cx="${pA[0]}" cy="${pA[1]}" r="3.6" fill="#18181b" stroke="#fff" stroke-width="1.2"/>
    <circle data-section-handle="B" cx="${pB[0]}" cy="${pB[1]}" r="3.6" fill="#18181b" stroke="#fff" stroke-width="1.2"/>
    <text x="${(pA[0] - ux * 10).toFixed(1)}" y="${(pA[1] + uy * 10 + 3).toFixed(1)}" font-size="9.5" font-weight="700" text-anchor="middle" fill="#18181b">A</text>
    <text x="${(pB[0] + ux * 10).toFixed(1)}" y="${(pB[1] - uy * 10 + 3).toFixed(1)}" font-size="9.5" font-weight="700" text-anchor="middle" fill="#18181b">A'</text>
  </svg>`;
}

export function buildSiteSectionSheetSvg(state) {
  const prevAng = state.sectionAngle;
  const dA = extractSectionData(state);
  const svgA = buildSectionSvg(state, dA, { compact: false }).replace(/<svg[^>]*>/, '<g transform="translate(30,76) scale(0.94)">').replace(/<\/svg>\s*$/, '</g>');

  state.sectionAngle = ((Number(prevAng ?? 90) + 90) % 360);
  const dB = extractSectionData(state);
  const svgB = buildSectionSvg(state, dB, { compact: false }).replace(/<svg[^>]*>/, '<g transform="translate(30,480) scale(0.94)">').replace(/<\/svg>\s*$/, '</g>');
  state.sectionAngle = prevAng;

  // Isometric 3D section preview matching state.shape (circle or square) with dark soil plinth & extruded buildings
  const r = state.radiusM || 2500;
  const isoX = 500, isoY = 1210, sc = 220 / r;
  const proj = (x, y, z = 0) => [isoX + (x - y) * 0.72 * sc, isoY - (x + y) * 0.36 * sc - z * sc * 1.45];
  const polyP = (pts, z = 0) => pts.map((p) => proj(p[0], p[1], z).map((n) => n.toFixed(1)).join(',')).join(' ');
  const depthZ = -r * 0.09;
  const baseRing = state.shape === 'square'
    ? [[-r, -r], [r, -r], [r, r], [-r, r]]
    : Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        return [Math.cos(a) * r, Math.sin(a) * r];
      });
  const plinthWalls = baseRing.map((p, i) => {
    const pNext = baseRing[(i + 1) % baseRing.length];
    const [x1, y1] = proj(p[0], p[1], 0), [x2, y2] = proj(pNext[0], pNext[1], 0);
    const [dx1, dy1] = proj(p[0], p[1], depthZ), [dx2, dy2] = proj(pNext[0], pNext[1], depthZ);
    if (y1 > isoY - 10 || y2 > isoY - 10 || state.shape === 'square') {
      return `<polygon points="${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)} ${dx2.toFixed(1)},${dy2.toFixed(1)} ${dx1.toFixed(1)},${dy1.toFixed(1)}" fill="#27272a"/>`;
    }
    return '';
  }).join('');
  const plinthSvg = `
    ${plinthWalls}
    <polygon points="${polyP(baseRing, 0)}" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>`;

  const isoWaters = (state.features || [])
    .filter((f) => f.layer === 'water' && f.geometry === 'Polygon' && f.rings?.[0]?.length >= 3)
    .map((w) => `<polygon points="${polyP(w.rings[0], 0.2)}" fill="#cde2ee"/>`)
    .join('');

  const isoRoads = (state.features || [])
    .filter((f) => (f.layer === 'roads' || f.layer === 'roads-primary') && f.rings?.[0]?.length >= 2)
    .slice(0, 600)
    .map((rd) => `<polyline points="${polyP(rd.rings[0], 0.3)}" fill="none" stroke="#94a3b8" stroke-width="${rd.layer === 'roads-primary' ? 1.4 : 0.7}" stroke-opacity="0.7"/>`)
    .join('');

  const allB = (state.features || [])
    .filter((f) => (f.layer === 'buildings' || f.layer === 'amenity-bldg') && f.rings?.[0]?.length >= 3 && f.center);
  const bStep = Math.max(1, Math.floor(allB.length / 2000));
  const sampledB = allB.filter((_, idx) => idx % bStep === 0).sort((a, b) => (b.center[0] + b.center[1]) - (a.center[0] + a.center[1]));
  const isoBldgs = sampledB.map((b) => {
    const ring = b.rings[0];
    const h = Math.max(10, (b.height || 10) * 1.5);
    let walls = '';
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length];
      const [ax, ay] = proj(a[0], a[1], 0), [cx, cy] = proj(c[0], c[1], 0);
      const [axT, ayT] = proj(a[0], a[1], h), [cxT, cyT] = proj(c[0], c[1], h);
      walls += `<polygon points="${ax.toFixed(1)},${ay.toFixed(1)} ${cx.toFixed(1)},${cy.toFixed(1)} ${cxT.toFixed(1)},${cyT.toFixed(1)} ${axT.toFixed(1)},${ayT.toFixed(1)}" fill="#cbd5e1"/>`;
    }
    return `${walls}<polygon points="${polyP(ring, h)}" fill="#f1f5f9" stroke="#94a3b8" stroke-width="0.25"/>`;
  }).join('');

  const isoPlot = (state.plot?.placed && state.plot.ring?.length >= 3)
    ? `<polygon points="${polyP(state.plot.ring, 2)}" fill="rgba(225,29,72,0.35)" stroke="#e11d48" stroke-width="1.6"/>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1560" width="2000" height="3120" style="background:#ffffff">
  <style>text { font-family: 'Be Vietnam Pro', 'Segoe UI', Arial, Helvetica, sans-serif; }</style>
  <rect width="1000" height="1560" fill="#ffffff"/>
  <text x="32" y="38" font-size="20" font-weight="800" fill="#0f172a">MẶT CẮT KHU ĐẤT · SITE SECTION — ${state.siteName}</text>
  <text x="32" y="64" font-size="12.5" font-weight="700" fill="#334155">Mặt Cắt Dọc (A–A′ · ${Math.round(prevAng ?? 90)}°)</text>
  ${svgA}
  <text x="32" y="468" font-size="12.5" font-weight="700" fill="#334155">Mặt Cắt Ngang (B–B′ · ${Math.round((Number(prevAng ?? 90) + 90) % 360)}°)</text>
  ${svgB}
  <text x="32" y="886" font-size="13.5" font-weight="800" fill="#0f172a">Mặt Cắt Phối Cảnh Isometric 3D (Có Đế Đất)</text>
  ${plinthSvg}
  ${isoWaters}
  ${isoRoads}
  ${isoBldgs}
  ${isoPlot}
</svg>`;
}

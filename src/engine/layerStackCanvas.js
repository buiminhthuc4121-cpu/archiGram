// Web v2 Real-Data Exploded Axonometric Layer Stack Engine (Bóc Tách Lớp & Diagram Xếp Lớp)
// Renders interactive tilted stacked circular/square plates with real site vectors on main canvas + pure SVG/PPTX export

import { PALETTES_USE, filterBuildingsOutsidePlot } from '../data/catalog.js';
import { colorForFloorsWeb, colorForHeightWeb } from './svgDiagram.js';

export const EXPLODE_CATALOG = [
  { type: 'boundary', name: 'Ranh Nghiên Cứu', color: '#475569' },
  { type: 'buildings', name: 'Công Trình', color: '#a95d4c' },
  { type: 'roads', name: 'Giao Thông', color: '#9c9488' },
  { type: 'water', name: 'Mặt Nước', color: '#7faab3' },
  { type: 'green', name: 'Mảng Xanh', color: '#7b996f' },
  { type: 'context', name: 'Bối Cảnh Nền', color: '#cbd5e1' },
];

export const DIAGRAM_STACK_CATALOG = [
  { type: 'context', name: 'Bối Cảnh', color: '#cbd5e1' },
  { type: 'footprint', name: 'Mặt Bằng Khối Công Trình', color: '#27272a' },
  { type: 'use', name: 'Công Năng', color: '#f09d7d' },
  { type: 'height', name: 'Chiều Cao', color: '#dd3497' },
  { type: 'floors', name: 'Số Tầng', color: '#4292c6' },
  { type: 'green', name: 'Mảng Xanh', color: '#69834c' },
  { type: 'water', name: 'Mặt Nước', color: '#356977' },
  { type: 'parks', name: 'Công Viên', color: '#7da86e' },
  { type: 'roads', name: 'Đường', color: '#587987' },
  { type: 'walk', name: 'Đường Đi Bộ', color: '#c38540' },
  { type: 'facility', name: 'Tiện Ích', color: '#2563eb' },
  { type: 'landuse', name: 'Sử Dụng Đất OSM', color: '#b9a487' },
];

export function createDefaultStackState() {
  return {
    mode: 'explode', // 'explode' | 'diagram'
    projKey: 'isometric',
    ortho: true,
    spacing: 175,
    tiltDeg: 35,
    rotDeg: 45,
    zoomPct: 90,
    panX: 0,
    panY: 0,
    spinSpeed: 6,
    autoSpin: false,
    plateAlpha: 82,
    showBorder: true,
    borderColor: '#66615b',
    showLabels: true,
    labelColor: '#262320',
    showGuides: true,
    guideColor: '#8c857c',
    showOutsideContext: true,
    outsideColor: '#ffffff',
    showPlotBox: true,
    plotBoxColor: '#e11d48',
    plotBoxOpacity: 90,
    explodeLayers: [
      { uid: 's1', type: 'boundary', name: 'Ranh Nghiên Cứu', hidden: false },
      { uid: 's2', type: 'buildings', name: 'Công Trình', hidden: false },
      { uid: 's3', type: 'roads', name: 'Giao Thông', hidden: false },
      { uid: 's4', type: 'water', name: 'Mặt Nước', hidden: false },
      { uid: 's5', type: 'green', name: 'Mảng Xanh', hidden: false },
      { uid: 's6', type: 'context', name: 'Bối Cảnh Nền', hidden: false },
    ],
    diagramLayers: [
      { uid: 'd1', type: 'footprint', name: 'Mặt Bằng Khối Công Trình', hidden: false },
      { uid: 'd2', type: 'use', name: 'Công Năng', hidden: false },
      { uid: 'd3', type: 'height', name: 'Chiều Cao', hidden: false },
      { uid: 'd4', type: 'green', name: 'Mảng Xanh', hidden: false },
      { uid: 'd5', type: 'roads', name: 'Đường', hidden: false },
      { uid: 'd6', type: 'context', name: 'Bối Cảnh', hidden: false },
    ],
  };
}

export function countFeaturesForStackType(features, type) {
  if (!features?.length) return '0 đối tượng';
  if (type === 'boundary') return 'Ranh đã chọn';
  if (type === 'buildings' || type === 'footprint') {
    const n = features.filter((f) => f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage').length;
    return `${n.toLocaleString('vi-VN')} đối tượng`;
  }
  if (type === 'use') {
    const n = features.filter((f) => (f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') && f.use !== 'other').length;
    return `${n.toLocaleString('vi-VN')} đối tượng`;
  }
  if (type === 'height' || type === 'floors') {
    const n = features.filter((f) => (f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') && f.hasExplicitHeight).length;
    return `${n.toLocaleString('vi-VN')} đối tượng`;
  }
  if (type === 'roads') {
    const n = features.filter((f) => f.layer === 'roads' || f.layer === 'roads-primary').length;
    return `${n.toLocaleString('vi-VN')} đối tượng`;
  }
  if (type === 'walk') {
    const n = features.filter((f) => f.layer === 'walk' || f.layer === 'cycle').length;
    return `${n.toLocaleString('vi-VN')} đối tượng`;
  }
  if (type === 'water') {
    const n = features.filter((f) => f.layer === 'water').length;
    return `${n.toLocaleString('vi-VN')} đối tượng`;
  }
  if (type === 'green' || type === 'parks') {
    const n = features.filter((f) => f.layer === 'green' || f.layer === 'trees').length;
    return `${n.toLocaleString('vi-VN')} đối tượng`;
  }
  if (type === 'facility') {
    const n = features.filter((f) => f.layer === 'facility' || f.layer === 'amenity-bldg' || f.layer === 'heritage').length;
    return `${n.toLocaleString('vi-VN')} đối tượng`;
  }
  if (type === 'landuse') {
    const n = features.filter((f) => f.layer === 'landuse').length;
    return `${n.toLocaleString('vi-VN')} đối tượng`;
  }
  return `${features.length.toLocaleString('vi-VN')} đối tượng`;
}

function drawLayerContentOnDisc(ctx, sizePx, features, type, shape, radiusM, plateAlpha, plot = null, showPlotOverlay = false, skipFlatTrees = false) {
  const half = sizePx * 0.5;
  const rPx = sizePx * 0.485;
  const scale = rPx / radiusM;
  const toPx = (x, y) => [half + x * scale, half - y * scale];

  ctx.save();
  ctx.beginPath();
  if (shape === 'square') ctx.rect(half - rPx, half - rPx, rPx * 2, rPx * 2);
  else ctx.arc(half, half, rPx, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  // Soft translucent archival vellum plate background matching Web v2 (#fcfbf9 @ 0.82 / context @ 0.90)
  const fillOpacity = type === 'boundary' ? 0.14 : type === 'context' ? 0.90 : (plateAlpha / 100);
  ctx.fillStyle = `rgba(252, 251, 249, ${fillOpacity.toFixed(2)})`;
  ctx.fillRect(0, 0, sizePx, sizePx);

  const drawPoly = (rings, fill, stroke = null, lw = 0.7) => {
    ctx.beginPath();
    for (const ring of rings) {
      ring.forEach(([x, y], i) => {
        const [px, py] = toPx(x, y);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath();
    }
    if (fill) { ctx.fillStyle = fill; ctx.fill('evenodd'); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  };

  const drawLine = (pts, stroke, lw = 1.2) => {
    if (!pts || pts.length < 2) return;
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const [px, py] = toPx(x, y);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  };

  if (type === 'boundary') {
    if (showPlotOverlay && plot?.placed && plot.ring?.length >= 3) {
      drawPoly([plot.ring], 'rgba(225, 29, 72, 0.26)', plot.color || '#e11d48', 2.0);
    }
  } else if (type === 'context') {
    // Exact Web v2 Plate 06 (Bối cảnh nền) palette: #ebe7df green, #a2bfc3 water, #d6c9b8 roads, #a95d4c buildings
    for (const f of features) {
      if (f.layer === 'landuse' || f.layer === 'green') drawPoly(f.rings, '#ebe7df', '#ebe7df', 0.3);
    }
    for (const f of features) {
      if (f.layer === 'water') {
        if (f.geometry === 'Polygon') drawPoly(f.rings, '#a2bfc3', '#a2bfc3', 0.3);
        else if (f.geometry === 'LineString' && f.rings?.[0]?.length >= 2) drawLine(f.rings[0], '#a2bfc3', Math.max(1.5, (f.roadWidthM || 8) * scale));
      }
    }
    for (const f of features) {
      if (f.layer === 'roads' || f.layer === 'roads-primary') {
        const rw = Math.max(1.0, (f.roadWidthM || (f.layer === 'roads-primary' ? 12 : 6)) * scale * 0.72);
        drawLine(f.rings[0], '#d6c9b8', rw);
      }
    }
    for (const f of features) {
      if (f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') {
        drawPoly(f.rings, '#a95d4c', '#a95d4c', 0.3);
      } else if (f.geometry === 'Point' && (f.layer === 'business' || f.layer === 'facility' || f.layer === 'heritage')) {
        const [px, py] = toPx(f.center[0], f.center[1]);
        ctx.beginPath(); ctx.arc(px, py, 1.3, 0, Math.PI * 2); ctx.fillStyle = 'rgba(232, 116, 84, 0.85)'; ctx.fill();
      }
    }
    if (showPlotOverlay && plot?.placed && plot.ring?.length >= 3) {
      drawPoly([plot.ring], 'rgba(225, 29, 72, 0.22)', plot.color || '#e11d48', 1.8);
    }
  } else if (type === 'buildings' || type === 'footprint') {
    const col = type === 'footprint' ? '#27272a' : '#a95d4c';
    const strk = type === 'footprint' ? '#18181b' : '#5d5850';
    for (const f of features) {
      if (f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') {
        drawPoly(f.rings, col, strk, 0.45);
      }
    }
  } else if (type === 'use' || type === 'height' || type === 'floors') {
    for (const f of features) {
      if (f.layer !== 'buildings' && f.layer !== 'amenity-bldg' && f.layer !== 'heritage') continue;
      let col = '#d6d3cd';
      if (type === 'use') col = PALETTES_USE[f.use] || '#e2dfd7';
      else if (type === 'height') col = colorForHeightWeb(f.height, f.hasExplicitHeight);
      else col = colorForFloorsWeb(f.floors, f.height, f.hasExplicitHeight);
      drawPoly(f.rings, col, '#71717a', 0.4);
    }
  } else if (type === 'roads') {
    for (const f of features) {
      if (f.layer === 'roads') drawLine(f.rings[0], '#d6c9b8', Math.max(1.2, (f.roadWidthM || 6) * scale * 0.72));
    }
    for (const f of features) {
      if (f.layer === 'roads-primary') drawLine(f.rings[0], '#c9b79f', Math.max(2.0, (f.roadWidthM || 12) * scale * 0.78));
    }
  } else if (type === 'walk') {
    for (const f of features) {
      if (f.layer === 'walk' || f.layer === 'cycle') drawLine(f.rings[0], f.layer === 'cycle' ? '#16a34a' : '#c38540', 1.4);
    }
  } else if (type === 'water') {
    for (const f of features) {
      if (f.layer === 'water') {
        if (f.geometry === 'Polygon') drawPoly(f.rings, '#a2bfc3', '#7ea3a8', 0.5);
        else if (f.geometry === 'LineString' && f.rings?.[0]?.length >= 2) drawLine(f.rings[0], '#a2bfc3', Math.max(1.5, (f.roadWidthM || 8) * scale));
      }
    }
  } else if (type === 'green' || type === 'parks') {
    for (const f of features) {
      if (f.layer === 'green') drawPoly(f.rings, '#d8decb', '#b8c4a6', 0.4);
      else if (!skipFlatTrees && f.layer === 'trees' && type === 'green') {
        const [tx, ty] = toPx(f.center[0], f.center[1]);
        ctx.beginPath(); ctx.arc(tx, ty, Math.max(1.5, (f.canopyR || 2.8) * scale), 0, Math.PI * 2);
        ctx.fillStyle = '#9db58d'; ctx.fill();
      }
    }
  } else if (type === 'facility') {
    for (const f of features) {
      if (f.layer === 'amenity-bldg' || f.layer === 'heritage') drawPoly(f.rings, f.layer === 'heritage' ? '#a95d4c' : '#2563eb');
      else if (f.geometry === 'Point' && (f.layer === 'facility' || f.layer === 'heritage')) {
        const [px, py] = toPx(f.center[0], f.center[1]);
        ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fillStyle = '#2563eb'; ctx.fill();
      }
    }
  } else if (type === 'landuse') {
    const luPal = { residential: '#e3cfa8', commercial: '#e8b499', retail: '#edd082', school: '#a9c3de', hospital: '#e8b4b8', religious: '#c49a76' };
    for (const f of features) {
      if (f.layer === 'landuse') drawPoly(f.rings, luPal[String(f.tags?.landuse || '').toLowerCase()] || '#ddd2b9', '#94a3b8', 0.4);
    }
  }

  ctx.restore();
}

export class LayerStackController {
  constructor(canvas, state, onChange, onCameraSync, getCameraDist) {
    this.canvas = canvas;
    this.state = state;
    this.onChange = onChange;
    this.onCameraSync = onCameraSync;
    this.getCameraDist = getCameraDist;
    this.plateCache = new Map();
    this.plateNodes = [];
    this.worldEl = null;
    this.dragMode = null;
    this.lastPt = [0, 0];
    this.rafId = null;
    this._bindEvents();
  }

  _bindEvents() {
    this.canvas.addEventListener('contextmenu', (e) => {
      if (this.state.activeStudioTab === 'stack') e.preventDefault();
    });
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state.activeStudioTab !== 'stack') return;
      this.dragMode = (e.button === 2 || e.shiftKey) ? 'orbit' : 'pan';
      this.lastPt = [e.clientX, e.clientY];
      this.canvas.style.cursor = 'grabbing';
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.dragMode) return;
      const dx = e.clientX - this.lastPt[0];
      const dy = e.clientY - this.lastPt[1];
      this.lastPt = [e.clientX, e.clientY];
      const st = this.state.stackCfg;
      if (this.dragMode === 'orbit') {
        st.rotDeg = Math.max(-180, Math.min(180, Math.round(st.rotDeg + dx * 0.45)));
        st.tiltDeg = Math.max(15, Math.min(75, Math.round(st.tiltDeg + dy * 0.35)));
        const rVal = document.getElementById('stk-val-rot');
        const rRng = document.getElementById('stk-rot');
        const tVal = document.getElementById('stk-val-tilt');
        const tRng = document.getElementById('stk-tilt');
        if (rVal) rVal.textContent = `${Math.round(st.rotDeg)}°`;
        if (rRng) rRng.value = Math.round(st.rotDeg);
        if (tVal) tVal.textContent = `${st.tiltDeg}°`;
        if (tRng) tRng.value = st.tiltDeg;
      } else {
        const rect = this.canvas.parentElement?.getBoundingClientRect();
        const maxX = (rect?.width || 900) * 0.6;
        const maxY = (rect?.height || 800) * 0.6;
        st.panX = Math.max(-maxX, Math.min(maxX, (st.panX || 0) + dx));
        st.panY = Math.max(-maxY, Math.min(maxY, (st.panY || 0) + dy));
      }
      this.render();
    });
    window.addEventListener('mouseup', () => {
      if (!this.dragMode) return;
      this.dragMode = null;
      this.canvas.style.cursor = 'grab';
      this.onChange?.();
    });
    this.canvas.addEventListener('wheel', (e) => {
      if (this.state.activeStudioTab !== 'stack') return;
      if (e.altKey) return;
      e.preventDefault();
      const st = this.state.stackCfg;
      if (e.shiftKey) {
        st.spacingPx = Math.max(0, Math.min(260, Math.round(st.spacingPx + (e.deltaY > 0 ? 14 : -14))));
        const sVal = document.getElementById('stk-val-gap');
        const sRng = document.getElementById('stk-gap');
        if (sVal) sVal.textContent = `${st.spacingPx} px`;
        if (sRng) sRng.value = Math.min(180, st.spacingPx);
      } else {
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        st.zoomPct = Math.max(5, Math.min(950, Math.round(st.zoomPct * factor)));
        const zVal = document.getElementById('stk-val-zoom');
        const zRng = document.getElementById('stk-zoom');
        if (zVal) zVal.textContent = `${st.zoomPct}%`;
        if (zRng) zRng.value = Math.max(35, Math.min(160, st.zoomPct));
      }
      this.render();
      this.onChange?.();
    }, { passive: false });
  }

  invalidateCache() {
    this.plateCache.clear();
  }

  _getPlateCanvas(type) {
    const st = this.state.stackCfg;
    const pSig = (this.state.plot?.placed && this.state.plot.ring?.length >= 3)
      ? this.state.plot.ring.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(';')
      : 'noplot';
    const key = `${type}|${this.state.features.length}|${this.state.shape}|${this.state.radiusM}|${st.plateAlpha}|${pSig}`;
    if (this.plateCache.has(key)) return { canvas: this.plateCache.get(key), key };
    const c = document.createElement('canvas');
    c.width = 1280;
    c.height = 1280;
    const plateFeats = filterBuildingsOutsidePlot(this.state.features, this.state.plot);
    drawLayerContentOnDisc(c.getContext('2d'), 1280, plateFeats, type, this.state.shape, this.state.radiusM, st.plateAlpha, null, false, true);
    if (this.plateCache.size > 32) this.plateCache.clear();
    this.plateCache.set(key, c);
    return { canvas: c, key };
  }

  _getStackTrees(pSig) {
    if (this._treeCacheSig === pSig && this._treeCache) return this._treeCache;
    const feats = filterBuildingsOutsidePlot(this.state.features, this.state.plot);
    const raw = [];
    for (const f of feats) {
      if (f.layer !== 'trees' || !f.center) continue;
      const cr = f.canopyR || 2.8;
      const h = Math.max(4.8, Math.min(18, f.height || cr * 2.5));
      raw.push({ xM: f.center[0], yM: f.center[1], cr, h, col: f.treeColor || '#759d5e' });
      if (raw.length >= 560) break;
    }
    this._treeCacheSig = pSig;
    this._treeCache = raw;
    return raw;
  }

  syncSpinLoop() {
    if (this.state.stackCfg.autoSpin && this.state.activeStudioTab === 'stack') {
      if (this.rafId) return;
      let lastT = performance.now();
      const tick = (now) => {
        if (!this.state.stackCfg.autoSpin || this.state.activeStudioTab !== 'stack') {
          this.rafId = null;
          return;
        }
        const dt = (now - lastT) / 1000;
        lastT = now;
        this.state.stackCfg.rotDeg = ((this.state.stackCfg.rotDeg + this.state.stackCfg.spinSpeed * dt + 180) % 360) - 180;
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    } else if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  render(exportOpts = null) {
    const isExport = Boolean(exportOpts?.canvas);
    const active = isExport || this.state.activeStudioTab === 'stack';
    const veilEl = document.getElementById('stack-veil');
    const stageEl = document.getElementById('stack-stage');
    if (!isExport) {
      this.canvas.style.display = active ? 'block' : 'none';
      if (veilEl) veilEl.style.display = active ? 'block' : 'none';
      if (stageEl) stageEl.style.display = 'none'; // unified single-canvas 3D pipeline -> 0.00px alignment error
    }
    if (!active) return;

    const targetCanvas = isExport ? exportOpts.canvas : this.canvas;
    let W, H, dpr;
    if (isExport) {
      W = 1080;
      H = 1080;
      dpr = (exportOpts.sizePx || 4096) / 1080;
      targetCanvas.width = exportOpts.sizePx || 4096;
      targetCanvas.height = exportOpts.sizePx || 4096;
    } else {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      dpr = Math.min(2.5, window.devicePixelRatio || 1);
      W = Math.max(300, Math.round(rect.width));
      H = Math.max(300, Math.round(rect.height));
      if (targetCanvas.width !== Math.round(W * dpr) || targetCanvas.height !== Math.round(H * dpr)) {
        targetCanvas.width = Math.round(W * dpr);
        targetCanvas.height = Math.round(H * dpr);
      }
    }

    const ctx = targetCanvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (isExport) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.clearRect(0, 0, W, H);
    }

    const st = this.state.stackCfg;
    // Web v2 warm archival paper stage veil with gentle horizon mist (bottom ground stays crisp & readable)
    if (!isExport && veilEl) {
      if (!st.showOutsideContext) {
        veilEl.style.background = st.outsideColor || '#f8f7f4';
        veilEl.style.opacity = '1';
      } else {
        const tint = st.outsideColor && st.outsideColor !== '#ffffff' ? st.outsideColor : '248, 247, 244';
        const rgb = tint.startsWith('#')
          ? `${parseInt(tint.slice(1, 3), 16) || 248}, ${parseInt(tint.slice(3, 5), 16) || 247}, ${parseInt(tint.slice(5, 7), 16) || 244}`
          : tint;
        veilEl.style.background = `linear-gradient(180deg, rgba(${rgb}, 0.88) 0%, rgba(${rgb}, 0.78) 52%, rgba(${rgb}, 0.66) 100%)`;
        veilEl.style.opacity = '1';
      }
    }

    const layers = (st.mode === 'diagram' ? st.diagramLayers : st.explodeLayers).filter((l) => !l.hidden);
    const count = layers.length;
    if (!count) {
      if (stageEl) stageEl.innerHTML = '';
      this.worldEl = null;
      return;
    }

    const tiltRad = (st.tiltDeg * Math.PI) / 180;
    const sinTilt = Math.max(0.24, Math.sin(tiltRad));
    const cosTilt = Math.cos(tiltRad);
    const rotRad = (st.rotDeg * Math.PI) / 180;
    const pitchDeg = Math.max(0, Math.min(82, 90 - st.tiltDeg));
    const pitchRad = (pitchDeg * Math.PI) / 180;
    const D = Math.max(420, this.getCameraDist?.(H) || H * 1.5);

    // Measure full badge widths dynamically so long Vietnamese labels like "01 · Mặt Bằng Khối Công Trình" never clip
    ctx.save();
    ctx.font = '600 12px "Be Vietnam Pro", sans-serif';
    const maxBadgeW = layers.reduce((acc, lyr, idx) => Math.max(acc, ctx.measureText(`${String(idx + 1).padStart(2, '0')} · ${lyr.name}`).width), 120);
    ctx.restore();
    const zoomClamped = Math.max(5, Math.min(950, st.zoomPct || 90));
    const rightReserve = st.showLabels ? Math.min(W * 0.42, Math.max(175, maxBadgeW + 46)) : 28;
    const availW = Math.max(220, W - rightReserve - 36);
    const botR = Math.min(availW * 0.44, H * 0.35) * (zoomClamped / 100);

    // Anchor bottom ground disc (06) in lower foreground (~58-68% H) matching Web v2 and MapLibre padding target (cx, cyBottom)
    const rawStepY = (st.spacing * 0.54) * Math.max(0.36, cosTilt) * (zoomClamped / 100);
    const rimPad = Math.min(botR * sinTilt, H * 0.24);
    const desiredCyBottom = Math.min(H - Math.max(66, rimPad + 28), Math.max(H * 0.58, H * 0.52 + (count - 1) * rawStepY * 0.42));
    const maxTotalH = Math.max(90, desiredCyBottom - Math.max(58, rimPad + 28));
    const totalH = count > 1 ? Math.min((count - 1) * rawStepY, maxTotalH) : 0;
    const stepY = count > 1 ? totalH / (count - 1) : 0;

    const panX = isExport ? 0 : (st.panX || 0);
    const panY = isExport ? 0 : (st.panY || 0);
    const baseCx = Math.max(botR * 1.12 + 26, Math.min(W * 0.44, W - rightReserve - botR * 1.12 - 22));
    const cx = zoomClamped > 150 ? W * 0.46 + panX : baseCx + panX;
    const cyBottom = desiredCyBottom + panY;

    // With MapLibre padding pinning [lon, lat] at (cx, cyBottom), CSS perspectiveOrigin sits right at (cx, cyBottom)
    const worldRadius = botR;
    const worldBoxSize = (worldRadius * 2) / 0.97;
    const isOrtho = Boolean(st.ortho);

    const project3D = (lx, ly, elevZ) => {
      const yCam = ly * Math.cos(pitchRad) - elevZ * Math.sin(pitchRad);
      if (isOrtho) return [cx + lx, cyBottom + yCam, 1];
      const zCam = ly * Math.sin(pitchRad) + elevZ * Math.cos(pitchRad);
      const s = D / Math.max(40, D - zCam);
      return [cx + lx * s, cyBottom + yCam * s, s];
    };

    // Binary-clamp stepElev using exact projection so top rim of Plate 01 stays visible (while huge >130% zoom preserves layer separation)
    let stepElev = stepY / Math.max(0.25, Math.sin(pitchRad));
    if (count > 1) {
      const minTopY = zoomClamped <= 130 ? 58 : 74;
      const refLy = zoomClamped <= 130 ? -worldRadius : 0;
      if (project3D(0, refLy, (count - 1) * stepElev)[1] < minTopY) {
        let lo = 0, hi = stepElev;
        for (let iter = 0; iter < 14; iter++) {
          const mid = (lo + hi) * 0.5;
          if (project3D(0, refLy, (count - 1) * mid)[1] >= minTopY) lo = mid;
          else hi = mid;
        }
        stepElev = lo;
      }
    }

    // Sync MapLibre background camera 1:1 with bottom plate center (cx, cyBottom) and radius botR
    if (!isExport) {
      this.onCameraSync?.({
        cx,
        cyBottom,
        plateR: botR,
        tiltDeg: st.tiltDeg,
        rotDeg: st.rotDeg,
        zoomPct: st.zoomPct,
      });
    }

    // Unified single-canvas 3D strip projector (0.000px mismatch vs ringPts & 3D plot box)
    if (this.worldEl) { this.worldEl.remove(); this.worldEl = null; }
    if (this.plateNodes?.length) { this.plateNodes.forEach((n) => n.remove()); this.plateNodes = []; }
    if (!this._rotBuf) {
      this._rotBuf = document.createElement('canvas');
      this._rotBuf.width = 1600;
      this._rotBuf.height = 1600;
    }
    const rotCtx = this._rotBuf.getContext('2d');
    rotCtx.imageSmoothingEnabled = true;
    rotCtx.imageSmoothingQuality = 'high';
    const halfSpan = worldRadius * (800 / (1280 * 0.485));
    const STRIPS = isOrtho ? 1 : 40;
    const drawDiscAtElev = (srcBmp, elevZ) => {
      rotCtx.clearRect(0, 0, 1600, 1600);
      rotCtx.save();
      rotCtx.translate(800, 800);
      rotCtx.rotate(-rotRad);
      rotCtx.drawImage(srcBmp, -640, -640, 1280, 1280);
      rotCtx.restore();

      if (isOrtho) {
        const yOff = cyBottom - elevZ * Math.sin(pitchRad);
        const yScale = Math.cos(pitchRad);
        ctx.save();
        ctx.translate(cx, yOff);
        ctx.scale(1, yScale);
        ctx.drawImage(this._rotBuf, -halfSpan, -halfSpan, halfSpan * 2, halfSpan * 2);
        ctx.restore();
        return;
      }
      const stripSrcH = 1600 / STRIPS;
      for (let s = 0; s < STRIPS; s++) {
        const sy0 = s * stripSrcH;
        const sy1 = (s + 1) * stripSrcH;
        const ly0 = ((sy0 / 1600) - 0.5) * (halfSpan * 2);
        const ly1 = ((sy1 / 1600) - 0.5) * (halfSpan * 2);
        const [, y0, sc0] = project3D(0, ly0, elevZ);
        const [, y1, sc1] = project3D(0, ly1, elevZ);
        const scMid = (sc0 + sc1) * 0.5;
        const dw = halfSpan * 2 * scMid;
        const dh = Math.max(0.8, y1 - y0 + 0.65);
        ctx.drawImage(this._rotBuf, 0, sy0, 1600, stripSrcH + 0.4, cx - halfSpan * scMid, y0, dw, dh);
      }
    };

    const pSig = `${this.state.features.length}|${(this.state.plot?.placed && this.state.plot.ring?.length >= 3) ? this.state.plot.ring.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(';') : 'noplot'}`;
    const cRTree = Math.cos(-rotRad), sRTree = Math.sin(-rotRad);
    const rTreeScale = worldRadius / Math.max(10, this.state.radiusM || 500);
    const draw3DTreesOnPlate = (elevZ, isMini = false) => {
      const trees = this._getStackTrees(pSig);
      if (!trees.length) return;
      const elevScale = rTreeScale * (isMini ? 1.55 : 2.35);
      const visTrees = [];
      for (const tr of trees) {
        const ux = tr.xM * rTreeScale, uy = -tr.yM * rTreeScale;
        if (this.state.shape === 'square') {
          if (Math.abs(ux) > worldRadius * 0.98 || Math.abs(uy) > worldRadius * 0.98) continue;
        } else if (ux * ux + uy * uy > (worldRadius * 0.98) * (worldRadius * 0.98)) {
          continue;
        }
        const lx = ux * cRTree - uy * sRTree;
        const ly = ux * sRTree + uy * cRTree;
        visTrees.push({ lx, ly, cr: tr.cr, h: tr.h, col: tr.col });
      }
      visTrees.sort((a, b) => a.ly - b.ly);
      ctx.save();
      for (const tr of visTrees) {
        const [bx, by, scB] = project3D(tr.lx, tr.ly, elevZ);
        const topZ = elevZ + tr.h * elevScale;
        const [tx, ty, scT] = project3D(tr.lx, tr.ly, topZ);
        const rad = Math.max(isMini ? 1.6 : 2.4, Math.min(isMini ? 6.5 : 10, tr.cr * rTreeScale * scT * 1.15));
        // Soft ground shadow
        ctx.fillStyle = 'rgba(20, 45, 22, 0.22)';
        ctx.beginPath();
        ctx.ellipse(bx + rad * 0.28, by + rad * 0.12, rad * 0.85, rad * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        // 3D vertical trunk
        const [mx, my] = project3D(tr.lx, tr.ly, elevZ + tr.h * elevScale * 0.45);
        ctx.strokeStyle = '#6b4f3a';
        ctx.lineWidth = Math.max(1.0, rad * 0.28 * scB);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(mx, my);
        ctx.stroke();
        // 3D shaded emerald canopy sphere
        ctx.fillStyle = tr.col;
        ctx.beginPath();
        ctx.arc(tx, ty, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(42, 74, 38, 0.62)';
        ctx.lineWidth = 0.65;
        ctx.stroke();
        // Sunlit upper-left volumetric highlight
        ctx.fillStyle = 'rgba(220, 252, 200, 0.48)';
        ctx.beginPath();
        ctx.arc(tx - rad * 0.28, ty - rad * 0.28, rad * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    // Precompute projected rim + label layout for each plate
    const plateMeta = layers.map((lyr, i) => {
      const elevZ = (count - 1 - i) * stepElev;
      const pCenter = project3D(0, 0, elevZ);
      let pLeft, pRight;
      const ringPts = [];
      if (this.state.shape === 'square') {
        const cR = Math.cos(-rotRad), sR = Math.sin(-rotRad);
        const corners = [[-worldRadius, -worldRadius], [worldRadius, -worldRadius], [worldRadius, worldRadius], [-worldRadius, worldRadius]].map(([ux, uy]) => {
          const lx = ux * cR - uy * sR;
          const ly = ux * sR + uy * cR;
          return project3D(lx, ly, elevZ);
        });
        corners.forEach((p) => ringPts.push(p));
        pLeft = corners.reduce((a, b) => (b[0] < a[0] ? b : a), corners[0]);
        pRight = corners.reduce((a, b) => (b[0] > a[0] ? b : a), corners[0]);
      } else {
        for (let k = 0; k < 72; k++) {
          const a = (k / 72) * Math.PI * 2;
          ringPts.push(project3D(Math.cos(a) * worldRadius, Math.sin(a) * worldRadius, elevZ));
        }
        pLeft = project3D(-worldRadius, 0, elevZ);
        pRight = project3D(worldRadius, 0, elevZ);
      }
      return { lyr, elevZ, pCenter, pLeft, pRight, ringPts };
    });

    // Adaptive Customizable Gradient 3D Volume Box (deep rich color bottom -> lighter tinted top, with user color & opacity!)
    const plotOpFrac = Math.max(0, Math.min(1, Number(st.plotBoxOpacity ?? 90) / 100));
    const hasPlotBox = st.showPlotBox !== false && plotOpFrac > 0.005 && Boolean(this.state.plot?.placed && this.state.plot.ring?.length >= 3);
    let plotLocalVerts = [];
    const zTop = count > 1 ? (count - 1) * stepElev : Math.max(95, worldRadius * 0.65);
    if (hasPlotBox) {
      const rScale = worldRadius / Math.max(10, this.state.radiusM || 500);
      const cR = Math.cos(-rotRad), sR = Math.sin(-rotRad);
      plotLocalVerts = this.state.plot.ring.map(([xM, yM]) => {
        const ux = xM * rScale, uy = -yM * rScale;
        return [ux * cR - uy * sR, ux * sR + uy * cR];
      });
    }
    const rawPlotHex = String(st.plotBoxColor || '#e11d48').replace('#', '');
    const pR = rawPlotHex.length === 6 ? parseInt(rawPlotHex.slice(0, 2), 16) : 225;
    const pG = rawPlotHex.length === 6 ? parseInt(rawPlotHex.slice(2, 4), 16) : 29;
    const pB = rawPlotHex.length === 6 ? parseInt(rawPlotHex.slice(4, 6), 16) : 72;
    const pbBotR = Math.round(pR * 0.88), pbBotG = Math.round(pG * 0.85), pbBotB = Math.round(pB * 0.85);
    const pbTopR = Math.round(pR + (255 - pR) * 0.45), pbTopG = Math.round(pG + (255 - pG) * 0.45), pbTopB = Math.round(pB + (255 - pB) * 0.45);
    const topAlphaRatio = Math.max(0.28, Math.min(0.46, 0.30 + Math.max(0, zTop - 200) * 0.0003));
    const lerpRgba = (tFrac) => {
      const t = Math.max(0, Math.min(1, tFrac));
      const r = Math.round(pbBotR + (pbTopR - pbBotR) * t);
      const g = Math.round(pbBotG + (pbTopG - pbBotG) * t * t);
      const b = Math.round(pbBotB + (pbTopB - pbBotB) * t * t);
      const a = (0.94 * (1 - t) + topAlphaRatio * t) * plotOpFrac;
      return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
    };
    const drawPlotSegment = (zLo, zHi) => {
      if (!hasPlotBox || zHi <= zLo + 0.5) return;
      const tLo = zLo / Math.max(1, zTop);
      const tHi = zHi / Math.max(1, zTop);
      const faces = [];
      for (let i = 0; i < plotLocalVerts.length; i++) {
        const a = plotLocalVerts[i], b = plotLocalVerts[(i + 1) % plotLocalVerts.length];
        const midY = (a[1] + b[1]) * 0.5;
        faces.push({
          bA: project3D(a[0], a[1], zLo),
          bB: project3D(b[0], b[1], zLo),
          tB: project3D(b[0], b[1], zHi),
          tA: project3D(a[0], a[1], zHi),
          depth: midY,
        });
      }
      faces.sort((f1, f2) => f1.depth - f2.depth);
      const colLo = lerpRgba(tLo);
      const colHi = lerpRgba(tHi);
      for (const f of faces) {
        const bx = (f.bA[0] + f.bB[0]) * 0.5, by = (f.bA[1] + f.bB[1]) * 0.5;
        const tx = (f.tA[0] + f.tB[0]) * 0.5, ty = (f.tA[1] + f.tB[1]) * 0.5;
        const grad = ctx.createLinearGradient(bx, by, tx, ty);
        grad.addColorStop(0, colLo);
        grad.addColorStop(1, colHi);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(f.bA[0], f.bA[1]);
        ctx.lineTo(f.bB[0], f.bB[1]);
        ctx.lineTo(f.tB[0], f.tB[1]);
        ctx.lineTo(f.tA[0], f.tA[1]);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      }
    };
    const drawPlotCap = (elevZ, fillCol, strokeCol, lw) => {
      if (!hasPlotBox) return;
      ctx.save();
      ctx.beginPath();
      plotLocalVerts.forEach(([lx, ly], idx) => {
        const [px, py] = project3D(lx, ly, elevZ);
        if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath();
      if (fillCol) { ctx.fillStyle = fillCol; ctx.fill(); }
      if (strokeCol) { ctx.strokeStyle = strokeCol; ctx.lineWidth = lw; ctx.stroke(); }
      ctx.restore();
    };

    // Draw Stack Bottom-to-Top with physical inter-layer 3D Red Plot Volume occlusion
    for (let i = count - 1; i >= 0; i--) {
      const { lyr, elevZ, ringPts } = plateMeta[i];
      if (i < count - 1) {
        drawPlotSegment(plateMeta[i + 1].elevZ, elevZ);
      }
      const { canvas: srcBmp } = this._getPlateCanvas(lyr.type);
      drawDiscAtElev(srcBmp, elevZ);
      if (lyr.type === 'green' || lyr.type === 'parks') {
        draw3DTreesOnPlate(elevZ, false);
      }
      if (st.showBorder && ringPts.length >= 3) {
        ctx.save();
        ctx.strokeStyle = st.borderColor || '#66615b';
        ctx.lineWidth = lyr.type === 'boundary' ? 1.3 : 0.95;
        if (lyr.type === 'boundary') ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ringPts.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
      if (i === count - 1 && hasPlotBox) {
        drawPlotCap(elevZ, `rgba(${pbBotR}, ${pbBotG}, ${pbBotB}, ${(0.40 * plotOpFrac).toFixed(3)})`, `rgba(${pbBotR}, ${pbBotG}, ${pbBotB}, ${Math.min(1, plotOpFrac + 0.1).toFixed(3)})`, 2.0);
      }
      if (i === 0 && hasPlotBox) {
        drawPlotCap(elevZ, `rgba(${pR}, ${pG}, ${pB}, ${(0.34 * plotOpFrac).toFixed(3)})`, `rgba(${pR}, ${pG}, ${pB}, ${Math.min(1, plotOpFrac + 0.1).toFixed(3)})`, 2.0);
      }
    }
    if (count === 1 && hasPlotBox) {
      drawPlotSegment(0, zTop);
      drawPlotCap(zTop, `rgba(${pR}, ${pG}, ${pB}, ${(0.34 * plotOpFrac).toFixed(3)})`, `rgba(${pR}, ${pG}, ${pB}, ${Math.min(1, plotOpFrac + 0.1).toFixed(3)})`, 2.0);
    }
    if (hasPlotBox && plotLocalVerts.length >= 3) {
      let lxC = 0, lyC = 0;
      for (const [lx, ly] of plotLocalVerts) { lxC += lx; lyC += ly; }
      lxC /= plotLocalVerts.length; lyC /= plotLocalVerts.length;
      const topZ = plateMeta[0]?.elevZ ?? zTop;
      const [sx, sy] = project3D(lxC, lyC, topZ);
      const colHex = `#${((1 << 24) + (pR << 16) + (pG << 8) + pB).toString(16).slice(1)}`;
      ctx.save();
      ctx.strokeStyle = colHex;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 28); ctx.stroke();
      ctx.fillStyle = colHex;
      ctx.beginPath(); ctx.arc(sx, sy, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.font = '800 10.5px "Be Vietnam Pro", sans-serif';
      const tw = ctx.measureText('KHU ĐẤT').width;
      const bw = tw + 14, bh = 20, bx = sx - bw * 0.5, by = sy - 28 - bh;
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 5); ctx.fill();
      ctx.strokeStyle = colHex; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = colHex; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('KHU ĐẤT', sx, by + bh * 0.5 + 0.5);
      ctx.restore();
    }

    // Perspective dashed vertical guides connecting Plate 0 down to Plate (count-1)
    if (st.showGuides && count > 1) {
      const topM = plateMeta[0], botM = plateMeta[count - 1];
      ctx.save();
      ctx.strokeStyle = st.guideColor || '#8c857c';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.globalAlpha = 0.52;
      [
        [topM.pLeft[0], topM.pLeft[1], botM.pLeft[0], botM.pLeft[1]],
        [topM.pCenter[0], topM.pCenter[1], botM.pCenter[0], botM.pCenter[1]],
        [topM.pRight[0] + 2, topM.pRight[1], botM.pRight[0] + 2, botM.pRight[1]],
      ].forEach(([ax, ay, bx, by]) => {
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      });
      ctx.restore();
    }

    const maxRightX = Math.max(...plateMeta.map((m) => m.pRight[0]));
    const lblColX = Math.min(W - maxBadgeW - 18, maxRightX + 28);

    // Draw crisp leader stems, dots & labels cleanly on top
    if (st.showLabels) {
      for (let i = count - 1; i >= 0; i--) {
        const { lyr, pCenter, pRight } = plateMeta[i];
        const dotX = pRight[0] + 2;
        const dotY = this.state.shape === 'square' ? pRight[1] : pCenter[1];
        const stemEnd = Math.max(dotX + 14, lblColX - 6);
        if (st.showGuides) {
          ctx.save();
          ctx.strokeStyle = st.borderColor || '#262320';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(dotX, dotY);
          ctx.lineTo(stemEnd, dotY);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(dotX, dotY, 2.8, 0, Math.PI * 2);
          ctx.fillStyle = st.labelColor || '#1c1917';
          ctx.fill();
          ctx.restore();
        }
        const badgeText = `${String(i + 1).padStart(2, '0')} · ${lyr.name}`;
        ctx.save();
        ctx.font = '600 12px "Be Vietnam Pro", sans-serif';
        ctx.lineWidth = 3.5;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(248, 247, 244, 0.94)';
        ctx.strokeText(badgeText, stemEnd + 8, dotY + 4);
        ctx.fillStyle = st.labelColor || '#1c1917';
        ctx.fillText(badgeText, stemEnd + 8, dotY + 4);
        ctx.restore();
      }
    }
  }

  captureStackCanvas(targetPx = 4096) {
    const out = document.createElement('canvas');
    this.render({ canvas: out, sizePx: targetPx });
    return out;
  }
}

export function exportStackToSvg(state) {
  const st = state.stackCfg;
  const layers = (st.mode === 'diagram' ? st.diagramLayers : st.explodeLayers).filter((l) => !l.hidden);
  const count = layers.length || 1;
  const W = 1600, H = Math.max(960, 320 + count * Math.round(st.spacing * 0.72));
  const tiltRad = (st.tiltDeg * Math.PI) / 180;
  const sinTilt = Math.max(0.22, Math.sin(tiltRad));
  const rotDeg = st.rotDeg;
  const plateR = 310 * (st.zoomPct / 100);
  const stepY = st.spacing * 0.72 * Math.max(0.35, Math.cos(tiltRad)) * (st.zoomPct / 100);
  const totalH = (count - 1) * stepY;
  const cx = W * 0.44;
  const cyTop = H * 0.5 - totalH * 0.5;

  const imgs = layers.map((lyr, i) => {
    const py = cyTop + i * stepY;
    const c = document.createElement('canvas');
    c.width = 720; c.height = 720;
    drawLayerContentOnDisc(c.getContext('2d'), 720, filterBuildingsOutsidePlot(state.features, state.plot), lyr.type, state.shape, state.radiusM, st.plateAlpha, state.plot, true);
    const scale = (plateR * 2) / 720;
    const guideX = cx + plateR + 4;
    const stemEnd = guideX + 44;
    return `
      <g transform="translate(${cx.toFixed(1)}, ${py.toFixed(1)}) scale(${scale.toFixed(4)}, ${(scale * sinTilt).toFixed(4)}) rotate(${-rotDeg})">
        <image href="${c.toDataURL('image/png')}" x="-360" y="-360" width="720" height="720"/>
        ${st.showBorder ? `<circle cx="0" cy="0" r="${(720 * 0.485).toFixed(1)}" fill="none" stroke="${st.borderColor}" stroke-width="${(2 / scale).toFixed(1)}"/>` : ''}
      </g>
      ${st.showGuides ? `<circle cx="${guideX.toFixed(1)}" cy="${py.toFixed(1)}" r="3.2" fill="${st.labelColor || '#1c1917'}"/><line x1="${guideX.toFixed(1)}" y1="${py.toFixed(1)}" x2="${stemEnd.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${st.borderColor || '#262320'}" stroke-width="1.3"/>` : ''}
      ${st.showLabels ? `<text x="${(stemEnd + 10).toFixed(1)}" y="${(py + 4).toFixed(1)}" font-size="14" font-weight="600" font-family="sans-serif" fill="${st.labelColor || '#1c1917'}">${String(i + 1).padStart(2, '0')} · ${lyr.name}</text>` : ''}`;
  }).reverse().join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
    <rect width="${W}" height="${H}" fill="${st.outsideColor || '#f8f7f4'}"/>
    ${st.showGuides && count > 1 ? `<line x1="${cx - plateR}" y1="${cyTop}" x2="${cx - plateR}" y2="${cyTop + totalH}" stroke="${st.guideColor}" stroke-dasharray="6,6"/><line x1="${cx + plateR}" y1="${cyTop}" x2="${cx + plateR}" y2="${cyTop + totalH}" stroke="${st.guideColor}" stroke-dasharray="6,6"/>` : ''}
    ${imgs}
  </svg>`;

  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  a.download = `archiGram_PhanLop_${state.siteName.replace(/[^\w]/g, '_')}.svg`;
  a.click();
}

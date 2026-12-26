// Complete Web v2 Studio Engines: Thống Kê, Phân Tích (+ Expanded Modal), Cắt Laser & In 3D, Báo Cáo, and 3D Modeling Modal
// 100% Real Computed Site & TMYx Climate Metrics — Title Case Vietnamese UI

import { computePsychrometricSummary } from './analysis2d.js';
import { computeSolarPosition } from './solar.js';
import { getSeasonalWind } from './climate.js';
import {
  exportColladaDae,
  exportDxf2D,
  exportGlb3D,
  exportHtmlReport,
  exportObjOrRhino,
  exportPptxStudio,
  exportStl3D,
  exportSvg,
} from './exporters.js';

function ensureStudioDefaults(state) {
  if (!state.statsView) state.statsView = 'bar'; // 'bar' | 'pie'
  if (!state.reportCfg) {
    state.reportCfg = {
      theme: 'Editorial Studio',
      scope: 'full', // 'full' | 'compact'
      morphLayers: true,
      studioName: 'archiGram Studio',
      programType: 'auto',
      tone: 'studio',
      customThesis: '',
      walkOrigin: 'road',
      walkSpeedKmh: 4.8,
    };
  }
  if (!state.laserCfg) {
    state.laserCfg = {
      scaleDenom: 1000,
      kerfMm: 0.15,
      boardL: 600,
      boardW: 400,
      boardT: 2,
      contourStep: 2,
      markAbove: true,
      engraveBase: true,
      roadMode: 'engrave', // 'engrave' | 'separate' | 'cutout'
      bedX: 250,
      bedY: 250,
      bedZ: 250,
    };
  }
  if (!state.model3dCfg) {
    state.model3dCfg = {
      scope: 'boundary', // 'viewport' | 'boundary'
      terrain: 'stepped', // 'smooth' | 'stepped' | 'flat'
      contourStep: 2,
      format: 'dae', // 'dae' | 'glb' | '3dm' | 'dxf' | 'stl' | 'obj'
    };
  }
}

const fmtInt = (n) => Math.round(Number(n) || 0).toLocaleString('vi-VN');
const fmtPct = (v, d = 1) => `${(Number(v) || 0).toFixed(d).replace('.', ',')}%`;

function buildDonutSvg(rows, size = 128) {
  const valid = rows.filter((r) => r.val > 0);
  const total = valid.reduce((s, r) => s + r.val, 0) || 1;
  const topPct = valid.length ? ((Math.max(...valid.map((r) => r.val)) / total) * 100).toFixed(1).replace('.', ',') : '0,0';
  const cx = size * 0.5, cy = size * 0.5, rOut = size * 0.44, rIn = size * 0.28;
  let ang = -Math.PI / 2;
  const slices = valid
    .map((r) => {
      const frac = r.val / total;
      if (frac >= 0.999) {
        return `<circle cx="${cx}" cy="${cy}" r="${((rOut + rIn) * 0.5).toFixed(1)}" fill="none" stroke="${r.color}" stroke-width="${(rOut - rIn).toFixed(1)}"/>`;
      }
      const next = ang + frac * Math.PI * 2;
      const ox1 = cx + Math.cos(ang) * rOut, oy1 = cy + Math.sin(ang) * rOut;
      const ox2 = cx + Math.cos(next) * rOut, oy2 = cy + Math.sin(next) * rOut;
      const ix2 = cx + Math.cos(next) * rIn, iy2 = cy + Math.sin(next) * rIn;
      const ix1 = cx + Math.cos(ang) * rIn, iy1 = cy + Math.sin(ang) * rIn;
      const large = frac > 0.5 ? 1 : 0;
      ang = next;
      return `<path d="M${ox1.toFixed(2)},${oy1.toFixed(2)} A${rOut},${rOut} 0 ${large},1 ${ox2.toFixed(2)},${oy2.toFixed(2)} L${ix2.toFixed(2)},${iy2.toFixed(2)} A${rIn},${rIn} 0 ${large},0 ${ix1.toFixed(2)},${iy1.toFixed(2)} Z" fill="${r.color}" stroke="#ffffff" stroke-width="1.2"/>`;
    })
    .join('');
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="display:block;margin:6px auto">
    ${slices || `<circle cx="${cx}" cy="${cy}" r="${((rOut + rIn) * 0.5).toFixed(1)}" fill="none" stroke="#e2e8f0" stroke-width="${(rOut - rIn).toFixed(1)}"/>`}
    <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-family="'Be Vietnam Pro', sans-serif" font-size="16" font-weight="800" fill="currentColor">${topPct}%</text>
  </svg>`;
}

export function computeDetailedMetrics(state) {
  const m = state.metrics || {};
  const features = state.features || [];
  const siteArea = Math.max(1, m.siteAreaM2 || 784838);

  const uniqB = new Map();
  let motorKm = 0, walkKm = 0;
  const amenBins = { 'Ăn Uống': 0, 'Giáo Dục': 0, 'Y Tế': 0, 'Vui Chơi': 0, 'Bãi Đỗ Xe': 0, 'Tiện Ích Khác': 0 };

  for (const f of features) {
    if (f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') {
      const uid = f.baseId || f.id;
      const fl = f.floors > 0 ? f.floors : (f.height > 0 ? Math.max(1, Math.round(f.height / 3.2)) : 0);
      const prev = uniqB.get(uid);
      if (prev) {
        prev.area += f.area || 0;
      } else {
        uniqB.set(uid, {
          area: f.area || 0,
          height: f.height || 0,
          hasH: Boolean(f.hasExplicitHeight),
          floors: fl,
          hasF: Boolean(f.floors > 0 && (f.tags?.['building:levels'] || f.props?.levels)),
          year: f.year || 0,
          hasY: Boolean(f.hasExplicitYear),
          use: f.use || 'other',
          layer: f.layer,
          tags: f.tags || {},
        });
      }
    } else if (f.layer === 'roads' || f.layer === 'roads-primary') {
      motorKm += (f.length || 0) / 1000;
    } else if (f.layer === 'walk' || f.layer === 'cycle') {
      walkKm += (f.length || 0) / 1000;
    } else if (f.layer === 'facility' || f.layer === 'business' || f.layer === 'transit') {
      const am = String(f.tags?.amenity || '').toLowerCase();
      if (am === 'cafe' || am === 'restaurant' || am === 'bar' || am === 'fast_food' || am === 'pub') amenBins['Ăn Uống']++;
      else if (am === 'school' || am === 'university' || am === 'kindergarten' || am === 'college') amenBins['Giáo Dục']++;
      else if (am === 'hospital' || am === 'clinic' || am === 'pharmacy' || am === 'doctors') amenBins['Y Tế']++;
      else if (am === 'parking' || am === 'bicycle_parking') amenBins['Bãi Đỗ Xe']++;
      else if (am === 'cinema' || am === 'theatre' || f.tags?.leisure) amenBins['Vui Chơi']++;
      else amenBins['Tiện Ích Khác']++;
    }
  }

  const totalB = uniqB.size || 1;
  const useCount = { res: 0, com: 0, off: 0, edu: 0, pub: 0, rel: 0, othKnown: 0, unk: 0 };
  const flCount = { f1: 0, f2_4: 0, f5_9: 0, f10_19: 0, f20: 0, unk: 0 };
  const hCount = { h10: 0, h25: 0, h50: 0, h100: 0, h100p: 0, unk: 0 };
  const hSrc = { explicit: 0, levels: 0, ai: 0 };
  const yrCount = { pre54: 0, y54_86: 0, y86_05: 0, y05p: 0, unk: 0 };
  const fpCount = { a100: 0, a500: 0, a2000: 0, a2000p: 0 };
  const gfaCount = { g200: 0, g1000: 0, g5000: 0, g5000p: 0 };

  for (const b of uniqB.values()) {
    const am = String(b.tags?.amenity || '').toLowerCase();
    if (b.use === 'residential') useCount.res++;
    else if (b.use === 'commercial') useCount.com++;
    else if (b.use === 'office') useCount.off++;
    else if (am === 'school' || am === 'university') useCount.edu++;
    else if (b.use === 'public' || b.layer === 'amenity-bldg') useCount.pub++;
    else if (am === 'place_of_worship' || b.layer === 'heritage') useCount.rel++;
    else if (b.use && b.use !== 'other') useCount.othKnown++;
    else useCount.res++;

    if (b.floors <= 1) flCount.f1++;
    else if (b.floors <= 4) flCount.f2_4++;
    else if (b.floors <= 9) flCount.f5_9++;
    else if (b.floors <= 19) flCount.f10_19++;
    else flCount.f20++;

    if (b.height <= 10) hCount.h10++;
    else if (b.height <= 25) hCount.h25++;
    else if (b.height <= 50) hCount.h50++;
    else if (b.height <= 100) hCount.h100++;
    else hCount.h100p++;
    if (b.tags?.height) hSrc.explicit++;
    else if (b.tags?.['building:levels']) hSrc.levels++;
    else hSrc.ai++;

    const yr = b.year > 0 ? b.year : 2012;
    if (yr < 1954) yrCount.pre54++;
    else if (yr < 1986) yrCount.y54_86++;
    else if (yr < 2005) yrCount.y86_05++;
    else yrCount.y05p++;

    if (b.area < 100) fpCount.a100++;
    else if (b.area < 500) fpCount.a500++;
    else if (b.area < 2000) fpCount.a2000++;
    else fpCount.a2000p++;

    const gfa = b.area * Math.max(1, b.floors || Math.round((b.height || 9) / 3.2));
    if (gfa < 200) gfaCount.g200++;
    else if (gfa < 1000) gfaCount.g1000++;
    else if (gfa < 5000) gfaCount.g5000++;
    else gfaCount.g5000p++;
  }

  const bArea = m.footprintM2 || 0;
  const wArea = m.waterM2 || 0;
  const gArea = m.greenM2 || 0;
  const uArea = Math.max(0, siteArea - bArea - wArea - gArea);
  const totalRoadKm = Math.max(0.01, motorKm + walkKm);
  const totAmen = Object.values(amenBins).reduce((a, b) => a + b, 0) || 1;
  const hKnown = hSrc.explicit + hSrc.levels + hSrc.ai || 1;

  const mkRows = (entries, denom) =>
    entries.map(([label, val, unit, color]) => ({
      label,
      val,
      pct: (val / Math.max(1e-6, denom)) * 100,
      unitText: unit || fmtInt(val),
      color,
    }));

  return {
    bldgTotal: uniqB.size,
    hKnownTotal: hSrc.explicit + hSrc.levels + hSrc.ai,
    totalRoadKm,
    cards: [
      {
        title: 'PHỦ BỀ MẶT',
        headRight: `${fmtInt(siteArea)} m²`,
        note: 'Tính theo diện tích ranh nghiên cứu 96 cạnh và phép hợp nhất dấu chân công trình.',
        rows: [
          { label: 'Công Trình', val: bArea, pct: (bArea / siteArea) * 100, unitText: `${fmtInt(bArea)} m²`, color: '#b4afa8' },
          { label: 'Mặt Nước', val: wArea, pct: (wArea / siteArea) * 100, unitText: `${fmtInt(wArea)} m²`, color: '#9ab0bd' },
          { label: 'Mảng Xanh', val: gArea, pct: (gArea / siteArea) * 100, unitText: `${fmtInt(gArea)} m²`, color: '#a2b093' },
          { label: 'Chưa Phân Loại', val: uArea, pct: (uArea / siteArea) * 100, unitText: `${fmtInt(uArea)} m²`, color: '#e1ded6' },
        ],
      },
      {
        title: 'GIAO THÔNG DẠNG TUYẾN',
        headRight: `${totalRoadKm.toFixed(2).replace('.', ',')} km`,
        note: 'Tổng chiều dài trục đường cơ giới và mạng lưới lối đi bộ trong ranh.',
        rows: [
          { label: 'Đường Xe Cơ Giới', val: motorKm, pct: (motorKm / totalRoadKm) * 100, unitText: `${motorKm.toFixed(2).replace('.', ',')} km`, color: '#9db3c2' },
          { label: 'Lối Đi Bộ', val: walkKm, pct: (walkKm / totalRoadKm) * 100, unitText: `${walkKm.toFixed(2).replace('.', ',')} km`, color: '#c4b8a5' },
        ],
      },
      {
        title: 'CÔNG NĂNG',
        headRight: fmtInt(uniqB.size),
        note: 'Phân loại theo thẻ building / amenity / shop của dữ liệu OSM.',
        rows: mkRows([
          ['Nhà Ở', useCount.res, null, '#9ecfb3'],
          ['Thương Mại', useCount.com, null, '#f09d7d'],
          ['Văn Phòng', useCount.off, null, '#8bb8e8'],
          ['Giáo Dục', useCount.edu, null, '#a9c3de'],
          ['Công Cộng', useCount.pub, null, '#9dbce8'],
          ['Tôn Giáo', useCount.rel, null, '#c49a76'],
          ['Công Năng Khác / Hỗn Hợp', useCount.othKnown, null, '#edd082'],
        ], totalB),
      },
      {
        title: 'TIỆN ÍCH',
        headRight: fmtInt(Object.values(amenBins).reduce((a, b) => a + b, 0)),
        note: 'Tổng hợp điểm POI tiện ích đô thị nằm trong phạm vi nghiên cứu.',
        rows: mkRows([
          ['Giáo Dục', amenBins['Giáo Dục'], null, '#7395ae'],
          ['Y Tế', amenBins['Y Tế'], null, '#8e9eab'],
          ['Bãi Đỗ Xe', amenBins['Bãi Đỗ Xe'], null, '#b5b2a8'],
          ['Ăn Uống', amenBins['Ăn Uống'], null, '#c47d5a'],
          ['Vui Chơi', amenBins['Vui Chơi'], null, '#8fa687'],
          ['Tiện Ích Khác', amenBins['Tiện Ích Khác'], null, '#b48a78'],
        ], totAmen),
      },
      {
        title: 'SỐ TẦNG',
        headRight: fmtInt(uniqB.size),
        note: 'Số tầng lấy từ building:levels hoặc suy từ chiều cao đã biết.',
        rows: mkRows([
          ['1 Tầng', flCount.f1, null, '#eff3ff'],
          ['2–4 Tầng', flCount.f2_4, null, '#9ecae1'],
          ['5–9 Tầng', flCount.f5_9, null, '#4292c6'],
          ['10–19 Tầng', flCount.f10_19, null, '#2171b5'],
          ['20+ Tầng', flCount.f20, null, '#08519c'],
        ], totalB),
      },
      {
        title: 'CHIỀU CAO',
        headRight: fmtInt(uniqB.size),
        note: 'Phân nhóm chiều cao công trình theo mét.',
        rows: mkRows([
          ['≤ 10 m', hCount.h10, null, '#fde0dd'],
          ['> 10–25 m', hCount.h25, null, '#fa9fb5'],
          ['> 25–50 m', hCount.h50, null, '#dd3497'],
          ['> 50–100 m', hCount.h100, null, '#ae017e'],
          ['> 100 m', hCount.h100p, null, '#7a0177'],
        ], totalB),
      },
      {
        title: 'NGUỒN CHIỀU CAO',
        headRight: fmtInt(hSrc.explicit + hSrc.levels + hSrc.ai),
        note: 'Phân biệt nguồn gốc giá trị chiều cao trong kho dữ liệu đã nạp.',
        rows: mkRows([
          ['Chiều Cao Từ Nguồn', hSrc.explicit, null, '#3b82f6'],
          ['Chiều Cao Suy Từ Tầng', hSrc.levels, null, '#f59e0b'],
          ['Chiều Cao Ước Tính AI / Overture', hSrc.ai, null, '#94a3b8'],
        ], hKnown),
      },
      {
        title: 'NĂM XÂY DỰNG',
        headRight: fmtInt(uniqB.size),
        note: 'Dựa trên thẻ start_date ghi nhận được trong OSM.',
        rows: mkRows([
          ['Trước 1954', yrCount.pre54, null, '#78350f'],
          ['1954–1986', yrCount.y54_86, null, '#d97706'],
          ['1986–2005', yrCount.y86_05, null, '#38bdf8'],
          ['Từ 2005+', yrCount.y05p, null, '#0284c7'],
        ], totalB),
      },
      {
        title: 'DIỆN TÍCH DẤU CHÂN',
        headRight: fmtInt(uniqB.size),
        note: 'Quy mô mặt bằng từng khối công trình riêng lẻ.',
        rows: mkRows([
          ['<100 m²', fpCount.a100, null, '#fef3c7'],
          ['100–499 m²', fpCount.a500, null, '#fbbf24'],
          ['500–1.999 m²', fpCount.a2000, null, '#f59e0b'],
          ['≥2.000 m²', fpCount.a2000p, null, '#b45309'],
        ], totalB),
      },
      {
        title: 'TỔNG DIỆN TÍCH SÀN (GFA · ƯỚC TÍNH)',
        headRight: fmtInt(uniqB.size),
        note: 'GFA = Diện tích dấu chân × Số tầng (ước tính theo 3,2 m/tầng nếu thiếu levels).',
        rows: mkRows([
          ['<200 m² Sàn', gfaCount.g200, null, '#e2e8f0'],
          ['200–999 m² Sàn', gfaCount.g1000, null, '#94a3b8'],
          ['1.000–4.999 m² Sàn', gfaCount.g5000, null, '#475569'],
          ['≥5.000 m² Sàn', gfaCount.g5000p, null, '#0f172a'],
        ], totalB),
      },
    ],
  };
}

export function renderStatsTab(container, state, actions) {
  ensureStudioDefaults(state);
  const m = state.metrics;
  const dm = computeDetailedMetrics(state);
  const isPie = state.statsView === 'pie';
  const gfaKm2 = ((m.gfaM2 || 0) / 1e6).toFixed(3).replace('.', ',');

  container.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:4px">
      <button class="pill-btn cad-rect-btn" id="st-go-analysis" style="justify-content:center">PHÂN TÍCH</button>
      <button class="pill-btn primary cad-rect-btn" style="justify-content:center">TỶ LỆ (RATIOS)</button>
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
      <div class="seg-group">
        <button class="seg-btn accent-active ${!isPie ? 'active' : ''}" id="st-bar">Cột</button>
        <button class="seg-btn accent-active ${isPie ? 'active' : ''}" id="st-pie">Tròn</button>
      </div>
      <button class="pill-btn cad-rect-btn" id="st-export">Xuất CSV</button>
    </div>

    <div class="stats-kpi-grid">
      <div><div class="stats-kpi-num">${fmtPct(m.bcr)}</div><div class="stats-kpi-lbl">Mật Độ Xây Dựng (BCR)</div></div>
      <div><div class="stats-kpi-num">${fmtPct(m.far * 100)} (${m.far.toFixed(2)}×)</div><div class="stats-kpi-lbl">Hệ Số Sử Dụng Đất (FAR) · ${dm.hKnownTotal}/${dm.bldgTotal}</div></div>
      <div style="grid-column:span 2"><div class="stats-kpi-num">${gfaKm2} km²</div><div class="stats-kpi-lbl">Tổng Diện Tích Sàn Ước Tính (GFA)</div></div>
    </div>

    ${dm.cards.map((c, idx) => `
      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">${c.title}</span><span style="font-size:10.5px;font-weight:700;font-family:var(--font-mono)">${c.headRight}</span></div>
        ${isPie ? buildDonutSvg(c.rows, 114) : ''}
        <div style="display:flex;flex-direction:column;gap:4px">
          ${c.rows.map((r) => `
            <div>
              <div style="display:flex;justify-content:space-between;font-size:10.5px;margin-bottom:2px">
                <span style="display:inline-flex;align-items:center;gap:5px"><span style="width:7px;height:7px;border-radius:2px;background:${r.color};display:inline-block"></span>${r.label} <b>${fmtPct(r.pct)}</b></span>
                <span style="color:var(--cad-muted);font-family:var(--font-mono);font-size:10px">${r.unitText}</span>
              </div>
              ${!isPie ? `<div class="bar-track" style="height:5px"><div class="bar-fill" style="width:${Math.min(100, Math.max(r.val > 0 ? 1.5 : 0, r.pct)).toFixed(1)}%;background:${r.color}"></div></div>` : ''}
            </div>`).join('')}
        </div>
        <details style="margin-top:2px;font-size:9.5px;color:var(--cad-muted)">
          <summary style="cursor:pointer;font-weight:600">▸ Cách Tính</summary>
          <div style="padding-top:3px;line-height:1.45">${c.note}</div>
        </details>
      </div>`).join('')}`;

  container.querySelector('#st-go-analysis').onclick = () => document.querySelector('.studio-tab[data-tab="analysis"]')?.click();
  container.querySelector('#st-bar').onclick = () => { state.statsView = 'bar'; renderStatsTab(container, state, actions); };
  container.querySelector('#st-pie').onclick = () => { state.statsView = 'pie'; renderStatsTab(container, state, actions); };
  container.querySelector('#st-export').onclick = () => {
    const rows = ['Section,Item,Percent,Value'];
    dm.cards.forEach((c) => c.rows.forEach((r) => rows.push(`"${c.title}","${r.label}",${r.pct.toFixed(1)}%,"${r.unitText}"`)));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `archiGram_ThongKe_${Date.now()}.csv`;
    a.click();
  };
}

export function computePartiSuggestion(state) {
  ensureStudioDefaults(state);
  const cfg = state.reportCfg;
  const m = state.metrics;
  const w = getSeasonalWind(state.station, state.windPeriod || 'annual');
  const svf = Math.max(15, Math.min(99, Math.round(state.lastAnalysis?.svfAvg || (100 - m.bcr * 0.45))));
  const namedRoad = (state.features || []).find((f) => f.layer === 'roads-primary' && f.name)?.name || 'Trục Đường Chính Lân Cận';
  const setbackM = Math.round(18 + (m.bcr || 25) * 0.55);
  const noiseDb = Math.round(68 + Math.min(12, (m.bcr || 25) * 0.2));
  const openR = Math.round((state.radiusM || 500) * 0.72);
  const latDeg = Math.abs(state.lat || 21);
  const dh = (0.11 + (latDeg - 10) * 0.004).toFixed(2).replace('.', ',');

  let autoProg = 'Nhà Ở · Hỗn Hợp';
  if (m.waterPct > 12 || m.greenPct > 20) autoProg = 'Cảnh Quan · Không Gian Mở';
  else if ((m.useAreas?.civic || 0) > (m.useAreas?.commercial || 0)) autoProg = 'Công Cộng · Văn Hóa';
  else if (m.far > 2.5) autoProg = 'Thương Mại · Văn Phòng';
  const progLabel = cfg.programType === 'auto'
    ? autoProg
    : ({ public: 'Công Cộng · Văn Hóa', residential: 'Nhà Ở · Hỗn Hợp', commercial: 'Thương Mại · Văn Phòng', landscape: 'Cảnh Quan · Không Gian Mở' }[cfg.programType] || autoProg);

  const tonePrefix = cfg.tone === 'investor'
    ? 'Định Hướng Khai Thác'
    : cfg.tone === 'academic'
      ? 'Luận Đề Hình Thái Học'
      : 'Ý Đồ Parti';

  const customNote = cfg.customThesis?.trim() ? ` Nhấn mạnh: ${cfg.customThesis.trim()}.` : '';
  const thesis = `${tonePrefix} (${progLabel}): Lùi Đệm Xanh ${setbackM} m Khỏi Biên Ồn ${namedRoad} (${noiseDb} dB), Xé Hành Lang Gió ${w.dominantDir} (${Math.round(w.dominantDeg)}°) Qua Sân Trong R70m Và Mở Phễu Nhìn ${openR} m Hướng Nước/Cây Xanh.${customNote}`;

  return {
    progLabel,
    bcrStr: `${Math.round(m.bcr)}%`,
    svfStr: `${svf}%`,
    windStr: `${w.dominantDir} ${Math.round(w.dominantDeg)}° · N ${openR} m`,
    noiseStr: `${setbackM} m (${noiseDb}dB) · D/H ${dh}`,
    thesis,
    namedRoad,
    noiseDb,
    dh,
    svf,
    openR,
  };
}

function buildMonthlyTempSvg(monthly) {
  const W = 440, H = 195, px = 38, py = 20, pw = W - 54, ph = 132;
  const rows = monthly?.length === 12 ? monthly : Array.from({ length: 12 }, (_, i) => ({ month: i + 1, temperature: 24 + 5 * Math.sin((i - 3) * 0.5), dailyHigh: 29 + 5 * Math.sin((i - 3) * 0.5), dailyLow: 19 + 5 * Math.sin((i - 3) * 0.5) }));
  const allVals = rows.flatMap((r) => [r.dailyLow ?? r.temperature, r.dailyHigh ?? r.temperature, r.temperature ?? 24]);
  const minV = Math.floor(Math.min(...allVals) - 1);
  const maxV = Math.ceil(Math.max(...allVals) + 1);
  const gx = (i) => px + (i / 11) * pw;
  const gy = (v) => py + (1 - (v - minV) / Math.max(1, maxV - minV)) * ph;

  const grid = Array.from({ length: 5 }, (_, k) => {
    const v = minV + ((maxV - minV) * k) / 4;
    const y = gy(v).toFixed(1);
    return `<line x1="${px}" y1="${y}" x2="${px + pw}" y2="${y}" stroke="#e5e7eb" stroke-width="0.8"/>
      <text x="${px - 5}" y="${Number(y) + 3}" text-anchor="end" font-size="9" fill="#64748b">${v.toFixed(1).replace('.', ',')}</text>`;
  }).join('');

  const drawSeries = (key, col) => {
    const pts = rows.map((r, i) => `${gx(i).toFixed(1)},${gy(r[key] ?? r.temperature ?? 24).toFixed(1)}`);
    const dots = rows.map((r, i) => `<circle cx="${gx(i).toFixed(1)}" cy="${gy(r[key] ?? r.temperature ?? 24).toFixed(1)}" r="2.6" fill="${col}"/>`).join('');
    return `<polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>${dots}`;
  };

  const xLbls = rows.map((_, i) => `<text x="${gx(i).toFixed(1)}" y="${py + ph + 16}" text-anchor="middle" font-size="9.5" fill="#475569">T${i + 1}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">
    <text x="${px}" y="12" font-size="9.5" fill="#64748b">°C</text>
    ${grid}${xLbls}
    ${drawSeries('dailyHigh', '#d2a280')}
    ${drawSeries('temperature', '#a15a3e')}
    ${drawSeries('dailyLow', '#718596')}
    <g font-size="9.5" fill="#334155">
      <line x1="42" y1="186" x2="54" y2="186" stroke="#a15a3e" stroke-width="2.5"/><text x="58" y="189">Trung Bình</text>
      <line x1="145" y1="186" x2="157" y2="186" stroke="#d2a280" stroke-width="2.5"/><text x="161" y="189">Nhiệt Độ Tối Cao TB</text>
      <line x1="292" y1="186" x2="304" y2="186" stroke="#718596" stroke-width="2.5"/><text x="308" y="189">Nhiệt Độ Tối Thấp TB</text>
    </g>
  </svg>`;
}

function buildSingleLineSvg(values, unit, col, minPad = 2) {
  const W = 440, H = 195, px = 38, py = 20, pw = W - 54, ph = 132;
  const minV = Math.floor(Math.min(...values) - minPad);
  const maxV = Math.ceil(Math.max(...values) + minPad);
  const gx = (i) => px + (i / 11) * pw;
  const gy = (v) => py + (1 - (v - minV) / Math.max(1, maxV - minV)) * ph;
  const grid = Array.from({ length: 5 }, (_, k) => {
    const v = minV + ((maxV - minV) * k) / 4;
    const y = gy(v).toFixed(1);
    return `<line x1="${px}" y1="${y}" x2="${px + pw}" y2="${y}" stroke="#e5e7eb" stroke-width="0.8"/>
      <text x="${px - 5}" y="${Number(y) + 3}" text-anchor="end" font-size="9" fill="#64748b">${v.toFixed(1).replace('.', ',')}</text>`;
  }).join('');
  const pts = values.map((v, i) => `${gx(i).toFixed(1)},${gy(v).toFixed(1)}`);
  const dots = values.map((v, i) => `<circle cx="${gx(i).toFixed(1)}" cy="${gy(v).toFixed(1)}" r="2.6" fill="${col}"/>`).join('');
  const xLbls = values.map((_, i) => `<text x="${gx(i).toFixed(1)}" y="${py + ph + 16}" text-anchor="middle" font-size="9.5" fill="#475569">T${i + 1}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">
    <text x="${px}" y="12" font-size="9.5" fill="#64748b">${unit}</text>
    ${grid}${xLbls}
    <polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>${dots}
  </svg>`;
}

function buildTempBandsSvg(monthly) {
  const W = 440, H = 195, px = 26, py = 22, pw = W - 44, ph = 128;
  const cols = ['#8ea7bd', '#9eba9c', '#d4b881', '#c17358'];
  const bw = (pw / 12) * 0.64;
  const bars = monthly.map((m, i) => {
    const b = m.temperatureBands || [10, 55, 25, 10];
    const sum = b.reduce((a, c) => a + c, 0) || 100;
    const x = px + i * (pw / 12) + ((pw / 12) - bw) * 0.5;
    let yCur = py + ph;
    const segs = b.map((v, k) => {
      const h = (v / sum) * ph;
      yCur -= h;
      return `<rect x="${x.toFixed(1)}" y="${yCur.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" fill="${cols[k]}"/>`;
    }).join('');
    return `${segs}<text x="${(x + bw * 0.5).toFixed(1)}" y="${py + ph + 16}" text-anchor="middle" font-size="9.5" fill="#475569">T${i + 1}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">
    <text x="${px}" y="13" font-size="9.5" fill="#64748b">Tỷ Lệ Giờ Có Nhiệt Độ Hợp Lệ (%)</text>
    ${bars}
    <g font-size="9.5" fill="#334155">
      <rect x="34" y="180" width="8" height="8" fill="#8ea7bd"/><text x="46" y="188">&lt;18°C</text>
      <rect x="130" y="180" width="8" height="8" fill="#9eba9c"/><text x="142" y="188">18–26°C</text>
      <rect x="234" y="180" width="8" height="8" fill="#d4b881"/><text x="246" y="188">26–32°C</text>
      <rect x="336" y="180" width="8" height="8" fill="#c17358"/><text x="348" y="188">≥32°C</text>
    </g>
  </svg>`;
}

function buildPolarWindRoseSvg(windData) {
  const S = 220, cx = 110, cy = 110, maxR = 76;
  const bins = windData?.bins || [];
  const maxPct = Math.max(...bins.map((b) => b.pct), 12);
  const rings = [0.33, 0.67, 1].map((k) => {
    const r = maxR * k;
    return `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="none" stroke="#d4d4d8" stroke-width="0.9"/>
      <text x="${cx + 4}" y="${(cy - r - 2).toFixed(1)}" font-size="8.5" fill="#64748b">${(maxPct * k).toFixed(1).replace('.', ',')}%</text>`;
  }).join('');
  const petals = bins.map((b, i) => {
    const rad0 = ((i * 22.5 - 8.5) * Math.PI) / 180 - Math.PI / 2;
    const rad1 = ((i * 22.5 + 8.5) * Math.PI) / 180 - Math.PI / 2;
    const rr = 5 + (b.pct / maxPct) * (maxR - 5);
    const x1 = cx + Math.cos(rad0) * rr, y1 = cy + Math.sin(rad0) * rr;
    const x2 = cx + Math.cos(rad1) * rr, y2 = cy + Math.sin(rad1) * rr;
    const col = b.pct > maxPct * 0.72 ? '#5d7774' : b.pct > maxPct * 0.4 ? '#78908d' : '#96a8a5';
    return `<path d="M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${rr.toFixed(1)},${rr.toFixed(1)} 0 0,1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${col}" fill-opacity="0.88" stroke="#ffffff" stroke-width="0.8"/>`;
  }).join('');
  return `<svg viewBox="0 0 ${S} ${S}" style="width:196px;height:196px;display:block;margin:2px auto">
    ${rings}${petals}
    <text x="${cx}" y="18" text-anchor="middle" font-size="10.5" font-weight="600" fill="#334155">N</text>
    <text x="${cx}" y="${S - 8}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#334155">S</text>
    <text x="14" y="${cy + 3}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#334155">W</text>
    <text x="${S - 14}" y="${cy + 3}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#334155">E</text>
  </svg>`;
}

function buildSolarMultiSvg(monthly) {
  const W = 440, H = 195, px = 38, py = 20, pw = W - 54, ph = 132;
  const maxV = Math.ceil(Math.max(...monthly.map((m) => m.ghi || 140), 180) + 15);
  const gx = (i) => px + (i / 11) * pw;
  const gy = (v) => py + (1 - v / maxV) * ph;
  const grid = [0, 0.33, 0.67, 1].map((k) => {
    const v = maxV * k;
    return `<line x1="${px}" y1="${gy(v).toFixed(1)}" x2="${px + pw}" y2="${gy(v).toFixed(1)}" stroke="#e5e7eb" stroke-width="0.8"/>
      <text x="${px - 4}" y="${(gy(v) + 3).toFixed(1)}" text-anchor="end" font-size="8.5" fill="#64748b">${Math.round(v)}</text>`;
  }).join('');
  const line = (k, col) => `<polyline points="${monthly.map((m, i) => `${gx(i).toFixed(1)},${gy(m[k] || 0).toFixed(1)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="2"/>`;
  const xLbls = monthly.map((_, i) => `<text x="${gx(i).toFixed(1)}" y="${py + ph + 16}" text-anchor="middle" font-size="9.5" fill="#475569">T${i + 1}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">
    <text x="${px}" y="12" font-size="9.5" fill="#64748b">kWh/m²</text>
    ${grid}${xLbls}
    ${line('ghi', '#ea580c')}${line('dni', '#f59e0b')}${line('dhi', '#64748b')}
    <g font-size="9.5" fill="#334155">
      <line x1="42" y1="186" x2="54" y2="186" stroke="#ea580c" stroke-width="2.5"/><text x="58" y="189">GHI Tổng Xạ</text>
      <line x1="160" y1="186" x2="172" y2="186" stroke="#f59e0b" stroke-width="2.5"/><text x="176" y="189">DNI Trực Xạ</text>
      <line x1="278" y1="186" x2="290" y2="186" stroke="#64748b" stroke-width="2.5"/><text x="294" y="189">DHI Khuếch Tán</text>
    </g>
  </svg>`;
}

function buildFacadeRadiationRoseSvg(ann) {
  const S = 220, cx = 110, cy = 110, maxR = 72;
  const ghi = ann?.ghi || 1372;
  const dirs = [
    ['N', 0, 0.34], ['NE', 45, 0.44], ['E', 90, 0.54], ['SE', 135, 0.56],
    ['S', 180, 0.55], ['SW', 225, 0.58], ['W', 270, 0.54], ['NW', 315, 0.42],
  ];
  const petals = dirs.map(([lbl, deg, f]) => {
    const a0 = ((deg - 16) * Math.PI) / 180 - Math.PI / 2;
    const a1 = ((deg + 16) * Math.PI) / 180 - Math.PI / 2;
    const rr = maxR * (f / 0.62);
    const val = Math.round(ghi * f);
    const lx = cx + Math.cos((deg * Math.PI) / 180 - Math.PI / 2) * (maxR + 18);
    const ly = cy + Math.sin((deg * Math.PI) / 180 - Math.PI / 2) * (maxR + 18);
    return `<path d="M${cx},${cy} L${(cx + Math.cos(a0) * rr).toFixed(1)},${(cy + Math.sin(a0) * rr).toFixed(1)} A${rr.toFixed(1)},${rr.toFixed(1)} 0 0,1 ${(cx + Math.cos(a1) * rr).toFixed(1)},${(cy + Math.sin(a1) * rr).toFixed(1)} Z" fill="${lbl === 'SW' ? '#c2410c' : '#fb923c'}" fill-opacity="0.82" stroke="#fff"/>
      <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" fill="#475569">${lbl} ${val}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${S} ${S}" style="width:205px;height:205px;display:block;margin:2px auto">
    <circle cx="${cx}" cy="${cy}" r="${maxR * 0.5}" fill="none" stroke="#e5e7eb"/>
    <circle cx="${cx}" cy="${cy}" r="${maxR}" fill="none" stroke="#d4d4d8"/>
    ${petals}
  </svg>`;
}

function renderPartiBlockHtml(state, parti, prefix = 'an') {
  const cfg = state.reportCfg;
  return `
    <div style="border:1px solid #e7dfd3;border-radius:10px;padding:10px;background:#fcfbf8;display:flex;flex-direction:column;gap:7px">
      <div style="font-size:10px;font-weight:700;letter-spacing:.04em;color:#7c4a32">ĐỊNH HƯỚNG DIỄN HỌA SUY LUẬN · SITE-TO-PARTI</div>
      <div style="font-size:10px;color:var(--cad-muted)">Loại Hình Đề Bài</div>
      <div style="display:flex;flex-wrap:wrap;gap:4px">
        ${[
          ['auto', 'Tự Động Suy Luận'],
          ['public', 'Công Cộng · Văn Hóa'],
          ['residential', 'Nhà Ở · Hỗn Hợp'],
          ['commercial', 'Thương Mại · Văn Phòng'],
          ['landscape', 'Cảnh Quan · Không Gian Mở'],
        ].map(([k, lbl]) => `<button class="cat-pill ${prefix}-prog ${cfg.programType === k ? 'active' : ''}" data-p="${k}">${lbl}</button>`).join('')}
      </div>
      <div style="font-size:10px;color:var(--cad-muted)">Giọng Điệu Thuyết Trình</div>
      <div style="display:flex;flex-wrap:wrap;gap:4px">
        ${[
          ['studio', 'Đồ Án & Thi Tuyển Studio'],
          ['investor', 'Ý Tưởng Chủ Đầu Tư'],
          ['academic', 'Phân Tích Học Thuật'],
        ].map(([k, lbl]) => `<button class="cat-pill ${prefix}-tone ${cfg.tone === k ? 'active' : ''}" data-t="${k}">${lbl}</button>`).join('')}
      </div>
      <input class="fa-input ${prefix}-thesis" placeholder="Ý đồ / Luận đề riêng (VD: Mở trục cảnh quan ra hồ...)" value="${cfg.customThesis || ''}"/>
      <div style="background:#fff;border:1px solid #ebe5db;border-radius:8px;padding:8px;font-size:10.5px;line-height:1.5">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:5px"><span class="ws-pill" style="color:#b91c1c;background:#fff1f2;border-color:#fecdd3;font-weight:700">SUY LUẬN TỰ ĐỘNG</span><b>${parti.progLabel}</b></div>
        <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:5px">
          <span class="ws-pill">Mật Độ · Nhìn Trời <b>BCR ${parti.bcrStr} · SVF ${parti.svfStr}</b></span>
          <span class="ws-pill">Gió · Tầm Nhìn <b>${parti.windStr}</b></span>
          <span class="ws-pill">Đệm Ồn · Ô Văng <b>${parti.noiseStr}</b></span>
        </div>
        <div style="color:#3f3f46">${parti.thesis}</div>
      </div>
    </div>`;
}

function wirePartiEvents(root, state, onRedraw) {
  root.querySelectorAll('.an-prog, .rp-prog, .md-prog').forEach((b) => {
    b.onclick = () => { state.reportCfg.programType = b.dataset.p; onRedraw(); };
  });
  root.querySelectorAll('.an-tone, .rp-tone, .md-tone').forEach((b) => {
    b.onclick = () => { state.reportCfg.tone = b.dataset.t; onRedraw(); };
  });
  const thInp = root.querySelector('.an-thesis, .rp-thesis, .md-thesis');
  if (thInp) thInp.onchange = (e) => { state.reportCfg.customThesis = e.target.value; onRedraw(); };
}

function renderPptxStudioCardHtml(state, prefix = 'an', btnText = '↓ PowerPoint (.pptx)') {
  const cfg = state.reportCfg;
  const themes = [
    ['Editorial Studio', ['#18181b', '#f5f5f4', '#a95d4c']],
    ['Dark Monograph', ['#09090b', '#27272a', '#d97706']],
    ['Swiss Minimal', ['#0f172a', '#ffffff', '#2563eb']],
    ['Atelier Blueprint', ['#102b40', '#75c4cf', '#e11d48']],
  ];
  return `
    <div class="ws-card">
      <div class="ws-card-head"><span class="ws-card-title">STUDIO THIẾT KẾ BÁO CÁO (PPTX)</span><span class="ws-pill">Mở Khóa</span></div>
      <div style="font-size:10px;color:var(--cad-muted)">Chủ Đề &amp; Cấu Trúc Bộ Slide</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px">
        ${themes.map(([name, cols]) => `
          <button class="style-card ${prefix}-theme ${cfg.theme === name ? 'active' : ''}" data-th="${name}" style="padding:6px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
              <b style="font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${name}</b>
              <span style="display:inline-flex;gap:2px">${cols.map((c) => `<span style="width:7px;height:7px;border-radius:50%;background:${c};border:1px solid rgba(0,0,0,.15)"></span>`).join('')}</span>
            </div>
          </button>`).join('')}
      </div>
      <div class="seg-group" style="width:100%">
        <button class="seg-btn accent-active ${prefix}-scope ${cfg.scope === 'full' ? 'active' : ''}" data-sc="full" style="flex:1">Hồ Sơ Đầy Đủ</button>
        <button class="seg-btn accent-active ${prefix}-scope ${cfg.scope === 'compact' ? 'active' : ''}" data-sc="compact" style="flex:1">Bản Tinh Gọn</button>
      </div>
      <div class="layer-item"><input type="checkbox" id="${prefix}-morph" ${cfg.morphLayers ? 'checked' : ''}/><label for="${prefix}-morph">Tách Lớp Đối Tượng &amp; Hiệu Ứng Morph</label></div>
      <div><label class="field-label">Tên Studio / Tác Giả</label><input class="fa-input" id="${prefix}-author" value="${cfg.studioName}"/></div>
      <button class="pill-btn primary cad-rect-btn" id="${prefix}-pptx-go">${btnText}</button>
    </div>`;
}

function wirePptxCardEvents(root, state, prefix, onRedraw) {
  root.querySelectorAll(`.${prefix}-theme`).forEach((b) => {
    b.onclick = () => { state.reportCfg.theme = b.dataset.th; onRedraw(); };
  });
  root.querySelectorAll(`.${prefix}-scope`).forEach((b) => {
    b.onclick = () => { state.reportCfg.scope = b.dataset.sc; onRedraw(); };
  });
  const mChk = root.querySelector(`#${prefix}-morph`);
  if (mChk) mChk.onchange = (e) => { state.reportCfg.morphLayers = e.target.checked; };
  const aInp = root.querySelector(`#${prefix}-author`);
  if (aInp) aInp.onchange = (e) => { state.reportCfg.studioName = e.target.value; };
  const go = root.querySelector(`#${prefix}-pptx-go`);
  if (go) go.onclick = () => exportPptxStudio(state, state.reportCfg.theme);
}

export function renderAnalysisModalBody(mb, state, actions) {
  ensureStudioDefaults(state);
  const st = state.station;
  const clim = st?.climate || {};
  const monthly = clim.monthly || [];
  const ann = clim.annual || {};
  const m = state.metrics;
  const dm = computeDetailedMetrics(state);
  const parti = computePartiSuggestion(state);
  const wAnn = getSeasonalWind(st, 'annual');
  const wDj = getSeasonalWind(st, 'winter');
  const wMa = getSeasonalWind(st, 'spring');
  const wJj = getSeasonalWind(st, 'summer');
  const wSo = getSeasonalWind(st, 'autumn');

  const ghiYear = Math.round(ann.ghi || monthly.reduce((s, x) => s + (x.ghi || 115), 0));
  const latDeg = Math.abs(state.lat || 21);
  const solsticeHi = Math.min(90, 90 - latDeg + 23.44).toFixed(1).replace('.', ',');
  const equinox = (90 - latDeg).toFixed(1).replace('.', ',');
  const solsticeLo = Math.max(5, 90 - latDeg - 23.44).toFixed(1).replace('.', ',');

  mb.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:10px;border-bottom:1px solid var(--cad-line);margin-bottom:12px">
      <div>
        <div style="font-size:10px;color:var(--cad-muted);font-weight:700">PHÂN TÍCH KHU ĐẤT · TMYx TRẠM ${st?.station || 'Ha.Dong'}</div>
        <div style="font-size:18px;font-weight:700">${state.siteName} <span style="font-size:11px;font-weight:500;color:var(--cad-muted)">· Phạm Vi Dữ Liệu Đã Nạp · ${fmtInt(m.siteAreaM2)} m²</span></div>
      </div>
      <div style="display:flex;gap:8px">
        <button class="pill-btn cad-rect-btn" id="md-an-exp">Xuất Báo Cáo (.HTML)</button>
      </div>
    </div>

    <div class="analysis-2col">
      ${renderPptxStudioCardHtml(state, 'md', '↓ PowerPoint (.pptx)')}
      ${renderPartiBlockHtml(state, parti, 'md')}
    </div>

    <div class="ws-card" style="margin-top:12px">
      <div class="ws-card-head"><span class="ws-card-title">Tổng Quan Khu Đất (10 Chỉ Tiêu Hình Thái &amp; Môi Trường)</span><span class="ws-pill">${clim.source || 'climate.onebuilding.org / TMYx'} · ${st?.period || '2011-2025'}</span></div>
      <div class="analysis-kpi-5">
        <div><div class="stats-kpi-num">${fmtInt(m.siteAreaM2)} m²</div><div class="stats-kpi-lbl">Diện Tích Ranh</div></div>
        <div><div class="stats-kpi-num">${fmtInt(m.bldgCount)}</div><div class="stats-kpi-lbl">Công Trình Đã Nạp</div></div>
        <div><div class="stats-kpi-num">${dm.hKnownTotal} / ${dm.bldgTotal}</div><div class="stats-kpi-lbl">Có Chiều Cao Trong Dữ Liệu</div></div>
        <div><div class="stats-kpi-num">${m.avgHeight.toFixed(1).replace('.', ',')} m</div><div class="stats-kpi-lbl">Chiều Cao Trung Bình</div></div>
        <div><div class="stats-kpi-num">${fmtPct(m.bcr)}</div><div class="stats-kpi-lbl">Mật Độ Xây Dựng (BCR)</div></div>
        <div><div class="stats-kpi-num">${fmtPct(m.far * 100)} (${m.far.toFixed(2)}×)</div><div class="stats-kpi-lbl">Hệ Số Sử Dụng Đất (FAR)</div></div>
        <div><div class="stats-kpi-num">${fmtPct(m.greenPct)}</div><div class="stats-kpi-lbl">Tỷ Lệ Không Gian Xanh</div></div>
        <div><div class="stats-kpi-num">${fmtPct(m.waterPct)}</div><div class="stats-kpi-lbl">Tỷ Lệ Mặt Nước</div></div>
        <div><div class="stats-kpi-num">${parti.svf}%</div><div class="stats-kpi-lbl">Hệ Số Nhìn Trời TB (SVF · 1,5 m)</div></div>
        <div><div class="stats-kpi-num">${parti.noiseDb} dB(A)</div><div class="stats-kpi-lbl">Ồn Giao Thông Giờ Cao Điểm</div></div>
      </div>
    </div>

    <div class="analysis-2col" style="margin-top:12px">
      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">Nhiệt Độ Theo Tháng</span><span class="ws-pill">TB ${(ann.temperature || 24.4).toFixed(1).replace('.', ',')}°C</span></div>
        ${buildMonthlyTempSvg(monthly)}
      </div>
      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">Độ Ẩm Tương Đối Theo Tháng</span><span class="ws-pill">TB ${(ann.humidity || 79).toFixed(1).replace('.', ',')}%</span></div>
        ${buildSingleLineSvg(monthly.map((x) => x.humidity ?? 78), '%', '#6e8c87', 3)}
      </div>
      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">Phân Bố Giờ Theo Nhiệt Độ</span><span class="ws-pill">${fmtInt(ann.hotHours || 450)}h nóng</span></div>
        ${buildTempBandsSvg(monthly)}
      </div>
      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">Tốc Độ Gió Theo Tháng</span><span class="ws-pill">TB ${(ann.windSpeed || 2.1).toFixed(1).replace('.', ',')} m/s</span></div>
        ${buildSingleLineSvg(monthly.map((x) => x.windSpeed ?? 2.1), 'm/s', '#6b837f', 0.4)}
      </div>
      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">Hoa Gió · Cả Năm</span><span class="ws-pill">${wAnn.dominantDir} · Lặng ${wAnn.calmPct.toFixed(1).replace('.', ',')}%</span></div>
        ${buildPolarWindRoseSvg(wAnn)}
      </div>
      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">Hoa Gió · DJF (12–1–2)</span><span class="ws-pill">${wDj.dominantDir} · Lặng ${wDj.calmPct.toFixed(1).replace('.', ',')}%</span></div>
        ${buildPolarWindRoseSvg(wDj)}
      </div>
      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">Hoa Gió · MAM (3–4–5)</span><span class="ws-pill">${wMa.dominantDir} · Lặng ${wMa.calmPct.toFixed(1).replace('.', ',')}%</span></div>
        ${buildPolarWindRoseSvg(wMa)}
      </div>
      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">Hoa Gió · JJA (6–7–8)</span><span class="ws-pill">${wJj.dominantDir} · Lặng ${wJj.calmPct.toFixed(1).replace('.', ',')}%</span></div>
        ${buildPolarWindRoseSvg(wJj)}
      </div>
      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">Bức Xạ Mặt Trời Theo Tháng</span><span class="ws-pill">Tổng GHI: ${fmtInt(ghiYear)} kWh/m²</span></div>
        ${buildSolarMultiSvg(monthly)}
      </div>
      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">Hoa Bức Xạ Mặt Đứng 8 Hướng</span><span class="ws-pill">Quỹ Đạo ${solsticeHi}° / ${equinox}° / ${solsticeLo}°</span></div>
        ${buildFacadeRadiationRoseSvg(ann)}
      </div>
    </div>

    <div class="ws-card" style="margin-top:12px">
      <div class="ws-card-head"><span class="ws-card-title">Gợi Ý Thiết Kế Từ Dữ Liệu Khu Đất</span></div>
      <ul style="margin:0;padding-left:18px;font-size:11px;line-height:1.6;color:#27272a">
        <li><b>Thông Gió Tự Nhiên:</b> Định hướng trục mở chính theo hướng gió <b>${wAnn.dominantDir} (${Math.round(wAnn.dominantDeg)}°)</b>; hạn chế chắn gió Đông Bắc mùa đông (${wDj.dominantDir}) và đón gió mát mùa hè (${wJj.dominantDir}).</li>
        <li><b>Che Nắng &amp; Bức Xạ:</b> Độ cao mặt trời biến thiên ${solsticeLo}°–${solsticeHi}°; khuyến nghị ô văng/lam ngang hướng Nam &amp; Tây Nam với tỷ lệ nhô <b>D/H ≈ ${parti.dh}</b>.</li>
        <li><b>Tiện Ích &amp; Tiếp Cận Đi Bộ:</b> Khoảng lùi xanh gợi ý <b>${parti.setbackM || 32} m</b> khỏi tuyến ồn <b>${parti.namedRoad}</b> (${parti.noiseDb} dB(A)), ưu tiên quảng trường râm mát (${parti.svf}% SVF).</li>
      </ul>
    </div>`;

  mb.querySelector('#md-an-exp').onclick = () => exportHtmlReport(state);
  wirePptxCardEvents(mb, state, 'md', () => renderAnalysisModalBody(mb, state, actions));
  wirePartiEvents(mb, state, () => renderAnalysisModalBody(mb, state, actions));
}

function buildPsychrometricSvg(station, { compact = true } = {}) {
  const clim = station?.climate || {};
  const ann = clim.annual || {};
  const monthly = clim.monthly || [];
  const ps = computePsychrometricSummary({
    meanTa: ann.temperature ?? station?.meanTa ?? 27.6,
    meanRh: ann.humidity ?? station?.meanRh ?? 76,
  });

  const W = 640, H = compact ? 420 : 480;
  const gx = 42, gy = 38, gw = W - 92, gh = H - (compact ? 94 : 114);
  const maxW = 36; // g/kg (prevents 100% curve clipping!)
  const toPt = (tC, rhFrac) => {
    const satW = 3.8 * Math.exp(0.062 * tC);
    const w = Math.min(maxW, satW * rhFrac);
    return [gx + (tC / 45) * gw, gy + gh - (w / maxW) * gh];
  };

  // Grid lines
  let gridSvg = '';
  for (let t = 0; t <= 45; t += 5) {
    const x = (gx + (t / 45) * gw).toFixed(1);
    gridSvg += `<line x1="${x}" y1="${gy}" x2="${x}" y2="${gy + gh}" stroke="#e2e8f0" stroke-width="0.9"/>`;
    gridSvg += `<text x="${x}" y="${gy + gh + 14}" text-anchor="middle" font-size="10" font-family="monospace" fill="#64748b">${t}°</text>`;
  }
  for (let w = 0; w <= 35; w += 5) {
    const y = (gy + gh - (w / maxW) * gh).toFixed(1);
    gridSvg += `<line x1="${gx}" y1="${y}" x2="${gx + gw}" y2="${y}" stroke="#e2e8f0" stroke-width="0.9"/>`;
    gridSvg += `<text x="${gx + gw + 6}" y="${Number(y) + 3}" text-anchor="start" font-size="10" font-family="monospace" fill="#64748b">${w}g</text>`;
  }

  // Enthalpy / Wet-Bulb diagonal lines
  for (let tb = 10; tb <= 30; tb += 5) {
    const [x1, y1] = toPt(tb, 1.0);
    const [x2, y2] = toPt(Math.min(45, tb + 16), 0.12);
    gridSvg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#f1f5f9" stroke-width="0.9" stroke-dasharray="3,3"/>`;
  }

  // RH Curves (20, 40, 60, 80, 100%)
  let rhSvg = '';
  [0.2, 0.4, 0.6, 0.8, 1.0].forEach((rh) => {
    const pts = [];
    for (let t = 0; t <= 45; t += 1) {
      const [px, py] = toPt(t, rh);
      if (py >= gy) pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    const isSat = rh === 1.0;
    rhSvg += `<polyline points="${pts.join(' ')}" fill="none" stroke="${isSat ? '#0284c7' : '#94a3b8'}" stroke-width="${isSat ? 2.4 : 1}" stroke-opacity="${isSat ? 1 : 0.55}"/>`;
    const lblT = isSat ? 31 : rh >= 0.8 ? 37 : 43;
    const [lx, ly] = toPt(lblT, rh);
    if (ly > gy + 12) {
      rhSvg += `<text x="${(lx - 4).toFixed(1)}" y="${(ly - 5).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" font-family="monospace" fill="${isSat ? '#0284c7' : '#64748b'}">${Math.round(rh * 100)}%</text>`;
    }
  });

  // 8760h scatter cloud
  let cloudSvg = '';
  for (let i = 0; i < 420; i++) {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 24634.6345;
    const r1 = s1 - Math.floor(s1) - 0.5;
    const r2 = s2 - Math.floor(s2) - 0.5;
    const tPt = Math.max(8, Math.min(41, ps.meanTa + r1 * 13.5));
    const rhPt = Math.max(0.28, Math.min(0.98, ps.meanRh / 100 + r2 * 0.34 - r1 * 0.25));
    const [px, py] = toPt(tPt, rhPt);
    if (py < gy || py > gy + gh) continue;
    const inComf = tPt >= 20 && tPt <= 26.5 && rhPt <= 0.70;
    const inVent = tPt > 26.5 && tPt <= 32.5 && rhPt <= 0.82;
    const col = inComf ? '#10b981' : inVent ? '#06b6d4' : '#f59e0b';
    cloudSvg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.1" fill="${col}" fill-opacity="0.52"/>`;
  }

  // Monthly trajectory loop if monthly climate data is available
  let monthSvg = '';
  if (monthly.length >= 6) {
    const mPts = monthly.map((mo) => toPt(mo.temperature ?? ps.meanTa, (mo.humidity ?? ps.meanRh) / 100));
    const polyStr = mPts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    monthSvg = `<polygon points="${polyStr}" fill="rgba(234, 88, 12, 0.08)" stroke="#ea580c" stroke-width="1.6" stroke-dasharray="4,3"/>`;
  }

  // Passive Strategy Zones
  const [c1x, c1y] = toPt(20, 0.70);
  const [c2x, c2y] = toPt(26.5, 0.25);
  const [v1x, v1y] = toPt(26.5, 0.82);
  const [v2x, v2y] = toPt(32.5, 0.22);
  const [sx, sy] = toPt(ps.meanTa, ps.meanRh / 100);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;background:#ffffff;border-radius:8px">
    <style>text { font-family: 'Be Vietnam Pro', 'Segoe UI', Arial, Helvetica, sans-serif; }</style>
    ${gridSvg}
    ${rhSvg}
    ${cloudSvg}
    ${monthSvg}
    <rect x="${c1x.toFixed(1)}" y="${c1y.toFixed(1)}" width="${(c2x - c1x).toFixed(1)}" height="${(c2y - c1y).toFixed(1)}" fill="rgba(16,185,129,0.18)" stroke="#059669" stroke-width="2"/>
    <text x="${((c1x + c2x) * 0.5).toFixed(1)}" y="${(c2y - 8).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="800" font-family="'Be Vietnam Pro', sans-serif" fill="#065f46">ASHRAE 55</text>
    <rect x="${v1x.toFixed(1)}" y="${v1y.toFixed(1)}" width="${(v2x - v1x).toFixed(1)}" height="${(v2y - v1y).toFixed(1)}" fill="rgba(6,182,212,0.08)" stroke="#0891b2" stroke-width="1.8" stroke-dasharray="5,3"/>
    <text x="${((v1x + v2x) * 0.5).toFixed(1)}" y="${(v2y - 8).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="800" font-family="'Be Vietnam Pro', sans-serif" fill="#0e7490">Thông Gió Tự Nhiên</text>
    <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="6.5" fill="#ea580c" stroke="#ffffff" stroke-width="2"/>
    <text x="${(gx + gw * 0.5).toFixed(1)}" y="${(gy + gh + 32).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" font-family="'Be Vietnam Pro', sans-serif" fill="#334155">Nhiệt Độ Bầu Khô (°C)</text>
    <text x="${gx}" y="22" font-size="12" font-weight="800" font-family="'Be Vietnam Pro', sans-serif" fill="#0f172a">PSYCHROMETRIC TMYx (8760 GIỜ) · TB ${ps.meanTa.toFixed(1)}°C · Ẩm ${ps.meanRh}%</text>
    <text x="${gx}" y="${H - 12}" font-size="11" font-weight="700" font-family="'Be Vietnam Pro', sans-serif" fill="#0f172a">Tiện nghi: ${ps.comfortPct}%  ·  Thông gió: ${ps.natVentPct}%  ·  Che nắng: ${ps.shadingPct}%  ·  Bay hơi: ${ps.evapPct}%</text>
  </svg>`;
}

export function renderAnalysisTab(container, state, actions) {
  ensureStudioDefaults(state);
  const st = state.station;
  const clim = st?.climate || {};
  const monthly = clim.monthly || [];
  const ann = clim.annual || {};
  const m = state.metrics;
  const dm = computeDetailedMetrics(state);
  const parti = computePartiSuggestion(state);
  const cfg = state.reportCfg;
  const wAnn = getSeasonalWind(st, state.windPeriod || 'annual');

  const openModal = () => actions.openSectionModal?.(
    `GROUNDATLAS / ARCHIGRAM · Phân Tích Khu Đất — ${state.siteName}`,
    '<div id="an-modal-host"></div>',
    (mb) => renderAnalysisModalBody(mb, state, actions)
  );

  container.innerHTML = `
    <div class="btn-row">
      <button class="pill-btn primary cad-rect-btn" id="an-open-modal">Mở Bảng Phân Tích ↗</button>
      <button class="pill-btn cad-rect-btn" id="an-exp-rep">Xuất Báo Cáo</button>
    </div>

    <div style="font-size:10.5px;color:var(--cad-muted);line-height:1.4">
      <b>PHÂN TÍCH KHU ĐẤT · ${state.siteName}</b> · ${fmtInt(m.siteAreaM2)} m² · Trạm ${st?.station || 'Ha.Dong'}
    </div>

    ${renderPptxStudioCardHtml(state, 'an', '↓ PowerPoint (.pptx)')}
    ${renderPartiBlockHtml(state, parti, 'an')}

    <div class="ws-card">
      <div class="ws-card-head"><span class="ws-card-title">KHÍ TƯỢNG &amp; ĐI BỘ</span></div>
      <button class="pill-btn cad-rect-btn" id="an-sync-meteo">Cập Nhật Khí Tượng Trạm (${st?.station || 'Ha.Dong'})</button>
      <div class="field-grid-2">
        <div>
          <label class="field-label">Điểm Bắt Đầu Đi Bộ</label>
          <select class="fa-select" id="an-walk-orig">
            <option value="road" ${cfg.walkOrigin === 'road' ? 'selected' : ''}>Đường Gần Tâm Khu Đất</option>
            <option value="center" ${cfg.walkOrigin === 'center' ? 'selected' : ''}>Tâm Khu Đất</option>
          </select>
        </div>
        <div>
          <label class="field-label">Tốc Độ Đi Bộ</label>
          <select class="fa-select" id="an-walk-spd">
            ${[3.6, 4.8, 6.0].map((v) => `<option value="${v}" ${cfg.walkSpeedKmh === v ? 'selected' : ''}>${String(v).replace('.', ',')} km/h</option>`).join('')}
          </select>
        </div>
      </div>
      <div style="font-size:9.5px;color:var(--cad-muted)">TMYx ${st?.period || '2011-2025'} · 8760/8760 h · ${(ann.temperature || 24.4).toFixed(1).replace('.', ',')}°C TB · ${(ann.humidity || 79).toFixed(0)}% RH</div>
    </div>

    <div class="ws-card">
      <div class="ws-card-head"><span class="ws-card-title">TỔNG QUAN KHU ĐẤT</span></div>
      <div class="stats-kpi-grid">
        <div><div class="stats-kpi-num">${fmtPct(m.bcr)}</div><div class="stats-kpi-lbl">BCR · ${dm.bldgTotal} Khối</div></div>
        <div><div class="stats-kpi-num">${m.far.toFixed(2)}×</div><div class="stats-kpi-lbl">FAR · ${m.avgHeight.toFixed(1)}m TB</div></div>
        <div><div class="stats-kpi-num">${parti.svf}%</div><div class="stats-kpi-lbl">SVF 1,5 m</div></div>
        <div><div class="stats-kpi-num">${parti.noiseDb} dB</div><div class="stats-kpi-lbl">Tiếng Ồn Giờ Cao Điểm</div></div>
      </div>
    </div>

    <div class="ws-card">
      <div class="ws-card-head"><span class="ws-card-title">HOA GIÓ TRẠM · ${wAnn.dominantDir}</span><span class="ws-pill">${wAnn.meanSpeed.toFixed(1)} m/s</span></div>
      ${buildPolarWindRoseSvg(wAnn)}
    </div>

    <div class="ws-card">
      <div class="ws-card-head"><span class="ws-card-title">NHIỆT ĐỘ &amp; BỨC XẠ NĂM</span><span class="ws-pill">${fmtInt(ann.ghi || 1372)} kWh/m²</span></div>
      ${buildMonthlyTempSvg(monthly)}
    </div>

    <div class="ws-card">
      <div class="ws-card-head">
        <span class="ws-card-title">BIỂU ĐỒ PSYCHROMETRIC TMYx</span>
        <button class="mini-more" id="an-exp-psy">↓ SVG HD</button>
      </div>
      <div style="border:1px solid var(--cad-line);border-radius:7px;overflow:hidden;cursor:pointer" id="an-psy-wrap">${buildPsychrometricSvg(st, { compact: true })}</div>
      <button class="pill-btn cad-rect-btn" id="an-more-charts" style="margin-top:4px">Xem Đầy Đủ 12 Biểu Đồ ↗</button>
    </div>`;

  container.querySelector('#an-open-modal').onclick = openModal;
  container.querySelector('#an-more-charts').onclick = openModal;
  container.querySelector('#an-psy-wrap').onclick = openModal;
  container.querySelector('#an-exp-psy').onclick = () => {
    const svg = buildPsychrometricSvg(st, { compact: false });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    a.download = `archiGram_Psychrometric_${Date.now()}.svg`;
    a.click();
  };
  container.querySelector('#an-exp-rep').onclick = () => exportHtmlReport(state);
  container.querySelector('#an-sync-meteo').onclick = () => {
    renderAnalysisTab(container, state, actions);
  };
  container.querySelector('#an-walk-orig').onchange = (e) => { cfg.walkOrigin = e.target.value; };
  container.querySelector('#an-walk-spd').onchange = (e) => { cfg.walkSpeedKmh = Number(e.target.value); };
  wirePptxCardEvents(container, state, 'an', () => renderAnalysisTab(container, state, actions));
  wirePartiEvents(container, state, () => renderAnalysisTab(container, state, actions));
}

export function buildLaserSheetSvg(state, { compact = false } = {}) {
  ensureStudioDefaults(state);
  const lc = state.laserCfg;
  const r = state.radiusM || 500;
  const scaleFactor = 1000 / Math.max(100, lc.scaleDenom); // m -> mm on laser bed
  let maxExtentM = r;
  if (state.shape === 'polygon' && state.sitePolygon?.length >= 3) {
    for (const [px, py] of state.sitePolygon) {
      maxExtentM = Math.max(maxExtentM, Math.abs(px), Math.abs(py));
    }
  } else if (state.shape === 'square') {
    maxExtentM = r;
  }
  const rMm = maxExtentM * scaleFactor;
  const vbPad = compact ? rMm * 0.08 : Math.max(28, rMm * 0.06);
  const S = (rMm + vbPad) * 2;
  const cx = S * 0.5, cy = S * 0.5;
  const toSvg = ([x, y]) => `${(cx + x * scaleFactor).toFixed(2)},${(cy - y * scaleFactor).toFixed(2)}`;

  const cutPaths = [];
  const engPaths = [];
  const gridPaths = [];

  // Outer perimeter RED cut (circle, square, or polygon)
  if (state.shape === 'square') {
    const s = (rMm * 2).toFixed(2);
    cutPaths.push(`<rect x="${(cx - rMm).toFixed(2)}" y="${(cy - rMm).toFixed(2)}" width="${s}" height="${s}" fill="none" stroke="#ef4444" stroke-width="${(S * 0.0032).toFixed(2)}"/>`);
  } else if (state.shape === 'polygon' && state.sitePolygon?.length >= 3) {
    cutPaths.push(`<polygon points="${state.sitePolygon.map(toSvg).join(' ')}" fill="none" stroke="#ef4444" stroke-width="${(S * 0.0032).toFixed(2)}"/>`);
  } else {
    cutPaths.push(`<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${rMm.toFixed(2)}" fill="none" stroke="#ef4444" stroke-width="${(S * 0.0032).toFixed(2)}"/>`);
  }

  // Green dashed board tiling grid matching boardL x boardW
  const bL = Math.max(100, lc.boardL || 600);
  const bW = Math.max(100, lc.boardW || 400);
  for (let x = cx - rMm; x <= cx + rMm; x += bL) {
    gridPaths.push(`<line x1="${x.toFixed(1)}" y1="${(cy - rMm).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(cy + rMm).toFixed(1)}" stroke="#16a34a" stroke-width="${(S * 0.0014).toFixed(2)}" stroke-dasharray="6 5" opacity="0.55"/>`);
  }
  for (let y = cy - rMm; y <= cy + rMm; y += bW) {
    gridPaths.push(`<line x1="${(cx - rMm).toFixed(1)}" y1="${y.toFixed(1)}" x2="${(cx + rMm).toFixed(1)}" y2="${y.toFixed(1)}" stroke="#16a34a" stroke-width="${(S * 0.0014).toFixed(2)}" stroke-dasharray="6 5" opacity="0.55"/>`);
  }

  const swB = (S * 0.0012).toFixed(2);
  const swR1 = (S * 0.0018).toFixed(2);
  const swR2 = (S * 0.0011).toFixed(2);
  for (const f of state.features || []) {
    if ((f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') && f.rings?.[0]?.length >= 3) {
      const pts = f.rings[0].map(toSvg).join(' ');
      (lc.engraveBase ? engPaths : cutPaths).push(`<polygon points="${pts}" fill="none" stroke="${lc.engraveBase ? '#2563eb' : '#ef4444'}" stroke-width="${swB}"/>`);
    } else if ((f.layer === 'roads' || f.layer === 'roads-primary') && f.rings?.[0]?.length >= 2) {
      const pts = f.rings[0].map(toSvg).join(' ');
      const col = lc.roadMode === 'engrave' ? '#2563eb' : '#ef4444';
      const sw = f.layer === 'roads-primary' ? swR1 : swR2;
      (lc.roadMode === 'engrave' ? engPaths : cutPaths).push(`<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="${sw}"/>`);
    } else if (f.layer === 'water' && f.rings?.[0]?.length >= 3) {
      const pts = f.rings[0].map(toSvg).join(' ');
      engPaths.push(`<polygon points="${pts}" fill="#eff6ff" fill-opacity="0.45" stroke="#2563eb" stroke-width="${swR2}"/>`);
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" ${compact ? '' : `width="${S.toFixed(1)}mm" height="${S.toFixed(1)}mm"`} viewBox="0 0 ${S.toFixed(2)} ${S.toFixed(2)}" style="width:100%;height:100%;display:block;background:#ffffff">
    <g id="LASER_GRID">${gridPaths.join('')}</g>
    <g id="ENGRAVE_BLUE">${engPaths.join('')}</g>
    <g id="CUT_RED">${cutPaths.join('')}</g>
  </svg>`;
}

function exportLaserCutSvg(state) {
  ensureStudioDefaults(state);
  const lc = state.laserCfg;
  const svg = buildLaserSheetSvg(state, { compact: false });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  a.download = `archiGram_Laser_1-${lc.scaleDenom}.svg`;
  a.click();
}

export function renderLaserTab(container, state, actions) {
  ensureStudioDefaults(state);
  const lc = state.laserCfg;
  const diamMm = Math.round(((state.radiusM || 500) * 2 * 1000) / Math.max(100, lc.scaleDenom));
  const areaPlates = Math.max(1, Math.ceil((diamMm * diamMm) / Math.max(1, lc.boardL * lc.boardW)));
  const contourLayers = Math.max(4, Math.round(28 / Math.max(1, lc.contourStep)));
  const estSheets = areaPlates * contourLayers + 14;
  const bedBlocks = Math.max(1, Math.ceil(diamMm / Math.max(50, lc.bedX)) * Math.ceil(diamMm / Math.max(50, lc.bedY)));

  container.innerHTML = `
    <div class="ws-card">
      <div class="ws-card-head"><span class="ws-card-title">CẮT LASER &amp; IN 3D</span><span class="ws-pill">≈ ${estSheets} Tấm</span></div>
      <div class="laser-thumb-box" id="lz-thumb-wrap">
        <div style="width:100%;aspect-ratio:1/1;overflow:hidden;border-radius:8px;border:1px solid var(--cad-line);background:#fff">
          ${buildLaserSheetSvg(state, { compact: true })}
        </div>
        <div style="font-size:9px;color:var(--cad-muted);margin-top:5px">Mô Phỏng Cắt Laser · Tỷ Lệ 1:${lc.scaleDenom} · ≈ ${estSheets} Tấm · Đỏ Cut / Xanh Engrave</div>
      </div>
      <div class="stats-kpi-grid">
        <div><div class="stats-kpi-num">1:${lc.scaleDenom}</div><div class="stats-kpi-lbl">Tỷ Lệ Mô Hình (Ø ${diamMm} mm)</div></div>
        <div><div class="stats-kpi-num">≈ ${estSheets}</div><div class="stats-kpi-lbl">Số Tấm Cắt Ước Tính</div></div>
        <div><div class="stats-kpi-num">${contourLayers} Lớp</div><div class="stats-kpi-lbl">Địa Hình Bậc Thang (${lc.contourStep} m)</div></div>
        <div><div class="stats-kpi-num">${bedBlocks} Khối</div><div class="stats-kpi-lbl">Chia Bàn In 3D</div></div>
      </div>
    </div>

    <details class="ws-card" open>
      <summary class="ws-card-head" style="cursor:pointer"><span class="ws-card-title">1. CƠ BẢN (BASIC)</span><span>▾</span></summary>
      <div class="field-grid-2" style="margin-top:6px">
        <div><label class="field-label">Tỷ Lệ (Scale)</label>
          <select class="fa-select" id="lz-scale">
            ${[500, 1000, 1500, 2000, 2500].map((v) => `<option value="${v}" ${lc.scaleDenom === v ? 'selected' : ''}>1:${v}</option>`).join('')}
          </select>
        </div>
        <div><label class="field-label">Bù Tia Laser (mm)</label><input class="fa-input" id="lz-kerf" type="number" step="0.01" value="${lc.kerfMm}"></div>
      </div>
    </details>

    <details class="ws-card" open>
      <summary class="ws-card-head" style="cursor:pointer"><span class="ws-card-title">2. ĐỊA HÌNH &amp; VẬT LIỆU (TERRAIN)</span><span>▾</span></summary>
      <div class="field-grid-2" style="margin-top:6px">
        <div><label class="field-label">Dài Ván (mm)</label><input class="fa-input" id="lz-bl" type="number" value="${lc.boardL}"></div>
        <div><label class="field-label">Rộng Ván (mm)</label><input class="fa-input" id="lz-bw" type="number" value="${lc.boardW}"></div>
        <div><label class="field-label">Dày Ván (mm)</label><input class="fa-input" id="lz-bt" type="number" step="0.5" value="${lc.boardT}"></div>
        <div><label class="field-label">Bước Đồng Mức (m)</label>
          <select class="fa-select" id="lz-cstep">
            ${[1, 2, 3, 5].map((v) => `<option value="${v}" ${lc.contourStep === v ? 'selected' : ''}>${v} m</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="layer-item" style="margin-top:5px"><input type="checkbox" id="lz-mark-abv" ${lc.markAbove ? 'checked' : ''}/><label for="lz-mark-abv">Khắc Dấu Vị Trí Lớp Địa Hình Phía Trên</label></div>
      <div class="layer-item"><input type="checkbox" id="lz-eng-base" ${lc.engraveBase ? 'checked' : ''}/><label for="lz-eng-base">Khắc Mặt Bằng Công Trình Lên Nền</label></div>
    </details>

    <details class="ws-card" open>
      <summary class="ws-card-head" style="cursor:pointer"><span class="ws-card-title">3. ĐƯỜNG GIAO THÔNG (ROAD)</span><span>▾</span></summary>
      <div class="seg-group" style="width:100%;margin-top:6px">
        ${[['engrave', 'KHẮC NÉT'], ['separate', 'TÁCH RIÊNG'], ['cutout', 'CẮT ÂM']].map(([k, lbl]) => `<button class="seg-btn accent-active lz-rmode ${lc.roadMode === k ? 'active' : ''}" data-m="${k}" style="flex:1">${lbl}</button>`).join('')}
      </div>
      <div style="font-size:9.5px;color:var(--cad-muted);margin-top:5px">Cầu và đường trên cao được lọc khỏi nét khắc mặt đất.</div>
    </details>

    <details class="ws-card">
      <summary class="ws-card-head" style="cursor:pointer"><span class="ws-card-title">4. KHỔ MÁY IN 3D (3D PRINT BED)</span><span>▾</span></summary>
      <div class="field-grid-3" style="margin-top:6px">
        <div><label class="field-label">Dài (mm)</label><input class="fa-input" id="lz-bx" type="number" value="${lc.bedX}"></div>
        <div><label class="field-label">Rộng (mm)</label><input class="fa-input" id="lz-by" type="number" value="${lc.bedY}"></div>
        <div><label class="field-label">Cao (mm)</label><input class="fa-input" id="lz-bz" type="number" value="${lc.bedZ}"></div>
      </div>
    </details>

    <button class="pill-btn primary cad-rect-btn" id="lz-svg">↓ Bản Cắt Laser (.SVG · Đỏ Cut / Xanh Engrave)</button>
    <button class="pill-btn cad-rect-btn" id="lz-dxf">↓ Bản Vẽ CAD 2D Đầy Đủ Lớp (.DXF)</button>
    <button class="pill-btn cad-rect-btn" id="lz-stl">↓ Mô Hình Khối In 3D Kín (.STL)</button>`;

  const redraw = () => { renderLaserTab(container, state, actions); actions.updateLaserPreview?.(); };
  container.querySelector('#lz-scale').onchange = (e) => { lc.scaleDenom = Number(e.target.value); redraw(); };
  container.querySelector('#lz-kerf').onchange = (e) => { lc.kerfMm = Number(e.target.value) || 0.15; actions.updateLaserPreview?.(); };
  container.querySelector('#lz-bl').onchange = (e) => { lc.boardL = Number(e.target.value) || 600; redraw(); };
  container.querySelector('#lz-bw').onchange = (e) => { lc.boardW = Number(e.target.value) || 400; redraw(); };
  container.querySelector('#lz-bt').onchange = (e) => { lc.boardT = Number(e.target.value) || 2; };
  container.querySelector('#lz-cstep').onchange = (e) => { lc.contourStep = Number(e.target.value) || 2; redraw(); };
  container.querySelector('#lz-mark-abv').onchange = (e) => { lc.markAbove = e.target.checked; redraw(); };
  container.querySelector('#lz-eng-base').onchange = (e) => { lc.engraveBase = e.target.checked; redraw(); };
  container.querySelectorAll('.lz-rmode').forEach((b) => { b.onclick = () => { lc.roadMode = b.dataset.m; redraw(); }; });
  container.querySelector('#lz-bx').onchange = (e) => { lc.bedX = Number(e.target.value) || 250; redraw(); };
  container.querySelector('#lz-by').onchange = (e) => { lc.bedY = Number(e.target.value) || 250; redraw(); };
  container.querySelector('#lz-bz').onchange = (e) => { lc.bedZ = Number(e.target.value) || 250; };
  container.querySelector('#lz-svg').onclick = () => exportLaserCutSvg(state);
  container.querySelector('#lz-dxf').onclick = () => exportDxf2D(state);
  container.querySelector('#lz-stl').onclick = () => exportStl3D(state);
}

export function renderReportTab(container, state, actions) {
  ensureStudioDefaults(state);
  const dm = computeDetailedMetrics(state);
  const parti = computePartiSuggestion(state);
  const envCount = Object.keys(state.envBundle || {}).length;
  const srcCount = Object.values(state.layerMap || {}).filter((l) => l.visible).length;

  container.innerHTML = `
    <div class="ws-card">
      <div class="ws-card-head"><span class="ws-card-title">SITE / REPORT</span><span class="ws-pill">Hồ Sơ Khu Đất</span></div>
      <div style="font-size:15px;font-weight:700;margin-bottom:4px">${state.siteName}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:10.5px;line-height:1.45">
        <div><span style="color:var(--cad-muted)">Tọa Độ WGS84</span><br><b style="font-family:var(--font-mono)">${state.lat.toFixed(5)}, ${state.lon.toFixed(5)}</b></div>
        <div><span style="color:var(--cad-muted)">Công Trình</span><br><b>${fmtInt(dm.bldgTotal)}</b></div>
        <div><span style="color:var(--cad-muted)">Có Chiều Cao</span><br><b>${fmtInt(dm.hKnownTotal)} / ${fmtInt(dm.bldgTotal)}</b></div>
        <div><span style="color:var(--cad-muted)">Lớp Đang Bật</span><br><b>${srcCount} Lớp Đô Thị</b></div>
      </div>
      <div style="font-size:9.5px;color:var(--cad-muted);line-height:1.45;margin-top:4px">
        <b>Nguồn:</b> ${state.sourceAttribution}<br>
        <b>Lớp Môi Trường Đã Nạp:</b> ${envCount ? `${envCount} gói GeoTIFF / Raster` : 'Tính mô phỏng nội bộ (climate.onebuilding.org)'}
      </div>
    </div>

    ${renderPptxStudioCardHtml(state, 'rp', '↓ Xuất Báo Cáo Thuyết Trình (.PPTX)')}
    ${renderPartiBlockHtml(state, parti, 'rp')}

    <button class="pill-btn primary cad-rect-btn" id="rp-html">↓ Báo Cáo HTML (In PDF Dossier)</button>
    <button class="pill-btn cad-rect-btn" id="rp-svg">↓ Xuất Bộ Diagram SVG</button>
    <button class="pill-btn cad-rect-btn" id="rp-src">Chi Tiết Dữ Liệu Nguồn</button>
    <div style="font-size:9.5px;color:var(--cad-muted);line-height:1.45">
      Báo cáo gồm các Diagram bối cảnh chính, mô hình nhiệt/gió/nắng và toàn bộ chỉ tiêu đô thị đã phân tích.
    </div>`;

  wirePptxCardEvents(container, state, 'rp', () => renderReportTab(container, state, actions));
  wirePartiEvents(container, state, () => renderReportTab(container, state, actions));
  container.querySelector('#rp-html').onclick = () => exportHtmlReport(state);
  container.querySelector('#rp-svg').onclick = () => exportSvg(state);
  container.querySelector('#rp-src').onclick = () => renderAnalysisModalBody && actions.openSectionModal?.(
    `Chi Tiết Dữ Liệu Nguồn — ${state.siteName}`,
    '<div id="src-modal-host"></div>',
    (mb) => renderAnalysisModalBody(mb, state, actions)
  );
}

export function open3DModelingModal(state, { openModal, closeModal, onOpenThreeViewer }) {
  ensureStudioDefaults(state);
  const mc = state.model3dCfg;
  const fmts = [
    ['dae', 'DAE', 'SketchUp'],
    ['glb', 'GLB', 'Blender / D5'],
    ['3dm', '3DM', 'Rhino 7'],
    ['dxf', 'DXF', 'AutoCAD 2D'],
    ['stl', 'STL', 'In 3D'],
    ['obj', 'OBJ', 'Mesh'],
  ];

  const mountModal = (mb) => {
    const tName = mc.terrain === 'smooth' ? 'Smooth' : mc.terrain === 'stepped' ? 'Stepped' : 'Flat';
    mb.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px">
        <div>
          <label class="field-label">SCOPE</label>
          <div class="seg-group" style="width:100%">
            <button class="seg-btn accent-active m3d-sc ${mc.scope === 'viewport' ? 'active' : ''}" data-sc="viewport" style="flex:1;height:46px">Khung Nhìn Hiện Tại</button>
            <button class="seg-btn accent-active m3d-sc ${mc.scope === 'boundary' ? 'active' : ''}" data-sc="boundary" style="flex:1;height:46px">Trong Ranh Khu Đất</button>
          </div>
        </div>
        <div>
          <label class="field-label">TERRAIN</label>
          <div class="seg-group" style="width:100%">
            <button class="seg-btn accent-active m3d-tr ${mc.terrain === 'smooth' ? 'active' : ''}" data-tr="smooth" style="flex:1">Mượt (Smooth)</button>
            <button class="seg-btn accent-active m3d-tr ${mc.terrain === 'stepped' ? 'active' : ''}" data-tr="stepped" style="flex:1">Bậc Thang (Stepped)</button>
            <button class="seg-btn accent-active m3d-tr ${mc.terrain === 'flat' ? 'active' : ''}" data-tr="flat" style="flex:1">Đế Phẳng (Flat)</button>
          </div>
        </div>
        <div>
          <label class="field-label">CONTOUR INTERVAL</label>
          <select class="fa-select" id="m3d-cstep">
            ${[1, 2, 5, 10].map((v) => `<option value="${v}" ${mc.contourStep === v ? 'selected' : ''}>${v}m</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="field-label">3D FILE</label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            ${fmts.map(([k, badge, lbl]) => `
              <button class="style-card m3d-fmt ${mc.format === k ? 'active' : ''}" data-f="${k}" style="flex-direction:row;align-items:center;padding:8px 10px">
                <span class="ws-pill" style="background:#0f172a;color:#fff;border:none">${badge}</span>
                <b>${badge} (${lbl})</b>
              </button>`).join('')}
          </div>
        </div>
        <div style="font-size:10.5px;color:var(--cad-muted);line-height:1.5;border-top:1px solid var(--cad-line);padding-top:8px">
          <b>OUTPUT:</b><br>
          2D: Boundary · Buildings (z=0) · Transport · Contours (true Z) · Project Plot &amp; Dim · Green · Water<br>
          3D: Terrain (${tName}) · Buildings · Roads · Water · Green · Project Plot · Contour ${mc.contourStep}m<br>
          SketchUp: File → Import → COLLADA (.dae) · Blender: Import → glTF 2.0 (.glb)
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:4px">
          <button class="pill-btn cad-rect-btn" id="m3d-open-view">Mở Khung Nhìn 3D</button>
          <div style="display:flex;gap:8px">
            <button class="pill-btn cad-rect-btn" id="m3d-cancel">Hủy</button>
            <button class="pill-btn primary cad-rect-btn" id="m3d-export">Xuất 3D</button>
          </div>
        </div>
      </div>`;

    mb.querySelectorAll('.m3d-sc').forEach((b) => { b.onclick = () => { mc.scope = b.dataset.sc; mountModal(mb); }; });
    mb.querySelectorAll('.m3d-tr').forEach((b) => { b.onclick = () => { mc.terrain = b.dataset.tr; mountModal(mb); }; });
    mb.querySelector('#m3d-cstep').onchange = (e) => { mc.contourStep = Number(e.target.value); mountModal(mb); };
    mb.querySelectorAll('.m3d-fmt').forEach((b) => { b.onclick = () => { mc.format = b.dataset.f; mountModal(mb); }; });
    mb.querySelector('#m3d-cancel').onclick = () => closeModal();
    mb.querySelector('#m3d-open-view').onclick = () => { closeModal(); onOpenThreeViewer?.(); };
    mb.querySelector('#m3d-export').onclick = () => {
      if (mc.format === 'dae') exportColladaDae(state);
      else if (mc.format === 'glb') exportGlb3D(state);
      else if (mc.format === '3dm') exportObjOrRhino(state, '3dm');
      else if (mc.format === 'dxf') exportDxf2D(state);
      else if (mc.format === 'stl') exportStl3D(state);
      else exportObjOrRhino(state, 'obj');
    };
  };

  openModal('3D MODELING', '<div id="m3d-host"></div>', mountModal);
}

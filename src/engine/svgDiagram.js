// Exact Web v2 Diagram Ramps, Hybrid 60fps Canvas & Pure Vector SVG Exporter — FormAtlas v2

import { PALETTES_FLOORS_WEB, PALETTES_HEIGHT_WEB, PALETTES_USE, filterBuildingsOutsidePlot, toCssHex } from '../data/catalog.js';
import {
  buildAllShadows,
  buildContourLines,
  computeCutFillGrid,
  computeGreenCorridors,
  computeIsovist360,
  computeNetworkIsochrone,
  computeParkingService,
  computePedestrianConflicts,
  computePondingHotspots,
  computePsychrometricSummary,
  computeRainGardens,
  computeRiparianBuffers,
  computeRoadNodes,
  computeRunoffField,
  computeSiteEdges,
  computeSocialNodes,
  computeSpaceSyntax,
  computeSpatialGrid,
  computeSwotSynthesis,
  computeViewCorridors,
  computeWindField2D,
} from './analysis2d.js';
import { computeSolarPosition } from './solar.js';
import { getSeasonalWind } from './climate.js';

export const RAMP_CONFIGS = {
  'sunlight-2d': { unit: 'giờ', stops: ['#ffffff', '#fbe4bb', '#f8d38d', '#f5c25f', '#f2a742', '#ee8b26'], label: 'Giờ Nắng Trực Tiếp' },
  'radiation-2d': { unit: 'kWh/m²', stops: ['#fde9cd', '#fbd49b', '#f7bb6b', '#f09f43', '#e07c22', '#b8520f'], label: 'Bức Xạ Mặt Trời' },
  'thermal-2d': { unit: '°C UTCI', stops: ['#3b5998', '#6d9eeb', '#a4c2f4', '#d9e2ec', '#e6e4dc', '#f4cccc', '#ea9999', '#e06666', '#b42b2b'], label: 'Tiện Nghi Nhiệt UTCI' },
  'skyview-2d': { unit: '%', stops: ['#0f1f38', '#254166', '#4b729f', '#7ba1c7', '#b8d1e8', '#ffffff'], label: 'Hệ Số Nhìn Trời SVF' },
  'noise-2d': { unit: 'dB(A)', stops: ['#b8d98c', '#f2e291', '#f5c767', '#eb8a44', '#d14949', '#7a2868'], label: 'Tiếng Ồn Giao Thông' },
  'congestion-2d': { unit: '%', stops: ['#b8d98c', '#f2e291', '#eb8a44', '#d14949'], label: 'Áp Lực Giao Thông' },
  flood: { unit: 'm', stops: ['#deebf7', '#9ecae1', '#4292c6', '#08519c'], label: 'Nguy Cơ Ngập RP100' },
  'tide-surge': { unit: 'm', stops: ['#e0f2fe', '#7dd3fc', '#0284c7', '#0c4a6e'], label: 'Ngập Triều Cường Động' },
  impervious: { unit: 'C', stops: ['#10b981', '#a3e635', '#facc15', '#f97316', '#dc2626'], label: 'Hệ Số Dòng Chảy & Thấm (C)' },
  'cooling-plume': { unit: '°C', stops: ['#f8fafc', '#cffafe', '#67e8f9', '#06b6d4', '#0e7490'], label: 'Hành Lang Làm Mát Ven Sông' },
  'wind-comfort': { unit: 'm/s', stops: ['#94a3b8', '#38bdf8', '#10b981', '#f59e0b', '#dc2626'], label: 'Tiện Nghi Gió Đi Bộ' },
  'shadow-persist': { unit: 'giờ', stops: ['#fef3c7', '#fde68a', '#94a3b8', '#475569', '#0f172a'], label: 'Bóng Đổ Cộng Dồn (06–18h)' },
  'cut-fill': { unit: 'm', stops: ['#0284c7', '#7dd3fc', '#f8fafc', '#fca5a5', '#dc2626'], label: 'Đào Đắp San Nền (Cut & Fill)' },
  landsat: { unit: '°C', stops: ['#313695', '#74add1', '#e0f3f8', '#ffffbf', '#fdae61', '#d73027', '#a50026'], label: 'Nhiệt Độ Bề Mặt LST' },
  'uhi-albedo': { unit: '°C', stops: ['#2563eb', '#60a5fa', '#fef08a', '#f97316', '#b91c1c'], label: 'Đảo Nhiệt Đô Thị & Albedo' },
  sentinel: { unit: 'NDVI', stops: ['#ffffff', '#bfd9cd', '#80b49b', '#408e69', '#006837'], label: 'Thực Vật NDVI' },
  population: { unit: 'người/ô', stops: ['#f3e8ff', '#f472b6', '#db2777', '#831843'], label: 'Mật Độ Dân Số' },
  'slope-2d': { unit: '%', stops: ['#f5f5e6', '#d9f0a3', '#addd8e', '#fe9929', '#cc4c02'], label: 'Độ Dốc Địa Hình' },
  terrain: { unit: 'm', stops: ['#d9f99d', '#bef264', '#eab308', '#a16207'], label: 'Cao Độ Địa Hình' },
};

function hexToRgb(hex) {
  const clean = (hex || '#888888').replace('#', '');
  const full = clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean.slice(0, 6);
  const n = parseInt(full, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function interpolateRampColor(stops, t, alpha = 1) {
  const c = Math.max(0, Math.min(1, t));
  const seg = c * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(seg));
  const f = seg - idx;
  const [r1, g1, b1] = hexToRgb(stops[idx]);
  const [r2, g2, b2] = hexToRgb(stops[idx + 1]);
  const r = Math.round(r1 + (r2 - r1) * f);
  const g = Math.round(g1 + (g2 - g1) * f);
  const b = Math.round(b1 + (b2 - b1) * f);
  return alpha < 1 ? `rgba(${r},${g},${b},${alpha})` : `rgb(${r},${g},${b})`;
}

export function colorForHeightWeb(h, hasExplicit = true) {
  if (!hasExplicit && (!h || h <= 0)) return '#e4e4e7';
  for (const band of PALETTES_HEIGHT_WEB) {
    if (h < band.max) return band.color;
  }
  return '#7a0177';
}

export function colorForFloorsWeb(fl, h, hasExplicit = true) {
  if (!hasExplicit && (!fl || fl <= 0) && (!h || h <= 0)) return '#e4e4e7';
  const f = fl > 0 ? fl : Math.max(1, Math.round(h / 3.2));
  for (const band of PALETTES_FLOORS_WEB) {
    if (f < band.max) return band.color;
  }
  return '#08519c';
}

function getBoundaryPoints(state) {
  const r = state.radiusM;
  if (state.shape === 'polygon' && state.sitePolygon?.length >= 3) return state.sitePolygon;
  if (state.shape === 'square') return [[-r, -r], [r, -r], [r, r], [-r, r]];
  const pts = [];
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

export function computeDiagramAnalysis(state) {
  const diag = state.activeDiagram || 'composite';
  const r = state.radiusM;
  const solar = computeSolarPosition(state.sunDate, state.sunHour, state.lat, state.lon);
  const wind = getSeasonalWind(state.station, state.windPeriod || 'annual');

  const out = { diag, solar, wind, legend: null, grid: null, isovist: null, windField: null, shadows: [] };
  const activeFeatures = filterBuildingsOutsidePlot(state.features, state.plot);

  const SHADOW_DIAGS = new Set(['composite', 'urban', 'solid', 'footprint', 'shadow-2d', 'flow-2d', 'sunpath-2d']);
  if (diag === 'shadow-2d' || (state.showShadow && SHADOW_DIAGS.has(diag))) {
    out.shadows = buildAllShadows(activeFeatures, solar, state.shadowRatio || 1.4);
  }

  if (diag === 'view-2d') {
    let origin = [0, 0];
    if (state.plot?.placed && state.plot.ring?.length >= 3) {
      let sx = 0, sy = 0;
      for (const [px, py] of state.plot.ring) { sx += px; sy += py; }
      origin = [sx / state.plot.ring.length, sy / state.plot.ring.length];
    }
    out.isovist = computeIsovist360(activeFeatures, origin, Math.max(250, r * 0.96), 360);
    out.legend = {
      title: 'Trường Nhìn 360° (Isovist)',
      sub: `Tầm Nhìn TB ${out.isovist.meanDist} m · Tối Đa ${out.isovist.maxDist} m`,
      swatches: [
        { color: '#059669', label: `Mở Rộng (${out.isovist.maxDist} m)` },
        { color: '#34d399', label: `Trung Bình (${out.isovist.meanDist} m)` },
        { color: '#a7f3d0', label: 'Hành Lang Hẹp (< 60 m)' },
        { color: '#e4e4e7', label: 'Bị Che Khuất' },
      ],
    };
  } else if (diag === 'flow-2d') {
    const dir = state.sim.windFromManual ?? wind.dominantDeg;
    const spd = state.sim.windSpeedManual ?? wind.meanSpeed;
    out.windField = computeWindField2D(activeFeatures, r, dir, spd, state.sim.windGrid || 24);
    out.grid = out.windField.speedGrid;
    const wStops = ['#eef4f7', '#d7e4ec', '#afc7d6', '#7fa1b7', '#4e7791'];
    const wSwatches = wStops.map((c, idx) => {
      const v = spd * (0.25 + (idx / (wStops.length - 1)) * 1.2);
      return { color: c, label: `${v.toFixed(1).replace('.', ',')} m/s` };
    });
    wSwatches.push({ color: '#d49b1a', label: `Hướng Gió Vào (${Math.round(dir)}°)` });
    out.legend = {
      title: 'Luồng Gió Qua Nhà',
      sub: `Hướng ${Math.round(dir)}° (${wind.dominantDir}) · TB ${spd.toFixed(1)} m/s`,
      isRamp: true,
      stops: wStops,
      swatches: wSwatches,
    };
  } else if (diag === 'wind') {
    out.windField = computeWindField2D(activeFeatures, r, wind.dominantDeg, wind.meanSpeed, 16);
    out.legend = {
      title: 'Gió & Khí Hậu',
      sub: `${state.station?.station || 'TMYx'} · Chủ Đạo ${wind.dominantDir} (${Math.round(wind.dominantDeg)}°)`,
      swatches: [
        { color: '#b8cdd8', label: '< 1,5 m/s' },
        { color: '#87a8b9', label: '1,5 – 3 m/s' },
        { color: '#62889b', label: '3 – 5 m/s' },
        { color: '#43697c', label: '5 – 8 m/s' },
        { color: '#2a4a5a', label: '≥ 8 m/s' },
        { color: '#c24e2a', label: 'Hướng Gió Thịnh Hành' },
      ],
    };
  } else if (diag === 'sunpath-2d') {
    out.legend = {
      title: 'Đường Đi Mặt Trời',
      sub: `Alt ${solar.alt.toFixed(1)}° · Az ${solar.az.toFixed(1)}° · ${solar.clock}`,
      swatches: [
        { color: '#e59824', label: 'Hạ Chí (21/06)' },
        { color: '#a84438', label: 'Xuân / Thu Phân (20/03 · 22/09)' },
        { color: '#2563eb', label: 'Đông Chí (21/12)' },
        { color: '#d97706', label: 'Vòng Analemma (07h–17h)' },
        { color: '#fde047', label: `Tia Chiếu (${solar.clock})` },
      ],
    };
  } else if (diag === 'shadow-2d') {
    out.legend = {
      title: 'Bóng Đổ Theo Giờ',
      sub: `${state.metrics.bldgCount.toLocaleString('vi-VN')} Khối · Hệ Số ×${solar.ratio.toFixed(1)}h`,
      swatches: [
        { color: '#2a2e35', label: 'Vùng Bóng Đổ' },
        { color: '#dcdde0', label: 'Khối Công Trình' },
        { color: '#f5f5f4', label: 'Ngoài Vùng Bóng' },
      ],
    };
  } else if (diag === 'height') {
    out.legend = {
      title: 'Chiều Cao Công Trình',
      sub: `TB ${state.metrics.avgHeight.toFixed(1)} m · Max ${state.metrics.maxHeight.toFixed(1)} m`,
      swatches: PALETTES_HEIGHT_WEB.map((p) => ({ color: p.color, label: p.label })),
    };
  } else if (diag === 'floors') {
    out.legend = {
      title: 'Số Tầng Công Trình',
      swatches: [
        { color: '#eff3ff', label: '1 Tầng' },
        { color: '#9ecae1', label: '2 Tầng' },
        { color: '#4292c6', label: '3 – 4 Tầng' },
        { color: '#2171b5', label: '5 – 9 Tầng' },
        { color: '#08519c', label: '≥ 10 Tầng' },
      ],
    };
  } else if (diag === 'floor-area') {
    out.legend = {
      title: 'Diện Tích Đế Công Trình',
      swatches: [
        { color: '#fef3c7', label: '< 120 m²' },
        { color: '#fbbf24', label: '120 – 350 m²' },
        { color: '#f59e0b', label: '350 – 900 m²' },
        { color: '#b45309', label: '≥ 900 m²' },
      ],
    };
  } else if (diag === 'use') {
    out.legend = {
      title: 'Công Năng',
      swatches: [
        { color: PALETTES_USE.residential, label: 'Nhà Ở' },
        { color: PALETTES_USE.mixed, label: 'Hỗn Hợp' },
        { color: PALETTES_USE.commercial, label: 'Thương Mại' },
        { color: PALETTES_USE.office, label: 'Văn Phòng' },
        { color: PALETTES_USE.industrial, label: 'Công Nghiệp' },
        { color: PALETTES_USE.public, label: 'Công Cộng' },
        { color: PALETTES_USE.infrastructure, label: 'Hạ Tầng' },
        { color: PALETTES_USE.transport, label: 'Giao Thông' },
        { color: PALETTES_USE.parking, label: 'Đỗ Xe' },
      ],
    };
  } else if (diag === 'heritage') {
    const herCount = state.features.filter((f) => f.layer === 'heritage').length;
    out.legend = {
      title: 'Di Sản Trong Cấu Trúc Phố',
      sub: herCount > 0 ? `${herCount} Công Trình & Điểm Di Sản` : 'Chưa Ghi Nhận Di Sản Gắn Thẻ',
      swatches: [
        { color: '#a95d4c', label: 'Di Sản Lịch Sử & Kiến Trúc' },
        { color: '#dfd8cd', label: 'Bối Cảnh Phố Làm Mờ' },
      ],
    };
  } else if (diag === 'age') {
    const yCount = state.features.filter((f) => (f.layer === 'buildings' || f.layer === 'heritage') && f.year > 0).length;
    out.legend = {
      title: 'Niên Đại Xây Dựng',
      sub: `${yCount.toLocaleString('vi-VN')} Công Trình (Ghi Nhận & Suy Luận)`,
      swatches: [
        { color: '#78350f', label: '< 1954' },
        { color: '#d97706', label: '1954 – 1985' },
        { color: '#38bdf8', label: '1986 – 2004' },
        { color: '#0284c7', label: '≥ 2005' },
      ],
    };
  } else if (diag === 'footprint') {
    const sc = (state.activePack || state.activeStyle)?.colors || {};
    out.legend = {
      title: 'Mặt Bằng Khối Công Trình',
      sub: `${state.metrics.bldgCount.toLocaleString('vi-VN')} Công Trình · BCR ${state.metrics.bcr.toFixed(1)}%`,
      swatches: [
        { color: toCssHex(sc.building, '#475569'), label: 'Công Trình' },
        { color: toCssHex(sc.water, '#d9e8f5'), label: 'Mặt Nước' },
        { color: toCssHex(sc.green, '#dce5d5'), label: 'Mảng Xanh' },
      ],
    };
  } else if (diag === 'solid' || diag === 'figure') {
    const sc = (state.activePack || state.activeStyle)?.colors || {};
    const bCol = diag === 'solid' ? toCssHex(sc.building, '#292b2b') : '#111827';
    const pCol = diag === 'solid' ? toCssHex(sc.paper, '#faf9f5') : '#ffffff';
    out.legend = {
      title: diag === 'solid' ? 'Đặc · Dấu Chân Công Trình' : 'Đặc – Rỗng (Figure-Ground)',
      sub: `BCR ${state.metrics.bcr.toFixed(1)}% · Rỗng ${Math.max(0, 100 - state.metrics.bcr).toFixed(1)}%`,
      swatches: [
        { color: bCol, label: 'Khối Đặc (Công Trình)' },
        { color: pCol, label: 'Không Gian Rỗng' },
      ],
    };
  } else if (diag === 'void') {
    out.legend = {
      title: 'Rỗng · Đảo Nền Đen',
      sub: `Không Gian Mở ${Math.max(0, 100 - state.metrics.bcr).toFixed(1)}%`,
      swatches: [
        { color: '#18252c', label: 'Không Gian Rỗng (Nền Tối)' },
        { color: '#c9c3b4', label: 'Khối Xây Dựng' },
      ],
    };
  } else if (diag === 'city-block' || diag === 'urban') {
    const sc = (state.activePack || state.activeStyle)?.colors || {};
    out.legend = {
      title: diag === 'urban' ? 'Cấu Trúc Đô Thị' : 'Ô Phố Đô Thị',
      swatches: [
        { color: toCssHex(sc.water, '#d9e8f5'), label: 'Mặt Nước' },
        { color: toCssHex(sc.green, '#dce5d5'), label: 'Không Gian Mở' },
        { color: toCssHex(sc.paper, '#ebe7df'), label: 'Ô Phố Đô Thị' },
        { color: toCssHex(sc.building, diag === 'urban' ? '#b8b4ae' : '#d6d1c6'), label: 'Khối Công Trình' },
        { color: toCssHex(sc.road, diag === 'city-block' ? '#ffffff' : '#d6d1c9'), label: 'Trục Đường Phân Ô' },
      ],
    };
  } else if (diag === 'parcels') {
    out.legend = {
      title: 'Ranh Thửa & Phân Lô',
      swatches: [
        { color: '#94a3b8', label: 'Ranh Giới Ô Thửa' },
        { color: '#b9a487', label: 'Dấu Chân Công Trình' },
        { color: '#f4ead8', label: 'Mạng Đường Tiếp Cận' },
      ],
    };
  } else if (diag === 'green' || diag === 'planting' || diag === 'landscape') {
    const sc = (state.activePack || state.activeStyle)?.colors || {};
    const hasSt = Boolean(Object.keys(sc).length);
    out.legend = {
      title: state.activeDiagramObj?.vi || 'Không Gian Xanh',
      swatches: [
        { color: hasSt ? toCssHex(sc.water, '#d3e1df') : '#d3e1df', label: 'Mặt Nước' },
        ...(diag === 'landscape'
          ? [
              { color: '#5e8855', label: 'Công Viên & Vườn' },
              { color: '#9cb97c', label: 'Thảm Cỏ & Bồn Hoa' },
              { color: '#708c70', label: 'Mảng Xanh Khác' },
            ]
          : [{ color: hasSt ? toCssHex(sc.green, '#69834c') : '#69834c', label: 'Không Gian Xanh' }]),
        { color: '#7da86e', label: 'Cây Xanh Đô Thị' },
        { color: hasSt ? toCssHex(sc.building, '#dfdfcc') : '#dfdfcc', label: 'Công Trình (Mờ)' },
      ],
    };
  } else if (diag === 'waterside' || diag === 'port' || diag === 'blue-green') {
    const sc = (state.activePack || state.activeStyle)?.colors || {};
    const hasSt = Boolean(Object.keys(sc).length);
    out.legend = {
      title: state.activeDiagramObj?.vi || (diag === 'blue-green' ? 'Mạng Xanh & Nước' : 'Mặt Nước & Bến Bờ'),
      swatches: [
        { color: hasSt ? toCssHex(sc.water, diag === 'port' ? '#4d7d96' : '#356977') : (diag === 'blue-green' ? '#6fa3a0' : diag === 'port' ? '#4d7d96' : '#356977'), label: 'Mặt Nước Chính' },
        { color: hasSt ? toCssHex(sc.green, '#75996b') : (diag === 'blue-green' ? '#75996b' : '#a5b29b'), label: 'Hành Lang Xanh Ven Bờ' },
        { color: hasSt ? toCssHex(sc.building, '#e0e1d8') : '#e0e1d8', label: 'Công Trình Ven Bờ' },
        ...(diag === 'port' ? [{ color: '#7c3aed', label: 'Cầu Tàu / Điểm Kết Nối' }] : []),
      ],
    };
  } else if (diag === 'roads' || diag === 'streets' || diag === 'active' || diag === 'transit' || diag === 'infrastructure') {
    const sc = (state.activePack || state.activeStyle)?.colors || {};
    const hasSt = Boolean(Object.keys(sc).length);
    const secRoad = hasSt ? toCssHex(sc.road, '#334155') : '#334155';
    let swatches;
    if (diag === 'roads') {
      swatches = [
        { color: '#dc2626', label: 'Trục Đường Chính (Đô Thị)' },
        { color: '#d97706', label: 'Đường Liên Khu Vực (Cấp 2)' },
        { color: '#475569', label: 'Đường Nội Bộ & Ngõ Hẻm' },
        { color: '#689f68', label: 'Làn Xe Đạp' },
        { color: '#8b95a5', label: 'Lối Đi Bộ' },
      ];
    } else if (diag === 'streets') {
      swatches = [
        { color: '#2c424b', label: 'Trục Đường Chính' },
        { color: '#587987', label: 'Đường Khu Vực (≥ 8m)' },
        { color: '#9fb6bf', label: 'Đường Nhánh & Hẻm' },
      ];
    } else if (diag === 'active') {
      swatches = [
        { color: '#d97706', label: 'Lối Đi Bộ' },
        { color: '#16a34a', label: 'Làn Xe Đạp' },
        { color: '#ffffff', label: 'Mạng Đường Phố' },
        { color: '#7c3aed', label: 'Điểm Trung Chuyển / Nhà Ga' },
      ];
    } else if (diag === 'transit') {
      swatches = [
        { color: '#b84b2c', label: 'Tuyến Trục Chính' },
        { color: hasSt ? toCssHex(sc.road, '#bd7057') : '#bd7057', label: 'Đường Kết Nối' },
        { color: '#7c3aed', label: 'Điểm Trung Chuyển / Nhà Ga' },
      ];
    } else {
      swatches = [
        { color: '#75c4cf', label: 'Hành Lang Hạ Tầng & Đường' },
        { color: '#154767', label: 'Công Trình Hạ Tầng' },
        { color: '#7c3aed', label: 'Nút Hạ Tầng / Trạm' },
      ];
    }
    out.legend = {
      title: state.activeDiagramObj?.vi || 'Mạng Giao Thông',
      swatches,
    };
  } else if (diag === 'business' || diag === 'local-life') {
    out.legend = {
      title: 'Kinh Doanh',
      swatches: [
        { color: '#ea580c', label: 'Nhà Hàng' },
        { color: '#b45309', label: 'Cà Phê & Bar' },
        { color: '#d97706', label: 'Bán Lẻ & Dịch Vụ' },
        { color: '#7c3aed', label: 'Khách Sạn & Lưu Trú' },
        { color: '#d97757', label: 'Công Trình Thương Mại' },
      ],
    };
  } else if (diag === 'facility' || diag === 'civic-services') {
    out.legend = {
      title: 'Tiện Ích Công Cộng',
      swatches: [
        { color: '#2563eb', label: 'Giáo Dục, Y Tế & Hành Chính' },
        { color: '#0ea5e9', label: 'Điểm Dịch Vụ & Hạ Tầng Công' },
        { color: '#dcd7cd', label: 'Công Trình Bối Cảnh' },
      ],
    };
  } else if (diag === 'landuse') {
    out.legend = {
      title: 'Sử Dụng Đất Được Ghi Nhận',
      swatches: [
        { color: '#e3cfa8', label: 'Đất Ở' },
        { color: '#e8b499', label: 'Thương Mại & Hỗn Hợp' },
        { color: '#a9c3de', label: 'Công Trình Công Cộng' },
        { color: '#929c77', label: 'Cây Xanh & Công Viên' },
        { color: '#89a4a4', label: 'Mặt Nước' },
      ],
    };
  } else if (diag === 'walkshed-2d') {
    out.legend = {
      title: 'Tiếp Cận Đi Bộ (5–10–15p)',
      swatches: [
        { color: '#10b981', label: '5 Phút (≤ 400 m)' },
        { color: '#f59e0b', label: '10 Phút (400 – 800 m)' },
        { color: '#ef4444', label: '15 Phút (800 – 1.200 m)' },
        { color: '#94a3b8', label: 'Ngoài 15 Phút (> 1.200 m)' },
      ],
    };
  } else if (RAMP_CONFIGS[diag]) {
    const cfg = RAMP_CONFIGS[diag];
    const grid = diag === 'cut-fill'
      ? computeCutFillGrid(
          computeSpatialGrid('terrain', state.features, r, { shape: state.shape, envBundle: state.envBundle, solar, dateStr: state.sunDate, hour: state.sunHour, lat: state.lat, lon: state.lon }),
          Number(state.sim.targetElev ?? 2.5)
        )
      : computeSpatialGrid(diag === 'uhi-albedo' ? 'landsat' : diag, state.features, r, {
      shape: state.shape,
      envBundle: state.envBundle,
      solar,
      dateStr: state.sunDate,
      hour: state.sunHour,
      lat: state.lat,
      lon: state.lon,
      ta: state.sim.ta,
      rh: state.sim.rh,
      v: state.sim.va,
      shadeMrt: state.sim.shadeMrt,
      sunMrt: state.sim.sunMrt,
      trafficPercent: state.sim.trafficPercent,
      tideLevel: state.sim.tideLevel ?? 1.5,
      windDir: state.sim.windFromManual ?? wind.dominantDeg,
      customRoads: state.customRoads,
    });
    out.grid = grid;
    const fmtVal = (v) => diag === 'skyview-2d' ? `${Math.round(v * 100)}%` : `${v.toFixed(1).replace('.', ',')} ${cfg.unit}`;
    const minStr = fmtVal(grid.min);
    const maxStr = fmtVal(grid.max);
    const meanStr = fmtVal(grid.mean);
    let swatches;
    if (diag === 'thermal-2d') {
      swatches = [
        { color: '#3b5998', label: '< 16 °C (Lạnh)' },
        { color: '#6d9eeb', label: '16 – 22 °C (Mát)' },
        { color: '#a4c2f4', label: '22 – 26 °C (Dễ Chịu)' },
        { color: '#e6e4dc', label: '26 – 30 °C (Ấm)' },
        { color: '#f4cccc', label: '30 – 34 °C (Nóng Nhẹ)' },
        { color: '#ea9999', label: '34 – 38 °C (Nóng Vừa)' },
        { color: '#e06666', label: '38 – 41 °C (Rất Nóng)' },
        { color: '#b42b2b', label: '≥ 41 °C (Cực Đoan)' },
      ];
    } else if (diag === 'flood' || diag === 'tide-surge') {
      swatches = cfg.stops.map((c, idx) => {
        const v = grid.min + (idx / Math.max(1, cfg.stops.length - 1)) * (grid.max - grid.min);
        return { color: c, label: `${v.toFixed(2).replace('.', ',')} m Ngập` };
      });
    } else if (diag === 'impervious') {
      swatches = [
        { color: '#10b981', label: 'Thấm Tự Nhiên (C ≈ 0,16)' },
        { color: '#facc15', label: 'Bán Thấm / Sân Vườn (C ≈ 0,45)' },
        { color: '#dc2626', label: 'Không Thấm / Bê Tông (C ≈ 0,92)' },
      ];
    } else if (diag === 'cooling-plume') {
      swatches = [
        { color: '#0e7490', label: 'Hạ Nhiệt Mạnh (-3,5 → -4,5 °C)' },
        { color: '#06b6d4', label: 'Hành Lang Mát (-1,5 → -3,5 °C)' },
        { color: '#cffafe', label: 'Ảnh Hưởng Nhẹ (-0,5 → -1,5 °C)' },
      ];
    } else if (diag === 'wind-comfort') {
      swatches = [
        { color: '#94a3b8', label: '< 1,5 m/s (Tù Khí / Lặng Gió)' },
        { color: '#10b981', label: '1,5 – 4,0 m/s (Êm Dịu Đi Bộ)' },
        { color: '#f59e0b', label: '4,0 – 6,0 m/s (Hơi Mạnh)' },
        { color: '#dc2626', label: '> 6,0 m/s (Gió Giật Venturi)' },
      ];
    } else if (diag === 'shadow-persist') {
      swatches = [
        { color: '#fef3c7', label: 'Nắng Nhiều (< 2h Râm)' },
        { color: '#94a3b8', label: 'Râm Bán Phần (3 – 6h)' },
        { color: '#0f172a', label: 'Râm Mát Vĩnh Cửu (> 7h)' },
      ];
    } else {
      const sampleCount = Math.min(5, cfg.stops.length);
      swatches = Array.from({ length: sampleCount }, (_, idx) => {
        const t = idx / Math.max(1, sampleCount - 1);
        const stopIdx = Math.min(cfg.stops.length - 1, Math.round(t * (cfg.stops.length - 1)));
        const val = grid.min + t * (grid.max - grid.min);
        return { color: cfg.stops[stopIdx], label: fmtVal(val) };
      });
    }
    const tideLbl = diag === 'tide-surge' ? `Mực Triều +${(state.sim.tideLevel ?? 1.5).toFixed(1)}m · ` : diag === 'cut-fill' ? `Cốt +${Number(state.sim.targetElev ?? 2.5).toFixed(1)}m · Đào ${(grid.cutM3 || 0).toLocaleString('vi-VN')} m³ · Đắp ${(grid.fillM3 || 0).toLocaleString('vi-VN')} m³ · ` : '';
    out.legend = {
      title: diag === 'flood' ? 'Độ Sâu Ngập · RP100' : cfg.label,
      sub: `${tideLbl}TB ${meanStr} · Min ${minStr} · Max ${maxStr}`,
      isRamp: true,
      stops: cfg.stops,
      swatches,
    };
  } else if (diag === 'street-hw') {
    out.legend = {
      title: 'Tỷ Lệ Không Gian Phố (H/W)',
      sub: 'Chiều Cao Công Trình / Bề Rộng Đường',
      swatches: [
        { color: '#0ea5e9', label: 'H/W < 0,5 (Thoáng Mở)' },
        { color: '#10b981', label: 'H/W 0,5 – 1,2 (Cân Bằng)' },
        { color: '#f59e0b', label: 'H/W 1,2 – 2,0 (Hơi Hẹp)' },
        { color: '#dc2626', label: 'H/W > 2,0 (Hẻm Sâu / Bí)' },
      ],
    };
  } else if (diag === 'facade-orient') {
    out.legend = {
      title: 'Hướng Mặt Đứng Chính',
      sub: 'Định Hướng Khối Công Trình Theo Nắng',
      swatches: [
        { color: '#10b981', label: 'Đông / Đông Nam (Mát Sáng)' },
        { color: '#facc15', label: 'Nam (Ổn Định)' },
        { color: '#60a5fa', label: 'Bắc (Ánh Sáng Đều)' },
        { color: '#ef4444', label: 'Tây / Tây Nam (Nắng Gắt)' },
      ],
    };
  } else if (diag === 'intersections') {
    out.roadNodes = computeRoadNodes(activeFeatures, r);
    out.legend = {
      title: 'Nút Giao & Đường Cụt',
      sub: `${out.roadNodes.junctions4.length} Ngã Tư · ${out.roadNodes.junctions3.length} Ngã Ba · ${out.roadNodes.culDeSacs.length} Đường Cụt`,
      swatches: [
        { color: '#dc2626', label: 'Ngã Tư / Nút Giao Lớn' },
        { color: '#f59e0b', label: 'Ngã Ba (Nút Nhánh)' },
        { color: '#7c3aed', label: 'Đầu Đường Cụt (Lưu Ý PCCC)' },
      ],
    };
  } else if (diag === 'transit-catchment') {
    const tCount = activeFeatures.filter((f) => f.layer === 'transit').length;
    out.legend = {
      title: 'Tiếp Cận Giao Thông Công Cộng (TOD)',
      sub: `${tCount} Trạm Xe Buýt / Nhà Ga`,
      swatches: [
        { color: '#7c3aed', label: 'Trạm Xe Buýt / Nhà Ga' },
        { color: '#10b981', label: 'Vùng Phục Vụ 200 m (3p)' },
        { color: '#0ea5e9', label: 'Vùng Phục Vụ 400 m (5p)' },
        { color: '#f59e0b', label: 'Vùng Phục Vụ 600 m (8p)' },
      ],
    };
  } else if (diag === 'runoff-2d') {
    out.grid = computeSpatialGrid('terrain', activeFeatures, r, {
      shape: state.shape,
      envBundle: state.envBundle,
      solar,
      dateStr: state.sunDate,
      hour: state.sunHour,
      lat: state.lat,
      lon: state.lon,
      ...state.sim,
    });
    out.runoff = computeRunoffField(out.grid, r);
    out.legend = {
      title: 'Hướng Thoát Nước & Tụ Thủy',
      sub: 'Dòng Chảy Bề Mặt Từ Địa Hình DEM',
      swatches: [
        { color: '#0284c7', label: 'Hướng Thoát Nước Mặt' },
        { color: '#d9e8f5', label: 'Sông Hồ / Điểm Tụ Thủy' },
      ],
    };
  } else if (diag === 'ponding') {
    out.grid = computeSpatialGrid('terrain', activeFeatures, r, {
      shape: state.shape, envBundle: state.envBundle, solar, dateStr: state.sunDate, hour: state.sunHour, lat: state.lat, lon: state.lon, ...state.sim,
    });
    out.ponding = computePondingHotspots(out.grid, activeFeatures, r);
    out.legend = {
      title: 'Điểm Trũng Đọng Nước Cục Bộ',
      sub: `Phát Hiện ${out.ponding.length} Điểm Trũng Tụ Nước Khi Mưa Lớn`,
      swatches: [
        { color: '#1d4ed8', label: 'Vùng Trũng Nguy Cơ Ngập Cao' },
        { color: '#60a5fa', label: 'Vùng Đọng Nước Nhẹ' },
        { color: '#d9e8f5', label: 'Kênh / Sông Thoát Nước' },
      ],
    };
  } else if (diag === 'riparian') {
    out.riparian = computeRiparianBuffers(activeFeatures, r);
    out.legend = {
      title: 'Hành Lang Bảo Vệ Bờ Sông (20–100m)',
      sub: `${out.riparian.encroachCount} Công Trình Nằm Trong Vùng Đệm 50m`,
      swatches: [
        { color: '#0284c7', label: 'Vùng Đệm Nghiêm Ngặt 20 m' },
        { color: '#38bdf8', label: 'Công Viên Bán Ngập 50 m' },
        { color: '#bae6fd', label: 'Hành Lang Sinh Thái 100 m' },
        { color: '#dc2626', label: 'Công Trình Lấn Hành Lang' },
      ],
    };
  } else if (diag === 'network-iso') {
    let origin = [0, 0];
    if (state.plot?.placed && state.plot.ring?.length >= 3) {
      let sx = 0, sy = 0;
      for (const [px, py] of state.plot.ring) { sx += px; sy += py; }
      origin = [sx / state.plot.ring.length, sy / state.plot.ring.length];
    }
    out.networkIso = computeNetworkIsochrone(activeFeatures, origin, r);
    out.legend = {
      title: 'Đẳng Thời Bám Mạng Đường Thực Tế',
      sub: `Đi Bộ Theo Đường & Cầu (5p: ${out.networkIso.p5.length} · 10p: ${out.networkIso.p10.length} · 15p: ${out.networkIso.p15.length} Nút)`,
      swatches: [
        { color: '#10b981', label: '≤ 400 m (5 Phút Đi Bộ Thực)' },
        { color: '#f59e0b', label: '400 – 800 m (10 Phút Theo Đường)' },
        { color: '#ef4444', label: '800 – 1.200 m (15 Phút Qua Cầu/Phố)' },
      ],
    };
  } else if (diag === 'swot-site') {
    out.swot = computeSwotSynthesis(activeFeatures, state.plot, solar, wind, r);
    out.legend = {
      title: 'Tổng Hợp Chiến Lược Khu Đất (SWOT)',
      sub: `Gió Mát ${Math.round(out.swot.windFromDeg)}° · Nắng Tây 255° · Hướng Nhìn Mặt Nước`,
      swatches: [
        { color: '#06b6d4', label: 'Hướng Đón Gió Mát Chủ Đạo' },
        { color: '#10b981', label: 'Trục Tầm Nhìn Cảnh Quan / Sông' },
        { color: '#f97316', label: 'Hướng Nắng Gắt Tây (Cần Che)' },
        { color: '#dc2626', label: 'Nguồn Ồn Từ Trục Đường Chính' },
      ],
    };
  } else if (diag === 'site-edge') {
    out.siteEdges = computeSiteEdges(activeFeatures, state.plot, r);
    out.legend = {
      title: 'Đánh Giá Từng Cạnh Khu Đất',
      sub: `${out.siteEdges.length} Cạnh Ranh Phân Tích (Ồn / Nắng / Nhìn / Yên Tĩnh)`,
      swatches: [
        { color: '#dc2626', label: 'Giáp Đường Lớn (Ồn)' },
        { color: '#f97316', label: 'Đón Nắng Tây (Cần Che)' },
        { color: '#06b6d4', label: 'Hướng Mặt Nước / Gió Mát' },
        { color: '#10b981', label: 'Yên Tĩnh / Nội Khu' },
      ],
    };
  } else if (diag === 'space-syntax') {
    out.spaceSyntax = computeSpaceSyntax(activeFeatures, r);
    out.legend = {
      title: 'Space Syntax (Tích Hợp Mạng Đường)',
      sub: `Phân Tích ${out.spaceSyntax.length} Đoạn Đường Theo Độ Kết Nối`,
      swatches: [
        { color: '#dc2626', label: 'Trục Trung Tâm Rất Cao (≥ 75%)' },
        { color: '#f59e0b', label: 'Kết Nối Trung Bình (45–75%)' },
        { color: '#0ea5e9', label: 'Nhánh Nội Bộ / Yên Tĩnh (< 45%)' },
      ],
    };
  } else if (diag === 'height-confidence') {
    const expC = activeFeatures.filter((f) => (f.layer === 'buildings' || f.layer === 'amenity-bldg') && f.hasExplicitHeight).length;
    const flC = activeFeatures.filter((f) => (f.layer === 'buildings' || f.layer === 'amenity-bldg') && !f.hasExplicitHeight && f.floors > 0).length;
    out.legend = {
      title: 'Độ Tin Cậy Chiều Cao Công Trình',
      sub: `${expC} Đo Thật · ${flC} Suy Từ Tầng`,
      swatches: [
        { color: '#2563eb', label: 'Chiều Cao Đo Thật (OSM / Overture)' },
        { color: '#f59e0b', label: 'Suy Luận Từ Số Tầng' },
        { color: '#cbd5e1', label: 'Ước Tính Mặc Định (Cần Khảo Sát)' },
      ],
    };
  } else if (diag === 'barrier-free') {
    out.legend = {
      title: 'Tiếp Cận Không Rào Cản (<5% Dốc)',
      sub: 'Đánh Giá Độ Dốc Lối Đi Bộ Cho Xe Lăn & Người Cao Tuổi',
      swatches: [
        { color: '#10b981', label: 'Đạt Chuẩn Dễ Đi (< 3% Dốc)' },
        { color: '#f59e0b', label: 'Hơi Dốc (3 – 5% Dốc)' },
        { color: '#dc2626', label: 'Vượt Ngưỡng Rào Cản (> 5%)' },
      ],
    };
  } else if (diag === 'view-corridor') {
    out.viewCorridors = computeViewCorridors(activeFeatures, r, state.plot);
    out.legend = {
      title: 'Trục Nhìn & Điểm Nhấn Cảnh Quan',
      sub: `${out.viewCorridors.corridors.length} Hành Lang Tầm Nhìn Định Hướng Từ Khu Đất`,
      swatches: [
        { color: '#0284c7', label: 'Trục Nhìn Mặt Nước / Sông' },
        { color: '#059669', label: 'Trục Nhìn Công Viên / Xanh' },
        { color: '#b45309', label: 'Trục Nhìn Di Sản / Điểm Nhấn' },
      ],
    };
  } else if (diag === 'public-private') {
    out.legend = {
      title: 'Phân Vùng Công Cộng – Riêng Tư (Nolli)',
      sub: 'Chuỗi Chuyển Tiếp Không Gian Đô Thị',
      swatches: [
        { color: '#2563eb', label: 'Công Cộng (Trường, Y Tế, Văn Hóa)' },
        { color: '#10b981', label: 'Bán Công Cộng (Thương Mại, Dịch Vụ)' },
        { color: '#f59e0b', label: 'Bán Riêng Tư (Văn Phòng, Hỗn Hợp)' },
        { color: '#94a3b8', label: 'Riêng Tư (Nhà Ở)' },
      ],
    };
  } else if (diag === 'street-rhythm') {
    out.legend = {
      title: 'Nhịp Mặt Đứng & Góc Phố',
      sub: 'Phân Tích Mặt Tiền Liên Tục & Điểm Nhấn Góc Phố',
      swatches: [
        { color: '#e11d48', label: 'Công Trình Điểm Nhấn / Góc Phố' },
        { color: '#3b82f6', label: 'Tuyến Mặt Tiền Liên Tục' },
        { color: '#94a3b8', label: 'Khoảng Lùi / Lõi Bên Trong' },
      ],
    };
  } else if (diag === 'social-nodes') {
    out.socialNodes = computeSocialNodes(activeFeatures, r);
    out.legend = {
      title: 'Không Gian Tụ Tập Cộng Đồng',
      sub: `${out.socialNodes.length} Hạt Nhân Quảng Trường & Tiện Ích Cộng Đồng`,
      swatches: [
        { color: '#10b981', label: 'Quảng Trường / Công Viên Tụ Tập' },
        { color: '#f97316', label: 'Điểm Sinh Hoạt Cộng Đồng' },
      ],
    };
  } else if (diag === 'pedestrian-conflict') {
    out.pedConflicts = computePedestrianConflicts(activeFeatures, r);
    out.legend = {
      title: 'Xung Đột Cơ Giới – Đi Bộ',
      sub: `${out.pedConflicts.length} Điểm Giao Cắt Cần Giải Pháp An Toàn`,
      swatches: [
        { color: '#dc2626', label: 'Điểm Giao Cắt Trục Chính – Đi Bộ' },
        { color: '#f59e0b', label: 'Khu Vực Trường Học / Công Cộng' },
      ],
    };
  } else if (diag === 'fire-access') {
    out.legend = {
      title: 'Hành Lang Tiếp Cận PCCC & Cứu Hộ',
      sub: 'Đánh Giá Bề Rộng Đường Cho Xe Thang Chữa Cháy',
      swatches: [
        { color: '#10b981', label: 'Đạt Chuẩn Xe Thang (≥ 6 m)' },
        { color: '#f59e0b', label: 'Tiếp Cận Hạn Chế (4 – 6 m)' },
        { color: '#dc2626', label: 'Hẻm Hẹp / Cần Trụ Nước (< 4 m)' },
      ],
    };
  } else if (diag === 'parking-service') {
    out.parkingService = computeParkingService(activeFeatures, r, state.plot);
    out.legend = {
      title: 'Lối Vào Hầm Xe & Tiếp Cận Hậu Cần',
      sub: 'Phân Tách Mặt Tiền Chính & Luồng Giao Thông Hậu Cần',
      swatches: [
        { color: '#4f46e5', label: 'Lối Vào Hầm Xe / Hậu Cần (Đường Phụ)' },
        { color: '#e11d48', label: 'Mặt Tiền Chính (Hạn Chế Cổng Xe)' },
      ],
    };
  } else if (diag === 'rain-garden') {
    const runoff = computeRunoffField(activeFeatures, r);
    const ponding = computePondingHotspots(activeFeatures, r);
    out.rainGardens = computeRainGardens(activeFeatures, r, runoff, ponding);
    out.legend = {
      title: 'Vườn Mưa & Hồ Điều Hòa (Sponge City)',
      sub: `${out.rainGardens.gardens.length} Vị Trí Đề Xuất Thu Gom Nước Mưa`,
      swatches: [
        { color: '#0ea5e9', label: 'Hướng Dòng Chảy Thu Gom' },
        { color: '#10b981', label: 'Vườn Mưa (Rain Garden)' },
        { color: '#1d4ed8', label: 'Hồ Điều Hòa Vùng Trũng' },
      ],
    };
  } else if (diag === 'solar-rooftop') {
    out.legend = {
      title: 'Tiềm Năng Điện Mặt Trời Mái (kWp)',
      sub: 'Đánh Giá Diện Tích Mái Đón Nắng Ít Che Bóng',
      swatches: [
        { color: '#ea580c', label: 'Tiềm Năng Cao (Mái Lớn ≥ 300 m²)' },
        { color: '#eab308', label: 'Tiềm Năng Trung Bình (120–300 m²)' },
        { color: '#cbd5e1', label: 'Mái Nhỏ / Bị Che Bóng' },
      ],
    };
  } else if (diag === 'psychrometric') {
    out.psychro = computePsychrometricSummary(state.station);
    out.legend = {
      title: 'Biểu Đồ Khí Hậu TMYx (8760 Giờ)',
      sub: `TB ${out.psychro.meanTa.toFixed(1)}°C · Ẩm ${out.psychro.meanRh}% · Mát Tự Nhiên ${out.psychro.comfortPct + out.psychro.natVentPct}%`,
      swatches: [
        { color: '#10b981', label: `Tiện Nghi ASHRAE 55 (${out.psychro.comfortPct}%)` },
        { color: '#06b6d4', label: `Thông Gió Tự Nhiên (${out.psychro.natVentPct}%)` },
        { color: '#f59e0b', label: `Cần Che Nắng (${out.psychro.shadingPct}%)` },
        { color: '#6366f1', label: `Làm Mát Bay Hơi (${out.psychro.evapPct}%)` },
      ],
    };
  } else if (diag === 'green-corridor') {
    out.greenCorridors = computeGreenCorridors(activeFeatures, r);
    out.legend = {
      title: 'Hành Lang Sinh Thái Xanh',
      sub: `${out.greenCorridors.hubs.length} Hạt Nhân Xanh · ${out.greenCorridors.links.length} Tuyến Kết Nối`,
      swatches: [
        { color: '#16a34a', label: 'Hành Lang Liên Kết Xanh' },
        { color: '#059669', label: 'Hạt Nhân Công Viên / Rừng' },
        { color: '#0d9488', label: 'Giao Diện Xanh – Mặt Nước' },
      ],
    };
  } else {
    out.legend = {
      title: state.activeDiagramObj?.vi || 'Cơ Bản (CAD)',
      sub: `${state.metrics.bldgCount.toLocaleString('vi-VN')} Công Trình · BCR ${state.metrics.bcr.toFixed(1)}% · FAR ${state.metrics.far.toFixed(2)}×`,
      swatches: [
        { color: '#dcdde0', label: 'Công Trình' },
        { color: '#d9e8f5', label: 'Mặt Nước' },
        { color: '#dce5d5', label: 'Mảng Xanh' },
      ],
    };
  }
  return out;
}

export function renderDiagramToCanvas(canvas, state, analysis, sizePx = 1400) {
  analysis = analysis || computeDiagramAnalysis(state);
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d');
  const r = state.radiusM;
  const pad = sizePx * 0.025;
  const span = sizePx - pad * 2;
  const scale = span / (r * 2);
  const toPx = (x, y) => [sizePx * 0.5 + x * scale, sizePx * 0.5 - y * scale];

  const diag = state.activeDiagram || 'composite';
  const styleCols = state.activePack?.colors || state.activeStyle?.colors || {};
  const hasStyle = Boolean(Object.keys(styleCols).length);
  const cPaper = toCssHex(styleCols.paper, '#f5f5f4');
  const isDarkDiag = diag === 'figure' || diag === 'void' || state.activeStyle?.dark || cPaper.startsWith('#1') || cPaper.startsWith('#0');
  const activeFeatures = filterBuildingsOutsidePlot(state.features || [], state.plot);

  ctx.clearRect(0, 0, sizePx, sizePx);
  ctx.save();
  const pts = getBoundaryPoints(state);
  ctx.beginPath();
  pts.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
  ctx.closePath();
  ctx.clip();

  const paper = diag === 'flow-2d' ? '#eef4f7' : diag === 'wind' ? '#f4f3ef' : diag === 'void' ? '#18252c' : diag === 'figure' ? '#ffffff' : diag === 'city-block' ? '#ebe7df' : diag === 'landuse' ? '#efe5d0' : diag === 'parcels' ? '#faf8f5' : (hasStyle ? cPaper : (state.base.paperColor || '#f5f5f4'));
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, sizePx, sizePx);

  // Landuse polygons (for landuse & parcels diagrams)
  if (diag === 'landuse' || diag === 'parcels') {
    const luPal = { residential: '#e3cfa8', commercial: '#e8b499', retail: '#e8b499', industrial: '#cbbad8', park: '#c8d9b8', grass: '#d6e3c2', forest: '#b6cfa0', water: '#bdd6d8' };
    ctx.save();
    ctx.globalAlpha = diag === 'landuse' ? 0.85 : 0.45;
    for (const f of activeFeatures) {
      if (f.layer !== 'landuse' || !f.rings?.length) continue;
      const k = String(f.tags?.landuse || '').toLowerCase();
      ctx.fillStyle = luPal[k] || '#ddd2b9';
      ctx.beginPath();
      f.rings.forEach((ring) => { ring.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }); ctx.closePath(); });
      ctx.fill('evenodd');
    }
    ctx.restore();
  }

  // Raster Heatmap layer for RAMP_CONFIGS (sunlight-2d, radiation-2d, thermal-2d, skyview-2d, noise-2d, congestion-2d, flood, landsat, sentinel, population, slope-2d, terrain)
  const gridArr = analysis.grid?.values || analysis.grid?.cells;
  if (RAMP_CONFIGS[diag] && gridArr?.length) {
    const cfg = RAMP_CONFIGS[diag];
    const g = analysis.grid;
    const res = g.N || g.res || Math.round(Math.sqrt(gridArr.length));
    const gCanvas = document.createElement('canvas');
    gCanvas.width = res;
    gCanvas.height = res;
    const gCtx = gCanvas.getContext('2d');
    const denom = Math.max(1e-6, (g.max ?? 1) - (g.min ?? 0));
    for (let row = 0; row < res; row++) {
      for (let col = 0; col < res; col++) {
        const val = gridArr[row * res + col];
        if (!Number.isFinite(val)) continue;
        const t = (val - g.min) / denom;
        gCtx.fillStyle = interpolateRampColor(cfg.stops, t, 0.86);
        gCtx.fillRect(col, row, 1, 1);
      }
    }
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const [xLeft, yTop] = toPx(-r, r);
    const [xRight, yBot] = toPx(r, -r);
    ctx.drawImage(gCanvas, xLeft, yTop, xRight - xLeft, yBot - yTop);
    ctx.restore();
  }

  // Water & Green
  const waterCol = diag === 'waterside' || diag === 'port' ? (diag === 'port' ? '#4d7d96' : '#356977') : diag === 'blue-green' ? '#6fa3a0' : (hasStyle ? toCssHex(styleCols.water, '#d9e8f5') : (state.layerMap.water?.color || '#d9e8f5'));
  ctx.fillStyle = waterCol;
  ctx.strokeStyle = waterCol;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const f of activeFeatures) {
    if (f.layer !== 'water') continue;
    if (f.geometry === 'Polygon') {
      ctx.beginPath();
      f.rings.forEach((ring) => { ring.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }); ctx.closePath(); });
      ctx.fill('evenodd');
    } else if (f.geometry === 'LineString' && f.rings?.[0]?.length >= 2) {
      ctx.lineWidth = Math.max(2, (f.roadWidthM || 8) * scale);
      ctx.beginPath();
      f.rings[0].forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
      ctx.stroke();
    }
  }
  ctx.fillStyle = diag === 'green' || diag === 'planting' || diag === 'landscape' ? '#69834c' : (hasStyle ? toCssHex(styleCols.green, '#dce5d5') : (state.layerMap.green?.color || '#dce5d5'));
  for (const f of activeFeatures) {
    if (f.layer !== 'green') continue;
    ctx.beginPath();
    f.rings.forEach((ring) => { ring.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }); ctx.closePath(); });
    ctx.fill('evenodd');
  }

  // Hierarchical Roads (2-pass round cap/join sorted narrow-to-wide for seamless intersections)
  const expRoadCasing = hasStyle ? toCssHex(styleCols.roadCasing || styleCols.ink, '#94a3b8') : '#94a3b8';
  const expRoadFill = diag === 'flow-2d' ? '#f8fafc' : (hasStyle ? toCssHex(styleCols.road, '#ffffff') : '#ffffff');
  const sortedRoads = activeFeatures
    .filter((f) => f.layer === 'roads' || f.layer === 'roads-primary')
    .sort((a, b) => (a.roadWidthM || 6) - (b.roadWidthM || 6));
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = expRoadCasing;
  for (const f of sortedRoads) {
    ctx.lineWidth = ((f.roadWidthM || 6) + 2.0) * scale;
    ctx.beginPath();
    f.rings[0].forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.stroke();
  }
  for (const f of sortedRoads) {
    const w = f.roadWidthM || 6;
    let rCol = expRoadFill;
    if (diag === 'roads') rCol = f.layer === 'roads-primary' || w >= 12 ? '#dc2626' : w >= 7 ? '#d97706' : '#475569';
    else if (diag === 'streets') rCol = f.layer === 'roads-primary' || w >= 12 ? '#2c424b' : w >= 8 ? '#587987' : '#9fb6bf';
    else if (diag === 'transit') rCol = f.layer === 'roads-primary' || w >= 12 ? '#b84b2c' : '#bd7057';
    else if (diag === 'infrastructure') rCol = '#75c4cf';
    else if (diag === 'street-hw') rCol = w >= 12 ? '#0ea5e9' : w >= 7 ? '#10b981' : '#f59e0b';
    ctx.strokeStyle = rCol;
    ctx.lineWidth = w * scale;
    ctx.beginPath();
    f.rings[0].forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.stroke();
  }
  ctx.save();
  ctx.setLineDash([4 * (sizePx / 1200), 3 * (sizePx / 1200)]);
  for (const f of activeFeatures) {
    if (f.layer !== 'walk' && f.layer !== 'cycle') continue;
    ctx.strokeStyle = diag === 'active' ? (f.layer === 'cycle' ? '#16a34a' : '#d97706') : (f.layer === 'cycle' ? '#689f68' : '#8b95a5');
    ctx.lineWidth = Math.max(0.8, (diag === 'active' ? 2.6 : 1.8) * scale);
    ctx.beginPath();
    f.rings[0].forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.stroke();
  }
  ctx.restore();

  // Trees
  const expTreeCol = hasStyle && styleCols.tree ? toCssHex(styleCols.tree, '#7da86e') : null;
  for (const f of activeFeatures) {
    if (f.layer !== 'trees') continue;
    const [px, py] = toPx(f.center[0], f.center[1]);
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.5, (f.canopyR || 2.8) * scale), 0, Math.PI * 2);
    ctx.fillStyle = expTreeCol || f.treeColor || '#7da86e';
    ctx.globalAlpha = 0.78; ctx.fill();
    ctx.globalAlpha = 1; ctx.strokeStyle = isDarkDiag && hasStyle ? toCssHex(styleCols.ink, '#4e7741') : '#4e7741'; ctx.lineWidth = 0.5; ctx.stroke();
  }

  // Cast Shadows
  if (analysis.shadows.length) {
    ctx.fillStyle = hasStyle && styleCols.shadow ? toCssHex(styleCols.shadow, '#2a2e35') : (state.shadowColor || '#2a2e35');
    ctx.globalAlpha = diag === 'shadow-2d' ? 0.38 : 0.28;
    for (const q of analysis.shadows) {
      ctx.beginPath();
      q.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Buildings
  const bPal = Array.isArray(styleCols.buildingPalette) && styleCols.buildingPalette.length
    ? styleCols.buildingPalette.map((x) => toCssHex(x, '#dcdde0'))
    : null;
  const expBldgDef = hasStyle ? toCssHex(styleCols.building, '#dcdde0') : (isDarkDiag ? '#18181b' : '#dcdde0');
  const expBldgStroke = diag === 'flow-2d' ? '#475569' : diag === 'height' ? '#999999' : (hasStyle ? toCssHex(styleCols.ink, '#b6b8be') : '#b6b8be');
  const expStrokeMult = hasStyle && Number.isFinite(Number(styleCols.strokeWidth)) ? Number(styleCols.strokeWidth) : 0.55;
  let bIdx = 0;
  for (const f of activeFeatures) {
    if (f.layer !== 'buildings' && f.layer !== 'amenity-bldg' && f.layer !== 'heritage') continue;
    let fill = bPal
      ? bPal[Math.abs(Math.round((f.center?.[0] || 0) * 3 + (f.center?.[1] || 0) * 5 + bIdx * 7)) % bPal.length]
      : expBldgDef;
    bIdx++;
    if (diag === 'height') fill = colorForHeightWeb(f.height, f.hasExplicitHeight);
    else if (diag === 'floors') fill = colorForFloorsWeb(f.floors, f.height, f.hasExplicitHeight);
    else if (diag === 'floor-area') {
      const ar = f.area || 150;
      fill = ar < 120 ? '#fef3c7' : ar < 350 ? '#fbbf24' : ar < 900 ? '#f59e0b' : '#b45309';
    }
    else if (diag === 'footprint') fill = '#475569';
    else if (diag === 'city-block') fill = '#d6d1c6';
    else if (diag === 'parcels') fill = '#b9a487';
    else if (diag === 'urban') fill = '#b8b4ae';
    else if (diag === 'landuse') fill = f.use === 'commercial' || f.use === 'mixed' ? '#e8b499' : f.use === 'public' ? '#a9c3de' : '#e3cfa8';
    else if (diag === 'height-confidence') fill = f.hasExplicitHeight ? '#2563eb' : (f.floors > 0 ? '#f59e0b' : '#cbd5e1');
    else if (diag === 'use') fill = PALETTES_USE[f.use] || PALETTES_USE.residential;
    else if (diag === 'height-confidence') fill = f.hasExplicitHeight ? '#2563eb' : (f.floors > 0 ? '#f59e0b' : '#cbd5e1');
    else if (diag === 'heritage') fill = f.layer === 'heritage' ? '#a95d4c' : '#dfd8cd';
    else if (diag === 'facility' || diag === 'civic-services') fill = f.layer === 'amenity-bldg' ? '#2563eb' : '#dcd7cd';
    else if (diag === 'business' || diag === 'local-life') fill = f.use === 'commercial' || f.use === 'mixed' ? '#d97757' : '#e4e0d8';
    else if (diag === 'age') fill = !f.year ? '#d4d4d8' : f.year < 1954 ? '#78350f' : f.year < 1986 ? '#d97706' : f.year < 2005 ? '#38bdf8' : '#0284c7';
    else if (diag === 'facade-orient') {
      const ring = f.rings?.[0];
      let ang = 0;
      if (ring?.length >= 2) ang = Math.atan2(ring[1][1] - ring[0][1], ring[1][0] - ring[0][0]) * 180 / Math.PI;
      const deg = ((ang % 180) + 180) % 180;
      fill = deg < 45 ? '#10b981' : deg < 90 ? '#facc15' : deg < 135 ? '#60a5fa' : '#ef4444';
    }
    else if (diag === 'flow-2d') fill = '#ffffff';
    else if (diag === 'figure' || diag === 'solid') fill = '#111827';
    else if (diag === 'void') fill = '#c9c3b4';
    ctx.fillStyle = fill;
    ctx.strokeStyle = expBldgStroke;
    ctx.lineWidth = Math.max(0.4, (diag === 'flow-2d' ? 0.72 : expStrokeMult) * (sizePx / 1200));
    ctx.beginPath();
    f.rings.forEach((ring) => { ring.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }); ctx.closePath(); });
    ctx.fill('evenodd'); ctx.stroke();
  }

  // View-2D Isovist overlay
  const isoPts = analysis.isovist?.polygon || analysis.isovist?.poly;
  if (diag === 'view-2d' && isoPts?.length >= 3) {
    ctx.save();
    ctx.beginPath();
    isoPts.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.closePath();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.34)';
    ctx.fill();
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = Math.max(1.2, 1.5 * (sizePx / 960));
    ctx.stroke();
    ctx.restore();
  }

  // Walkshed 5-10-15 min rings
  if (diag === 'walkshed-2d') {
    const [cx, cy] = toPx(0, 0);
    const rings = [{ m: 400, c: '#10b981' }, { m: 800, c: '#f59e0b' }, { m: 1200, c: '#ef4444' }];
    ctx.save();
    ctx.setLineDash([6 * (sizePx / 960), 4 * (sizePx / 960)]);
    for (const rg of rings) {
      if (rg.m > r * 1.15) continue;
      ctx.beginPath();
      ctx.arc(cx, cy, rg.m * scale, 0, Math.PI * 2);
      ctx.strokeStyle = rg.c;
      ctx.lineWidth = Math.max(1.5, 2 * (sizePx / 960));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Transit catchment rings & stops
  if (diag === 'transit-catchment' || diag === 'transit' || diag === 'active') {
    for (const f of activeFeatures) {
      if (f.layer !== 'transit' || !f.center) continue;
      const [px, py] = toPx(f.center[0], f.center[1]);
      if (diag === 'transit-catchment') {
        for (const [m, col] of [[600, '#f59e0b'], [400, '#0ea5e9'], [200, '#10b981']]) {
          ctx.beginPath();
          ctx.arc(px, py, m * scale, 0, Math.PI * 2);
          ctx.strokeStyle = col;
          ctx.lineWidth = Math.max(1.0, 1.2 * (sizePx / 960));
          ctx.stroke();
        }
      }
      ctx.beginPath();
      ctx.arc(px, py, Math.max(3, 4.5 * (sizePx / 960)), 0, Math.PI * 2);
      ctx.fillStyle = '#7c3aed';
      ctx.fill();
    }
  }

  // Road Intersections & Cul-de-sacs
  if (diag === 'intersections' && analysis.roadNodes) {
    const lwScale = sizePx / 960;
    for (const [arr, col, rad] of [
      [analysis.roadNodes.junctions3 || [], '#f59e0b', 3.4],
      [analysis.roadNodes.junctions4 || [], '#dc2626', 4.6],
      [analysis.roadNodes.culDeSacs || [], '#7c3aed', 4.2],
    ]) {
      ctx.fillStyle = col;
      for (const pt of arr) {
        const [px, py] = toPx(pt[0], pt[1]);
        ctx.beginPath();
        ctx.arc(px, py, Math.max(2, rad * lwScale), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Green Corridors
  if (diag === 'green-corridor' && analysis.greenCorridors) {
    const lwScale = sizePx / 960;
    ctx.save();
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = Math.max(1.5, 2.5 * lwScale);
    ctx.setLineDash([6 * lwScale, 4 * lwScale]);
    for (const lk of analysis.greenCorridors.links || []) {
      const [x1, y1] = toPx(lk.a.x, lk.a.y);
      const [x2, y2] = toPx(lk.b.x, lk.b.y);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = '#059669';
    for (const hb of analysis.greenCorridors.hubs || []) {
      const [px, py] = toPx(hb.x, hb.y);
      ctx.beginPath(); ctx.arc(px, py, Math.max(3, 5 * lwScale), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Ponding Hotspots
  if (diag === 'ponding' && analysis.ponding?.length) {
    const lwScale = sizePx / 960;
    ctx.save();
    for (const sp of analysis.ponding) {
      const [px, py] = toPx(sp.x, sp.y);
      const rad = Math.max(8, (14 + sp.severity * 16) * lwScale);
      ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(29, 78, 216, 0.36)'; ctx.fill();
      ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = Math.max(1.5, 2 * lwScale); ctx.stroke();
    }
    ctx.restore();
  }

  // Riparian Buffer 20-50-100m
  if (diag === 'riparian' && analysis.riparian?.encroach?.length) {
    ctx.save();
    for (const b of analysis.riparian.encroach) {
      ctx.fillStyle = b.dist <= 20 ? '#dc2626' : '#f97316';
      ctx.beginPath();
      b.rings.forEach((ring) => { ring.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }); ctx.closePath(); });
      ctx.fill('evenodd');
    }
    ctx.restore();
  }

  // Network Isochrone nodes
  if (diag === 'network-iso' && analysis.networkIso) {
    const lwScale = sizePx / 960;
    for (const [ptsArr, col] of [[analysis.networkIso.p15, '#ef4444'], [analysis.networkIso.p10, '#f59e0b'], [analysis.networkIso.p5, '#10b981']]) {
      ctx.fillStyle = col;
      for (const [x, y] of ptsArr || []) {
        const [px, py] = toPx(x, y);
        ctx.beginPath(); ctx.arc(px, py, Math.max(2.2, 3.4 * lwScale), 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // SWOT Auto-Diagram
  if (diag === 'swot-site' && analysis.swot) {
    const sw = analysis.swot;
    const lwScale = sizePx / 960;
    const [ox, oy] = toPx(sw.origin[0], sw.origin[1]);
    const drawRay = (deg, col, lbl) => {
      const rad = (deg * Math.PI) / 180;
      const ex = ox + Math.sin(rad) * sw.scaleSpan * scale;
      const ey = oy - Math.cos(rad) * sw.scaleSpan * scale;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(2.5, 3.5 * lwScale);
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.font = `700 ${Math.round(11 * lwScale)}px "Be Vietnam Pro", Arial, sans-serif`;
      ctx.fillText(lbl, ex + 6, ey);
    };
    ctx.save();
    drawRay(sw.windFromDeg, '#06b6d4', 'Gió Mát');
    drawRay(sw.westSunDeg, '#f97316', 'Nắng Tây');
    if (sw.viewTarget) {
      const [vx, vy] = toPx(sw.viewTarget[0], sw.viewTarget[1]);
      ctx.strokeStyle = '#10b981'; ctx.setLineDash([6 * lwScale, 4 * lwScale]);
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(vx, vy); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // Runoff-2D Flow Arrows
  if (diag === 'runoff-2d' && Array.isArray(analysis.runoff) && analysis.runoff.length) {
    const lwScale = sizePx / 960;
    const stepLen = r * 0.08;
    ctx.save();
    ctx.strokeStyle = '#0284c7';
    ctx.fillStyle = '#0284c7';
    ctx.lineWidth = Math.max(1.0, 1.4 * lwScale);
    for (const a of analysis.runoff) {
      const [x1, y1] = toPx(a.x, a.y);
      const [x2, y2] = toPx(a.x + a.vx * stepLen, a.y + a.vy * stepLen);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.restore();
  }

  // Wind Rose (16-direction radial climate chart for wind diagram)
  if (diag === 'wind' && analysis.wind?.bins?.length) {
    const [cx, cy] = [sizePx * 0.5, sizePx * 0.5];
    const maxR = sizePx * 0.41;
    const coreR = sizePx * 0.05;
    const bins = analysis.wind.bins;
    const maxPct = Math.max(...bins.map((b) => b.pct), 14.0);
    const lwScale = sizePx / 960;
    ctx.save();
    for (let d = 0; d < 360; d += 45) {
      const rad = (d * Math.PI) / 180 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rad) * coreR, cy + Math.sin(rad) * coreR);
      ctx.lineTo(cx + Math.cos(rad) * maxR, cy + Math.sin(rad) * maxR);
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.22)';
      ctx.lineWidth = Math.max(0.8, 1.0 * lwScale);
      ctx.stroke();
    }
    const stepA = (Math.PI * 2) / bins.length;
    bins.forEach((b, idx) => {
      const a0 = (idx * stepA) - Math.PI / 2 - stepA * 0.42;
      const a1 = (idx * stepA) - Math.PI / 2 + stepA * 0.42;
      const rr = coreR + (b.pct / maxPct) * (maxR - coreR);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * coreR, cy + Math.sin(a0) * coreR);
      ctx.arc(cx, cy, rr, a0, a1);
      ctx.lineTo(cx + Math.cos(a1) * coreR, cy + Math.sin(a1) * coreR);
      ctx.closePath();
      ctx.fillStyle = b.spd < 1.5 ? 'rgba(184,205,216,0.78)' : b.spd < 3 ? 'rgba(135,168,185,0.82)' : b.spd < 5 ? 'rgba(98,136,155,0.86)' : 'rgba(67,105,124,0.9)';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.6, 0.8 * lwScale);
      ctx.stroke();
    });
    ctx.restore();
  }

  // Sunpath-2D Stereographic Chart (Andrew Marsh SunPath2D parity)
  if (diag === 'sunpath-2d' && analysis.solar) {
    const lwScale = sizePx / 960;
    const [cx, cy] = toPx(0, 0);
    const rr = r * 0.86 * scale;
    const projPt = (sp) => {
      const rAlt = ((90 - Math.max(0, sp.alt)) / 90) * rr;
      const a = (sp.az * Math.PI) / 180;
      return [cx + Math.sin(a) * rAlt, cy - Math.cos(a) * rAlt];
    };
    ctx.save();
    for (let d = 0; d < 360; d += 15) {
      const a = (d * Math.PI) / 180 - Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      ctx.strokeStyle = d % 90 === 0 ? 'rgba(51,65,85,0.34)' : 'rgba(100,116,139,0.16)';
      ctx.lineWidth = (d % 90 === 0 ? 1.1 : 0.65) * lwScale; ctx.stroke();
    }
    for (let alt = 0; alt <= 80; alt += 10) {
      const rAlt = ((90 - alt) / 90) * rr;
      ctx.beginPath(); ctx.arc(cx, cy, rAlt, 0, Math.PI * 2);
      ctx.strokeStyle = alt === 0 ? 'rgba(30,41,59,0.78)' : 'rgba(100,116,139,0.30)';
      ctx.lineWidth = (alt === 0 ? 1.5 : 0.85) * lwScale;
      if (alt % 20 === 10) ctx.setLineDash([4 * lwScale, 4 * lwScale]);
      ctx.stroke(); ctx.setLineDash([]);
    }
    for (const [dt, col, w] of [['2026-06-21', '#e59824', 2.6], ['2026-03-20', '#a84438', 1.8], ['2026-12-21', '#2563eb', 2.6]]) {
      ctx.beginPath();
      let st = false;
      for (let h = 5.2; h <= 18.8; h += 0.2) {
        const sp = computeSolarPosition(dt, h, state.lat, state.lon);
        if (sp.alt <= 0) continue;
        const [sx, sy] = projPt(sp);
        if (!st) { ctx.moveTo(sx, sy); st = true; } else ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = col; ctx.lineWidth = w * lwScale; ctx.stroke();
    }
    const [sx, sy] = projPt(analysis.solar);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(sx, sy);
    ctx.strokeStyle = '#ea580c'; ctx.setLineDash([6 * lwScale, 4 * lwScale]); ctx.lineWidth = 2.2 * lwScale; ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(5, 8 * lwScale), 0, Math.PI * 2);
    ctx.fillStyle = '#ea580c'; ctx.fill();
    ctx.restore();
  }

  // Khu Đất Đồ Án overlay
  if (state.plot?.placed && state.plot.ring?.length >= 3) {
    ctx.save();
    ctx.beginPath();
    state.plot.ring.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.closePath();
    ctx.fillStyle = state.plot.color || '#ef4444';
    ctx.globalAlpha = Number.isFinite(Number(state.plot.opacity)) ? Math.max(0.1, Math.min(0.95, Number(state.plot.opacity))) : 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = state.plot.color || '#dc2626';
    ctx.lineWidth = Math.max(1.8, 2.4 * (sizePx / 960));
    ctx.stroke();
    let pcx = 0, pcy = 0;
    for (const [x, y] of state.plot.ring) { pcx += x; pcy += y; }
    pcx /= state.plot.ring.length; pcy /= state.plot.ring.length;
    const [lpx, lpy] = toPx(pcx, pcy);
    const lwScale = sizePx / 960;
    ctx.font = `800 ${Math.round(12 * lwScale)}px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(255,255,255,0.94)';
    ctx.lineWidth = Math.max(3, 4 * lwScale);
    ctx.strokeText('KHU ĐẤT', lpx, lpy);
    ctx.fillStyle = state.plot.color || '#dc2626';
    ctx.fillText('KHU ĐẤT', lpx, lpy);
    ctx.restore();
  }

  // Topographic contour lines for Terrain diagram in PNG/4K/8K exports
  if (diag === 'terrain' && analysis.grid) {
    const contours = buildContourLines(analysis.grid, r);
    const lwScale = sizePx / 960;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (contours.minor.length) {
      ctx.beginPath();
      for (const [p1, p2] of contours.minor) {
        const [x1, y1] = toPx(p1[0], p1[1]);
        const [x2, y2] = toPx(p2[0], p2[1]);
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.strokeStyle = 'rgba(92, 61, 30, 0.36)';
      ctx.lineWidth = Math.max(0.7, 0.85 * lwScale);
      ctx.stroke();
    }
    if (contours.major.length) {
      ctx.beginPath();
      for (const [p1, p2] of contours.major) {
        const [x1, y1] = toPx(p1[0], p1[1]);
        const [x2, y2] = toPx(p2[0], p2[1]);
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.strokeStyle = 'rgba(72, 44, 18, 0.72)';
      ctx.lineWidth = Math.max(1.2, 1.55 * lwScale);
      ctx.stroke();
    }
    if (contours.labels.length) {
      ctx.font = `600 ${Math.round(10 * lwScale)}px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const lb of contours.labels) {
        const [lx, ly] = toPx(lb.x, lb.y);
        ctx.strokeStyle = 'rgba(255, 252, 245, 0.92)';
        ctx.lineWidth = Math.max(2.4, 3.2 * lwScale);
        ctx.strokeText(lb.text, lx, ly);
        ctx.fillStyle = '#4a2c11';
        ctx.fillText(lb.text, lx, ly);
      }
    }
    ctx.restore();
  }

  // Export-quality Wind Streamlines overlay on flow-2d & wind (pure solid 1-color strokes, configurable opacity)
  if ((diag === 'flow-2d' || diag === 'wind') && analysis.windField?.streamlines?.length) {
    const wf = analysis.windField;
    const u0 = Math.max(0.5, wf.windSpeedMs || 2.6);
    const arrowOp = Math.max(0.15, Math.min(1, Number(state.sim?.arrowOpacity ?? 0.68)));
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const s of wf.streamlines) {
      const n = s.pts.length;
      if (n < 2) continue;
      const ratio = s.avgSpeed / u0;
      const col = ratio < 0.72 ? '#5a8298' : ratio < 1.05 ? '#2f5970' : '#1b3e52';
      ctx.beginPath();
      const [x0, y0] = toPx(s.pts[0][0], s.pts[0][1]);
      ctx.moveTo(x0, y0);
      for (let i = 1; i < n - 1; i++) {
        const [x1, y1] = toPx(s.pts[i][0], s.pts[i][1]);
        const [x2, y2] = toPx(s.pts[i + 1][0], s.pts[i + 1][1]);
        ctx.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
      }
      const [xn, yn] = toPx(s.pts[n - 1][0], s.pts[n - 1][1]);
      ctx.lineTo(xn, yn);
      ctx.strokeStyle = col;
      ctx.globalAlpha = arrowOp;
      ctx.lineWidth = (ratio < 0.85 ? 1.0 : 1.4) * (sizePx / 960);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();
  ctx.beginPath();
  pts.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
  ctx.closePath();
  ctx.strokeStyle = '#27272a'; ctx.lineWidth = 2.2; ctx.stroke();
}

export function renderDiagram3DToCanvas(canvas, state, analysis, sizePx = 2048) {
  analysis = analysis || computeDiagramAnalysis(state);
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d');
  const r = state.radiusM || 2500;
  const diag = state.activeDiagram || 'composite';
  const activeFeatures = filterBuildingsOutsidePlot(state.features || [], state.plot);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, sizePx, sizePx);

  const cx = sizePx * 0.5;
  const cy = sizePx * 0.54;
  const sc = (sizePx * 0.255) / r;
  const proj = (x, y, z = 0) => [cx + (x - y) * 0.72 * sc, cy - (x + y) * 0.36 * sc - z * sc * 1.45];

  const depthZ = -Math.max(r * 0.07, 35);
  const baseRing = state.shape === 'square'
    ? [[-r, -r], [r, -r], [r, r], [-r, r]]
    : Array.from({ length: 64 }, (_, i) => {
        const a = (i / 64) * Math.PI * 2;
        return [Math.cos(a) * r, Math.sin(a) * r];
      });

  // 1. Dark Soil Base Plinth (Đế Đất)
  for (let i = 0; i < baseRing.length; i++) {
    const p1 = baseRing[i], p2 = baseRing[(i + 1) % baseRing.length];
    const [x1, y1] = proj(p1[0], p1[1], 0), [x2, y2] = proj(p2[0], p2[1], 0);
    if (y1 < cy - 5 && y2 < cy - 5 && state.shape !== 'square') continue;
    const [dx1, dy1] = proj(p1[0], p1[1], depthZ), [dx2, dy2] = proj(p2[0], p2[1], depthZ);
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(dx2, dy2); ctx.lineTo(dx1, dy1);
    ctx.closePath();
    ctx.fillStyle = (p1[0] - p2[0]) >= 0 ? '#27272a' : '#3f3f46';
    ctx.fill();
  }

  // Top Ground Plane
  ctx.beginPath();
  baseRing.forEach(([x, y], i) => { const [px, py] = proj(x, y, 0); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
  ctx.closePath();
  ctx.fillStyle = diag === 'void' ? '#18252c' : '#f8fafc';
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = Math.max(1.2, sizePx * 0.0012);
  ctx.stroke();

  // Clip ground layers inside plinth top
  ctx.save();
  ctx.clip();

  // Water
  ctx.fillStyle = '#c8e0ee';
  for (const f of activeFeatures) {
    if (f.layer !== 'water' || f.geometry !== 'Polygon' || !f.rings?.[0]) continue;
    ctx.beginPath();
    f.rings[0].forEach(([x, y], i) => { const [px, py] = proj(x, y, 0); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.closePath(); ctx.fill();
  }

  // Green
  ctx.fillStyle = '#dce5d5';
  for (const f of activeFeatures) {
    if (f.layer !== 'green' || !f.rings?.[0]) continue;
    ctx.beginPath();
    f.rings[0].forEach(([x, y], i) => { const [px, py] = proj(x, y, 0); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.closePath(); ctx.fill();
  }

  // Roads
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const f of activeFeatures) {
    if ((f.layer !== 'roads' && f.layer !== 'roads-primary') || !f.rings?.[0]) continue;
    ctx.strokeStyle = f.layer === 'roads-primary' ? '#64748b' : '#cbd5e1';
    ctx.lineWidth = Math.max(0.8, (f.roadWidthM || 6) * sc * 0.65);
    ctx.beginPath();
    f.rings[0].forEach(([x, y], i) => { const [px, py] = proj(x, y, 0); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.stroke();
  }

  // Project Plot on ground
  if (state.plot?.placed && state.plot.ring?.length >= 3) {
    const pCol = state.plot.color || '#e11d48';
    ctx.beginPath();
    state.plot.ring.forEach(([x, y], i) => { const [px, py] = proj(x, y, 0.5); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.closePath();
    ctx.fillStyle = pCol;
    ctx.globalAlpha = 0.36; ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = pCol; ctx.lineWidth = Math.max(2, sizePx * 0.002); ctx.stroke();
  }
  ctx.restore();

  // 2. 3D Extruded Buildings (Painter's Order back-to-front)
  const bldgs = activeFeatures
    .filter((f) => (f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') && f.rings?.[0]?.length >= 3 && f.center)
    .sort((a, b) => (b.center[0] + b.center[1]) - (a.center[0] + a.center[1]));
  const bStep = Math.max(1, Math.floor(bldgs.length / 3200));

  for (let idx = 0; idx < bldgs.length; idx += bStep) {
    const f = bldgs[idx];
    const ring = f.rings[0];
    const h = Math.max(6, f.height || 10);
    let roofCol = '#f1f5f9';
    if (diag === 'height') roofCol = colorForHeightWeb(f.height, f.hasExplicitHeight);
    else if (diag === 'floors') roofCol = colorForFloorsWeb(f.floors, f.height, f.hasExplicitHeight);
    else if (diag === 'use') roofCol = PALETTES_USE[f.use] || PALETTES_USE.residential;
    else if (diag === 'figure' || diag === 'solid') roofCol = '#18181b';

    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length];
      const [ax, ay] = proj(a[0], a[1], 0), [cx2, cy2] = proj(c[0], c[1], 0);
      const [axT, ayT] = proj(a[0], a[1], h), [cxT, cyT] = proj(c[0], c[1], h);
      ctx.beginPath();
      ctx.moveTo(ax, ay); ctx.lineTo(cx2, cy2); ctx.lineTo(cxT, cyT); ctx.lineTo(axT, ayT);
      ctx.closePath();
      ctx.fillStyle = (c[0] - a[0]) >= 0 ? '#cbd5e1' : '#94a3b8';
      ctx.fill();
    }
    ctx.beginPath();
    ring.forEach(([x, y], i) => { const [px, py] = proj(x, y, h); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.closePath();
    ctx.fillStyle = roofCol;
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = Math.max(0.35, sizePx * 0.0004);
    ctx.stroke();
  }

  // KHU ĐẤT callout above 3D plot
  if (state.plot?.placed && state.plot.ring?.length >= 3) {
    let pcx = 0, pcy = 0;
    for (const [x, y] of state.plot.ring) { pcx += x; pcy += y; }
    pcx /= state.plot.ring.length; pcy /= state.plot.ring.length;
    const [lx, ly] = proj(pcx, pcy, 2);
    const pCol = state.plot.color || '#e11d48';
    const stem = sizePx * 0.045;
    ctx.strokeStyle = pCol; ctx.lineWidth = Math.max(2, sizePx * 0.0018);
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - stem); ctx.stroke();
    ctx.font = `800 ${Math.round(sizePx * 0.015)}px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(3, sizePx * 0.004);
    ctx.strokeText('KHU ĐẤT', lx, ly - stem - sizePx * 0.012);
    ctx.fillStyle = pCol;
    ctx.fillText('KHU ĐẤT', lx, ly - stem - sizePx * 0.012);
  }
}

export function buildExportSvgString(state, analysis) {
  analysis = analysis || computeDiagramAnalysis(state);
  const r = state.radiusM;
  const vb = 400;
  const s = 166 / r;
  const tx = (x) => (200 + x * s).toFixed(2);
  const ty = (y) => (202 - y * s).toFixed(2);
  const polyPath = (rings) => rings.map((ring) => ring.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${tx(x)},${ty(y)}`).join(' ') + ' Z').join(' ');

  const diag = state.activeDiagram || 'composite';
  const activeFeatures = filterBuildingsOutsidePlot(state.features || [], state.plot);
  const styleCols = state.activePack?.colors || state.activeStyle?.colors || {};
  const hasStyle = Boolean(Object.keys(styleCols).length);
  const sPaper = diag === 'void' ? '#18252c' : diag === 'figure' ? '#ffffff' : (hasStyle ? toCssHex(styleCols.paper, '#f5f5f4') : '#f5f5f4');
  const sWater = diag === 'waterside' || diag === 'port' ? (diag === 'port' ? '#4d7d96' : '#356977') : diag === 'blue-green' ? '#6fa3a0' : (hasStyle ? toCssHex(styleCols.water, '#d9e8f5') : '#d9e8f5');
  const sGreen = diag === 'green' || diag === 'planting' || diag === 'landscape' ? '#69834c' : (hasStyle ? toCssHex(styleCols.green, '#dce5d5') : '#dce5d5');
  const sRoad = hasStyle ? toCssHex(styleCols.road, '#ffffff') : '#ffffff';
  const sRoadCasing = hasStyle ? toCssHex(styleCols.roadCasing || styleCols.ink, '#e4e5e9') : '#e4e5e9';
  const sBldg = hasStyle ? toCssHex(styleCols.building, '#dcdde0') : '#dcdde0';
  const sInk = hasStyle ? toCssHex(styleCols.ink, '#b6b8be') : '#b6b8be';
  const sShadow = hasStyle && styleCols.shadow ? toCssHex(styleCols.shadow, '#2a2e35') : '#2a2e35';
  const sTree = hasStyle && styleCols.tree ? toCssHex(styleCols.tree, '#7da86e') : null;
  const sSite = hasStyle && styleCols.site ? toCssHex(styleCols.site, '#27272a') : '#27272a';
  const bPal = Array.isArray(styleCols.buildingPalette) && styleCols.buildingPalette.length
    ? styleCols.buildingPalette.map((x) => toCssHex(x, sBldg))
    : null;

  const bPts = getBoundaryPoints(state).map(([x, y]) => `${tx(x)},${ty(y)}`).join(' ');
  const layers = [];

  layers.push(`<g id="WATER" fill="${sWater}">`);
  for (const f of activeFeatures) if (f.layer === 'water' && f.geometry === 'Polygon') layers.push(`<path d="${polyPath(f.rings)}"/>`);
  layers.push('</g>');

  layers.push(`<g id="GREEN" fill="${sGreen}">`);
  for (const f of activeFeatures) if (f.layer === 'green') layers.push(`<path d="${polyPath(f.rings)}"/>`);
  layers.push('</g>');

  layers.push(`<g id="ROADS" fill="none" stroke-linecap="round" stroke-linejoin="round">`);
  for (const f of activeFeatures) {
    if (f.layer !== 'roads' && f.layer !== 'roads-primary') continue;
    const w = f.roadWidthM || 6;
    const d = f.rings[0].map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${tx(x)},${ty(y)}`).join(' ');
    let rCol = sRoad;
    if (diag === 'roads') rCol = f.layer === 'roads-primary' || w >= 12 ? '#dc2626' : w >= 7 ? '#d97706' : '#475569';
    else if (diag === 'streets') rCol = f.layer === 'roads-primary' || w >= 12 ? '#2c424b' : w >= 8 ? '#587987' : '#9fb6bf';
    else if (diag === 'transit') rCol = f.layer === 'roads-primary' || w >= 12 ? '#b84b2c' : '#bd7057';
    else if (diag === 'street-hw') rCol = w >= 12 ? '#0ea5e9' : w >= 7 ? '#10b981' : '#f59e0b';
    layers.push(`<path d="${d}" stroke="${sRoadCasing}" stroke-width="${((w + 0.7) * s).toFixed(2)}"/>`);
    layers.push(`<path d="${d}" stroke="${rCol}" stroke-width="${(w * s).toFixed(2)}"/>`);
  }
  layers.push('</g>');

  layers.push(`<g id="TREES" fill-opacity="0.78" stroke="${hasStyle ? sInk : '#4e7741'}" stroke-width="0.14">`);
  for (const f of activeFeatures) {
    if (f.layer !== 'trees') continue;
    layers.push(`<circle cx="${tx(f.center[0])}" cy="${ty(f.center[1])}" r="${(f.canopyR * s).toFixed(2)}" fill="${sTree || f.treeColor || '#7da86e'}"/>`);
  }
  layers.push('</g>');

  if (analysis.shadows.length) {
    layers.push(`<g id="SHADOWS" fill="${sShadow}" fill-opacity="0.28">`);
    for (const q of analysis.shadows) layers.push(`<path d="${polyPath([q])}"/>`);
    layers.push('</g>');
  }

  layers.push(`<g id="BUILDINGS" stroke="${sInk}" stroke-width="0.22" stroke-linejoin="round">`);
  let sIdx = 0;
  for (const f of activeFeatures) {
    if (f.layer !== 'buildings' && f.layer !== 'amenity-bldg' && f.layer !== 'heritage') continue;
    const defFill = bPal ? bPal[Math.abs(Math.round((f.center?.[0] || 0) * 3 + (f.center?.[1] || 0) * 5 + sIdx * 7)) % bPal.length] : sBldg;
    sIdx++;
    let fill = defFill;
    if (diag === 'height') fill = colorForHeightWeb(f.height, f.hasExplicitHeight);
    else if (diag === 'floors') fill = colorForFloorsWeb(f.floors, f.height, f.hasExplicitHeight);
    else if (diag === 'floor-area') {
      const ar = f.area || 150;
      fill = ar < 120 ? '#fef3c7' : ar < 350 ? '#fbbf24' : ar < 900 ? '#f59e0b' : '#b45309';
    }
    else if (diag === 'footprint') fill = '#475569';
    else if (diag === 'city-block') fill = '#d6d1c6';
    else if (diag === 'parcels') fill = '#b9a487';
    else if (diag === 'urban') fill = '#b8b4ae';
    else if (diag === 'landuse') fill = f.use === 'commercial' || f.use === 'mixed' ? '#e8b499' : f.use === 'public' ? '#a9c3de' : '#e3cfa8';
    else if (diag === 'height-confidence') fill = f.hasExplicitHeight ? '#2563eb' : (f.floors > 0 ? '#f59e0b' : '#cbd5e1');
    else if (diag === 'use') fill = PALETTES_USE[f.use] || PALETTES_USE.residential;
    else if (diag === 'height-confidence') fill = f.hasExplicitHeight ? '#2563eb' : (f.floors > 0 ? '#f59e0b' : '#cbd5e1');
    else if (diag === 'heritage') fill = f.layer === 'heritage' ? '#a95d4c' : '#dfd8cd';
    else if (diag === 'facility' || diag === 'civic-services') fill = f.layer === 'amenity-bldg' ? '#2563eb' : '#dcd7cd';
    else if (diag === 'business' || diag === 'local-life') fill = f.use === 'commercial' || f.use === 'mixed' ? '#d97757' : '#e4e0d8';
    else if (diag === 'age') fill = !f.year ? '#d4d4d8' : f.year < 1954 ? '#78350f' : f.year < 1986 ? '#d97706' : f.year < 2005 ? '#38bdf8' : '#0284c7';
    else if (diag === 'facade-orient') {
      const ring = f.rings?.[0];
      let ang = 0;
      if (ring?.length >= 2) ang = Math.atan2(ring[1][1] - ring[0][1], ring[1][0] - ring[0][0]) * 180 / Math.PI;
      const deg = ((ang % 180) + 180) % 180;
      fill = deg < 45 ? '#10b981' : deg < 90 ? '#facc15' : deg < 135 ? '#60a5fa' : '#ef4444';
    }
    else if (diag === 'figure' || diag === 'solid') fill = '#111827';
    else if (diag === 'void') fill = '#c9c3b4';
    layers.push(`<path d="${polyPath(f.rings)}" fill="${fill}"/>`);
  }
  layers.push('</g>');

  const isoSvgPts = analysis.isovist?.polygon || analysis.isovist?.poly;
  if (diag === 'view-2d' && isoSvgPts?.length >= 3) {
    layers.push(`<g id="ISOVIST"><path d="${polyPath([isoSvgPts])}" fill="#10b981" fill-opacity="0.32" stroke="#059669" stroke-width="0.6"/></g>`);
  }
  if (diag === 'intersections' && analysis.roadNodes) {
    layers.push('<g id="ROAD_NODES">');
    for (const [arr, col, rad] of [[analysis.roadNodes.junctions3 || [], '#f59e0b', 1.5], [analysis.roadNodes.junctions4 || [], '#dc2626', 2.1], [analysis.roadNodes.culDeSacs || [], '#7c3aed', 1.9]]) {
      for (const pt of arr) layers.push(`<circle cx="${tx(pt[0])}" cy="${ty(pt[1])}" r="${rad}" fill="${col}"/>`);
    }
    layers.push('</g>');
  }
  if (diag === 'green-corridor' && analysis.greenCorridors) {
    layers.push('<g id="GREEN_CORRIDORS">');
    for (const lk of analysis.greenCorridors.links || []) {
      layers.push(`<line x1="${tx(lk.a.x)}" y1="${ty(lk.a.y)}" x2="${tx(lk.b.x)}" y2="${ty(lk.b.y)}" stroke="#16a34a" stroke-width="1.2" stroke-dasharray="3,2"/>`);
    }
    for (const hb of analysis.greenCorridors.hubs || []) {
      layers.push(`<circle cx="${tx(hb.x)}" cy="${ty(hb.y)}" r="2.2" fill="#059669"/>`);
    }
    layers.push('</g>');
  }
  if (diag === 'runoff-2d' && Array.isArray(analysis.runoff) && analysis.runoff.length) {
    const stepLen = r * 0.08;
    layers.push('<g id="RUNOFF" stroke="#0284c7" stroke-width="0.6">');
    for (const a of analysis.runoff) {
      layers.push(`<line x1="${tx(a.x)}" y1="${ty(a.y)}" x2="${tx(a.x + a.vx * stepLen)}" y2="${ty(a.y + a.vy * stepLen)}"/>`);
    }
    layers.push('</g>');
  }
  if (state.plot?.placed && state.plot.ring?.length >= 3) {
    const pCol = state.plot.color || '#ef4444';
    const pOp = Number.isFinite(Number(state.plot.opacity)) ? Number(state.plot.opacity) : 0.35;
    let pcx = 0, pcy = 0;
    for (const [x, y] of state.plot.ring) { pcx += x; pcy += y; }
    pcx /= state.plot.ring.length; pcy /= state.plot.ring.length;
    layers.push(`<g id="PROJECT_PLOT"><path d="${polyPath([state.plot.ring])}" fill="${pCol}" fill-opacity="${pOp}" stroke="${pCol}" stroke-width="1.1"/><text x="${tx(pcx)}" y="${ty(pcy)}" text-anchor="middle" dominant-baseline="central" font-family="'Be Vietnam Pro', 'Segoe UI', Arial, sans-serif" font-size="6.5" font-weight="800" fill="${pCol}" stroke="#ffffff" stroke-width="1.2" paint-order="stroke">KHU ĐẤT</text></g>`);
  }

  const swItems = (analysis?.legend?.swatches || []).slice(0, 6);
  const swSvg = swItems.map((sw, idx) => {
    const sx = 24 + (idx % 3) * 124;
    const sy = 418 + Math.floor(idx / 3) * 12;
    return `<rect x="${sx}" y="${sy - 4.5}" width="6" height="6" rx="1" fill="${sw.color || '#94a3b8'}" stroke="#cbd5e1" stroke-width="0.4"/><text x="${sx + 9}" y="${sy}" font-family="'Be Vietnam Pro', 'Segoe UI', Arial, sans-serif" font-size="5.2" fill="#334155">${String(sw.label || '')}</text>`;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 444" width="2000" height="2220">
  <style>text { font-family: 'Be Vietnam Pro', 'Segoe UI', Arial, Helvetica, sans-serif; }</style>
  <defs><clipPath id="site-clip"><polygon points="${bPts}"/></clipPath></defs>
  <rect width="400" height="444" fill="#ffffff"/>
  <g clip-path="url(#site-clip)">
    <rect width="400" height="444" fill="${sPaper}"/>
    ${layers.join('\n    ')}
  </g>
  <polygon points="${bPts}" fill="none" stroke="${sSite}" stroke-width="1.1"/>
  <text x="200" y="405" text-anchor="middle" font-family="'Be Vietnam Pro', 'Segoe UI', Arial, sans-serif" font-size="7" font-weight="700" fill="#0f172a">${state.siteName} · ${state.activeDiagramObj?.vi || ''}${state.activeStyle?.vi ? ` · ${state.activeStyle.vi}` : ''}</text>
  <g id="LEGEND">${swSvg}</g>
</svg>`;
}

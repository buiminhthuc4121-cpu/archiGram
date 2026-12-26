// Complete Web v2 Modals, Navigation Chrome, Regional Catalog, Left Accordions, Settings & Live VI/EN Switcher
// 100% Feature & UI Parity (Billing/Account Gates Removed)

import JSZip from 'jszip';
import { DIAGRAMS, SUGGESTED_CITIES, titleCaseVi, toCssHex } from '../data/catalog.js';
import { computeDiagramAnalysis, renderDiagramToCanvas, buildExportSvgString } from './svgDiagram.js';
import { exportLayoutJson } from './exporters.js';

export const REGIONAL_DATASETS = [
  { id: 'hanoi', name: 'Hà Nội — Toàn Địa Giới', sample: 'hoankiem', bldgs: '2.509.656', size: '475,4 MB', lat: 21.0288, lon: 105.8525, status: 'Đã Nạp · Có Bổ Sung Chiều Cao / DSM' },
  { id: 'halong', name: 'Hạ Long — Địa Bàn Trước 2025', sample: 'halong', bldgs: '144.210', size: '55,2 MB', lat: 20.9517, lon: 107.0748, status: 'Đã Nạp · Có Bổ Sung Chiều Cao / DSM' },
  { id: 'danang', name: 'Đà Nẵng — Ven Biển & Sông Hàn', sample: 'hoankiem', bldgs: '382.400', size: '98,6 MB', lat: 16.0544, lon: 108.2022, status: 'Sẵn Sàng Overpass + Overture' },
  { id: 'hcm', name: 'TP. Hồ Chí Minh — Trung Tâm & Quận 1', sample: 'hoankiem', bldgs: '3.120.800', size: '540,0 MB', lat: 10.7769, lon: 106.7009, status: 'Sẵn Sàng Overpass + Overture' },
  { id: 'haiphong', name: 'Hải Phòng — Đô Thị Cảng', sample: 'halong', bldgs: '415.200', size: '112,4 MB', lat: 20.8449, lon: 106.6881, status: 'Sẵn Sàng Overpass + Overture' },
  { id: 'bacninh', name: 'Bắc Ninh — Hành Lang Công Nghiệp', sample: 'hoankiem', bldgs: '286.150', size: '64,8 MB', lat: 21.1861, lon: 106.0763, status: 'Sẵn Sàng Overpass + Overture' },
  { id: 'hue', name: 'Huế — Quần Thể Cố Đô & Sông Hương', sample: 'hoankiem', bldgs: '198.440', size: '48,1 MB', lat: 16.4637, lon: 107.5909, status: 'Sẵn Sàng Overpass + Overture' },
  { id: 'dalat', name: 'Đà Lạt — Cao Nguyên & Hồ Xuân Hương', sample: 'hoankiem', bldgs: '142.300', size: '39,5 MB', lat: 11.9404, lon: 108.4583, status: 'Sẵn Sàng Overpass + Overture' },
];

export function ensureAppSettings(state) {
  if (!state.settings) {
    state.settings = {
      unit: 'metric', // 'metric' | 'imperial'
      cadGrid: 'solid', // 'solid' | 'cross' | 'off'
      printScale: state.printScale || 2000,
      terrain3d: state.model3dCfg?.terrain || 'stepped',
    };
  }
}

export function buildMiniStyleThumbSvg(features, colors = {}, size = 180) {
  const cPaper = toCssHex(colors.paper, '#f5f5f4');
  const cWater = toCssHex(colors.water, '#d9e8f5');
  const cGreen = toCssHex(colors.green, '#dce5d5');
  const cRoad = toCssHex(colors.road, '#ffffff');
  const cRoadCasing = toCssHex(colors.roadCasing, '');
  const cBldg = toCssHex(colors.building || colors.ink, '#27272a');
  const cInk = toCssHex(colors.ink, '#27272a');
  const cTree = toCssHex(colors.tree, cGreen);
  const cSite = toCssHex(colors.site, cInk);
  const pal = Array.isArray(colors.buildingPalette) && colors.buildingPalette.length
    ? colors.buildingPalette.map((x) => toCssHex(x, cBldg))
    : null;
  const cx = size * 0.5, cy = size * 0.5, R = size * 0.44;
  const rM = 500;
  const sc = R / rM;
  const toPt = ([x, y]) => `${(cx + x * sc).toFixed(1)},${(cy - y * sc).toFixed(1)}`;
  const cid = `stclip-${Math.random().toString(36).slice(2, 8)}`;

  const parts = [];
  let bCount = 0;
  for (const f of features || []) {
    if (f.layer === 'water' && f.rings?.[0]) {
      parts.push(`<polygon points="${f.rings[0].map(toPt).join(' ')}" fill="${cWater}"/>`);
    } else if (f.layer === 'green' && f.rings?.[0]) {
      parts.push(`<polygon points="${f.rings[0].map(toPt).join(' ')}" fill="${cGreen}"/>`);
    } else if ((f.layer === 'roads' || f.layer === 'roads-primary') && f.rings?.[0]?.length >= 2) {
      const pts = f.rings[0].map(toPt).join(' ');
      const sw = f.layer === 'roads-primary' ? 1.9 : 1.0;
      if (cRoadCasing) parts.push(`<polyline points="${pts}" fill="none" stroke="${cRoadCasing}" stroke-width="${(sw + 0.5).toFixed(1)}"/>`);
      parts.push(`<polyline points="${pts}" fill="none" stroke="${cRoad}" stroke-width="${sw}"/>`);
    } else if (f.layer === 'trees' && f.center && size >= 150) {
      parts.push(`<circle cx="${(cx + f.center[0] * sc).toFixed(1)}" cy="${(cy - f.center[1] * sc).toFixed(1)}" r="${Math.max(0.8, 2.2 * sc).toFixed(1)}" fill="${cTree}" fill-opacity="0.8"/>`);
    } else if ((f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') && f.rings?.[0] && bCount < 550) {
      const fillCol = pal ? pal[(bCount * 7 + Math.round(Math.abs(f.center?.[0] || 0))) % pal.length] : cBldg;
      bCount++;
      parts.push(`<polygon points="${f.rings[0].map(toPt).join(' ')}" fill="${fillCol}" stroke="${cInk}" stroke-width="0.28"/>`);
    }
  }

  return `<svg viewBox="0 0 ${size} ${size}" style="width:100%;height:auto;display:block">
    <defs><clipPath id="${cid}"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath></defs>
    <rect width="${size}" height="${size}" fill="transparent"/>
    <g clip-path="url(#${cid})">
      <circle cx="${cx}" cy="${cy}" r="${R}" fill="${cPaper}"/>
      ${parts.join('')}
    </g>
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${cInk}" stroke-width="1"/>
    <circle cx="${cx}" cy="${cy}" r="${(size >= 150 ? 3.2 : 2.2)}" fill="${cSite}" stroke="${cPaper}" stroke-width="1"/>
  </svg>`;
}

export function openProjectsModal(state, { openModal, closeModal, onLoadSite, showToast }) {
  const getSaved = () => JSON.parse(localStorage.getItem('formatlas_saved_places') || '[]');
  const render = (mb) => {
    const saved = getSaved();
    mb.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--cad-line)">
        <div style="display:flex;align-items:center;gap:8px">
          <b style="font-size:12px">DỰ ÁN ${saved.length} / 20</b>
          <span class="ws-pill">✔ Lưu Cục Bộ &amp; Đồng Bộ Trình Duyệt</span>
        </div>
        <button class="pill-btn cad-rect-btn" id="prj-new-btn">+ Dự Án Mới</button>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:14px">
        <input class="fa-input" id="prj-name-inp" value="${state.siteName}" placeholder="Tên dự án..."/>
        <button class="pill-btn primary cad-rect-btn" id="prj-save-now" style="white-space:nowrap">Lưu Hiện Tại</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:7px">
        ${saved.length ? saved.map((p, i) => `
          <div style="border:1px solid var(--cad-line);border-radius:10px;padding:9px 12px;background:var(--cad-elevated);display:flex;align-items:center;justify-content:space-between;gap:10px">
            <div>
              <div style="font-size:12px;font-weight:700">${p.name}</div>
              <div style="font-size:10px;color:var(--cad-muted);font-family:var(--font-mono)">${p.lat.toFixed(4)}°N, ${p.lon.toFixed(4)}°E · Ø ${(p.radiusM || 500) * 2} m · ${p.shape || 'circle'}</div>
            </div>
            <div style="display:flex;gap:5px">
              <button class="pill-btn primary cad-rect-btn prj-open" data-idx="${i}">Mở</button>
              <button class="pill-btn cad-rect-btn prj-del" data-idx="${i}">Xóa</button>
            </div>
          </div>`).join('') : '<div style="padding:28px;text-align:center;color:var(--cad-muted);font-size:11.5px;border:1px dashed var(--cad-line-strong);border-radius:10px">Chưa Có Dự Án Đã Lưu. Nhập tên và bấm <b>Lưu Hiện Tại</b>.</div>'}
      </div>`;

    mb.querySelector('#prj-save-now').onclick = () => {
      const name = mb.querySelector('#prj-name-inp').value.trim() || state.siteName;
      state.siteName = name;
      const list = getSaved();
      list.unshift({ name, lat: state.lat, lon: state.lon, radiusM: state.radiusM, shape: state.shape, savedAt: new Date().toISOString() });
      localStorage.setItem('formatlas_saved_places', JSON.stringify(list.slice(0, 20)));
      render(mb);
      showToast?.(`Đã Lưu Dự Án: ${name}`);
    };
    mb.querySelector('#prj-new-btn').onclick = () => {
      closeModal();
      document.getElementById('inp-search')?.focus();
      showToast?.('Nhập Địa Điểm Hoặc Chọn Từ Danh Sách 63 Tỉnh/Thành');
    };
    mb.querySelectorAll('.prj-open').forEach((b) => {
      b.onclick = () => {
        const p = getSaved()[Number(b.dataset.idx)];
        if (!p) return;
        state.lat = p.lat; state.lon = p.lon; state.siteName = p.name; state.radiusM = p.radiusM || 500; state.shape = p.shape || 'circle';
        closeModal();
        onLoadSite?.();
      };
    });
    mb.querySelectorAll('.prj-del').forEach((b) => {
      b.onclick = () => {
        const list = getSaved();
        list.splice(Number(b.dataset.idx), 1);
        localStorage.setItem('formatlas_saved_places', JSON.stringify(list));
        render(mb);
      };
    });
  };
  openModal('DỰ ÁN CỦA BẠN', '<div id="prj-host"></div>', render);
}

export function openStyleGalleryModal(state, { openModal, closeModal, onApplyStyle, onClearStyle, showToast }) {
  const styles = state.presentations?.styles || [];
  const packs = state.presentations?.diagrams || [];
  let activeTab = 'styles';
  let activeCat = 'all';
  let sortBy = 'rec';
  let q = '';
  let previewItem = state.activeStyle || styles.find((s) => s.id === 'pres-baus') || styles[0] || { id: 'suushka', vi: 'Suushka · Study', colors: { paper: '#f5f5f4', ink: '#1f2933', water: '#d9e8f5', green: '#dce5d5', road: '#ffffff', building: '#e2e2e0' } };

  const catLabels = [
    ['all', 'Tất Cả'], ['studio', 'Studio & Mô Hình'], ['art', 'Nghệ Thuật'],
    ['print', 'In Ấn & Nét Bút'], ['material', 'Chất Liệu'], ['tradition', 'Truyền Thống'],
    ['dark', 'Nền Tối'], ['building', 'Công Trình'], ['green', 'Cảnh Quan'],
    ['water', 'Mặt Nước'], ['traffic', 'Giao Thông'], ['basic', 'Cơ Bản'],
  ];

  const BADGE_MAP = {
    tradition: 'Truyền Thống',
    material: 'Chất Liệu',
    print: 'In Ấn',
    art: 'Nghệ Thuật',
    dark: 'Nền Tối',
    studio: 'Studio',
    building: 'Công Trình',
    green: 'Cảnh Quan',
    water: 'Mặt Nước',
    traffic: 'Giao Thông',
    heritage: 'Di Sản',
    amenity: 'Tiện Ích',
    basic: 'Cơ Bản',
  };

  const getPrimaryBadge = (it) => {
    const tokens = String(it.category || '').toLowerCase().split(/\s+/).filter(Boolean);
    for (const k of ['tradition', 'material', 'print', 'art', 'dark', 'studio', 'building', 'green', 'water', 'traffic', 'heritage', 'amenity', 'basic']) {
      if (tokens.includes(k)) return BADGE_MAP[k];
    }
    return isDarkHex(it.colors?.paper) ? 'Nền Tối' : 'Cơ Bản';
  };

  const isDarkHex = (hex) => {
    const clean = toCssHex(hex, '#f5f5f4').replace('#', '');
    if (clean.length < 6) return false;
    const r = parseInt(clean.slice(0, 2), 16), g = parseInt(clean.slice(2, 4), 16), b = parseInt(clean.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) < 110;
  };

  const render = (mb) => {
    const rawList = activeTab === 'styles' ? styles : packs;
    const matchesCat = (it, catKey) => {
      if (catKey === 'all') return true;
      const catStr = `${it.category || ''}`.toLowerCase();
      if (catKey === 'dark') return Boolean(it.dark || catStr.includes('dark') || isDarkHex(it.colors?.paper));
      return catStr.includes(catKey) || String(it.vi || '').toLowerCase().includes(catKey);
    };
    const filtered = rawList
      .filter((it) => {
        if (!matchesCat(it, activeCat)) return false;
        if (q && !`${it.vi || ''} ${it.en || ''} ${it.desc || ''} ${it.id || ''}`.toLowerCase().includes(q.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => (sortBy === 'az' ? String(a.vi || a.id).localeCompare(String(b.vi || b.id), 'vi') : 0));

    const cols = previewItem?.colors || {};
    const swatches = [
      ['Nền', toCssHex(cols.paper, '#f5f5f4')],
      ['Đường', toCssHex(cols.road, '#ffffff')],
      ['Xanh', toCssHex(cols.green, '#dce5d5')],
      ['Nước', toCssHex(cols.water, '#d9e8f5')],
      ['Công Trình', toCssHex(cols.building, '#dcdde0')],
      ['Nét', toCssHex(cols.ink, '#1f2933')],
    ];

    mb.innerHTML = `
      <div class="analysis-2col" style="grid-template-columns:1fr 1.18fr;gap:16px">
        <div style="display:flex;flex-direction:column;gap:10px">
          <div style="border:1px solid var(--cad-line);border-radius:12px;padding:12px;background:${isDarkHex(cols.paper) ? '#181a1f' : '#f8f7f3'}">
            ${buildMiniStyleThumbSvg(state.features, cols, 340)}
            <div style="display:flex;justify-content:space-between;font-size:10px;color:${isDarkHex(cols.paper) ? '#cbd5e1' : '#52525b'};margin-top:6px">
              <span>0 — ${state.radiusM || 500} m</span><span>${state.siteName}</span>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:4px">
            ${swatches.map(([lbl, hex]) => `<div style="border:1px solid var(--cad-line);border-radius:6px;padding:4px;text-align:center;font-size:9px;font-family:var(--font-mono)"><div style="height:12px;border-radius:3px;background:${hex};border:1px solid rgba(0,0,0,.1);margin-bottom:2px"></div><div style="color:var(--cad-muted);font-size:8px">${lbl}</div>${hex.slice(0, 7)}</div>`).join('')}
          </div>
          <div style="display:flex;flex-direction:column;gap:4px">
            <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px">
              <b style="font-size:14px">${titleCaseVi(previewItem.vi || previewItem.id)}</b>
              ${previewItem.en ? `<span style="font-size:11px;color:var(--cad-muted)">${previewItem.en}</span>` : ''}
            </div>
            ${previewItem.desc ? `<div style="font-size:11px;color:var(--cad-muted);line-height:1.4">${previewItem.desc}</div>` : ''}
          </div>
          <div style="display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap">
            ${state.activeStyle ? `<button class="pill-btn cad-rect-btn" id="sg-reset-style">Mặc Định</button>` : ''}
            <button class="pill-btn ${activeTab === 'styles' ? 'primary' : ''} cad-rect-btn" id="sg-app-style">Áp Dụng Style</button>
            ${activeTab === 'packs' ? `<button class="pill-btn primary cad-rect-btn" id="sg-app-both">Áp Dụng Style + Diagram</button>` : ''}
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;max-height:66vh">
          <div class="seg-group" style="width:100%">
            <button class="seg-btn accent-active ${activeTab === 'styles' ? 'active' : ''}" id="sg-t-styles" style="flex:1">Phong Cách (${styles.length})</button>
            <button class="seg-btn accent-active ${activeTab === 'packs' ? 'active' : ''}" id="sg-t-packs" style="flex:1">Bộ Diagram (${packs.length})</button>
          </div>
          <div class="search-row">
            <select class="fa-select" id="sg-sort" style="width:110px"><option value="rec" ${sortBy === 'rec' ? 'selected' : ''}>Đề Xuất</option><option value="az" ${sortBy === 'az' ? 'selected' : ''}>Tên A–Z</option></select>
            <input class="fa-input" id="sg-search" placeholder="Tìm ${filtered.length} Phong Cách..." value="${q}"/>
            <button class="pill-btn primary cad-rect-btn" id="sg-find">Tìm</button>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:4px">
            ${catLabels.filter(([k]) => k === 'all' || rawList.some((it) => matchesCat(it, k))).map(([k, lbl]) => {
              const cnt = k === 'all' ? rawList.length : rawList.filter((it) => matchesCat(it, k)).length;
              return `<button class="cat-pill sg-cat ${activeCat === k ? 'active' : ''}" data-c="${k}">${lbl} (${cnt})</button>`;
            }).join('')}
          </div>
          <div style="overflow-y:auto;display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-right:4px">
            ${filtered.map((it) => {
              const c = it.colors || {};
              const isAct = state.activeStyle?.id === it.id;
              return `<button class="style-card sg-item ${previewItem?.id === it.id ? 'active' : ''}" data-id="${it.id}" title="${it.desc || it.vi || ''}">
                <div style="height:78px;overflow:hidden;border-radius:6px;background:${toCssHex(c.paper, '#f5f5f4')}">${buildMiniStyleThumbSvg(state.features, c, 96)}</div>
                <div class="style-swatches">
                  <span style="background:${toCssHex(c.paper, '#f5f5f4')}"></span>
                  <span style="background:${toCssHex(c.building || c.ink, '#1f2933')}"></span>
                  <span style="background:${toCssHex(c.water, '#d9e8f5')}"></span>
                  <span style="background:${toCssHex(c.green, '#dce5d5')}"></span>
                  <span style="background:${toCssHex(c.site || c.ink, '#e8301b')}"></span>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:4px">
                  <b style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${titleCaseVi(it.vi || it.name || it.id)}</b>
                  <span class="diagram-tag" style="${isAct ? 'background:#111827;color:#fff' : ''}">${isAct ? 'Đang Dùng' : getPrimaryBadge(it)}</span>
                </div>
              </button>`;
            }).join('')}
          </div>
        </div>
      </div>`;

    mb.querySelector('#sg-t-styles').onclick = () => { activeTab = 'styles'; activeCat = 'all'; render(mb); };
    mb.querySelector('#sg-t-packs').onclick = () => { activeTab = 'packs'; activeCat = 'all'; render(mb); };
    mb.querySelector('#sg-sort').onchange = (e) => { sortBy = e.target.value; render(mb); };
    mb.querySelector('#sg-find').onclick = () => { q = mb.querySelector('#sg-search').value; render(mb); };
    mb.querySelector('#sg-search').onkeydown = (e) => { if (e.key === 'Enter') { q = e.target.value; render(mb); } };
    mb.querySelectorAll('.sg-cat').forEach((b) => { b.onclick = () => { activeCat = b.dataset.c; render(mb); }; });
    mb.querySelectorAll('.sg-item').forEach((b) => {
      b.onclick = () => {
        previewItem = rawList.find((x) => x.id === b.dataset.id) || previewItem;
        render(mb);
      };
    });
    const resetBtn = mb.querySelector('#sg-reset-style');
    if (resetBtn) {
      resetBtn.onclick = () => {
        onClearStyle?.();
        closeModal();
        showToast?.('Đã Khôi Phục Phong Cách Mặc Định');
      };
    }
    const apply = (withDiag) => {
      onApplyStyle?.(previewItem, activeTab === 'packs' && withDiag);
      closeModal();
      showToast?.(`Phong Cách: ${titleCaseVi(previewItem.vi || previewItem.id)}`);
    };
    mb.querySelector('#sg-app-style').onclick = () => apply(false);
    const appBoth = mb.querySelector('#sg-app-both');
    if (appBoth) appBoth.onclick = () => apply(true);
  };

  openModal('STYLE · KHO PHONG CÁCH & BỘ DIAGRAM', '<div id="sg-host"></div>', render);
}

export function openSourcesModal(state, { openModal }) {
  const sources = [
    { cat: 'vec', name: 'Overture Maps · Công Trình, Địa Điểm & Giao Thông', scope: 'Vùng VN', res: 'Vector footprints & heights (1:1,000)', lic: 'ODbL 1.0 / CDLA Permissive 2.0', desc: 'Mặt bằng công trình, phân loại chức năng và mạng lưới đô thị độ chính xác cao.' },
    { cat: 'vec', name: 'Google Open Buildings · Chiều Cao AI 2.5D', scope: 'Vùng VN', res: '0.5 m satellite inference (2.5D height)', lic: 'CC BY 4.0 · Google Research', desc: 'Chiều cao công trình suy luận từ ảnh vệ tinh đa thời gian; chỉ bù khi thiếu chiều cao gốc.' },
    { cat: 'vec', name: 'OpenStreetMap · Vector Trực Tiếp 12 Nhóm Lớp', scope: 'Toàn Cầu Trực Tiếp', res: 'Global vector survey (buildings, transit, POIs, landuse)', lic: 'ODbL 1.0', desc: 'Đọc trực tiếp qua Overpass API theo ranh nghiên cứu đã chọn.' },
    { cat: 'dem', name: 'GEDTM30 Terrain DEM & Đường Đồng Mức', scope: 'Vùng VN', res: '30 m elevation + bilinear smoothing', lic: 'CC BY 4.0', desc: 'Mô hình số độ cao địa hình phục vụ Mặt Cắt Địa Hình, Độ Dốc & Cắt Laser.' },
    { cat: 'cli', name: 'Climate.OneBuilding.org · TMYx (36 Trạm VN 2011–2025)', scope: 'Toàn Cầu Trực Tiếp', res: '8760 giờ / năm (TMYx)', lic: 'OneBuilding TMYx Open License', desc: `Trạm đang gắn: ${state.station?.station || 'Ha.Dong'} · Nhiệt độ, Độ ẩm, Bức xạ GHI/DNI/DHI & Hoa Gió 4 mùa.` },
    { cat: 'env', name: 'Fathom / RP100 Hazard · Nguy Cơ Ngập 100 Năm', scope: 'Vùng VN', res: 'Hydrological flood depth grid', lic: 'Research / Prebundled Atlas', desc: 'Lưới mô phỏng chiều sâu ngập lụt chu kỳ lặp 100 năm kết hợp mặt nước tự nhiên.' },
    { cat: 'env', name: 'Landsat LST & Sentinel-2 NDVI & WorldPop', scope: 'Vùng VN', res: '10–100 m multispectral + population raster', lic: 'USGS / Copernicus ESA / CC BY 4.0', desc: 'Nhiệt độ bề mặt (LST), chỉ số thực vật NDVI và mật độ dân cư tách trừ mặt nước.' },
  ];
  let cat = 'all';

  const render = (mb) => {
    const list = sources.filter((s) => cat === 'all' || s.cat === cat);
    mb.innerHTML = `
      <div class="analysis-2col" style="grid-template-columns:1fr 1.25fr;gap:14px">
        <div style="border:1px solid var(--cad-line);border-radius:12px;padding:12px;background:#f8f7f4;display:flex;flex-direction:column;gap:8px">
          ${buildMiniStyleThumbSvg(state.features, {}, 320)}
          <div style="font-size:11px;font-weight:700">${state.siteName} · ${state.lat.toFixed(4)}°N, ${state.lon.toFixed(4)}°E · R=${state.radiusM} m</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <span class="ws-pill">${sources.length} Nguồn Đang Dùng</span>
            <span class="ws-pill">ODbL · CC BY 4.0 · OpenFreeMap</span>
          </div>
          <button class="pill-btn cad-rect-btn" id="src-dl-json">↓ Xuất Hồ Sơ Nguồn Khu Đất (.JSON)</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:66vh">
          <div style="display:flex;flex-wrap:wrap;gap:4px">
            ${[['all', 'Tất Cả'], ['vec', 'Vector Đô Thị'], ['dem', 'Địa Hình DEM'], ['cli', 'Nắng · Gió · TMYx'], ['env', 'Môi Trường & Vệ Tinh']].map(([k, lbl]) => `<button class="cat-pill src-cat ${cat === k ? 'active' : ''}" data-c="${k}">${lbl}</button>`).join('')}
          </div>
          <div style="overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px">
            ${list.map((s) => `
              <div style="border:1px solid var(--cad-line);border-radius:10px;padding:10px 12px;background:var(--cad-card-solid)">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px">
                  <b style="font-size:12px">${s.name}</b>
                  <span class="ws-pill">${s.scope}</span>
                </div>
                <div style="font-size:10px;color:var(--cad-muted);margin-top:4px"><b>Độ Phân Giải:</b> ${s.res} · <b>Giấy Phép:</b> ${s.lic}</div>
                <div style="font-size:10.5px;margin-top:4px;line-height:1.45">${s.desc}</div>
              </div>`).join('')}
          </div>
        </div>
      </div>`;

    mb.querySelectorAll('.src-cat').forEach((b) => { b.onclick = () => { cat = b.dataset.c; render(mb); }; });
    mb.querySelector('#src-dl-json').onclick = () => exportLayoutJson(state);
  };
  openModal('NGUỒN DỮ LIỆU & XUẤT XỨ', '<div id="src-host"></div>', render);
}

export function openSettingsModal(state, { openModal, onApplySetting }) {
  ensureAppSettings(state);
  const s = state.settings;
  const render = (mb) => {
    mb.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;max-width:600px;margin:0 auto">
        <div class="ws-card">
          <div class="ws-card-head"><span class="ws-card-title">NGÔN NGỮ</span><span style="font-size:10px;color:var(--cad-muted)">Giao Diện &amp; Bản Vẽ</span></div>
          <div class="seg-group" style="width:100%">
            <button class="seg-btn accent-active stg-lang ${state.lang === 'vi' ? 'active' : ''}" data-l="vi" style="flex:1">Tiếng Việt</button>
            <button class="seg-btn accent-active stg-lang ${state.lang === 'en' ? 'active' : ''}" data-l="en" style="flex:1">English</button>
          </div>
        </div>
        <div class="ws-card">
          <div class="ws-card-head"><span class="ws-card-title">ĐƠN VỊ ĐO</span><span style="font-size:10px;color:var(--cad-muted)">Kích Thước, Diện Tích &amp; Nhiệt Độ</span></div>
          <div class="seg-group" style="width:100%">
            <button class="seg-btn accent-active stg-unit ${s.unit === 'metric' ? 'active' : ''}" data-u="metric" style="flex:1">Hệ Mét · m, °C</button>
            <button class="seg-btn accent-active stg-unit ${s.unit === 'imperial' ? 'active' : ''}" data-u="imperial" style="flex:1">Hệ Anh · ft, °F</button>
          </div>
        </div>
        <div class="ws-card">
          <div class="ws-card-head"><span class="ws-card-title">KIỂU LƯỚI CAD</span><span style="font-size:10px;color:var(--cad-muted)">Hiển Thị Lưới Chuẩn Trên Mặt Bằng 2D</span></div>
          <div class="seg-group" style="width:100%">
            <button class="seg-btn accent-active stg-grid ${s.cadGrid === 'solid' ? 'active' : ''}" data-g="solid" style="flex:1">Nét Liền</button>
            <button class="seg-btn accent-active stg-grid ${s.cadGrid === 'cross' ? 'active' : ''}" data-g="cross" style="flex:1">Chữ Thập (+)</button>
            <button class="seg-btn accent-active stg-grid ${s.cadGrid === 'off' ? 'active' : ''}" data-g="off" style="flex:1">Tắt</button>
          </div>
        </div>
        <div class="ws-card">
          <div class="ws-card-head"><span class="ws-card-title">TỶ LỆ IN MẶC ĐỊNH</span><span style="font-size:10px;color:var(--cad-muted)">Tính Khổ Giấy Thực Tế (mm) Tại Thẻ AREA</span></div>
          <div class="seg-group" style="width:100%">
            ${[500, 1000, 2000, 5000].map((v) => `<button class="seg-btn accent-active stg-sc ${(state.printScale || 2000) === v ? 'active' : ''}" data-s="${v}" style="flex:1">1:${v}</button>`).join('')}
          </div>
        </div>
        <div class="ws-card">
          <div class="ws-card-head"><span class="ws-card-title">CHẾ ĐỘ ĐỊA HÌNH 3D</span><span style="font-size:10px;color:var(--cad-muted)">Mô Hình Địa Hình &amp; Đế Maquette</span></div>
          <div class="seg-group" style="width:100%">
            <button class="seg-btn accent-active stg-tr ${s.terrain3d === 'stepped' ? 'active' : ''}" data-t="stepped" style="flex:1">Bậc Thang</button>
            <button class="seg-btn accent-active stg-tr ${s.terrain3d === 'smooth' ? 'active' : ''}" data-t="smooth" style="flex:1">Mượt Liên Tục</button>
            <button class="seg-btn accent-active stg-tr ${s.terrain3d === 'flat' ? 'active' : ''}" data-t="flat" style="flex:1">Đế Phẳng</button>
          </div>
        </div>
      </div>`;

    mb.querySelectorAll('.stg-lang').forEach((b) => { b.onclick = () => { state.lang = b.dataset.l; onApplySetting?.('lang', state.lang); render(mb); }; });
    mb.querySelectorAll('.stg-unit').forEach((b) => { b.onclick = () => { s.unit = b.dataset.u; onApplySetting?.('unit', s.unit); render(mb); }; });
    mb.querySelectorAll('.stg-grid').forEach((b) => { b.onclick = () => { s.cadGrid = b.dataset.g; state.base.showGrid = s.cadGrid !== 'off'; onApplySetting?.('cadGrid', s.cadGrid); render(mb); }; });
    mb.querySelectorAll('.stg-sc').forEach((b) => { b.onclick = () => { state.printScale = Number(b.dataset.s); s.printScale = state.printScale; onApplySetting?.('scale', state.printScale); render(mb); }; });
    mb.querySelectorAll('.stg-tr').forEach((b) => { b.onclick = () => { s.terrain3d = b.dataset.t; if (state.model3dCfg) state.model3dCfg.terrain = s.terrain3d; onApplySetting?.('terrain3d', s.terrain3d); render(mb); }; });
  };
  openModal('CÀI ĐẶT', '<div id="stg-host"></div>', render);
}

export function openRegionCatalogModal(state, { openModal, closeModal, onSelectRegion }) {
  openModal('VÙNG DỮ LIỆU ĐÃ XUẤT BẢN', `
    <div style="display:flex;flex-direction:column;gap:8px">
      <div style="font-size:11px;color:var(--cad-muted)">Chọn vùng dữ liệu đô thị ghép sẵn hoặc ép nạp trực tiếp từ OpenStreetMap / Overture cho vị trí hiện tại.</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        ${REGIONAL_DATASETS.map((r) => `
          <div style="border:1px solid var(--cad-line);border-radius:10px;padding:10px;background:var(--cad-elevated);display:flex;justify-content:space-between;align-items:center;gap:8px">
            <div>
              <b style="font-size:12px">${r.name}</b>
              <div style="font-size:10px;color:var(--cad-muted);margin-top:2px">${r.bldgs} công trình · ${r.size}</div>
              <div style="font-size:9.5px;color:#15803d;margin-top:2px">${r.status}</div>
            </div>
            <button class="pill-btn primary cad-rect-btn reg-go" data-rid="${r.id}">Nạp</button>
          </div>`).join('')}
      </div>
      <button class="pill-btn cad-rect-btn" id="reg-live-osm">↻ Tải Lại Dữ Liệu Khu Đất Hiện Tại (${state.siteName})</button>
    </div>`, (mb) => {
    mb.querySelectorAll('.reg-go').forEach((b) => {
      b.onclick = () => {
        const reg = REGIONAL_DATASETS.find((x) => x.id === b.dataset.rid);
        if (!reg) return;
        closeModal();
        onSelectRegion?.(reg);
      };
    });
    mb.querySelector('#reg-live-osm').onclick = () => { closeModal(); onSelectRegion?.(null); };
  });
}

export async function exportAllDiagramsZip(state, showToast) {
  if (!state.features?.length) {
    showToast?.('Vui Lòng Nạp Khu Đất Trước Khi Xuất Bộ Diagram (.ZIP)', true);
    return;
  }
  const packs = (state.presentations?.diagrams || []).map((p) => ({
    id: `pack:${p.id}`,
    rawId: p.id,
    diagId: p.id.replace('ga-diagram-', ''),
    vi: titleCaseVi(p.vi || p.name || p.id),
    kind: 'pack',
    packObj: p,
  }));
  const list = [...DIAGRAMS.filter((d) => d.kind !== 'pack'), ...packs];
  showToast?.(`Đang Xuất Tất Cả ${list.length} Diagram (${state.viewMode === '3d' ? '3D' : '2D'} PNG + SVG)...`);
  const zip = new JSZip();
  const fallbackCanvas = document.createElement('canvas');
  const prevDiagKey = state.activeDiagramKey;
  const prevDiag = state.activeDiagram;
  const prevDiagObj = state.activeDiagramObj;
  const prevPack = state.activePack;
  const prevStyle = state.activeStyle;
  const prevAnalysis = state.lastAnalysis;
  const vpCtrl = window.__faViewportCtrl;
  const useLiveVp = Boolean(vpCtrl?.ready && state.activeStudioTab !== 'stack');

  try {
    const { composeExportWithFooter } = await import('./exporters.js');
    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      if (d.kind === 'pack') {
        state.activeDiagramKey = d.id;
        state.activeDiagram = d.diagId;
        state.activeDiagramObj = { id: d.diagId, vi: d.vi };
        state.activePack = d.packObj || null;
        if (d.packObj?.colors) state.activeStyle = { id: d.rawId, vi: d.vi, colors: d.packObj.colors };
      } else {
        state.activeDiagramKey = d.id;
        state.activeDiagram = d.id;
        state.activeDiagramObj = d;
        state.activePack = null;
        state.activeStyle = prevStyle;
      }

      let analysis;
      let srcCanvas = null;
      if (useLiveVp) {
        analysis = vpCtrl.renderDiagram(true);
        await new Promise((r) => setTimeout(r, 45));
        srcCanvas = await vpCtrl.captureViewportCanvasAsync(1440);
      } else {
        analysis = computeDiagramAnalysis(state);
      }
      state.lastAnalysis = analysis;

      if (!srcCanvas) {
        renderDiagramToCanvas(fallbackCanvas, state, analysis, 1440);
        srcCanvas = fallbackCanvas;
      }
      const outCanvas = composeExportWithFooter(srcCanvas, state, analysis, 1440);
      const safeName = `${String(i + 1).padStart(2, '0')}_${d.kind === 'pack' ? d.rawId : d.id}`;
      const pngBlob = await new Promise((res) => outCanvas.toBlob(res, 'image/png'));
      if (pngBlob) zip.file(`PNG/${safeName}.png`, pngBlob);
      zip.file(`SVG/${safeName}.svg`, buildExportSvgString(state, analysis));

      if ((i + 1) % 5 === 0 || i === list.length - 1) {
        showToast?.(`Đang Đóng Gói Diagram ${i + 1}/${list.length}...`);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
  } finally {
    state.activeDiagramKey = prevDiagKey;
    state.activeDiagram = prevDiag;
    state.activeDiagramObj = prevDiagObj;
    state.activePack = prevPack;
    state.activeStyle = prevStyle;
    state.lastAnalysis = prevAnalysis;
    if (useLiveVp) vpCtrl.renderDiagram(true);
  }

  const m = state.metrics || {};
  zip.file('Site_Metrics.csv', `Metric,Value\nSite,${state.siteName}\nBCR,${(m.bcr || 0).toFixed(2)}%\nFAR,${(m.far || 0).toFixed(2)}\nBuildings,${m.bldgCount || 0}\nAvgHeight,${(m.avgHeight || 0).toFixed(1)}m\nRoad_km,${((m.roadM || 0) / 1000).toFixed(2)}\n`);
  zip.file('Layout.json', JSON.stringify({ site: state.siteName, lat: state.lat, lon: state.lon, radiusM: state.radiusM, layerMap: state.layerMap }, null, 2));
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `archiGram_All_${list.length}_Diagrams_${Date.now()}.zip`;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 2000);
  showToast?.(`Đã Xuất Đủ ${list.length} Diagram (PNG + SVG) Trong File .ZIP`);
}

const I18N_MAP = {
  vi: {
    'cmd-intro': 'GIỚI THIỆU', 'cmd-projects': 'DỰ ÁN', 'cmd-styles': 'PHONG CÁCH', 'cmd-sources': 'NGUỒN',
    'cmd-settings': 'CÀI ĐẶT', 'cmd-guide': 'HƯỚNG DẪN', 'btn-3d-modal': 'Mô Hình 3D',
    'btn-reload-top': 'Tải Lại', 'btn-fetch-site': 'Nạp Khu Đất', 'btn-place-plot': 'Đặt Khu Đất',
  },
  en: {
    'cmd-intro': 'INTRO', 'cmd-projects': 'PROJECTS', 'cmd-styles': 'STYLE', 'cmd-sources': 'SOURCE',
    'cmd-settings': 'SETTINGS', 'cmd-guide': 'HELP', 'btn-3d-modal': '3D Model',
    'btn-reload-top': 'Reload', 'btn-fetch-site': 'Load Site', 'btn-place-plot': 'Place Plot',
  },
};

export function applyLanguageUi(lang) {
  document.documentElement.lang = lang === 'en' ? 'en' : 'vi';
  const dict = I18N_MAP[lang === 'en' ? 'en' : 'vi'];
  Object.entries(dict).forEach(([id, txt]) => {
    const el = document.getElementById(id);
    if (!el) return;
    const lbl = el.querySelector('.btn-lbl');
    if (lbl) lbl.textContent = txt;
    else el.textContent = txt;
  });
  const tabLabels = lang === 'en'
    ? { diagram: 'Diagrams', stack: 'Exploded', metrics: 'Statistics', analysis: 'Analysis', laser: 'Laser Cut', section: 'Section', report: 'Report' }
    : { diagram: 'Diagram', stack: 'Phân Lớp', metrics: 'Thống Kê', analysis: 'Phân Tích', laser: 'Cắt Laser', section: 'Mặt Cắt', report: 'Báo Cáo' };
  document.querySelectorAll('.studio-tab').forEach((t) => {
    const sp = t.querySelector('span');
    if (sp && tabLabels[t.dataset.tab]) sp.textContent = tabLabels[t.dataset.tab];
  });
  document.getElementById('lang-vi')?.classList.toggle('active', lang !== 'en');
  document.getElementById('lang-en')?.classList.toggle('active', lang === 'en');
}

// FormAtlas Web v2 — 100% Web v2 Parity (Defaults, GPU MapLibre 2D/3D Positron, WebWorker, 0% Account Gates)

import './styles/workspace.css';
import {
  DIAGRAMS,
  LAYER_GROUPS,
  SUGGESTED_CITIES,
  buildFeaturesFromMapTiles,
  clipFeaturesToBoundary,
  computeSiteMetrics,
  fetchOverpassSite,
  fetchOvertureBuildings,
  generateSyntheticDemoSite,
  loadEnvironmentBundle,
  loadPresentationsData,
  loadSampleSite,
  mergeFeaturesUnique,
  ringAreaM2,
  ringCentroid,
  titleCaseVi,
  toCssHex,
} from './data/catalog.js';
import { findNearestStation, loadClimateDatabase } from './engine/climate.js';
import { SEASONS, computeDayNightFilter, computeSolarPosition, daysInMonth } from './engine/solar.js';
import { MapViewportController } from './engine/mapViewport.js';
import { LayerStackController, createDefaultStackState } from './engine/layerStackCanvas.js';
import { ThreeStudioModalViewer } from './engine/threeStudio.js';
import { IntroShowcaseController } from './engine/introShowcase.js';
import { xmasMusic } from './engine/xmasMusic.js';
import { universalColorPicker } from './engine/colorPickerPopover.js';
import { buildSundialSvg, renderStudioTabContent } from './engine/studioPanels.js';
import { buildLaserSheetSvg, open3DModelingModal } from './engine/studioAnalytics.js';
import {
  REGIONAL_DATASETS,
  applyLanguageUi,
  ensureAppSettings,
  exportAllDiagramsZip,
  openProjectsModal,
  openRegionCatalogModal,
  openSettingsModal,
  openSourcesModal,
  openStyleGalleryModal,
} from './engine/modalsAndChrome.js';
import {
  exportColladaDae,
  exportDxf2D,
  exportGlb3D,
  exportHtmlReport,
  exportLayoutJson,
  exportObjOrRhino,
  exportPng,
  exportPptxStudio,
  exportStl3D,
  exportSvg,
} from './engine/exporters.js';

function createDefaultLayerMap() {
  const map = {};
  for (const grp of LAYER_GROUPS) {
    for (const l of grp.layers) map[l.id] = { ...l };
  }
  return map;
}

const state = {
  lang: new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'vi',
  theme: 'light',
  viewMode: '2d',
  projection: 'isometric',
  projKey: 'isometric',
  lat: 10.7745,
  lon: 106.7215,
  siteName: 'Thủ Thiêm, TP. Hồ Chí Minh',
  shape: 'circle',
  radiusM: 1000,
  printScale: 2000,
  dataSource: 'auto',
  features: [],
  sourceAttribution: 'Overture Maps Foundation · OpenStreetMap · Google Open Buildings · ESA WorldCover · climate.onebuilding.org',
  envBundle: {},
  station: null,
  presentations: { styles: [], diagrams: [] },
  activeStyle: null,
  activeDiagramKey: 'composite',
  activeDiagram: 'composite',
  activeDiagramObj: DIAGRAMS[0],
  activeStudioTab: 'diagram',
  diagramCat: 'all',
  diagramSearch: '',
  sunPeriod: 'day',
  sunMonth: 12,
  sunDay: 17,
  sunDate: '2026-12-17',
  sunHour: 14,
  dayNight: false,
  stackCfg: createDefaultStackState(),
  sectionAngle: 90,
  sectionOffset: 0,
  sectionTerrainMode: 'dem',
  sectionSpanM: 0,
  sectionCenterU: 0,
  showSectionLine: true,
  secOpts: { grid: true, behind: true, extrema: true, center: true, trees: true, streetDetail: true, entourage: true },
  showShadow: true,
  shadowColor: '#2a2e35',
  shadowRatio: 1.4,
  windPeriod: 'annual',
  customRoads: [],
  plot: { placed: false, w: 50, d: 80, rot: 0, cx: 0, cy: 0, color: '#e11d48', fillOpacity: 0.36, showDims: true, ring: null },
  base: {
    showGrid: true,
    gridColor: '#d4d4d8',
    showBoundary: true,
    boundaryColor: '#27272a',
    showCenter: true,
    showMask: true,
    maskColor: '#ffffff',
    paperColor: '#f5f5f4',
    syncContext: true,
    showBasemap: true,
    texturePreset: 'none',
    textureScale: 100,
    textureOpacity: 28,
    customTextures: [],
    builtinTextures: [],
    basemapOpacity: 0.72,
    showMapLabels: false,
  },
  layerMap: createDefaultLayerMap(),
  sim: {
    windFromManual: null,
    windSpeedManual: null,
    windGrid: 24,
    ta: 31.5,
    rh: 68,
    va: 1.8,
    shadeMrt: 31.5,
    sunMrt: 45.5,
    trafficPercent: 100,
    arrowOpacity: 0.68,
    heatmapStyle: 'gradient',
    heatmapBlur: 8,
  },
  metrics: {
    bldgCount: 0, footprintM2: 0, gfaM2: 0, bcr: 0, far: 0, avgHeight: 0, maxHeight: 0,
    greenM2: 0, waterM2: 0, roadM: 0, poiCount: 0, greenPct: 0, waterPct: 0,
    heightBins: {}, floorBins: {}, useAreas: {},
  },
  lastAnalysis: null,
};

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('fa-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

const ICO = {
  search: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
  star: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  sun: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
  moon: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
  cube: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
  panel: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/></svg>',
  download: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  music: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  refresh: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>',
  rotate: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>',
  circle: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/></svg>',
  square: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="1.5"/></svg>',
  poly: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><polygon points="12 3 21 9 17.5 20 6.5 20 3 9"/></svg>',
  crosshair: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
  pen: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  rect: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="6" width="18" height="12" rx="1.5"/></svg>',
  map: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>',
  pin: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
  chart: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 16v-4M12 16V8M16 16v-6"/></svg>',
  chevronL: '<svg class="fa-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
  sliders: '<svg class="fa-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/></svg>',
};

const STUDIO_TAB_ICONS = {
  diagram: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>',
  stack: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/>',
  metrics: '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
  analysis: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  laser: '<path d="M12 2v8"/><path d="M4.93 10.93l1.41 1.41"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="M19.07 10.93l-1.41 1.41"/><path d="M22 22H2"/><path d="M8 22l4-10 4 10"/>',
  section: '<path d="M3 18h18"/><path d="M6 18V8h4v10"/><path d="M14 18V4h4v14"/>',
  report: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
};

function renderShell() {
  const root = document.getElementById('app');
  root.innerHTML = `
  <div id="fa-intro-stage" class="fa-intro-stage"></div>
  <header class="fa-header">
    <div class="fa-header-left">
      <a href="#" class="fa-brand" id="brand-home-btn" onclick="return false" title="Quay Lại Giao Diện Giới Thiệu">
        <img src="./logo.svg" alt="archiGram"/>
        <span>archiGram</span>
      </a>
      <nav class="reference-commands">
        <button class="cmd-btn" id="cmd-intro" style="display:none">GIỚI THIỆU</button>
        <button class="cmd-btn" id="cmd-projects">DỰ ÁN</button>
        <button class="cmd-btn" id="cmd-styles">PHONG CÁCH</button>
        <button class="cmd-btn" id="cmd-sources" style="display:none">NGUỒN</button>
        <button class="cmd-btn" id="cmd-settings">CÀI ĐẶT</button>
        <button class="cmd-btn" id="cmd-guide">HƯỚNG DẪN</button>
      </nav>
    </div>

    <div class="fa-header-right">
      <div class="seg-group">
        <button class="seg-btn active" id="btn-theme-light" title="Giao Diện Sáng">${ICO.sun}</button>
        <button class="seg-btn" id="btn-theme-dark" title="Giao Diện Tối">${ICO.moon}</button>
      </div>
      <div class="reference-view-buttons">
        <button class="seg-btn accent-active active" id="btn-view-2d">2D</button>
        <button class="seg-btn accent-active" id="btn-view-3d">3D</button>
      </div>
      <div class="seg-group" id="proj-group" style="display:none">
        <button class="seg-btn" data-proj="axonometric" title="Trục Đo">TĐ</button>
        <button class="seg-btn active" data-proj="isometric" title="Đẳng Cự">ĐC</button>
        <button class="seg-btn" data-proj="perspective" title="Phối Cảnh">PC</button>
        <button class="seg-btn" data-proj="one-point" title="1 Điểm Tụ">1Đ</button>
        <button class="seg-btn" data-proj="two-point" title="2 Điểm Tụ">2Đ</button>
      </div>
      <button class="pill-btn" id="btn-reset-tilt" style="display:none" title="Đặt Lại Góc Nhìn 3D">${ICO.rotate} Góc</button>
      <button class="pill-btn" id="btn-3d-modal">${ICO.cube}<span class="btn-lbl">Mô Hình 3D</span></button>
      <button class="pill-btn studio-on" id="btn-studio-toggle">${ICO.panel}<span class="btn-lbl">Studio</span></button>
      <div class="seg-group">
        <button class="seg-btn active" id="lang-vi">VI</button>
        <button class="seg-btn" id="lang-en">EN</button>
      </div>

      <div class="dropdown-wrap" style="display:inline-flex">
        <div class="seg-group" style="padding:1px">
          <button class="seg-btn" id="btn-save-proj" style="padding:0 10px">${ICO.download} Xuất</button>
          <button class="seg-btn" id="btn-save-menu" style="padding:0 7px" title="Xuất Bản Vẽ">▾</button>
        </div>
        <div class="dropdown-menu" id="save-dropdown">
          <div style="padding:4px 9px 2px;font-size:9.5px;font-weight:800;color:var(--cad-muted);letter-spacing:0.05em">XUẤT ẢNH &amp; BẢN VẼ</div>
          <button class="dropdown-item" data-exp="png2"><span>Ảnh PNG · 2K (Theo Chế Độ 2D/3D)</span><span class="ws-pill">2048px</span></button>
          <button class="dropdown-item" data-exp="png4"><span>Ảnh PNG · 4K (Theo Chế Độ 2D/3D)</span><span class="ws-pill">4096px</span></button>
          <button class="dropdown-item" data-exp="png8"><span>Ảnh PNG · 8K Siêu Nét</span><span class="ws-pill">7680px</span></button>
          <button class="dropdown-item" data-exp="png3d"><span>Ảnh Phối Cảnh 3D Có Đế Đất</span><span class="ws-pill">PNG 4K</span></button>
          <button class="dropdown-item" data-exp="svg"><span>Vector Đồ Họa (.SVG)</span><span class="ws-pill">Vector</span></button>
          <button class="dropdown-item" data-exp="dxf"><span>Bản Vẽ CAD 2D (.DXF)</span><span class="ws-pill">CAD</span></button>
          <div class="dropdown-sep"></div>
          <div style="padding:4px 9px 2px;font-size:9.5px;font-weight:800;color:var(--cad-muted);letter-spacing:0.05em">XUẤT MÔ HÌNH 3D (KÈM ĐẾ ĐẤT)</div>
          <button class="dropdown-item" data-exp="stl"><span>Mô Hình In 3D (.STL)</span><span class="ws-pill">STL</span></button>
          <button class="dropdown-item" data-exp="dae"><span>Mô Hình SketchUp (.DAE)</span><span class="ws-pill">SKP</span></button>
          <button class="dropdown-item" data-exp="3dm"><span>Mô Hình Rhino (.3DM)</span><span class="ws-pill">Rhino</span></button>
          <button class="dropdown-item" data-exp="glb"><span>Mô Hình glTF 3D (.GLB)</span><span class="ws-pill">glTF</span></button>
          <button class="dropdown-item" data-exp="obj"><span>Mô Hình OBJ Mesh (.OBJ)</span><span class="ws-pill">Mesh</span></button>
          <div class="dropdown-sep"></div>
          <div style="padding:4px 9px 2px;font-size:9.5px;font-weight:800;color:var(--cad-muted);letter-spacing:0.05em">TRÌNH BÀY &amp; DỮ LIỆU</div>
          <button class="dropdown-item" data-exp="pptx"><span>Slide PowerPoint (.PPTX)</span><span class="ws-pill">Slide</span></button>
          <button class="dropdown-item" data-exp="report"><span>Báo Cáo PDF / HTML</span><span class="ws-pill">Dossier</span></button>
          <button class="dropdown-item" data-exp="layout"><span>Lưu Thiết Lập Lớp (.JSON)</span><span class="ws-pill">JSON</span></button>
          <button class="dropdown-item" data-exp="projects"><span>Dự Án &amp; Khu Đất Đã Lưu</span><span class="ws-pill">★</span></button>
        </div>
      </div>

      <button class="cmd-btn" id="btn-reload-top" style="font-size:11.5px;font-weight:600" title="Cập Nhật Dữ Liệu">${ICO.refresh}<span class="btn-lbl">Tải Lại</span></button>
    </div>
  </header>

  <main class="fa-main">
    <aside id="site">
      <div class="ws-card" style="position:relative">
        <div class="search-row">
          <input class="fa-input" id="inp-search" autocomplete="off" placeholder="Tìm địa điểm Việt Nam hoặc tọa độ..." value="Thủ Thiêm, TP. Hồ Chí Minh"/>
          <button class="pill-btn cad-rect-btn" id="btn-search" title="Tìm">${ICO.search}</button>
          <button class="icon-btn" id="btn-fav" title="Lưu Địa Điểm">${ICO.star}</button>
        </div>
        <div id="search-suggest-drop" style="display:none;position:absolute;left:8px;right:8px;top:44px;z-index:850;background:var(--cad-card-solid,#fff);border:1px solid var(--cad-line-strong,#d4d4d4);border-radius:9px;box-shadow:0 12px 28px rgba(15,23,42,0.16);max-height:240px;overflow-y:auto;padding:4px"></div>
      </div>

      <div class="ws-card">
        <div class="ws-card-head">
          <span class="ws-card-title">1. VÙNG PHÂN TÍCH (AREA)</span>
          <span class="ws-pill" id="val-area">784.838 m²</span>
        </div>
        <div class="shape-grid">
          <button class="shape-btn active" data-shape="circle">${ICO.circle}<span>Tròn</span></button>
          <button class="shape-btn" data-shape="square">${ICO.square}<span>Vuông</span></button>
          <button class="shape-btn" data-shape="polygon">${ICO.poly}<span>Đa Giác</span></button>
        </div>
        <div class="meta-line">
          <span id="lbl-diam-kind">Đường Kính</span>
          <div style="display:flex;align-items:center;gap:4px">
            <input type="number" class="fa-input" id="inp-diam" min="200" max="5000" step="100" value="2000" style="width:76px;text-align:right"/><span>m</span>
          </div>
        </div>
        <div class="seg-group" id="diam-presets" style="width:100%">
          <button class="seg-btn" data-diam="1000" style="flex:1">1000m</button>
          <button class="seg-btn active" data-diam="2000" style="flex:1">2000m</button>
          <button class="seg-btn" data-diam="3000" style="flex:1">3000m</button>
          <button class="seg-btn" data-diam="5000" style="flex:1">5000m</button>
        </div>
        <div class="btn-row">
          <button class="pill-btn primary cad-rect-btn" id="btn-fetch-site" style="flex:1">${ICO.download}<span class="btn-lbl">Nạp Khu Đất</span></button>
          <button class="pill-btn cad-rect-btn" id="btn-cancel-fetch" style="display:none;color:#dc2626;border-color:#fecaca;background:#fff1f2">Hủy</button>
          <button class="pill-btn cad-rect-btn" id="btn-center-site" title="Về Tâm Vùng">${ICO.crosshair}</button>
        </div>
        <div id="site-progress-wrap" style="display:none;flex-direction:column;gap:4px">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;color:var(--cad-ink-soft);font-weight:600">
            <span id="site-progress-stage">Đang kết nối dữ liệu OSM...</span>
            <span id="site-progress-pct" style="font-family:var(--font-mono);color:#dc2626">15% · 0.0s</span>
          </div>
          <div class="site-progress-track"><div class="site-progress-fill" id="site-progress-fill" style="width:15%"></div></div>
        </div>
        <div id="site-poly-panel" style="display:none;flex-direction:column;gap:8px;padding-top:8px;border-top:1px dashed rgba(15,23,42,0.14)">
          <div class="meta-line">
            <span id="site-poly-count">0 đỉnh · ranh phân tích tự vẽ</span>
            <button class="pill-btn cad-rect-btn" id="btn-poly-undo" style="height:26px;padding:0 10px;font-size:11px">Lùi đỉnh</button>
          </div>
          <div class="btn-row">
            <button class="pill-btn cad-rect-btn" id="btn-poly-close" style="height:28px;font-size:11px">Khép ranh</button>
            <button class="pill-btn cad-rect-btn" id="btn-poly-restart" style="height:28px;font-size:11px">Vẽ lại</button>
          </div>
          <div class="btn-row">
            <input type="text" class="fa-input" id="inp-poly-ll" placeholder="Vĩ độ, kinh độ" style="flex:1"/>
            <button class="pill-btn cad-rect-btn" id="btn-poly-add" style="height:30px;padding:0 12px;font-size:11px">Thêm đỉnh</button>
          </div>
          <div style="font-size:10px;color:var(--cad-muted);line-height:1.4">Bấm bản đồ để vẽ ranh phân tích; tối đa rộng/cao 6 km.</div>
        </div>
        <div style="font-size:10px;color:var(--cad-muted);line-height:1.4" id="site-status">Sẵn sàng. Chọn khu đất để bắt đầu.</div>
        <details style="border-top:1px dashed var(--cad-line,rgba(15,23,42,0.1));padding-top:6px;margin-top:2px">
          <summary style="cursor:pointer;font-size:11px;font-weight:600;color:var(--cad-ink-soft);list-style:none;display:flex;align-items:center;gap:6px">
            ${ICO.sliders}<span>Tùy Chọn Vùng · Gợi Ý · Đặt Lại</span>
          </summary>
          <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">
            <button class="pill-btn cad-rect-btn" id="btn-toggle-cities" style="justify-content:flex-start">
              <span>▸ Địa Điểm Gợi Ý (${SUGGESTED_CITIES.length})</span>
            </button>
            <div class="city-drawer" id="city-drawer" style="display:none">
              ${SUGGESTED_CITIES.map((c) => `<button class="city-chip" data-cid="${c.id}">${c.vi}</button>`).join('')}
            </div>
            <div class="meta-line">
              <span>Cỡ In</span>
              <div style="display:flex;align-items:center;gap:6px">
                <select class="fa-select" id="sel-scale" style="width:82px">
                  <option value="500">1:500</option>
                  <option value="1000">1:1000</option>
                  <option value="2000" selected>1:2000</option>
                  <option value="5000">1:5000</option>
                </select>
                <b class="meta-val" id="val-sheet">500 × 500 mm</b>
              </div>
            </div>
            <div>
              <label class="field-label">Nguồn Dữ Liệu</label>
              <select class="fa-select" id="sel-source">
                <option value="auto">Tự Động · Ghép Sẵn / OSM Trực Tiếp</option>
                <option value="prebundled">Chỉ Dùng Dữ Liệu Ghép Sẵn</option>
                <option value="overpass">OpenStreetMap Trực Tiếp</option>
              </select>
            </div>
            <div class="btn-row">
              <button class="pill-btn cad-rect-btn" id="btn-sample-site" style="flex:1">Xem Mẫu ↗</button>
              <button class="pill-btn cad-rect-btn" id="btn-site-dossier" style="flex:1">Hồ Sơ Đất ↗</button>
              <button class="pill-btn cad-rect-btn" id="btn-reset-site" title="Đặt Lại Khu Đất">${ICO.rotate}</button>
            </div>
            <div class="btn-row">
              <button class="pill-btn cad-rect-btn" id="btn-import-survey" style="flex:1">↑ Nạp Khảo Sát (.DXF / .JSON)</button>
              <input type="file" id="inp-import-survey" accept=".dxf,.json,.geojson" style="display:none"/>
            </div>
          </div>
        </details>
      </div>

      <details class="ws-card" open>
        <summary class="ws-card-head" style="cursor:pointer;list-style:none">
          <span class="ws-card-title">2. KHU ĐẤT ĐỒ ÁN</span>
          <span class="ws-pill" id="plot-status">Chưa Đặt</span>
        </summary>
        <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">
          <div class="btn-row">
            <button class="pill-btn cad-rect-btn" id="btn-draw-plot">${ICO.pen}<span>Vẽ Ranh</span></button>
            <button class="pill-btn cad-rect-btn active" id="btn-rect-toggle" aria-pressed="true">${ICO.rect}<span>Rộng × Dài</span></button>
          </div>
          <div id="plot-draw-bar" style="display:none;align-items:center;justify-content:space-between;gap:5px;padding:4px 6px;border-radius:8px;background:rgba(15,23,42,0.05)">
            <span id="plot-draw-count" style="font-size:10.5px;font-weight:700;color:var(--cad-ink-soft)">0 đỉnh</span>
            <div style="display:flex;gap:4px">
              <button class="pill-btn cad-rect-btn" id="btn-plot-undo" style="height:24px;padding:0 8px;font-size:10.5px" disabled>↶ Lùi</button>
              <button class="pill-btn primary cad-rect-btn" id="btn-plot-close" style="height:24px;padding:0 8px;font-size:10.5px" disabled>Khép</button>
              <button class="pill-btn cad-rect-btn" id="btn-plot-cancel" style="height:24px;padding:0 8px;font-size:10.5px">Hủy</button>
            </div>
          </div>
          <div class="field-grid-3" id="plot-rect-fields">
            <div><label class="field-label">Rộng (m)</label><input type="number" class="fa-input" id="plot-w" value="50"/></div>
            <div><label class="field-label">Dài (m)</label><input type="number" class="fa-input" id="plot-d" value="80"/></div>
            <div><label class="field-label">Xoay (°)</label><input type="number" class="fa-input" id="plot-r" value="0"/></div>
          </div>
          <div class="btn-row">
            <button class="pill-btn primary cad-rect-btn" id="btn-place-plot" style="flex:1">Đặt Khu Đất</button>
            <button class="pill-btn cad-rect-btn" id="btn-clear-plot">Xóa</button>
          </div>
          <div id="plot-summary" style="display:none;font-size:10px;color:var(--cad-muted);line-height:1.45"></div>
          <details style="border-top:1px dashed var(--cad-line,rgba(15,23,42,0.1));padding-top:6px">
            <summary style="cursor:pointer;font-size:10.5px;font-weight:600;color:var(--cad-ink-soft);list-style:none">▸ Thử Khối Tích (BCR / FAR)</summary>
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">
              <div class="field-grid-2">
                <div><label class="field-label">Số Tầng</label><input type="number" class="fa-input" id="mass-floors" min="1" max="50" value="8"/></div>
                <div><label class="field-label">Mật Độ (%)</label><input type="number" class="fa-input" id="mass-bcr" min="15" max="85" value="40"/></div>
              </div>
              <div id="mass-readout" style="font-size:10.5px;color:var(--cad-ink-soft);font-family:var(--font-mono)">FAR 3.20× · Sàn ước tính theo khu đất</div>
              <button class="pill-btn cad-rect-btn" id="btn-apply-mass">Đặt Khối Thử Lên Khu Đất</button>
            </div>
          </details>
          <details style="border-top:1px dashed var(--cad-line,rgba(15,23,42,0.1));padding-top:6px">
            <summary style="cursor:pointer;font-size:10.5px;font-weight:600;color:var(--cad-ink-soft);list-style:none">▸ Màu Sắc &amp; Kích Thước Cạnh</summary>
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">
              <div class="meta-line">
                <span style="display:inline-flex;align-items:center;gap:4px">Màu Ranh <input type="color" class="swatch-input" id="col-plot" value="#e11d48"/></span>
                <label><input type="checkbox" id="chk-plot-dims" checked/> Hiện Kích Thước</label>
              </div>
              <div class="meta-line"><span>Độ Mờ Nền</span><b class="meta-val" id="val-plot-op">36%</b></div>
              <input type="range" class="fa-range" id="rng-plot-op" min="0" max="1" step="0.02" value="0.36"/>
            </div>
          </details>
        </div>
      </details>

      <details class="ws-card" id="ga-datetime-card">
        <summary class="ws-card-head" style="cursor:pointer;list-style:none">
          <span class="ws-card-title">3. NẮNG · GIỜ · BÓNG ĐỔ</span>
          <span class="ws-pill" id="solar-readout">Alt 62° · Az 281°</span>
        </summary>
        <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">
          <div class="meta-line">
            <span>Chu Kỳ</span>
            <div class="seg-group">
              <button class="seg-btn" data-cycle="year">Năm</button>
              <button class="seg-btn" data-cycle="month">Tháng</button>
              <button class="seg-btn active" data-cycle="day">Ngày</button>
            </div>
          </div>
          <div class="meta-line">
            <span>Mùa</span>
            <div class="seg-group">
              <button class="seg-btn" data-season="spring">Xuân</button>
              <button class="seg-btn" data-season="summer">Hạ</button>
              <button class="seg-btn" data-season="autumn">Thu</button>
              <button class="seg-btn active" data-season="winter">Đông</button>
            </div>
          </div>
          <div class="field-grid-2">
            <select class="fa-select" id="ga-sun-month">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${i + 1 === 12 ? 'selected' : ''}>Tháng ${i + 1}</option>`).join('')}</select>
            <select class="fa-select" id="ga-sun-day">${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${i + 1 === 17 ? 'selected' : ''}>Ngày ${i + 1}</option>`).join('')}</select>
          </div>
          <div class="meta-line">
            <span>Giờ Mặt Trời</span>
            <b class="meta-val" id="sun-clock-lbl">14:00</b>
          </div>
          <input type="range" class="fa-range" id="ga-sun-hour" min="5" max="19" step="0.25" value="14"/>
          <div class="meta-line">
            <span>Ngày / Đêm</span>
            <div class="seg-group">
              <button class="seg-btn active" id="dn-off">Tắt</button>
              <button class="seg-btn" id="dn-on">Bật</button>
            </div>
          </div>
          <div class="meta-line">
            <label><input type="checkbox" id="ga-sun-shadow" checked/> Bóng Đổ (<span id="shadow-ratio-lbl">×1.4h</span>)</label>
            <input type="color" class="swatch-input" id="ga-sun-shadow-color" value="#2a2e35"/>
          </div>
        </div>
      </details>

      <details class="ws-card" id="card-layers">
        <summary class="ws-card-head" style="cursor:pointer;list-style:none">
          <span class="ws-card-title">4. LỚP HIỂN THỊ (LAYER)</span>
          <span class="ws-pill">Bật / Tắt</span>
        </summary>
        <div style="display:flex;flex-direction:column;gap:5px;margin-top:8px">
          <div style="display:flex;justify-content:flex-end;gap:4px">
            <button class="mini-more" id="btn-lbl-up" title="Tăng Cỡ Nhãn">A+</button>
            <button class="mini-more" id="btn-lbl-dn" title="Giảm Cỡ Nhãn">A-</button>
            <button class="mini-more" id="btn-reset-layers" title="Đặt Lại Lớp">↺ Đặt Lại</button>
          </div>
          <div class="layer-item"><input type="checkbox" id="base-grid" checked/><label for="base-grid">Lưới</label><input type="color" class="swatch-input" id="col-grid" value="#d4d4d8"/></div>
          <div class="layer-item"><input type="checkbox" id="base-boundary" checked/><label for="base-boundary">Ranh Khu Đất</label><input type="color" class="swatch-input" id="col-boundary" value="#27272a"/></div>
          <div class="layer-item"><input type="checkbox" id="base-center" checked/><label for="base-center">Tâm Khu Đất</label></div>
          <div class="layer-item"><input type="checkbox" id="base-mask" checked/><label for="base-mask">Màn Che Ngoài Ranh</label><input type="color" class="swatch-input" id="col-mask" value="#ffffff"/></div>
          <div class="layer-item"><input type="checkbox" id="base-paper" checked/><label for="base-paper">Giấy Nền</label><input type="color" class="swatch-input" id="col-paper" value="#f5f5f4"/></div>
          <div class="layer-item"><input type="checkbox" id="base-basemap" checked/><label for="base-basemap">Bản Đồ Nền</label><span class="meta-val" id="val-basemap-op" style="font-size:10px">72%</span></div>
          <div style="padding:0 2px 3px"><input type="range" class="fa-range" id="rng-basemap-op" min="0" max="1" step="0.05" value="0.72"/></div>
          <div class="layer-item"><input type="checkbox" id="base-map-labels"/><label for="base-map-labels">Chữ Bản Đồ Nền</label></div>
          <div class="layer-item"><input type="checkbox" id="v2-context-style" checked/><label for="v2-context-style">Đồng Bộ Màu Ngoài Ranh</label></div>
          <div id="layer-groups-container"></div>
        </div>
      </details>

      <details class="ws-card" id="acc-more-tools">
        <summary class="ws-card-head" style="cursor:pointer;list-style:none">
          <span class="ws-card-title">⚙ TIỆN ÍCH &amp; DỮ LIỆU MỞ RỘNG</span>
          <span class="ws-pill">Khác</span>
        </summary>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">
          <details id="acc-layer-preset">
            <summary style="cursor:pointer;font-size:11px;font-weight:600;color:var(--cad-ink-soft)">▸ Lưu Bố Cục Lớp (.JSON)</summary>
            <div style="display:flex;flex-direction:column;gap:5px;margin-top:6px">
              <div class="btn-row">
                <button class="pill-btn cad-rect-btn" id="acc-exp-json">↓ Xuất</button>
                <button class="pill-btn cad-rect-btn" id="acc-imp-json">↑ Nạp</button>
                <button class="pill-btn cad-rect-btn" id="acc-save-preset">Lưu</button>
              </div>
              <input type="file" id="acc-imp-file" accept=".json,application/json" style="display:none"/>
              <div id="acc-preset-list" style="font-size:10.5px;color:var(--cad-muted)">Chưa có bố cục tự lưu.</div>
            </div>
          </details>
          <details id="acc-coverage">
            <summary style="cursor:pointer;font-size:11px;font-weight:600;color:var(--cad-ink-soft)">▸ Kho Dữ Liệu &amp; Vùng Phủ</summary>
            <div style="display:flex;flex-direction:column;gap:5px;margin-top:6px">
              <button class="pill-btn cad-rect-btn" id="acc-open-ctx">Mở Danh Mục Vùng Ghép ↗</button>
              <div style="max-height:120px;overflow-y:auto;display:flex;flex-direction:column;gap:3px">
                ${REGIONAL_DATASETS.map((r) => `<button class="city-chip acc-reg-btn" data-rid="${r.id}">${r.name} · ${r.size}</button>`).join('')}
              </div>
            </div>
          </details>
          <details id="acc-recent">
            <summary style="cursor:pointer;font-size:11px;font-weight:600;color:var(--cad-ink-soft);display:flex;justify-content:space-between;align-items:center">
              <span>▸ Khu Đất Gần Đây</span><button class="mini-more" id="acc-clear-recent">Xóa</button>
            </summary>
            <div id="acc-recent-list" style="display:flex;flex-direction:column;gap:3px;margin-top:6px;font-size:10.5px;color:var(--cad-muted)">Chưa Có Lịch Sử.</div>
          </details>
          <details id="acc-provinces">
            <summary style="cursor:pointer;font-size:11px;font-weight:600;color:var(--cad-ink-soft)">▸ 63 Tỉnh/Thành Việt Nam</summary>
            <div class="search-row" style="margin-top:6px">
              <select class="fa-select" id="acc-prov-select" style="flex:1">
                ${SUGGESTED_CITIES.map((c) => `<option value="${c.id}">${c.vi}</option>`).join('')}
              </select>
              <button class="pill-btn cad-rect-btn" id="acc-prov-go" style="height:28px;padding:0 9px;font-size:11px">Đến</button>
            </div>
            <div style="max-height:130px;overflow-y:auto;display:grid;grid-template-columns:1fr 1fr;gap:3px;margin-top:6px">
              ${SUGGESTED_CITIES.map((c) => `<button class="city-chip acc-prov-btn" data-cid="${c.id}">${c.vi}</button>`).join('')}
            </div>
          </details>
        </div>
      </details>
    </aside>

    <button class="edge-toggle left" id="btn-collapse-left" title="Ẩn / Hiện Bảng Trái">${ICO.chevronL}</button>

    <section class="replica-center">
      <div id="map-gl"></div>
      <div id="plot-dims-overlay" class="plot-dims-overlay"></div>
      <div class="laser-preview-board" id="laser-preview-board"></div>
      <div id="stack-veil" style="position:absolute;inset:0;z-index:410;display:none;pointer-events:none"></div>
      <div id="stack-stage" style="position:absolute;inset:0;z-index:415;display:none;pointer-events:none;overflow:hidden"></div>
      <canvas id="stack-gl" style="position:absolute;inset:0;width:100%;height:100%;z-index:420;display:none;cursor:grab"></canvas>

      <div class="hud-top-left-site" id="hud-site-badge">
        <small>KHU ĐẤT ĐANG CHỌN</small>
        <b id="hud-site-badge-name">Thủ Thiêm, TP. Hồ Chí Minh</b>
      </div>

      <div class="draw-float-hud" id="draw-float-hud">
        <b id="draw-float-title">Vẽ ranh (0 đỉnh)</b>
        <button class="pill-btn cad-rect-btn" id="btn-float-undo" style="height:22px;padding:0 8px;font-size:10px" disabled>↶ Lùi điểm</button>
        <button class="pill-btn primary cad-rect-btn" id="btn-float-close" style="height:22px;padding:0 8px;font-size:10px" disabled>✓ Khép ranh</button>
        <button class="pill-btn cad-rect-btn" id="btn-float-cancel" style="height:22px;padding:0 8px;font-size:10px">Esc · Hủy</button>
      </div>

      <div class="draw-cursor-tip" id="draw-cursor-tip"></div>

      <div class="hud-top-right">
        <div class="hud-pill">
          <span id="hud-hint-text">Kéo Để Di Chuyển</span>
          <span style="opacity:0.35">·</span>
          <b id="hud-zoom-lbl">Mức 16,0</b>
        </div>
      </div>

      <div class="hud-bottom-left">
        <div class="zoom-stack">
          <button id="btn-zoom-in" title="Phóng To">+</button>
          <button id="btn-zoom-out" title="Thu Nhỏ">−</button>
        </div>
        <div class="scale-bar-box">
          <span id="scale-lbl">100 m</span>
          <div class="scale-bar-line" style="width:68px"></div>
        </div>
      </div>

      <div class="hud-attribution">© Leaflet · © OpenFreeMap · © OpenMapTiles · Data from OpenStreetMap · © Overture Maps · © ESA WorldCover · climate.onebuilding.org</div>

      <div class="hud-bottom-center" id="sim-bar" style="display:none"></div>

      <div class="hud-bottom-right">
        <div class="hud-compass-row">
          <div class="ga-north-hud" id="ga-north-hud" title="Đặt Lại Hướng Bắc">N ↑</div>
          <div class="ga-sundial-hud" id="ga-sundial-hud" title="Nhấp Để Chỉnh Giờ Mặt Trời"></div>
        </div>
        <div class="ga-legend-card" id="ga-legend-card" style="display:none"></div>
      </div>
    </section>

    <aside class="replica-inspector" role="navigation" aria-label="Công Cụ Phân Tích">
      <div class="replica-tabs">
        ${[
          ['diagram', 'Diagram'],
          ['stack', 'Phân Lớp'],
          ['metrics', 'Thống Kê'],
          ['analysis', 'Phân Tích'],
          ['laser', 'Cắt Laser'],
          ['section', 'Mặt Cắt'],
          ['report', 'Báo Cáo'],
        ]
          .map(
            ([k, lbl]) => `<button class="studio-tab ${k === 'diagram' ? 'active' : ''}" data-tab="${k}">
              <svg viewBox="0 0 24 24">${STUDIO_TAB_ICONS[k]}</svg>
              <span>${lbl}</span>
            </button>`
          )
          .join('')}
      </div>
      <div class="studio-body" id="studio-body"></div>
    </aside>
  </main>

  <nav class="fa-mobile-nav" id="fa-mobile-nav" aria-label="Điều Hướng Di Động">
    <button class="fa-mob-btn active" data-mob="map">${ICO.map}<span>Bản Đồ</span></button>
    <button class="fa-mob-btn" data-mob="left">${ICO.pin}<span>Khu Đất</span></button>
    <button class="fa-mob-btn" data-mob="right">${ICO.chart}<span>Diagram</span></button>
  </nav>

  <div class="modal-backdrop" id="modal-backdrop">
    <div class="modal-panel">
      <div class="modal-head">
        <span id="modal-title">Phong Cách</span>
        <button class="pill-btn cad-rect-btn" id="modal-close">Đóng</button>
      </div>
      <div class="modal-body" id="modal-body"></div>
    </div>
  </div>
  <div class="fa-toast" id="fa-toast"></div>`;
}

const viewport = { ctrl: null, stack: null };
let threeModalViewer = null;
let introShowcase = null;

function renderLayersPanel(keepGroupIds = null) {
  const host = document.getElementById('layer-groups-container');
  const currentOpen = keepGroupIds || (() => {
    const heads = host.querySelectorAll('.layer-group-head');
    if (!heads.length) return new Set(['buildings-grp', 'mobility', 'terrain-grp', 'water-grp', 'green-grp']);
    const s = new Set();
    heads.forEach((h) => { if (h.nextElementSibling?.style.display !== 'none') s.add(h.dataset.grp); });
    return s;
  })();
  host.innerHTML = LAYER_GROUPS.map((g) => {
    const exp = currentOpen.has(g.id);
    return `<div class="layer-group">
      <div class="layer-group-head" data-grp="${g.id}">
        <span>${exp ? '▾ ' : '▸ '}${g.vi}</span>
        <span style="opacity:0.5;font-size:10px">${g.layers.length}</span>
      </div>
      <div class="layer-items" style="display:${exp ? 'flex' : 'none'}">
        ${g.layers
          .map((l) => {
            const st = state.layerMap[l.id];
            return `<div class="layer-item">
              <input type="checkbox" class="lyr-vis" data-lid="${l.id}" ${st.visible ? 'checked' : ''}/>
              <label>${l.vi}</label>
              <input type="color" class="swatch-input lyr-col" data-lid="${l.id}" value="${st.color}"/>
              <button class="mini-more lyr-more-btn" data-lid="${l.id}" title="Độ mờ & Thứ tự lớp">⋯</button>
            </div>
            <div class="layer-popover" id="pop-${l.id}" style="display:none">
              <div class="search-row"><input class="fa-input lyr-rename" data-lid="${l.id}" value="${st.vi || l.vi}" style="height:22px;font-size:10px"/></div>
              <label>Độ Mờ: <b id="opv-${l.id}">${Math.round(st.opacity * 100)}%</b></label>
              <input type="range" class="fa-range lyr-op" data-lid="${l.id}" min="0" max="1" step="0.05" value="${st.opacity}"/>
              <div class="btn-row" style="margin-top:2px">
                <button class="pill-btn cad-rect-btn lyr-up" data-gid="${g.id}" data-lid="${l.id}" style="height:22px;font-size:10px;flex:1">↑ Lên</button>
                <button class="pill-btn cad-rect-btn lyr-dn" data-gid="${g.id}" data-lid="${l.id}" style="height:22px;font-size:10px;flex:1">↓ Xuống</button>
              </div>
            </div>`;
          })
          .join('')}
      </div>
    </div>`;
  }).join('');

  host.querySelectorAll('.layer-group-head').forEach((hd) => {
    hd.onclick = () => {
      const list = hd.nextElementSibling;
      const open = list.style.display === 'none';
      list.style.display = open ? 'flex' : 'none';
      hd.firstElementChild.textContent = (open ? '▾ ' : '▸ ') + hd.firstElementChild.textContent.slice(2);
    };
  });
  host.querySelectorAll('.lyr-vis').forEach((chk) => {
    chk.onchange = () => { state.layerMap[chk.dataset.lid].visible = chk.checked; refreshDiagram(); };
  });
  host.querySelectorAll('.lyr-col').forEach((col) => {
    col.oninput = () => { state.layerMap[col.dataset.lid].color = col.value; refreshDiagram(); };
  });
  host.querySelectorAll('.lyr-more-btn').forEach((b) => {
    b.onclick = () => {
      const pop = document.getElementById(`pop-${b.dataset.lid}`);
      pop.style.display = pop.style.display === 'none' ? 'flex' : 'none';
    };
  });
  host.querySelectorAll('.lyr-rename').forEach((inp) => {
    inp.onchange = () => {
      state.layerMap[inp.dataset.lid].vi = inp.value;
      const lblEl = inp.closest('.layer-popover')?.previousElementSibling?.querySelector('label');
      if (lblEl) lblEl.textContent = inp.value;
    };
  });
  host.querySelectorAll('.lyr-op').forEach((rng) => {
    rng.oninput = () => {
      state.layerMap[rng.dataset.lid].opacity = Number(rng.value);
      document.getElementById(`opv-${rng.dataset.lid}`).textContent = `${Math.round(rng.value * 100)}%`;
      refreshDiagram();
    };
  });
  const reorderLayer = (gid, lid, dir) => {
    const grp = LAYER_GROUPS.find((x) => x.id === gid);
    if (!grp) return;
    const idx = grp.layers.findIndex((x) => x.id === lid);
    const nxt = idx + dir;
    if (idx < 0 || nxt < 0 || nxt >= grp.layers.length) return;
    [grp.layers[idx], grp.layers[nxt]] = [grp.layers[nxt], grp.layers[idx]];
    renderLayersPanel();
    const pop = document.getElementById(`pop-${lid}`);
    if (pop) pop.style.display = 'flex';
    refreshDiagram();
  };
  host.querySelectorAll('.lyr-up').forEach((b) => { b.onclick = () => reorderLayer(b.dataset.gid, b.dataset.lid, -1); });
  host.querySelectorAll('.lyr-dn').forEach((b) => { b.onclick = () => reorderLayer(b.dataset.gid, b.dataset.lid, 1); });
}

function renderLaserCenterPreview() {
  const host = document.getElementById('laser-preview-board');
  if (!host) return;
  const active = state.activeStudioTab === 'laser';
  host.style.display = active ? 'flex' : 'none';
  if (!active) return;
  const zoom = state._laserSheetZoom || 100;
  const lc = state.laserCfg || { scaleDenom: 1000, roadMode: 'engrave', kerfMm: 0.15 };
  const sheetPx = Math.round(520 * (zoom / 100));
  host.innerHTML = `
    <div class="laser-board-head">
      <span>Bản Vẽ Cắt Laser · ${state.siteName} · 1:${lc.scaleDenom} · Đỏ Cut / Xanh Engrave</span>
      <div class="laser-zoom-pill">
        <button id="lzb-out" title="Thu Nhỏ">−</button>
        <span>${zoom}%</span>
        <button id="lzb-in" title="Phóng To">+</button>
      </div>
    </div>
    <div class="laser-board-stage">
      <div class="laser-board-sheet" style="width:${sheetPx}px;height:${sheetPx}px">
        ${buildLaserSheetSvg(state, { compact: false })}
      </div>
    </div>
    <div class="laser-board-foot">
      <span>© Overture Maps Foundation · © OpenStreetMap contributors · archiGram Laser Engine (Kerf ${lc.kerfMm} mm)</span>
      <span>${state.metrics.bldgCount.toLocaleString('vi-VN')} công trình · ${state.features.length.toLocaleString('vi-VN')} đối tượng</span>
    </div>`;
  host.querySelector('#lzb-out').onclick = () => {
    state._laserSheetZoom = Math.max(60, (state._laserSheetZoom || 100) - 15);
    renderLaserCenterPreview();
  };
  host.querySelector('#lzb-in').onclick = () => {
    state._laserSheetZoom = Math.min(200, (state._laserSheetZoom || 100) + 15);
    renderLaserCenterPreview();
  };
}

function updateLegendAndSimBar(analysis) {
  const card = document.getElementById('ga-legend-card');
  const bar = document.getElementById('sim-bar');
  if (state.activeStudioTab === 'stack' || state.activeStudioTab === 'laser') {
    if (card) card.style.display = 'none';
    if (bar) bar.style.display = 'none';
    return;
  }
  const diag = state.activeDiagram || 'composite';
  // Show legend card in both 2D & 3D (hide only if user explicitly closed it)
  if (state._legendHidden) {
    card.style.display = 'none';
  } else {
    card.style.display = 'flex';
    const leg = analysis.legend || { title: 'archiGram', sub: '', swatches: [{ color: '#dcdde0', label: 'Công Trình' }] };
    const swatches = leg.swatches || [];
    const collapsed = Boolean(state._legendCollapsed);
    card.innerHTML = `
      <div class="leg-head">
        <b style="font-size:11.5px;line-height:1.25">${leg.title}</b>
        <div class="leg-actions">
          ${leg.isRamp ? `<button class="mini-more" id="btn-leg-style" title="Chuyển Pixel / Gradient">${state.sim.heatmapStyle === 'pixel' ? 'Pixel' : 'Gradient'}</button>` : ''}
          <button class="leg-icon-btn" id="btn-leg-collapse" title="${collapsed ? 'Mở Rộng' : 'Thu Gọn'}">${collapsed ? '+' : '−'}</button>
          <button class="leg-icon-btn" id="btn-leg-close" title="Ẩn Chú Giải">×</button>
        </div>
      </div>
      ${collapsed ? '' : `
        ${leg.sub ? `<div style="font-size:9.5px;color:var(--cad-muted);line-height:1.3">${leg.sub}</div>` : ''}
        <div class="legend-swatch-list">
          ${swatches.map((sw) => `<div class="legend-swatch-row"><span class="legend-swatch-box" style="background:${sw.color}"></span><span>${sw.label}</span></div>`).join('')}
        </div>
      `}`;
    const styleBtn = card.querySelector('#btn-leg-style');
    if (styleBtn) {
      styleBtn.onclick = () => {
        state.sim.heatmapStyle = state.sim.heatmapStyle === 'gradient' ? 'pixel' : 'gradient';
        refreshDiagram(false);
      };
    }
    card.querySelector('#btn-leg-collapse').onclick = () => {
      state._legendCollapsed = !state._legendCollapsed;
      updateLegendAndSimBar(analysis);
    };
    card.querySelector('#btn-leg-close').onclick = () => {
      state._legendHidden = true;
      card.style.display = 'none';
    };
  }

  const arrowPct = Math.round((state.sim.arrowOpacity ?? 0.68) * 100);
  if (diag === 'cut-fill') {
    bar.style.display = 'flex';
    const curElev = Number(state.sim.targetElev ?? 2.5);
    bar.innerHTML = `
      <span><b>Cốt San Nền</b> +<b id="sim-elev-val">${curElev.toFixed(1)}</b> m</span>
      <input type="range" class="fa-range" style="width:140px" id="sim-elev" min="0" max="15" step="0.2" value="${curElev}">`;
    bar.querySelector('#sim-elev').oninput = (e) => {
      state.sim.targetElev = Number(e.target.value);
      const lbl = bar.querySelector('#sim-elev-val');
      if (lbl) lbl.textContent = state.sim.targetElev.toFixed(1);
      refreshDiagram(false);
    };
  } else if (diag === 'tide-surge') {
    bar.style.display = 'flex';
    const curTide = Number(state.sim.tideLevel ?? 1.5);
    bar.innerHTML = `
      <span><b>Mực Triều Cường</b> +<b id="sim-tide-val">${curTide.toFixed(1)}</b> m</span>
      <input type="range" class="fa-range" style="width:140px" id="sim-tide" min="0.5" max="2.5" step="0.1" value="${curTide}">`;
    bar.querySelector('#sim-tide').oninput = (e) => {
      state.sim.tideLevel = Number(e.target.value);
      const lbl = bar.querySelector('#sim-tide-val');
      if (lbl) lbl.textContent = state.sim.tideLevel.toFixed(1);
      refreshDiagram(false);
    };
  } else if (diag === 'flow-2d' || diag === 'wind') {
    bar.style.display = 'flex';
    const curDir = Math.round(state.sim.windFromManual ?? analysis.wind?.dominantDeg ?? 135);
    bar.innerHTML = `
      ${diag === 'flow-2d' ? `<span><b>Hướng Gió</b> ${curDir}°</span>
      <input type="range" class="fa-range" style="width:96px" id="sim-wdir" min="0" max="355" step="5" value="${curDir}">` : ''}
      <span>Mũi Tên <b id="sim-arrow-val">${arrowPct}%</b></span>
      <input type="range" class="fa-range" style="width:82px" id="sim-arrow-op" min="0.15" max="1" step="0.05" value="${state.sim.arrowOpacity ?? 0.68}">
      <select class="fa-select" style="width:88px" id="sim-wper">
        <option value="annual" ${state.windPeriod === 'annual' ? 'selected' : ''}>Cả Năm</option>
        <option value="summer" ${state.windPeriod === 'summer' ? 'selected' : ''}>Mùa Hạ</option>
        <option value="winter" ${state.windPeriod === 'winter' ? 'selected' : ''}>Mùa Đông</option>
      </select>`;
    const wdirEl = bar.querySelector('#sim-wdir');
    if (wdirEl) wdirEl.oninput = (e) => { state.sim.windFromManual = Number(e.target.value); refreshDiagram(false); };
    bar.querySelector('#sim-arrow-op').oninput = (e) => {
      state.sim.arrowOpacity = Number(e.target.value);
      const lbl = bar.querySelector('#sim-arrow-val');
      if (lbl) lbl.textContent = `${Math.round(state.sim.arrowOpacity * 100)}%`;
      refreshDiagram(false);
    };
    bar.querySelector('#sim-wper').onchange = (e) => { state.windPeriod = e.target.value; state.sim.windFromManual = null; refreshDiagram(false); };
  } else if (diag === 'thermal-2d') {
    bar.style.display = 'flex';
    bar.innerHTML = `
      <span>Ta <b>${state.sim.ta}°C</b></span>
      <input type="range" class="fa-range" style="width:90px" id="sim-ta" min="18" max="42" step="0.5" value="${state.sim.ta}">
      <span>RH <b>${state.sim.rh}%</b></span>
      <input type="range" class="fa-range" style="width:85px" id="sim-rh" min="30" max="95" step="5" value="${state.sim.rh}">`;
    bar.querySelector('#sim-ta').oninput = (e) => { state.sim.ta = Number(e.target.value); refreshDiagram(false); };
    bar.querySelector('#sim-rh').oninput = (e) => { state.sim.rh = Number(e.target.value); refreshDiagram(false); };
  } else if (diag === 'noise-2d' || diag === 'congestion-2d') {
    bar.style.display = 'flex';
    bar.innerHTML = `
      <span>Lưu Lượng Xe <b>${state.sim.trafficPercent}%</b></span>
      <input type="range" class="fa-range" style="width:120px" id="sim-traf" min="20" max="400" step="10" value="${state.sim.trafficPercent}">
      <button class="pill-btn cad-rect-btn" id="btn-add-road">+ Vẽ Đường Thử</button>`;
    bar.querySelector('#sim-traf').oninput = (e) => { state.sim.trafficPercent = Number(e.target.value); refreshDiagram(false); };
    bar.querySelector('#btn-add-road').onclick = () => {
      viewport.ctrl.startDrawing('custom-road');
      showToast('Nhấp Trên Bản Đồ Để Vẽ Đường Thử (Nhấp Đúp Để Kết Thúc)');
    };
  } else {
    bar.style.display = 'none';
  }
}

function updateSolarHud() {
  const s = computeSolarPosition(state.sunDate, state.sunHour, state.lat, state.lon);
  document.getElementById('solar-readout').textContent = `Alt ${s.alt.toFixed(0)}° · Az ${s.az.toFixed(0)}°`;
  document.getElementById('sun-clock-lbl').textContent = s.clock;
  document.getElementById('shadow-ratio-lbl').textContent = `×${s.ratio.toFixed(1)}h`;
  document.getElementById('ga-sundial-hud').innerHTML = buildSundialSvg(state.sunDate, state.sunHour, state.lat, state.lon);
  document.documentElement.style.setProperty('--ga-solar-filter', computeDayNightFilter(s.alt, state.dayNight));
}

function refreshDiagram(forceVectors = true) {
  if (!viewport.ctrl) return;
  updateSolarHud();
  const analysis = viewport.ctrl.renderDiagram(forceVectors);
  updateLegendAndSimBar(analysis);
  renderLaserCenterPreview();
  renderStudioTabContent(document.getElementById('studio-body'), state, studioActions);
}

function updateAreaReadout() {
  let d = state.radiusM * 2;
  let area = state.shape === 'square' ? d * d : 0.5 * 96 * state.radiusM * state.radiusM * Math.sin((2 * Math.PI) / 96);
  if (state.shape === 'polygon' && state.sitePolygon?.length >= 3) {
    area = ringAreaM2(state.sitePolygon);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [px, py] of state.sitePolygon) {
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (py < minY) minY = py; if (py > maxY) maxY = py;
    }
    d = Math.max(100, Math.round(Math.max(maxX - minX, maxY - minY)));
    const inpDiam = document.getElementById('inp-diam');
    if (inpDiam) inpDiam.value = String(d);
  }
  const imp = state.settings?.unit === 'imperial';
  document.getElementById('val-area').textContent = imp
    ? `${Math.round(area * 10.7639).toLocaleString('vi-VN')} ft²`
    : `${Math.round(area).toLocaleString('vi-VN')} m²`;
  const mm = Math.round((d / state.printScale) * 1000);
  document.getElementById('val-sheet').textContent = `${mm} × ${mm} mm`;
}

function syncSiteBadgeUi() {
  const b = document.getElementById('hud-site-badge-name');
  if (b) b.textContent = state.siteName || 'Vị trí đã chọn';
}

function formatPlotAreaLabel(areaM2) {
  if (areaM2 >= 10000) return `${(areaM2 / 10000).toFixed(2)} ha`;
  return `${Math.round(areaM2).toLocaleString('vi-VN')} m²`;
}

function updatePlotSummaryUi(ringXY) {
  const sumEl = document.getElementById('plot-summary');
  const stEl = document.getElementById('plot-status');
  if (!ringXY?.length) {
    if (stEl) {
      stEl.textContent = 'Chưa Đặt';
      stEl.style.color = '';
      stEl.style.background = '';
      stEl.style.borderColor = '';
    }
    if (sumEl) { sumEl.style.display = 'none'; sumEl.textContent = ''; }
    return;
  }
  const area = ringAreaM2(ringXY);
  let perim = 0;
  const edges = [];
  for (let i = 0; i < ringXY.length; i++) {
    const a = ringXY[i], b = ringXY[(i + 1) % ringXY.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    perim += d;
    edges.push(d >= 100 || d % 1 < 0.05 ? `${Math.round(d)} m` : `${d.toFixed(1)} m`);
  }
  if (stEl) {
    stEl.textContent = `✓ Đã chốt · ${formatPlotAreaLabel(area)}`;
    stEl.style.color = '#b91c1c';
    stEl.style.background = '#fff1f2';
    stEl.style.borderColor = '#fecdd3';
    stEl.style.fontWeight = '700';
  }
  const btnPlace = document.getElementById('btn-place-plot');
  if (btnPlace) btnPlace.textContent = 'Cập Nhật Khu Đất Đồ Án';
  if (sumEl) {
    sumEl.style.display = 'block';
    sumEl.innerHTML = `Diện tích: <b style="color:#b91c1c">${formatPlotAreaLabel(area)}</b> · Chu vi: <b>${Math.round(perim).toLocaleString('vi-VN')} m</b><br/>Cạnh (${edges.length}): ${edges.join(' · ')}`;
  }
}

function syncSiteCenterToPlotCentroid() {
  if (!state.plot?.placed || !state.plot.ring?.length || state.plot.ring.length < 3) return false;
  const [pcx, pcy] = ringCentroid(state.plot.ring);
  if (Math.hypot(pcx, pcy) <= 0.5) {
    state.plot.cx = 0;
    state.plot.cy = 0;
    return false;
  }
  const cosLat = Math.cos((state.lat * Math.PI) / 180) || 1;
  state.lat += pcy / 111320;
  state.lon += pcx / (111320 * cosLat);
  state.plot.ring = state.plot.ring.map(([x, y]) => [x - pcx, y - pcy]);
  state.plot.cx = 0;
  state.plot.cy = 0;
  if (state.rawFeatures?.length) {
    state.rawFeatures = state.rawFeatures.map((f) => ({
      ...f,
      rings: f.rings?.map((r) => r.map(([x, y]) => [x - pcx, y - pcy])),
      center: f.center ? [f.center[0] - pcx, f.center[1] - pcy] : f.center,
    }));
  }
  if (state.sitePolygon?.length >= 3) {
    state.sitePolygon = state.sitePolygon.map(([x, y]) => [x - pcx, y - pcy]);
  }
  if (state.customRoads?.length) {
    state.customRoads = state.customRoads.map((rd) => ({
      ...rd,
      rings: rd.rings?.map((r) => r.map(([x, y]) => [x - pcx, y - pcy])),
    }));
  }
  return true;
}

let siteFetchAbort = null;
async function fetchAndLoadSite() {
  if (siteFetchAbort) siteFetchAbort.abort();
  const ac = new AbortController();
  siteFetchAbort = ac;

  const stEl = document.getElementById('site-status');
  const btnFetch = document.getElementById('btn-fetch-site');
  const btnCancel = document.getElementById('btn-cancel-fetch');
  const progWrap = document.getElementById('site-progress-wrap');
  const progStage = document.getElementById('site-progress-stage');
  const progPct = document.getElementById('site-progress-pct');
  const progFill = document.getElementById('site-progress-fill');

  let curPct = 14;
  let curMsg = 'Đang tải hình khối & cây xanh khu đất...';
  const tStart = performance.now();
  const renderProg = () => {
    const sec = ((performance.now() - tStart) / 1000).toFixed(1);
    if (progStage) progStage.textContent = curMsg;
    if (progPct) progPct.textContent = `${Math.round(curPct)}% · ${sec}s`;
    if (progFill) progFill.style.width = `${Math.round(curPct)}%`;
  };
  const setProg = (pct, msg) => {
    curPct = Math.max(curPct, Math.min(100, pct));
    if (msg) curMsg = msg;
    renderProg();
  };

  if (btnFetch) {
    btnFetch.classList.add('is-loading');
    btnFetch.innerHTML = '<span class="atlas-spinner"></span><span class="btn-lbl">Đang phân tích…</span>';
  }
  if (btnCancel) btnCancel.style.display = '';
  if (progWrap) progWrap.style.display = 'flex';
  renderProg();

  const progTick = setInterval(() => {
    if (curPct < 62) { curPct += 1.4; renderProg(); }
    else renderProg();
  }, 160);

  const cleanupUi = (delayMs = 0) => {
    clearInterval(progTick);
    if (siteFetchAbort === ac) siteFetchAbort = null;
    if (btnFetch) {
      btnFetch.classList.remove('is-loading');
      btnFetch.innerHTML = '<span class="btn-lbl">Nạp Khu Đất</span>';
    }
    if (btnCancel) btnCancel.style.display = 'none';
    if (progWrap) {
      if (delayMs > 0) setTimeout(() => { if (!siteFetchAbort) progWrap.style.display = 'none'; }, delayMs);
      else progWrap.style.display = 'none';
    }
  };

  stEl.textContent = 'Đang Nạp Dữ Liệu Khu Đất...';
  syncSiteBadgeUi();
  state.station = findNearestStation(state.lat, state.lon);

  const fetchRadius = state.shape === 'polygon' && state.sitePolygon?.length >= 3
    ? Math.min(2500, Math.max(350, Math.ceil(Math.max(...state.sitePolygon.map(([x, y]) => Math.hypot(x, y))))))
    : state.radiusM;
  const suggested = SUGGESTED_CITIES.find((c) => {
    const maxDeg = c.sample === 'hoankiem' ? 0.0045 : 0.0025;
    return c.sample && Math.hypot(c.lat - state.lat, c.lon - state.lon) < maxDeg;
  });
  let res = null;

  try {
    if (state.dataSource === 'demo') {
      res = generateSyntheticDemoSite(fetchRadius);
      setProg(75, 'Đã tạo mô hình tham khảo...');
    } else if (state.dataSource === 'prebundled' && suggested?.sample) {
      setProg(42, `Đang nạp gói khu vực ${suggested.vi}...`);
      res = await loadSampleSite(suggested.sample, state.lat, state.lon, fetchRadius);
    } else if (state.dataSource === 'auto' && suggested?.sample && fetchRadius <= 500 && Math.hypot(suggested.lat - state.lat, suggested.lon - state.lon) < 0.0005) {
      setProg(42, `Đang nạp gói khu vực ${suggested.vi}...`);
      res = await loadSampleSite(suggested.sample, state.lat, state.lon, fetchRadius);
    } else if (state.dataSource !== 'prebundled') {
      setProg(28, 'Đang tải OpenStreetMap & Overture (Google/Microsoft Buildings)...');
      const tasks = [
        fetchOverpassSite(state.lat, state.lon, fetchRadius, ac.signal),
        fetchOvertureBuildings(state.lat, state.lon, fetchRadius, ac.signal),
      ];
      if (suggested?.sample) {
        tasks.push(loadSampleSite(suggested.sample, state.lat, state.lon, fetchRadius));
      }
      const settled = await Promise.allSettled(tasks);
      const osmOk = settled[0].status === 'fulfilled' && settled[0].value?.features?.length ? settled[0].value : null;
      const ovOk = settled[1].status === 'fulfilled' && settled[1].value?.features?.length ? settled[1].value : null;
      const smpOk = settled[2]?.status === 'fulfilled' && settled[2].value?.features?.length ? settled[2].value : null;
      const parts = [osmOk, ovOk, smpOk].filter(Boolean);
      if (parts.length === 1) {
        res = parts[0];
      } else if (parts.length > 1) {
        let merged = parts[0].features;
        for (let i = 1; i < parts.length; i++) {
          merged = mergeFeaturesUnique(merged, parts[i].features, fetchRadius);
        }
        res = {
          features: merged,
          sourceLabel: parts.map((p) => p.sourceLabel).filter(Boolean).join(' + '),
        };
      }
    }
  } catch (e) {
    if (ac.signal.aborted || e?.name === 'AbortError') {
      cleanupUi(0);
      stEl.textContent = 'Đã hủy tải khu đất theo yêu cầu.';
      showToast('Đã hủy nạp dữ liệu khu đất');
      return;
    }
    console.warn('Overpass primary attempt:', e?.message || e);
  }

  if (ac.signal.aborted) {
    cleanupUi(0);
    stEl.textContent = 'Đã hủy tải khu đất theo yêu cầu.';
    return;
  }

  if ((!res || !res.features?.length) && state.dataSource !== 'demo') {
    if (suggested?.sample) {
      try {
        const sRes = await loadSampleSite(suggested.sample, state.lat, state.lon, fetchRadius);
        if (sRes?.features?.length) res = sRes;
      } catch {}
    }
    if ((!res || !res.features?.length) && viewport.ctrl?.map) {
      try {
        setProg(64, 'Đang đọc dữ liệu vector OpenFreeMap...');
        stEl.textContent = 'Đang đọc dữ liệu vector OpenFreeMap...';
        const m = viewport.ctrl.map;
        m.jumpTo({ center: [state.lon, state.lat], zoom: 15.0 });
        await new Promise((resolve) => {
          const t = setTimeout(resolve, 2600);
          m.once('idle', () => { clearTimeout(t); resolve(); });
        });
        const mvtRes = buildFeaturesFromMapTiles(m, state.lat, state.lon, fetchRadius);
        if (mvtRes?.features?.length) res = mvtRes;
      } catch {}
    }
  } else if (res?.features?.length && state.dataSource !== 'prebundled' && state.dataSource !== 'demo' && viewport.ctrl?.map) {
    const bCount = res.features.filter((f) => f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage').length;
    const gCount = res.features.filter((f) => f.layer === 'green').length;
    const rCount = res.features.filter((f) => String(f.layer || '').startsWith('roads')).length;
    const wCount = res.features.filter((f) => f.layer === 'water' && f.geometry === 'Polygon').length;
    if (bCount < 450 || gCount < 6 || rCount < 5 || wCount === 0) {
      try {
        setProg(76, 'Đang bổ sung khối nhà & mảng xanh từ OpenFreeMap...');
        const m = viewport.ctrl.map;
        const tileZoom = fetchRadius >= 1200 ? 13.8 : fetchRadius >= 750 ? 14.4 : 15.2;
        m.jumpTo({ center: [state.lon, state.lat], zoom: tileZoom });
        await new Promise((resolve) => {
          const t = setTimeout(resolve, 1800);
          m.once('idle', () => { clearTimeout(t); resolve(); });
        });
        if (!ac.signal.aborted) {
          const mvtRes = buildFeaturesFromMapTiles(m, state.lat, state.lon, fetchRadius);
          if (mvtRes?.features?.length) {
            res = {
              ...res,
              features: mergeFeaturesUnique(res.features, mvtRes.features, fetchRadius),
              source: `${res.source || 'OSM'}+VectorTiles`,
            };
          }
        }
      } catch {}
    }
  }

  if (ac.signal.aborted) {
    cleanupUi(0);
    stEl.textContent = 'Đã hủy tải khu đất theo yêu cầu.';
    return;
  }

  if (!res || !res.features?.length) {
    cleanupUi(0);
    stEl.textContent = 'Chưa nạp được dữ liệu trực tuyến lúc này — thử bấm Nạp Khu Đất lại.';
    viewport.ctrl?.updateSitePickerOnly();
    showToast('Chưa tải được dữ liệu OSM cho điểm này — hãy thử lại sau');
    return;
  }

  setProg(90, 'Đang tổng hợp khí hậu & dựng hình khối CAD...');
  state.rawFeatures = res.features;
  state.loadedCenter = { lat: state.lat, lon: state.lon };
  state.features = clipFeaturesToBoundary(state.rawFeatures, state.shape, state.radiusM, state.sitePolygon);
  state.envBundle = await loadEnvironmentBundle(state.lat, state.lon);
  state.metrics = computeSiteMetrics(state.features, state.radiusM);

  const missingHeights = state.features.filter((f) => (f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') && !f.hasExplicitHeight).length;
  setProg(100, 'Hoàn tất nạp khu đất!');
  cleanupUi(350);

  stEl.innerHTML = `Đã Nạp <b>${state.metrics.bldgCount.toLocaleString('vi-VN')}</b> Khối Công Trình · <b>${state.features.length.toLocaleString('vi-VN')}</b> Đối Tượng`
    + (missingHeights > 0 ? ` · <span style="color:#dc2626;font-weight:600">${missingHeights.toLocaleString('vi-VN')} khối suy luận chiều cao</span>` : '.');
  updateAreaReadout();
  try {
    const rec = JSON.parse(localStorage.getItem('formatlas_recent_sites') || '[]').filter((x) => x.name !== state.siteName);
    rec.unshift({ name: state.siteName, lat: state.lat, lon: state.lon, radiusM: state.radiusM });
    localStorage.setItem('formatlas_recent_sites', JSON.stringify(rec.slice(0, 10)));
    renderRecentSitesList();
  } catch {}
  viewport.stack?.invalidateCache();
  viewport.stack?.render();
  viewport.ctrl.centerOnSite();
  refreshDiagram(true);
  showToast(`Đã Nạp: ${state.siteName}`);
}

function syncStyleButtonUi() {
  const btn = document.getElementById('cmd-styles');
  if (!btn) return;
  const baseLbl = state.lang === 'en' ? 'STYLE' : 'PHONG CÁCH';
  if (state.activeStyle) {
    const sName = titleCaseVi(state.activeStyle.vi || state.activeStyle.id);
    const dotCol = toCssHex(state.activeStyle.colors?.site || state.activeStyle.colors?.building || state.activeStyle.colors?.paper, '#111827');
    btn.title = `${baseLbl}: ${sName}`;
    btn.innerHTML = `<span style="width:7px;height:7px;border-radius:99px;background:${dotCol};border:1px solid rgba(0,0,0,.2);flex-shrink:0"></span><span>${baseLbl}</span>`;
  } else {
    btn.title = baseLbl;
    btn.textContent = baseLbl;
  }
}

const studioActions = {
  selectDiagram(key) {
    state._legendHidden = false;
    state.activeDiagramKey = key;
    if (key.startsWith('pack:')) {
      const pid = key.slice(5);
      const pack = state.presentations?.diagrams?.find((p) => p.id === pid);
      state.activeDiagram = pid.replace('ga-diagram-', '');
      state.activeDiagramObj = { id: state.activeDiagram, vi: titleCaseVi(pack?.vi || pid), dot: toCssHex(pack?.colors?.ink, '#131313') };
      state.activePack = pack || null;
      if (pack?.colors) state.activeStyle = { id: pid, vi: titleCaseVi(pack?.vi || pid), colors: pack.colors };
    } else {
      const d = DIAGRAMS.find((x) => x.id === key) || DIAGRAMS[0];
      state.activeDiagram = d.id;
      state.activeDiagramObj = d;
      state.activePack = null;
      if (d.id === 'shadow-2d') state.showShadow = true;
    }
    syncStyleButtonUi();
    refreshDiagram(true);
  },
  updateLaserPreview() {
    renderLaserCenterPreview();
  },
  updateSectionOverlay() {
    viewport.ctrl?.renderDiagram(true);
  },
  updateStackCanvas(invalidate = false) {
    if (invalidate) viewport.stack?.invalidateCache();
    viewport.stack?.render();
    viewport.stack?.syncSpinLoop();
  },
  closeStackTab(targetDim = '2d') {
    document.querySelectorAll('.studio-tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === 'diagram'));
    state.activeStudioTab = 'diagram';
    const hintEl = document.getElementById('hud-hint-text');
    if (hintEl) hintEl.textContent = 'Cuộn Để Thu Phóng · Kéo Để Di Chuyển';
    viewport.stack?.render();
    viewport.stack?.syncSpinLoop();
    const is3d = targetDim === '3d';
    document.getElementById('btn-view-2d')?.classList.toggle('active', !is3d);
    document.getElementById('btn-view-3d')?.classList.toggle('active', is3d);
    document.getElementById('proj-group').style.display = is3d ? 'inline-flex' : 'none';
    document.getElementById('btn-reset-tilt').style.display = is3d ? 'inline-flex' : 'none';
    viewport.ctrl?.setViewDimension(targetDim);
    const analysis = viewport.ctrl?.renderDiagram(true);
    viewport.ctrl?.restoreDefaultCamera();
    if (analysis) updateLegendAndSimBar(analysis);
    renderStudioTabContent(document.getElementById('studio-body'), state, studioActions);
  },
  setSectionView(preset) {
    viewport.ctrl?.setSectionViewPreset(preset);
  },
  openSectionModal(title, bodyHtml, onMount) {
    openModal(title, bodyHtml, onMount);
  },
  onExportAll() {
    exportAllDiagramsZip(state, showToast);
  },
};

function reclipBoundaryAndRefresh() {
  if (state.rawFeatures?.length) {
    state.features = clipFeaturesToBoundary(state.rawFeatures, state.shape, state.radiusM, state.sitePolygon);
    state.metrics = computeSiteMetrics(state.features, state.radiusM);
    const stEl = document.getElementById('site-status');
    if (stEl) {
      stEl.textContent = `Đã Nạp ${state.metrics.bldgCount.toLocaleString('vi-VN')} Khối Công Trình · ${state.features.length.toLocaleString('vi-VN')} Đối Tượng.`;
    }
    updateAreaReadout();
    viewport.stack?.invalidateCache();
    viewport.stack?.render();
    refreshDiagram(true);
  } else {
    updateAreaReadout();
    viewport.ctrl?.updateSitePickerOnly();
  }
}

function openModal(title, bodyHtml, onOpen) {
  document.getElementById('modal-title').textContent = title;
  const mb = document.getElementById('modal-body');
  mb.innerHTML = bodyHtml;
  document.getElementById('modal-backdrop').classList.add('open');
  onOpen?.(mb);
}

function renderRecentSitesList() {
  const host = document.getElementById('acc-recent-list');
  if (!host) return;
  const rec = JSON.parse(localStorage.getItem('formatlas_recent_sites') || '[]');
  if (!rec.length) { host.textContent = 'Chưa Có Lịch Sử.'; return; }
  host.innerHTML = rec.map((p, i) => `<button class="city-chip rec-jump" data-idx="${i}">${p.name} · Ø ${(p.radiusM || 500) * 2}m</button>`).join('');
  host.querySelectorAll('.rec-jump').forEach((b) => {
    b.onclick = () => {
      const p = rec[Number(b.dataset.idx)];
      if (!p) return;
      state.lat = p.lat; state.lon = p.lon; state.siteName = p.name; state.radiusM = p.radiusM || 500;
      document.getElementById('inp-search').value = p.name;
      fetchAndLoadSite();
    };
  });
}

function normGeoStr(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

async function fetchWithTimeout(url, ms = 3800) {
  const ac = new AbortController();
  const tid = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { signal: ac.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(tid);
  }
}

async function resolveArcGisMagicKey(text, magicKey) {
  const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&maxLocations=1&singleLine=${encodeURIComponent(text)}&magicKey=${encodeURIComponent(magicKey)}`;
  const d = await fetchWithTimeout(url, 3800);
  const c = d?.candidates?.[0];
  if (!c?.location) return null;
  const cleanName = String(c.address || text).replace(/,\s*VNM$/i, '').trim();
  return { lat: Number(c.location.y), lon: Number(c.location.x), name: cleanName };
}

async function queryGeocodersMulti(q, limit = 8) {
  const qClean = String(q || '').trim();
  if (!qClean) return [];
  const qNorm = normGeoStr(qClean);
  const results = [];

  // 1. Instant local suggested cities match
  for (const c of SUGGESTED_CITIES) {
    if (normGeoStr(c.vi).includes(qNorm) || normGeoStr(c.en || '').includes(qNorm)) {
      results.push({ lat: c.lat, lon: c.lon, name: c.vi, sub: 'Địa điểm gợi ý sẵn', src: 'local' });
      if (results.length >= 3) break;
    }
  }

  // 2. ArcGIS Suggest (up to 8 partial Vietnamese ward/street/city matches) + FindAddress + Open-Meteo
  const suggestUrl = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/suggest?f=json&countryCode=VNM&location=108.0,16.0&maxSuggestions=${limit}&text=${encodeURIComponent(qClean)}`;
  const arcgisUrl = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&countryCode=VNM&maxLocations=4&singleLine=${encodeURIComponent(qClean)}`;
  const openMeteoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(qClean.split(',')[0].trim())}&count=4&language=vi&format=json`;

  const [sugRes, arcRes, omRes] = await Promise.allSettled([
    fetchWithTimeout(suggestUrl, 3200),
    fetchWithTimeout(arcgisUrl, 3200),
    fetchWithTimeout(openMeteoUrl, 3200),
  ]);

  if (sugRes.status === 'fulfilled' && Array.isArray(sugRes.value?.suggestions)) {
    for (const s of sugRes.value.suggestions) {
      if (!s?.text || !s?.magicKey) continue;
      const clean = String(s.text).replace(/,\s*VNM$/i, '').trim();
      const parts = clean.split(',').map((x) => x.trim()).filter(Boolean);
      const name = parts.slice(0, 2).join(', ') || clean;
      const sub = parts.length > 1 ? parts.slice(1).join(' · ') : 'Việt Nam';
      results.push({ lat: null, lon: null, magicKey: s.magicKey, rawText: s.text, name, sub, src: 'arcgis-suggest' });
    }
  }

  if (arcRes.status === 'fulfilled' && Array.isArray(arcRes.value?.candidates)) {
    for (const c of arcRes.value.candidates) {
      if (!c?.location || c.score < 55) continue;
      const addr = String(c.address || qClean).replace(/,\s*VNM$/i, '').trim();
      const parts = addr.split(',').map((s) => s.trim()).filter(Boolean);
      const name = parts.slice(0, 2).join(', ') || addr;
      const sub = parts.slice(1).join(' · ') || 'Việt Nam';
      results.push({ lat: Number(c.location.y), lon: Number(c.location.x), name, sub, src: 'arcgis' });
    }
  }

  if (omRes.status === 'fulfilled' && Array.isArray(omRes.value?.results)) {
    for (const item of omRes.value.results) {
      const parts = [item.name, item.admin2, item.admin1, item.country].filter(Boolean);
      const name = [...new Set(parts)].slice(0, 2).join(', ');
      const sub = [...new Set(parts)].slice(1).join(' · ');
      results.push({ lat: Number(item.latitude), lon: Number(item.longitude), name, sub, src: 'open-meteo' });
    }
  }

  // Deduplicate by normalized name or close coordinates (~350m)
  const dedup = [];
  for (const r of results) {
    const rKey = normGeoStr(r.name);
    const sameText = dedup.some((d) => normGeoStr(d.name) === rKey);
    if (sameText) continue;
    if (Number.isFinite(r.lat) && Number.isFinite(r.lon)) {
      const dupCoord = dedup.some((d) => Number.isFinite(d.lat) && Math.hypot((d.lat - r.lat) * 111, (d.lon - r.lon) * 104) < 0.35);
      if (dupCoord) continue;
    }
    dedup.push(r);
    if (dedup.length >= 9) break;
  }
  return dedup;
}

async function resolveAndLoadSiteQuery(rawQuery, { autoFetch = false, pickedHint = null } = {}) {
  const q = String(rawQuery || '').trim();
  if (!q) return false;
  const inp = document.getElementById('inp-search');
  if (inp) inp.value = q;
  const drop = document.getElementById('search-suggest-drop');
  if (drop) drop.style.display = 'none';

  const applyPickedLocation = async (lat, lon, name) => {
    state.lat = lat;
    state.lon = lon;
    state.siteName = name;
    state.rawFeatures = [];
    state.features = [];
    syncSiteBadgeUi();
    const stEl = document.getElementById('site-status');
    if (stEl) stEl.textContent = `Đã chọn: ${name}. Bấm "Nạp Khu Đất" để tải dữ liệu.`;
    viewport.ctrl?.updateSitePickerOnly();
    viewport.ctrl?.centerOnSite();
    if (autoFetch) await fetchAndLoadSite();
  };
  if (pickedHint) {
    if (pickedHint.magicKey && !Number.isFinite(pickedHint.lat)) {
      const resolved = await resolveArcGisMagicKey(pickedHint.rawText || pickedHint.name || q, pickedHint.magicKey).catch(() => null);
      if (resolved) {
        if (inp) inp.value = resolved.name;
        await applyPickedLocation(resolved.lat, resolved.lon, resolved.name);
        return true;
      }
    } else if (Number.isFinite(pickedHint.lat) && Number.isFinite(pickedHint.lon)) {
      await applyPickedLocation(pickedHint.lat, pickedHint.lon, pickedHint.name || q);
      return true;
    }
  }
  const coordM = q.match(/^(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)$/);
  if (coordM) {
    await applyPickedLocation(Number(coordM[1]), Number(coordM[2]), q);
    return true;
  }

  const hits = await queryGeocodersMulti(q, 8);
  const directHit = hits.find((h) => Number.isFinite(h.lat) && Number.isFinite(h.lon));
  if (directHit) {
    if (inp) inp.value = directHit.name;
    await applyPickedLocation(directHit.lat, directHit.lon, directHit.name);
    return true;
  }
  const magicHit = hits.find((h) => h.magicKey);
  if (magicHit) {
    const resolved = await resolveArcGisMagicKey(magicHit.rawText || magicHit.name, magicHit.magicKey).catch(() => null);
    if (resolved) {
      if (inp) inp.value = resolved.name;
      await applyPickedLocation(resolved.lat, resolved.lon, resolved.name);
      return true;
    }
  }
  showToast('Không Tìm Thấy Địa Điểm — Thử Nhập Tên Tỉnh/Quận Hoặc Tọa Độ Lat, Lon');
  return false;
}

function wireEvents() {
  ensureAppSettings(state);
  const closeModal = () => {
    document.getElementById('modal-backdrop').classList.remove('open');
    threeModalViewer?.dispose();
    threeModalViewer = null;
  };
  document.getElementById('modal-close').onclick = closeModal;
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      if (viewport.ctrl?.drawMode) {
        viewport.ctrl.cancelDrawing();
        document.getElementById('plot-draw-bar').style.display = 'none';
        document.getElementById('btn-draw-plot')?.classList.remove('primary');
        return;
      }
      closeModal();
    } else if (ev.key === 'Enter' && viewport.ctrl?.drawMode && viewport.ctrl.drawPts.length >= 3) {
      viewport.ctrl.finishDrawing();
    }
  });

  const setTheme = (t) => {
    state.theme = t;
    document.documentElement.dataset.workspaceTheme = t;
    document.getElementById('btn-theme-light')?.classList.toggle('active', t === 'light');
    document.getElementById('btn-theme-dark')?.classList.toggle('active', t === 'dark');
  };
  document.getElementById('btn-theme-light').onclick = () => setTheme('light');
  document.getElementById('btn-theme-dark').onclick = () => setTheme('dark');

  document.getElementById('lang-vi').onclick = () => { state.lang = 'vi'; applyLanguageUi('vi'); showToast('Ngôn Ngữ: Tiếng Việt'); };
  document.getElementById('lang-en').onclick = () => { state.lang = 'en'; applyLanguageUi('en'); showToast('Language: English'); };

  document.getElementById('btn-collapse-left').onclick = () => {
    document.body.classList.toggle('ga-left-collapsed');
    document.getElementById('btn-collapse-left').textContent = document.body.classList.contains('ga-left-collapsed') ? '›' : '‹';
    setTimeout(() => viewport.ctrl.map?.resize(), 60);
  };

  document.getElementById('btn-studio-toggle').onclick = (e) => {
    document.body.classList.toggle('ga-studio-open');
    e.currentTarget.classList.toggle('studio-on', document.body.classList.contains('ga-studio-open'));
    setTimeout(() => viewport.ctrl.map?.resize(), 60);
  };

  document.getElementById('btn-view-2d').onclick = () => {
    if (state.activeStudioTab === 'stack') {
      studioActions.closeStackTab('2d');
      return;
    }
    document.getElementById('btn-view-2d').classList.add('active');
    document.getElementById('btn-view-3d').classList.remove('active');
    document.getElementById('proj-group').style.display = 'none';
    document.getElementById('btn-reset-tilt').style.display = 'none';
    viewport.ctrl.setViewDimension('2d');
  };
  document.getElementById('btn-view-3d').onclick = () => {
    document.getElementById('btn-view-3d').classList.add('active');
    document.getElementById('btn-view-2d').classList.remove('active');
    document.getElementById('proj-group').style.display = 'inline-flex';
    document.getElementById('btn-reset-tilt').style.display = 'inline-flex';
    if (!state.projKey) state.projKey = 'isometric';
    document.querySelectorAll('#proj-group .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.proj === state.projKey));
    if (state.activeStudioTab === 'stack') {
      state.viewMode = '3d';
      viewport.stack?.render();
      return;
    }
    viewport.ctrl.setViewDimension('3d');
  };

  const STACK_PROJ_PRESETS = {
    axonometric: { tiltDeg: 30, rotDeg: 30, ortho: true },
    isometric: { tiltDeg: 35, rotDeg: 45, ortho: true },
    perspective: { tiltDeg: 35, rotDeg: -18, ortho: false },
    'one-point': { tiltDeg: 35, rotDeg: 0, ortho: false },
    'two-point': { tiltDeg: 35, rotDeg: 45, ortho: false },
  };
  document.querySelectorAll('#proj-group .seg-btn').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('#proj-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      if (state.activeStudioTab === 'stack') {
        const key = btn.dataset.proj || 'isometric';
        const pre = STACK_PROJ_PRESETS[key] || STACK_PROJ_PRESETS.isometric;
        state.stackCfg.projKey = key;
        state.stackCfg.ortho = Boolean(pre.ortho);
        state.stackCfg.tiltDeg = pre.tiltDeg;
        state.stackCfg.rotDeg = pre.rotDeg;
        const tVal = document.getElementById('stk-val-tilt');
        const tRng = document.getElementById('stk-tilt');
        const rVal = document.getElementById('stk-val-rot');
        const rRng = document.getElementById('stk-rot');
        if (tVal) tVal.textContent = `${pre.tiltDeg}°`;
        if (tRng) tRng.value = pre.tiltDeg;
        if (rVal) rVal.textContent = `${pre.rotDeg}°`;
        if (rRng) rRng.value = pre.rotDeg;
        viewport.stack?.render();
        return;
      }
      viewport.ctrl.setProjection(btn.dataset.proj);
    };
  });

  document.getElementById('btn-reset-tilt').onclick = () => {
    if (state.activeStudioTab === 'stack') {
      Object.assign(state.stackCfg, { spacing: 175, tiltDeg: 35, rotDeg: 45, zoomPct: 90, panX: 0, panY: 0, autoSpin: false, ortho: true, projKey: 'isometric' });
      document.querySelectorAll('#proj-group .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.proj === 'isometric'));
      viewport.stack?.render();
      viewport.stack?.syncSpinLoop();
      renderStudioTabContent(document.getElementById('studio-body'), state, studioActions);
      return;
    }
    viewport.ctrl.resetTilt();
  };
  document.getElementById('ga-north-hud').onclick = () => {
    if (state.activeStudioTab === 'stack') {
      state.stackCfg.rotDeg = 0;
      const rVal = document.getElementById('stk-val-rot');
      const rRng = document.getElementById('stk-rot');
      if (rVal) rVal.textContent = '0°';
      if (rRng) rRng.value = 0;
      viewport.stack?.render();
      return;
    }
    viewport.ctrl.resetNorth();
  };
  const stepStackZoom = (mult) => {
    const st = state.stackCfg;
    st.zoomPct = Math.max(5, Math.min(950, Math.round(st.zoomPct * mult)));
    const zVal = document.getElementById('stk-val-zoom');
    const zRng = document.getElementById('stk-zoom');
    if (zVal) zVal.textContent = `${st.zoomPct}%`;
    if (zRng) zRng.value = Math.max(35, Math.min(160, st.zoomPct));
    viewport.stack?.render();
  };
  document.getElementById('btn-zoom-in').onclick = () => {
    if (state.activeStudioTab === 'stack') stepStackZoom(1.16);
    else viewport.ctrl.zoomDelta(1);
  };
  document.getElementById('btn-zoom-out').onclick = () => {
    if (state.activeStudioTab === 'stack') stepStackZoom(1 / 1.16);
    else viewport.ctrl.zoomDelta(-1);
  };

  document.getElementById('btn-3d-modal').onclick = () => {
    open3DModelingModal(state, {
      openModal,
      closeModal: () => document.getElementById('modal-backdrop').classList.remove('open'),
      onOpenThreeViewer: () => {
        openModal('Mô Hình 3D Kiến Trúc (Three.js)', `<div id="three-modal-canvas" style="width:100%;height:560px;border-radius:10px;overflow:hidden"></div>`, (mb) => {
          threeModalViewer = new ThreeStudioModalViewer(mb.querySelector('#three-modal-canvas'), state);
          threeModalViewer.mount();
        });
      },
    });
  };

  document.querySelectorAll('.studio-tab').forEach((t) => {
    t.onclick = () => {
      document.querySelectorAll('.studio-tab').forEach((x) => x.classList.remove('active'));
      t.classList.add('active');
      const prevTab = state.activeStudioTab;
      state.activeStudioTab = t.dataset.tab;
      const hintEl = document.getElementById('hud-hint-text');
      if (hintEl) {
        hintEl.textContent = state.activeStudioTab === 'stack'
          ? 'Cuộn Để Thu Phóng · Kéo Để Di Chuyển · Chuột Phải Để Xoay'
          : 'Cuộn Để Thu Phóng · Kéo Để Di Chuyển';
      }
      if (state.activeStudioTab === 'section') {
        document.getElementById('btn-view-3d').classList.add('active');
        document.getElementById('btn-view-2d').classList.remove('active');
        document.getElementById('proj-group').style.display = 'inline-flex';
        document.getElementById('btn-reset-tilt').style.display = 'inline-flex';
        if (!state.projKey) state.projKey = 'isometric';
        document.querySelectorAll('#proj-group .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.proj === state.projKey));
        viewport.ctrl?.setViewDimension('3d');
        const analysis = viewport.ctrl?.renderDiagram(true);
        if (analysis) updateLegendAndSimBar(analysis);
      } else if (state.activeStudioTab === 'stack') {
        // Entering Phân Lớp automatically switches 2D -> 3D and highlights active projection (default ĐC / isometric)
        state.viewMode = '3d';
        document.body.classList.add('view-3d');
        document.getElementById('btn-view-3d').classList.add('active');
        document.getElementById('btn-view-2d').classList.remove('active');
        document.getElementById('proj-group').style.display = 'inline-flex';
        document.getElementById('btn-reset-tilt').style.display = 'inline-flex';
        const curProj = state.stackCfg.projKey || 'isometric';
        document.querySelectorAll('#proj-group .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.proj === curProj));
        const analysis = viewport.ctrl?.renderDiagram(true);
        if (analysis) updateLegendAndSimBar(analysis);
      } else if (prevTab === 'stack' || prevTab === 'section' || state.activeStudioTab === 'laser' || prevTab === 'laser') {
        const analysis = viewport.ctrl?.renderDiagram(true);
        if (prevTab === 'stack') viewport.ctrl?.restoreDefaultCamera();
        if (analysis) updateLegendAndSimBar(analysis);
      }
      viewport.stack?.render();
      viewport.stack?.syncSpinLoop();
      renderLaserCenterPreview();
      renderStudioTabContent(document.getElementById('studio-body'), state, studioActions);
    };
  });

  document.getElementById('cmd-styles').onclick = () => {
    openStyleGalleryModal(state, {
      openModal,
      closeModal,
      showToast,
      onApplyStyle: (item, asDiag) => {
        if (asDiag && item.id) {
          studioActions.selectDiagram(`pack:${item.id}`);
        } else {
          state.activePack = null;
          state.activeStyle = item;
          syncStyleButtonUi();
          refreshDiagram(true);
          renderStudioTabContent(document.getElementById('studio-body'), state, studioActions);
        }
      },
      onClearStyle: () => {
        state.activePack = null;
        state.activeStyle = null;
        syncStyleButtonUi();
        refreshDiagram(true);
        renderStudioTabContent(document.getElementById('studio-body'), state, studioActions);
      },
    });
  };

  document.getElementById('cmd-sources').onclick = () => openSourcesModal(state, { openModal });

  document.getElementById('cmd-settings').onclick = () => {
    openSettingsModal(state, {
      openModal,
      onApplySetting: (key, val) => {
        if (key === 'lang') applyLanguageUi(val);
        else if (key === 'cadGrid') refreshDiagram(true);
        else if (key === 'scale') { document.getElementById('sel-scale').value = String(val); updateAreaReadout(); }
        else if (key === 'unit') updateAreaReadout();
      },
    });
  };

  document.getElementById('cmd-projects').onclick = () => {
    openProjectsModal(state, { openModal, closeModal, showToast, onLoadSite: fetchAndLoadSite });
  };
  document.getElementById('btn-save-proj').onclick = (e) => {
    e.stopPropagation();
    document.getElementById('save-dropdown')?.classList.toggle('open');
  };
  document.getElementById('btn-fav').onclick = () => document.getElementById('cmd-projects').click();

  xmasMusic.armAutoplay();

  document.getElementById('btn-reload-top').onclick = () => {
    openRegionCatalogModal(state, {
      openModal,
      closeModal,
      onSelectRegion: (reg) => {
        if (reg) {
          state.lat = reg.lat; state.lon = reg.lon; state.siteName = reg.name.split(' — ')[0];
          document.getElementById('inp-search').value = state.siteName;
        }
        fetchAndLoadSite();
      },
    });
  };

  document.getElementById('btn-import-survey')?.addEventListener('click', () => document.getElementById('inp-import-survey')?.click());
  document.getElementById('inp-import-survey')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const imported = [];
      if (file.name.toLowerCase().endsWith('.dxf')) {
        const lines = txt.split(/\r?\n/);
        let inPoly = false, layer = 'buildings', cur = [], lastX = null;
        for (let i = 0; i < lines.length - 1; i += 2) {
          const code = lines[i].trim(), val = lines[i + 1]?.trim();
          if (code === '0' && val === 'LWPOLYLINE') {
            if (cur.length >= 2) imported.push({ layer: layer.toLowerCase().includes('road') ? 'roads' : 'buildings', geometry: layer.toLowerCase().includes('road') ? 'LineString' : 'Polygon', rings: [cur], height: 12, floors: 4, roadWidthM: 8 });
            inPoly = true; cur = []; lastX = null; layer = 'buildings';
          } else if (inPoly && code === '8') layer = val;
          else if (inPoly && code === '10') lastX = parseFloat(val);
          else if (inPoly && code === '20' && lastX !== null) { cur.push([lastX, parseFloat(val)]); lastX = null; }
        }
        if (cur.length >= 2) imported.push({ layer: 'buildings', geometry: 'Polygon', rings: [cur], height: 12, floors: 4 });
      } else {
        const gj = JSON.parse(txt);
        const feats = gj.features || [];
        const cosL = Math.cos((state.lat * Math.PI) / 180);
        for (const gf of feats) {
          const coords = gf.geometry?.coordinates;
          if (!coords) continue;
          const ringRaw = gf.geometry.type === 'Polygon' ? coords[0] : gf.geometry.type === 'LineString' ? coords : null;
          if (!ringRaw || ringRaw.length < 2) continue;
          const ring = ringRaw.map(([lon, lat]) => [(lon - state.lon) * 111320 * cosL, (lat - state.lat) * 111320]);
          imported.push({ layer: gf.geometry.type === 'LineString' ? 'roads' : 'buildings', geometry: gf.geometry.type === 'LineString' ? 'LineString' : 'Polygon', rings: [ring], height: Number(gf.properties?.height || 12), floors: Number(gf.properties?.levels || 4), roadWidthM: 8 });
        }
      }
      if (imported.length) {
        state.rawFeatures = [...(state.rawFeatures || []), ...imported];
        reclipBoundaryAndRefresh();
        showToast(`✓ Đã Nạp ${imported.length} Đối Tượng Khảo Sát Từ ${file.name}`);
      } else showToast('Không tìm thấy hình học hợp lệ trong file', true);
    } catch { showToast('Lỗi đọc file khảo sát (.DXF / .GeoJSON)', true); }
  });

  document.getElementById('btn-apply-mass')?.addEventListener('click', () => {
    if (!state.plot?.placed || !state.plot.ring?.length) { showToast('Vui Lòng Đặt Hoặc Vẽ Khu Đất Đồ Án Trước', true); return; }
    const fl = Math.max(1, Number(document.getElementById('mass-floors')?.value || 8));
    const bcrPct = Math.max(15, Math.min(85, Number(document.getElementById('mass-bcr')?.value || 40)));
    const scaleF = Math.sqrt(bcrPct / 100);
    let cx = 0, cy = 0;
    for (const [x, y] of state.plot.ring) { cx += x; cy += y; }
    cx /= state.plot.ring.length; cy /= state.plot.ring.length;
    const massRing = state.plot.ring.map(([x, y]) => [cx + (x - cx) * scaleF, cy + (y - cy) * scaleF]);
    const lotA = ringAreaM2(state.plot.ring);
    const gfa = lotA * (bcrPct / 100) * fl;
    const far = (bcrPct / 100) * fl;
    const rdEl = document.getElementById('mass-readout');
    if (rdEl) rdEl.textContent = `BCR ${bcrPct}% · FAR ${far.toFixed(2)}× · GFA ${Math.round(gfa).toLocaleString('vi-VN')} m²`;
    state.rawFeatures = (state.rawFeatures || []).filter((f) => !f._isMassStudy);
    state.rawFeatures.push({ id: `mass-${Date.now()}`, _isMassStudy: true, layer: 'buildings', geometry: 'Polygon', rings: [massRing], center: [cx, cy], height: fl * 3.4, floors: fl, hasExplicitHeight: true, use: 'mixed', area: lotA * (bcrPct / 100) });
    reclipBoundaryAndRefresh();
    showToast(`✓ Đã Đặt Khối Thử ${fl} Tầng (FAR ${far.toFixed(2)}×)`);
  });

  document.getElementById('btn-sample-site').onclick = () => {
    state.lat = 10.7745; state.lon = 106.7215; state.siteName = 'Thủ Thiêm, TP. Hồ Chí Minh'; state.radiusM = 1000;
    document.getElementById('inp-search').value = state.siteName;
    document.getElementById('inp-diam').value = 2000;
    document.querySelectorAll('#diam-presets .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.diam === '2000'));
    updateAreaReadout();
    fetchAndLoadSite();
  };
  document.getElementById('btn-site-dossier').onclick = () => {
    document.querySelector('.studio-tab[data-tab="report"]')?.click();
  };

  document.getElementById('cmd-guide').onclick = () => {
    openModal('HƯỚNG DẪN SỬ DỤNG ARCHIGRAM', `<ol style="font-size:12px;line-height:1.85">
      <li><b>Tìm &amp; Nạp Khu Đất:</b> Chọn từ 58+ Tỉnh/Thành, <b>Cập Nhật Dữ Liệu</b> vùng ghép sẵn, hoặc nhập tọa độ → Nhấn <b>Nạp Khu Đất</b>.</li>
      <li><b>2D / 3D GPU &amp; 51+ Diagram:</b> Chuyển <b>2D / 3D</b>, dùng <b>TĐ / ĐC / PC / 1Đ / 2Đ</b>, mở <b>PHONG CÁCH</b> để chọn 45 style &amp; 20 bộ diagram.</li>
      <li><b>Phân Lớp 3D Phối Cảnh:</b> Kéo trái để di chuyển, kéo phải để xoay/nghiêng, cuộn chuột thu phóng đồng bộ 1:1 với bản đồ nền Positron.</li>
      <li><b>Thống Kê, Phân Tích, Cắt Laser, Mặt Cắt, Báo Cáo &amp; Mô Hình 3D:</b> Toàn bộ chức năng &amp; xuất SVG / PNG 4K / DXF / STL / DAE / 3DM / GLB / PPTX / PDF đã mở khóa 100%.</li>
    </ol>`);
  };

  const mobNav = document.getElementById('fa-mobile-nav');
  if (mobNav) {
    mobNav.querySelectorAll('.fa-mob-btn').forEach((btn) => {
      btn.onclick = () => {
        const mode = btn.dataset.mob;
        const already = btn.classList.contains('active') && mode !== 'map';
        const next = already ? 'map' : mode;
        document.body.classList.remove('mob-tab-left', 'mob-tab-right');
        if (next === 'left') document.body.classList.add('mob-tab-left');
        else if (next === 'right') document.body.classList.add('mob-tab-right');
        mobNav.querySelectorAll('.fa-mob-btn').forEach((b) => b.classList.toggle('active', b.dataset.mob === next));
      };
    });
  }

  const saveBtn = document.getElementById('btn-save-menu');
  const saveMenu = document.getElementById('save-dropdown');
  saveBtn.onclick = (e) => { e.stopPropagation(); saveMenu.classList.toggle('open'); };
  document.addEventListener('click', () => saveMenu.classList.remove('open'));
  saveMenu.querySelectorAll('.dropdown-item').forEach((item) => {
    item.onclick = () => {
      const k = item.dataset.exp;
      if (k === 'svg') exportSvg(state);
      else if (k === 'png2') exportPng(state, 2048);
      else if (k === 'png4') exportPng(state, 4096);
      else if (k === 'png8') exportPng(state, 7680);
      else if (k === 'png3d') exportPng(state, 4096, true);
      else if (k === 'dxf') exportDxf2D(state);
      else if (k === 'stl') exportStl3D(state);
      else if (k === 'dae') exportColladaDae(state);
      else if (k === '3dm') exportObjOrRhino(state, '3dm');
      else if (k === 'obj') exportObjOrRhino(state, 'obj');
      else if (k === 'glb') exportGlb3D(state);
      else if (k === 'pptx') exportPptxStudio(state, state.reportCfg?.theme || 'Editorial Studio');
      else if (k === 'report') exportHtmlReport(state);
      else if (k === 'layout') exportLayoutJson(state);
      else if (k === 'projects' || k === 'saveplace') { document.getElementById('cmd-projects').click(); return; }
      else if (k === 'sources') { document.getElementById('cmd-sources').click(); return; }
      else if (k === 'cfd') { studioActions.selectDiagram('flow-2d'); showToast('Đã Bật Mô Phỏng Trường Gió CFD 2D'); return; }
      showToast(`Đang Xuất: ${item.firstElementChild.textContent}`);
    };
  });

  document.getElementById('acc-exp-json').onclick = () => exportLayoutJson(state);
  document.getElementById('acc-imp-json').onclick = () => document.getElementById('acc-imp-file').click();
  document.getElementById('acc-imp-file').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const lmap = parsed.layerMap || parsed;
      if (lmap && typeof lmap === 'object') {
        for (const [k, v] of Object.entries(lmap)) {
          if (state.layerMap[k] && v && typeof v === 'object') Object.assign(state.layerMap[k], v);
        }
        renderLayersPanel();
        refreshDiagram(true);
        showToast('Đã Nạp Thiết Lập Lớp (.JSON)');
      }
    } catch {
      showToast('Tệp JSON bố cục lớp không hợp lệ');
    }
    e.target.value = '';
  };
  document.getElementById('acc-save-preset').onclick = () => {
    const presets = JSON.parse(localStorage.getItem('formatlas_layer_presets') || '[]');
    presets.unshift({ name: `Bố Cục ${new Date().toLocaleTimeString('vi-VN')}`, map: state.layerMap });
    localStorage.setItem('formatlas_layer_presets', JSON.stringify(presets.slice(0, 8)));
    document.getElementById('acc-preset-list').innerHTML = presets.slice(0, 5).map((p, i) => `<button class="city-chip lpr-btn" data-i="${i}">${p.name}</button>`).join('');
    document.querySelectorAll('.lpr-btn').forEach((b) => {
      b.onclick = () => { state.layerMap = JSON.parse(JSON.stringify(presets[Number(b.dataset.i)].map)); renderLayersPanel(); refreshDiagram(true); };
    });
    showToast('Đã Lưu Bố Cục Lớp');
  };
  document.getElementById('acc-open-ctx').onclick = () => document.getElementById('btn-reload-top').click();
  document.querySelectorAll('.acc-reg-btn').forEach((b) => {
    b.onclick = () => {
      const r = REGIONAL_DATASETS.find((x) => x.id === b.dataset.rid);
      if (!r) return;
      state.lat = r.lat; state.lon = r.lon; state.siteName = r.name.split(' — ')[0];
      document.getElementById('inp-search').value = state.siteName;
      fetchAndLoadSite();
    };
  });
  document.getElementById('acc-clear-recent').onclick = (e) => {
    e.preventDefault();
    localStorage.removeItem('formatlas_recent_sites');
    renderRecentSitesList();
  };
  document.getElementById('acc-prov-go').onclick = () => {
    const cid = document.getElementById('acc-prov-select')?.value;
    const c = SUGGESTED_CITIES.find((x) => x.id === cid);
    if (!c) return;
    state.lat = c.lat; state.lon = c.lon; state.siteName = c.vi;
    document.getElementById('inp-search').value = c.vi;
    fetchAndLoadSite();
  };
  document.querySelectorAll('.acc-prov-btn').forEach((b) => {
    b.onclick = () => {
      const c = SUGGESTED_CITIES.find((x) => x.id === b.dataset.cid);
      if (!c) return;
      state.lat = c.lat; state.lon = c.lon; state.siteName = c.vi;
      document.getElementById('inp-search').value = c.vi;
      fetchAndLoadSite();
    };
  });

  document.getElementById('btn-toggle-cities').onclick = (e) => {
    const dr = document.getElementById('city-drawer');
    const open = dr.style.display === 'none';
    dr.style.display = open ? 'grid' : 'none';
    e.currentTarget.firstElementChild.textContent = (open ? '▾ ' : '▸ ') + e.currentTarget.firstElementChild.textContent.slice(2);
  };

  document.querySelectorAll('.city-chip').forEach((chip) => {
    chip.onclick = () => {
      const c = SUGGESTED_CITIES.find((x) => x.id === chip.dataset.cid);
      if (!c) return;
      state.lat = c.lat; state.lon = c.lon; state.siteName = c.vi;
      document.getElementById('inp-search').value = c.vi;
      document.getElementById('city-drawer').style.display = 'none';
      fetchAndLoadSite();
    };
  });

  const inpSearch = document.getElementById('inp-search');
  const dropSearch = document.getElementById('search-suggest-drop');
  let sugTimer = null;
  let sugSeq = 0;
  let sugItems = [];
  let sugActiveIdx = -1;

  const updateSugHighlight = () => {
    if (!dropSearch) return;
    dropSearch.querySelectorAll('[data-sidx]').forEach((el, i) => {
      el.style.background = i === sugActiveIdx ? 'var(--cad-soft, #efefef)' : 'transparent';
    });
  };

  const renderSearchSuggestions = (items) => {
    if (!dropSearch) return;
    sugItems = items || [];
    sugActiveIdx = -1;
    if (!sugItems.length) { dropSearch.style.display = 'none'; return; }
    dropSearch.innerHTML = sugItems.map((it, idx) => `
      <button type="button" class="city-chip" data-sidx="${idx}" style="width:100%;text-align:left;padding:6px 8px;border-radius:6px;display:flex;flex-direction:column;gap:1px;border:none;background:transparent;cursor:pointer">
        <span style="font-size:11px;font-weight:600;color:var(--cad-ink,#131313)">${it.name}</span>
        <span style="font-size:9.5px;color:var(--cad-muted,#6e6e6e)">${it.sub || 'Việt Nam'}</span>
      </button>`).join('');
    dropSearch.style.display = 'block';
    dropSearch.querySelectorAll('[data-sidx]').forEach((btn) => {
      btn.onmouseenter = () => { sugActiveIdx = Number(btn.dataset.sidx); updateSugHighlight(); };
      btn.onmousedown = (e) => {
        e.preventDefault();
        const picked = sugItems[Number(btn.dataset.sidx)];
        if (picked) resolveAndLoadSiteQuery(picked.name, { pickedHint: picked });
      };
    });
  };

  inpSearch.addEventListener('input', () => {
    const val = inpSearch.value.trim();
    clearTimeout(sugTimer);
    if (val.length < 2 || /^-?\d+\.?\d*\s*,\s*-?\d+\.?\d*$/.test(val)) {
      if (dropSearch) dropSearch.style.display = 'none';
      return;
    }
    const qNorm = normGeoStr(val);
    const quickLocal = SUGGESTED_CITIES
      .filter((c) => normGeoStr(c.vi).includes(qNorm) || normGeoStr(c.en || '').includes(qNorm))
      .slice(0, 3)
      .map((c) => ({ lat: c.lat, lon: c.lon, name: c.vi, sub: 'Địa điểm gợi ý sẵn' }));
    if (quickLocal.length) renderSearchSuggestions(quickLocal);

    const mySeq = ++sugSeq;
    sugTimer = setTimeout(async () => {
      const items = await queryGeocodersMulti(val, 8);
      if (mySeq !== sugSeq || document.activeElement !== inpSearch) return;
      renderSearchSuggestions(items);
    }, 180);
  });
  inpSearch.addEventListener('blur', () => {
    setTimeout(() => { if (dropSearch) dropSearch.style.display = 'none'; }, 180);
  });
  document.getElementById('btn-search').onclick = () => resolveAndLoadSiteQuery(inpSearch.value);
  inpSearch.onkeydown = (e) => {
    if (dropSearch && dropSearch.style.display !== 'none' && sugItems.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sugActiveIdx = (sugActiveIdx + 1) % sugItems.length; updateSugHighlight(); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); sugActiveIdx = (sugActiveIdx - 1 + sugItems.length) % sugItems.length; updateSugHighlight(); return; }
      if (e.key === 'Escape') { dropSearch.style.display = 'none'; return; }
      if (e.key === 'Enter' && sugActiveIdx >= 0) {
        e.preventDefault();
        const picked = sugItems[sugActiveIdx];
        if (picked) resolveAndLoadSiteQuery(picked.name, { pickedHint: picked });
        return;
      }
    }
    if (e.key === 'Enter') document.getElementById('btn-search').click();
  };

  document.querySelectorAll('.shape-btn').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('.shape-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.shape = btn.dataset.shape;
      const lblDiam = document.getElementById('lbl-diam-kind');
      const inpDiam = document.getElementById('inp-diam');
      if (lblDiam) lblDiam.textContent = state.shape === 'square' ? 'Cạnh' : (state.shape === 'polygon' ? 'Phạm Vi' : 'Đường Kính');
      if (inpDiam) {
        inpDiam.disabled = state.shape === 'polygon';
        if (state.shape !== 'polygon') inpDiam.value = String(state.radiusM * 2);
      }
      const polyPanel = document.getElementById('site-poly-panel');
      if (polyPanel) polyPanel.style.display = state.shape === 'polygon' ? 'flex' : 'none';
      if (state.shape === 'polygon') {
        updateAreaReadout();
        viewport.ctrl.startDrawing('site-poly');
        showToast('Bấm Bản Đồ Để Vẽ Ranh Đa Giác (Hoặc Bấm Khép Ranh)');
      } else {
        viewport.ctrl.drawMode = null;
        reclipBoundaryAndRefresh();
      }
    };
  });

  document.getElementById('btn-poly-undo').onclick = () => viewport.ctrl.undoDrawingPoint();
  document.getElementById('btn-poly-close').onclick = () => viewport.ctrl.finishDrawing();
  document.getElementById('btn-poly-restart').onclick = () => {
    state.sitePolygon = null;
    viewport.ctrl.startDrawing('site-poly');
    showToast('Bấm Bản Đồ Để Vẽ Lại Ranh Đa Giác');
  };
  document.getElementById('btn-poly-add').onclick = () => {
    const raw = document.getElementById('inp-poly-ll').value.trim();
    const m = raw.match(/^(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)$/);
    if (!m) { showToast('Nhập đúng định dạng: Vĩ độ, kinh độ'); return; }
    viewport.ctrl.addDrawingLatLon(Number(m[1]), Number(m[2]));
    document.getElementById('inp-poly-ll').value = '';
  };

  const syncDiamPresets = (d) => {
    document.querySelectorAll('#diam-presets .seg-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.diam) === d));
  };
  document.getElementById('inp-diam').onchange = (e) => {
    const d = Math.max(200, Math.min(5000, Number(e.target.value) || 5000));
    state.radiusM = d / 2;
    syncDiamPresets(d);
    reclipBoundaryAndRefresh();
  };
  document.querySelectorAll('#diam-presets .seg-btn').forEach((btn) => {
    btn.onclick = () => {
      const d = Number(btn.dataset.diam);
      const inp = document.getElementById('inp-diam');
      if (inp) inp.value = d;
      state.radiusM = d / 2;
      syncDiamPresets(d);
      reclipBoundaryAndRefresh();
    };
  });
  document.getElementById('sel-scale').onchange = (e) => { state.printScale = Number(e.target.value); updateAreaReadout(); };
  document.getElementById('sel-source').onchange = (e) => { state.dataSource = e.target.value; };
  document.getElementById('btn-fetch-site').onclick = fetchAndLoadSite;
  document.getElementById('btn-cancel-fetch').onclick = () => { siteFetchAbort?.abort(); };
  document.getElementById('btn-reset-site').onclick = () => {
    state.lat = 10.7745; state.lon = 106.7215; state.siteName = 'Thủ Thiêm, TP. Hồ Chí Minh'; state.radiusM = 1000;
    state.shape = 'circle'; state.sitePolygon = null;
    state.loadedCenter = null;
    state.rawFeatures = []; state.features = [];
    document.getElementById('inp-search').value = state.siteName;
    document.getElementById('inp-diam').value = 2000;
    document.querySelectorAll('#diam-presets .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.diam === '2000'));
    document.querySelectorAll('.shape-btn').forEach((b) => b.classList.toggle('active', b.dataset.shape === 'circle'));
    const lblDiam = document.getElementById('lbl-diam-kind');
    if (lblDiam) lblDiam.textContent = 'Đường Kính';
    document.getElementById('inp-diam').disabled = false;
    document.getElementById('site-poly-panel').style.display = 'none';
    syncSiteBadgeUi();
    updateAreaReadout();
    document.getElementById('site-status').textContent = 'Sẵn sàng. Chọn khu đất để bắt đầu.';
    viewport.ctrl?.cancelDrawing();
    viewport.ctrl?.updateSitePickerOnly();
    viewport.ctrl?.centerOnSite();
  };
  document.getElementById('btn-center-site').onclick = () => viewport.ctrl.centerOnSite();

  document.getElementById('btn-rect-toggle').onclick = () => {
    if (viewport.ctrl?.drawMode === 'plot-poly') viewport.ctrl.cancelDrawing();
    document.getElementById('plot-draw-bar').style.display = 'none';
    const rf = document.getElementById('plot-rect-fields');
    if (rf) rf.style.display = 'grid';
    document.getElementById('btn-draw-plot').classList.remove('primary');
    document.getElementById('btn-draw-plot').setAttribute('aria-pressed', 'false');
    document.getElementById('btn-rect-toggle').classList.add('active');
    document.getElementById('btn-rect-toggle').setAttribute('aria-pressed', 'true');
    document.getElementById('plot-w')?.focus();
  };
  document.getElementById('btn-place-plot').onclick = () => {
    if (viewport.ctrl?.drawMode === 'plot-poly') viewport.ctrl.cancelDrawing();
    document.getElementById('plot-draw-bar').style.display = 'none';
    document.getElementById('btn-draw-plot').classList.remove('primary');
    document.getElementById('btn-draw-plot').setAttribute('aria-pressed', 'false');
    const w = Math.max(2, Number(document.getElementById('plot-w').value) || 50);
    const d = Math.max(2, Number(document.getElementById('plot-d').value) || 80);
    const rot = ((Number(document.getElementById('plot-r').value) || 0) * Math.PI) / 180;
    const hw = w / 2, hd = d / 2;
    const corners = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, y]) => [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)]);
    state.plot = { ...state.plot, placed: true, isRect: true, w, d, rot, cx: 0, cy: 0, color: document.getElementById('col-plot').value, showDims: document.getElementById('chk-plot-dims').checked, ring: corners };
    updatePlotSummaryUi(corners);
    if (state.features.length) refreshDiagram(true);
    else viewport.ctrl?.updateSitePickerOnly();
  };
  document.getElementById('btn-draw-plot').onclick = () => {
    const bar = document.getElementById('plot-draw-bar');
    if (bar) bar.style.display = 'flex';
    const rf = document.getElementById('plot-rect-fields');
    if (rf) rf.style.display = 'none';
    document.getElementById('btn-draw-plot').classList.add('primary');
    document.getElementById('btn-draw-plot').setAttribute('aria-pressed', 'true');
    document.getElementById('btn-rect-toggle').classList.remove('active');
    document.getElementById('btn-rect-toggle').setAttribute('aria-pressed', 'false');
    viewport.ctrl.startDrawing('plot-poly');
    showToast('Bấm Bản Đồ Vẽ Ranh Khu Đất (Bấm Đỉnh Đầu Hoặc Khép Ranh)');
  };
  const cancelPlotDrawUi = () => {
    viewport.ctrl.cancelDrawing();
    const bar = document.getElementById('plot-draw-bar');
    if (bar) bar.style.display = 'none';
    document.getElementById('btn-draw-plot').classList.remove('primary');
    document.getElementById('btn-draw-plot').setAttribute('aria-pressed', 'false');
  };
  document.getElementById('btn-plot-undo').onclick = () => viewport.ctrl.undoDrawingPoint();
  document.getElementById('btn-plot-close').onclick = () => viewport.ctrl.finishDrawing();
  document.getElementById('btn-plot-cancel').onclick = cancelPlotDrawUi;
  document.getElementById('btn-float-undo').onclick = () => viewport.ctrl.undoDrawingPoint();
  document.getElementById('btn-float-close').onclick = () => viewport.ctrl.finishDrawing();
  document.getElementById('btn-float-cancel').onclick = cancelPlotDrawUi;
  document.getElementById('col-plot').oninput = (e) => {
    state.plot.color = e.target.value;
    viewport.ctrl?._updateVectorSourcesPlotOnly();
    viewport.stack?.invalidateCache();
    viewport.stack?.render();
  };
  document.getElementById('rng-plot-op').oninput = (e) => {
    state.plot.fillOpacity = Number(e.target.value);
    const lbl = document.getElementById('val-plot-op');
    if (lbl) lbl.textContent = `${Math.round(state.plot.fillOpacity * 100)}%`;
    viewport.ctrl?._updateVectorSourcesPlotOnly();
  };
  document.getElementById('chk-plot-dims').onchange = (e) => {
    state.plot.showDims = e.target.checked;
    viewport.ctrl?._updateVectorSourcesPlotOnly();
  };
  document.getElementById('btn-clear-plot').onclick = () => {
    state.plot.placed = false; state.plot.isRect = false; state.plot.ring = null;
    updatePlotSummaryUi(null);
    const btnPlace = document.getElementById('btn-place-plot');
    if (btnPlace) btnPlace.textContent = 'Đặt Khu Đất';
    viewport.stack?.invalidateCache();
    viewport.stack?.render();
    if (state.features.length) refreshDiagram(true);
    else viewport.ctrl?.updateSitePickerOnly();
  };

  const syncDateInputs = () => {
    const m = Number(document.getElementById('ga-sun-month').value);
    const maxD = daysInMonth(2026, m);
    const d = Math.min(maxD, Number(document.getElementById('ga-sun-day').value));
    state.sunDate = `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    refreshDiagram(false);
  };
  document.getElementById('ga-sun-month').onchange = syncDateInputs;
  document.getElementById('ga-sun-day').onchange = syncDateInputs;

  document.querySelectorAll('[data-season]').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('[data-season]').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      state.sunDate = SEASONS[b.dataset.season];
      const [, mm, dd] = state.sunDate.split('-');
      document.getElementById('ga-sun-month').value = String(Number(mm));
      document.getElementById('ga-sun-day').value = String(Number(dd));
      refreshDiagram(false);
    };
  });
  document.getElementById('ga-sun-hour').oninput = (e) => { state.sunHour = Number(e.target.value); refreshDiagram(false); };
  document.getElementById('dn-on').onclick = () => { state.dayNight = true; document.getElementById('dn-on').classList.add('active'); document.getElementById('dn-off').classList.remove('active'); updateSolarHud(); };
  document.getElementById('dn-off').onclick = () => { state.dayNight = false; document.getElementById('dn-off').classList.add('active'); document.getElementById('dn-on').classList.remove('active'); updateSolarHud(); };
  document.getElementById('ga-sun-shadow').onchange = (e) => { state.showShadow = e.target.checked; refreshDiagram(false); };
  document.getElementById('ga-sun-shadow-color').oninput = (e) => { state.shadowColor = e.target.value; refreshDiagram(false); };

  document.getElementById('ga-sundial-hud').onclick = (ev) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    const t = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    state.sunHour = Math.round((6 + t * 12) * 4) / 4;
    document.getElementById('ga-sun-hour').value = state.sunHour;
    refreshDiagram(false);
  };

  document.getElementById('base-grid').onchange = (e) => { state.base.showGrid = e.target.checked; refreshDiagram(true); };
  document.getElementById('col-grid').oninput = (e) => { state.base.gridColor = e.target.value; refreshDiagram(true); };
  document.getElementById('base-boundary').onchange = (e) => { state.base.showBoundary = e.target.checked; refreshDiagram(true); };
  document.getElementById('col-boundary').oninput = (e) => { state.base.boundaryColor = e.target.value; refreshDiagram(true); };
  document.getElementById('base-center').onchange = (e) => { state.base.showCenter = e.target.checked; refreshDiagram(true); };
  document.getElementById('base-mask').onchange = (e) => { state.base.showMask = e.target.checked; refreshDiagram(true); };
  document.getElementById('col-mask').oninput = (e) => { state.base.maskColor = e.target.value; refreshDiagram(true); };
  document.getElementById('base-paper').onchange = (e) => { state.base.paperColor = e.target.checked ? document.getElementById('col-paper').value : 'transparent'; refreshDiagram(true); };
  document.getElementById('col-paper').oninput = (e) => { state.base.paperColor = e.target.value; refreshDiagram(true); };
  document.getElementById('base-basemap').onchange = (e) => { state.base.showBasemap = e.target.checked; viewport.ctrl?._applyContextStyle(); };
  document.getElementById('rng-basemap-op').oninput = (e) => {
    state.base.basemapOpacity = Number(e.target.value);
    const lbl = document.getElementById('val-basemap-op');
    if (lbl) lbl.textContent = `${Math.round(state.base.basemapOpacity * 100)}%`;
    viewport.ctrl?._applyContextStyle();
  };
  document.getElementById('base-map-labels').onchange = (e) => { state.base.showMapLabels = e.target.checked; viewport.ctrl?._applyContextStyle(); };
  document.getElementById('v2-context-style').onchange = (e) => { state.base.syncContext = e.target.checked; refreshDiagram(true); };
  document.getElementById('btn-reset-layers').onclick = () => { state.layerMap = createDefaultLayerMap(); renderLayersPanel(); refreshDiagram(true); };

  const openIntro = () => introShowcase?.show();
  document.getElementById('cmd-intro').onclick = openIntro;
  document.getElementById('brand-home-btn').onclick = openIntro;
}

async function boot() {
  universalColorPicker.mount();
  renderShell();
  renderLayersPanel();

  const directEnter = /[?&]direct=1/.test(window.location.search);
  introShowcase = new IntroShowcaseController({
    hostEl: document.getElementById('fa-intro-stage'),
    state,
    onEnterWorkspace: async ({ styleId, siteQuery, tab }) => {
      viewport.ctrl?.map?.resize();
      if (styleId) {
        const picked = (state.presentations?.styles || []).find((s) => s.id === styleId);
        if (picked) {
          state.activePack = null;
          state.activeStyle = picked;
          syncStyleButtonUi();
        }
      } else {
        state.activePack = null;
        state.activeStyle = null;
        syncStyleButtonUi();
      }
      if (siteQuery && siteQuery.trim() && siteQuery.trim() !== state.siteName) {
        await resolveAndLoadSiteQuery(siteQuery.trim(), { autoFetch: false });
      } else {
        if (siteQuery) document.getElementById('inp-search').value = siteQuery;
        syncSiteBadgeUi();
        if (state.features.length) refreshDiagram(true);
        else {
          viewport.ctrl?.updateSitePickerOnly();
          viewport.ctrl?.centerOnSite();
        }
      }
      if (tab) {
        const targetTab = document.querySelector(`.studio-tab[data-tab="${tab}"]`);
        if (targetTab) targetTab.click();
      } else {
        renderStudioTabContent(document.getElementById('studio-body'), state, studioActions);
      }
    },
  });
  if (directEnter) {
    document.body.classList.add('fa-workspace-ready');
    document.getElementById('fa-intro-stage').classList.add('hidden');
  } else {
    introShowcase.mount();
  }

  await Promise.all([
    loadClimateDatabase(),
    loadPresentationsData().then((p) => { state.presentations = p; }),
    fetch('/textures/manifest.json').then((r) => r.ok ? r.json() : []).then((arr) => {
      state.base.builtinTextures = Array.isArray(arr) ? arr : [];
      if (state.activeStudioTab === 'diagram') {
        const sb = document.getElementById('studio-body');
        if (sb) renderStudioTabContent(sb, state, studioActions);
      }
    }).catch(() => {}),
  ]);

  viewport.ctrl = new MapViewportController(
    document.getElementById('map-gl'),
    null,
    state,
    {
      onZoomChanged: (z) => {
        document.getElementById('hud-zoom-lbl').textContent = `Mức ${z.toFixed(1).replace('.', ',')}`;
        const mPerPx = (156543.03 * Math.cos((state.lat * Math.PI) / 180)) / 2 ** z;
        const barM = Math.round((68 * mPerPx) / 10) * 10 || 50;
        document.getElementById('scale-lbl').textContent = `${barM} m`;
      },
      onBearingChanged: (deg) => {
        document.getElementById('ga-north-hud').style.transform = `rotate(${-deg}deg)`;
      },
      onSitePicked: ({ lat, lon, dragging = false }) => {
        state.lat = lat; state.lon = lon;
        state.siteName = 'Vị trí đã chọn';
        const inp = document.getElementById('inp-search');
        if (inp) inp.value = '';
        syncSiteBadgeUi();
        const stEl = document.getElementById('site-status');
        if (stEl) {
          stEl.textContent = state.rawFeatures?.length
            ? 'Khu đất hoặc cài đặt đã thay đổi. Bấm "Nạp Khu Đất" để cập nhật kết quả.'
            : 'Đã chọn vị trí. Bấm "Nạp Khu Đất" để tải dữ liệu.';
        }
        viewport.ctrl.updateSitePickerOnly();
        if (!dragging) showToast('Đã Đặt Tâm Khu Đất — Bấm "Nạp Khu Đất" Để Tải Dữ Liệu');
      },
      onPlotChanged: (plot, committed) => {
        if (plot?.ring?.length >= 3) {
          const [pcx, pcy] = ringCentroid(plot.ring);
          plot.cx = pcx;
          plot.cy = pcy;
        }
        updatePlotSummaryUi(plot?.ring || null);
        if (committed) {
          viewport.stack?.invalidateCache();
          viewport.stack?.render();
          if (state.features?.length) refreshDiagram(true);
        }
      },
      onDrawProgress: (mode, count, liveStats) => {
        const floatHud = document.getElementById('draw-float-hud');
        const floatTitle = document.getElementById('draw-float-title');
        const floatUndo = document.getElementById('btn-float-undo');
        const floatClose = document.getElementById('btn-float-close');
        const tip = document.getElementById('draw-cursor-tip');
        if (!mode) {
          if (floatHud) floatHud.style.display = 'none';
          if (tip) tip.style.display = 'none';
        } else {
          if (floatHud) floatHud.style.display = 'flex';
          if (floatTitle) floatTitle.textContent = `${mode === 'plot-poly' ? 'Vẽ ranh khu đất' : 'Vẽ ranh phân tích'} (${count} đỉnh)`;
          if (floatUndo) floatUndo.disabled = count === 0;
          if (floatClose) floatClose.disabled = count < 3;
          if (tip && liveStats) {
            tip.style.display = 'block';
            tip.style.left = `${Math.round(liveStats.x + 14)}px`;
            tip.style.top = `${Math.round(liveStats.y + 14)}px`;
            const areaStr = liveStats.areaM2 >= 10 ? ` · ${formatPlotAreaLabel(liveStats.areaM2)}` : '';
            tip.textContent = `${Math.round(liveStats.segM)} m${areaStr}`;
          } else if (tip) {
            tip.style.display = 'none';
          }
        }
        if (mode === 'site-poly') {
          const el = document.getElementById('site-poly-count');
          if (el) el.textContent = `${count} đỉnh · ranh phân tích tự vẽ`;
          const u = document.getElementById('btn-poly-undo'), c = document.getElementById('btn-poly-close');
          if (u) u.disabled = count === 0;
          if (c) c.disabled = count < 3;
        } else if (mode === 'plot-poly') {
          const el = document.getElementById('plot-draw-count');
          if (el) el.textContent = `${count} đỉnh`;
          const u = document.getElementById('btn-plot-undo'), c = document.getElementById('btn-plot-close');
          if (u) u.disabled = count === 0;
          if (c) c.disabled = count < 3;
        }
      },
      onDrawFinished: (mode, ptsXY) => {
        if (mode === 'site-poly') {
          if (ptsXY.length < 3) {
            showToast('Cần ít nhất 3 đỉnh để chốt ranh đa giác');
            return;
          }
          const [cx, cy] = ringCentroid(ptsXY);
          if (Math.hypot(cx, cy) > 0.5) {
            const cosLat = Math.cos((state.lat * Math.PI) / 180) || 1;
            state.lat += cy / 111320;
            state.lon += cx / (111320 * cosLat);
            state.sitePolygon = ptsXY.map(([x, y]) => [x - cx, y - cy]);
            if (state.rawFeatures?.length) {
              state.rawFeatures = state.rawFeatures.map((f) => ({
                ...f,
                rings: f.rings?.map((r) => r.map(([x, y]) => [x - cx, y - cy])),
                center: f.center ? [f.center[0] - cx, f.center[1] - cy] : f.center,
              }));
            }
            if (state.plot?.placed && state.plot.ring) {
              state.plot.ring = state.plot.ring.map(([x, y]) => [x - cx, y - cy]);
            }
          } else {
            state.sitePolygon = ptsXY;
          }
          const areaPoly = ringAreaM2(state.sitePolygon);
          const polyCnt = document.getElementById('site-poly-count');
          if (polyCnt) polyCnt.innerHTML = `<b style="color:#16a34a">✓ Đã chốt (${state.sitePolygon.length} đỉnh · ${formatPlotAreaLabel(areaPoly)})</b>`;
          const stEl = document.getElementById('site-status');
          if (stEl) stEl.innerHTML = `Đã chốt ranh đa giác <b>${formatPlotAreaLabel(areaPoly)}</b>.`;
          updateAreaReadout();
          viewport.ctrl?.centerOnSite();
          reclipBoundaryAndRefresh();
          showToast(`Đã Chốt Ranh Đa Giác (${formatPlotAreaLabel(areaPoly)})`);
        }
        else if (mode === 'plot-poly') {
          if (ptsXY.length < 3) {
            showToast('Cần ít nhất 3 đỉnh để chốt Khu Đất Đồ Án');
            return;
          }
          state.plot = {
            ...state.plot,
            placed: true,
            isRect: false,
            color: document.getElementById('col-plot')?.value || state.plot.color || '#e11d48',
            showDims: document.getElementById('chk-plot-dims')?.checked !== false,
            ring: ptsXY,
          };
          updatePlotSummaryUi(state.plot.ring);
          const bar = document.getElementById('plot-draw-bar');
          if (bar) bar.style.display = 'none';
          const btnPlot = document.getElementById('btn-draw-plot');
          if (btnPlot) { btnPlot.classList.remove('primary'); btnPlot.setAttribute('aria-pressed', 'false'); }
          refreshDiagram(true);
          viewport.stack?.invalidateCache();
          viewport.stack?.render();
          viewport.ctrl?.updateSitePickerOnly();
          viewport.ctrl?.map?.triggerRepaint();
          showToast(`✓ Đã Chốt Khu Đất Đồ Án (${formatPlotAreaLabel(ringAreaM2(state.plot.ring))})`);
        }
        else if (mode === 'custom-road') { state.customRoads.push({ id: `cr-${Date.now()}`, layer: 'roads-primary', rings: [ptsXY] }); refreshDiagram(false); }
      },
    }
  );
  window.__faViewportCtrl = viewport.ctrl;
  viewport.ctrl.init();
  viewport.stack = new LayerStackController(
    document.getElementById('stack-gl'),
    state,
    () => { if (state.activeStudioTab === 'stack') renderStudioTabContent(document.getElementById('studio-body'), state, studioActions); },
    (cam) => viewport.ctrl?.syncStackCamera(cam),
    (H) => viewport.ctrl?.getCameraDistance(H)
  );
  window.__faStackCtrl = viewport.stack;
  window.addEventListener('resize', () => viewport.stack?.render());

  wireEvents();
  renderRecentSitesList();
  applyLanguageUi(state.lang);
  updateAreaReadout();
  updateSolarHud();
  syncSiteBadgeUi();
  renderStudioTabContent(document.getElementById('studio-body'), state, studioActions);
}

boot();

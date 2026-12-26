// Web v2 Right Studio Inspector Tabs, Interactive Sundial, Site-to-Parti & Simulation Panels

import { DIAGRAMS, titleCaseVi, toCssHex } from '../data/catalog.js';
import { computeSolarPosition } from './solar.js';
import { getSeasonalWind } from './climate.js';
import { buildPlanThumbSvg, buildSectionSvg, buildSiteSectionSheetSvg, extractSectionData, getSectionAxes } from './sectionRenderer.js';
import {
  DIAGRAM_STACK_CATALOG,
  EXPLODE_CATALOG,
  countFeaturesForStackType,
  createDefaultStackState,
  exportStackToSvg,
} from './layerStackCanvas.js';
import {
  exportColladaDae,
  exportDxf2D,
  exportGlb3D,
  exportHtmlReport,
  exportObjOrRhino,
  exportPng,
  exportPptxStudio,
  exportStl3D,
  exportSvg,
} from './exporters.js';
import {
  renderAnalysisTab,
  renderLaserTab,
  renderReportTab,
  renderStatsTab,
} from './studioAnalytics.js';

export function buildSundialSvg(dateStr, hour, lat, lon) {
  const cur = computeSolarPosition(dateStr, hour, lat, lon);
  const cx = 37, cy = 37, rr = 28;
  const arcPts = [];
  for (let h = 5.5; h <= 18.5; h += 0.5) {
    const p = computeSolarPosition(dateStr, h, lat, lon);
    if (p.alt <= 0) continue;
    const rad = ((90 - p.alt) / 90) * rr;
    const a = (p.az * Math.PI) / 180;
    arcPts.push(`${(cx + Math.sin(a) * rad).toFixed(1)},${(cy - Math.cos(a) * rad).toFixed(1)}`);
  }
  const rad = ((90 - Math.max(0, cur.alt)) / 90) * rr;
  const a = (cur.az * Math.PI) / 180;
  const sx = cx + Math.sin(a) * rad;
  const sy = cy - Math.cos(a) * rad;

  return `<svg viewBox="0 0 74 74" width="72" height="72">
    <circle cx="${cx}" cy="${cy}" r="${rr}" fill="none" stroke="currentColor" stroke-opacity="0.16" stroke-dasharray="2,2"/>
    <circle cx="${cx}" cy="${cy}" r="${rr * 0.55}" fill="none" stroke="currentColor" stroke-opacity="0.1"/>
    ${arcPts.length > 1 ? `<polyline points="${arcPts.join(' ')}" fill="none" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round"/>` : ''}
    <line x1="${cx}" y1="${cy}" x2="${sx.toFixed(1)}" y2="${sy.toFixed(1)}" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="2.5,2"/>
    <rect x="${cx - 3}" y="${cy - 3}" width="6" height="6" rx="1" fill="#131313"/>
    <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4" fill="#f59e0b" stroke="#fff" stroke-width="1.2"/>
    <text x="37" y="70" text-anchor="middle" font-size="7.5" font-family="monospace" fill="currentColor" opacity="0.78">${cur.clock} · ${cur.alt.toFixed(0)}°</text>
  </svg>`;
}

export function renderStudioTabContent(container, state, actions) {
  const tab = state.activeStudioTab || 'diagram';

  if (tab === 'diagram') {
    const q = (state.diagramSearch || '').trim().toLowerCase();
    const cat = state.diagramCat || 'all';
    const packs = (state.presentations?.diagrams || []).map((p) => ({
      id: `pack:${p.id}`,
      rawId: p.id,
      vi: titleCaseVi(p.vi || p.name || p.id),
      category: 'pack',
      dot: toCssHex(p.colors?.ink, '#131313'),
      kind: 'pack',
      packObj: p,
    }));

    const items = [...DIAGRAMS, ...packs].filter((d) => {
      if (cat !== 'all' && d.category !== cat) return false;
      if (q && !d.vi.toLowerCase().includes(q) && !d.id.toLowerCase().includes(q)) return false;
      return true;
    });

    container.innerHTML = `
      <div class="btn-row">
        <button class="pill-btn primary cad-rect-btn" id="btn-export-cur" style="flex:1">Xuất PNG</button>
        <button class="pill-btn cad-rect-btn" id="btn-export-svg">SVG</button>
        <button class="pill-btn cad-rect-btn" id="btn-export-all">Xuất Tất Cả (.ZIP)</button>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;border:1px solid var(--cad-line);border-radius:8px;background:var(--cad-elevated)">
        <div style="display:flex;align-items:center;gap:6px;min-width:0">
          <span style="width:12px;height:12px;border-radius:4px;border:1px solid rgba(0,0,0,.15);flex-shrink:0;background:${toCssHex(state.activeStyle?.colors?.paper, '#f5f5f4')}"></span>
          <span style="font-size:10.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${state.activeStyle ? titleCaseVi(state.activeStyle.vi || state.activeStyle.id) : 'Mặc Định (CAD Chuẩn)'}</span>
        </div>
        <button class="pill-btn cad-rect-btn" id="btn-open-styles-quick" style="height:22px;padding:0 8px;font-size:10px;white-space:nowrap">Phong Cách (${state.presentations?.styles?.length || 96})</button>
      </div>
      <div style="padding:7px 8px;border:1px solid var(--cad-line);border-radius:8px;background:var(--cad-elevated);display:flex;flex-direction:column;gap:5px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
          <span style="font-size:10px;font-weight:700;color:var(--cad-ink-soft);letter-spacing:.03em">TEXTURE NỀN &amp; SCALE</span>
          <label class="pill-btn cad-rect-btn" style="height:20px;padding:0 7px;font-size:10px;cursor:pointer">
            + Tải Texture
            <input type="file" id="inp-custom-texture" accept="image/*" multiple style="display:none" />
          </label>
        </div>
        <div style="display:flex;gap:5px;align-items:center">
          <select class="fa-input" id="sel-ground-texture" style="flex:1;height:25px;font-size:10.5px;padding:0 6px">
            ${[
              ['none', '00 · Không Texture (Đường & Sông Rõ Nhất)'],
              ...(state.base?.builtinTextures || []).map((t) => [t.id, t.name]),
              ...(state.base?.customTextures || []).map((t, idx) => [`custom:${idx}`, `Ảnh Tải Lên: ${t.name}`]),
            ].map(([val, lbl]) => `<option value="${val}" ${(state.base?.texturePreset || 'none') === val ? 'selected' : ''}>${lbl}</option>`).join('')}
          </select>
        </div>
        ${(state.base?.builtinTextures || []).length ? `
        <div id="tex-thumb-grid" style="display:grid;grid-template-columns:repeat(6,1fr);gap:4px;max-height:92px;overflow-y:auto;padding:3px;border:1px solid var(--cad-line);border-radius:6px;background:#fff">
          <button type="button" class="tex-thumb-btn" data-tex="none" title="Không Texture" style="height:26px;border-radius:4px;border:${(state.base?.texturePreset || 'none') === 'none' ? '2px solid #0f172a' : '1px solid #cbd5e1'};background:#f8fafc;font-size:9px;font-weight:700;cursor:pointer">Tắt</button>
          ${(state.base?.builtinTextures || []).map((t) => `<button type="button" class="tex-thumb-btn" data-tex="${t.id}" title="${t.name}" style="height:26px;border-radius:4px;border:${state.base?.texturePreset === t.id ? '2px solid #0f172a' : '1px solid #cbd5e1'};background:#fff url('${t.url}') center/cover repeat;cursor:pointer"></button>`).join('')}
        </div>` : ''}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:center">
          <label style="font-size:10px;color:var(--cad-ink-soft);display:flex;flex-direction:column;gap:2px">
            <span>Scale: <b id="lbl-tex-scale">${state.base?.textureScale ?? 100}%</b></span>
            <input type="range" id="rng-tex-scale" min="20" max="400" step="5" value="${state.base?.textureScale ?? 100}" style="width:100%" />
          </label>
          <label style="font-size:10px;color:var(--cad-ink-soft);display:flex;flex-direction:column;gap:2px">
            <span>Độ Đậm: <b id="lbl-tex-op">${state.base?.textureOpacity ?? 28}%</b></span>
            <input type="range" id="rng-tex-op" min="0" max="90" step="2" value="${state.base?.textureOpacity ?? 28}" style="width:100%" />
          </label>
        </div>
      </div>
      <div class="search-row">
        <input class="fa-input" id="diagram-search" placeholder="Lọc ${DIAGRAMS.length + packs.length} Diagram &amp; Bộ..." value="${state.diagramSearch || ''}" />
      </div>
      <div class="diagram-cat-pills">
        ${[
          ['all', 'Tất Cả'],
          ['architecture', 'Kiến Trúc'],
          ['environment', 'Môi Trường'],
          ['planning', 'Quy Hoạch'],
          ['pack', `Bộ (${packs.length})`],
        ]
          .map(([k, lbl]) => `<button class="cat-pill ${cat === k ? 'active' : ''}" data-cat="${k}">${lbl}</button>`)
          .join('')}
      </div>
      <div class="ws-card-title" style="padding:2px 2px 0">CHỌN LOẠI DIAGRAM (${items.length})</div>
      ${state.activeDiagramObj?.desc ? `<div style="font-size:11px;color:var(--cad-ink-soft);background:var(--cad-elevated);padding:6px 8px;border-radius:7px;line-height:1.4;border-left:3px solid ${state.activeDiagramObj.dot || '#131313'}">${state.activeDiagramObj.desc}</div>` : ''}
      <div class="diagram-list" id="diagram-list">
        ${items
          .map((d) => {
            const isAct = state.activeDiagramKey === d.id;
            return `<button class="diagram-item ${isAct ? 'active' : ''}" data-diag="${d.id}" title="${d.desc || d.vi}">
              <span class="diagram-dot" style="background:${d.dot}"></span>
              <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${d.vi}</span>
              ${d.kind === 'pack' ? '<span class="diagram-tag">Bộ</span>' : ''}
            </button>`;
          })
          .join('')}
      </div>`;

    container.querySelector('#btn-export-cur').onclick = () => exportPng(state, 4096);
    container.querySelector('#btn-export-svg').onclick = () => exportSvg(state);
    container.querySelector('#btn-export-all').onclick = () => actions.onExportAll?.();
    const qStyleBtn = container.querySelector('#btn-open-styles-quick');
    if (qStyleBtn) qStyleBtn.onclick = () => document.getElementById('cmd-styles')?.click();
    const selTex = container.querySelector('#sel-ground-texture');
    const rngScale = container.querySelector('#rng-tex-scale');
    const rngOp = container.querySelector('#rng-tex-op');
    const inpTex = container.querySelector('#inp-custom-texture');
    if (selTex) {
      selTex.onchange = (e) => {
        state.base.texturePreset = e.target.value;
        container.querySelectorAll('.tex-thumb-btn').forEach((b) => {
          b.style.border = b.dataset.tex === state.base.texturePreset ? '2px solid #0f172a' : '1px solid #cbd5e1';
        });
        actions.updateSectionOverlay?.();
      };
    }
    container.querySelectorAll('.tex-thumb-btn').forEach((btn) => {
      btn.onclick = () => {
        state.base.texturePreset = btn.dataset.tex;
        if (selTex) selTex.value = state.base.texturePreset;
        container.querySelectorAll('.tex-thumb-btn').forEach((b) => {
          b.style.border = b.dataset.tex === state.base.texturePreset ? '2px solid #0f172a' : '1px solid #cbd5e1';
        });
        actions.updateSectionOverlay?.();
      };
    });
    if (rngScale) {
      rngScale.oninput = (e) => {
        state.base.textureScale = Number(e.target.value);
        const lb = container.querySelector('#lbl-tex-scale');
        if (lb) lb.textContent = `${state.base.textureScale}%`;
        actions.updateSectionOverlay?.();
      };
    }
    if (rngOp) {
      rngOp.oninput = (e) => {
        state.base.textureOpacity = Number(e.target.value);
        const lb = container.querySelector('#lbl-tex-op');
        if (lb) lb.textContent = `${state.base.textureOpacity}%`;
        actions.updateSectionOverlay?.();
      };
    }
    if (inpTex) {
      inpTex.onchange = (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        state.base.customTextures = state.base.customTextures || [];
        let loaded = 0;
        for (const f of files) {
          const reader = new FileReader();
          reader.onload = () => {
            const img = new Image();
            img.onload = () => {
              state.base.customTextures.push({ name: f.name.replace(/\.[^.]+$/, ''), dataUrl: reader.result, img });
              state.base.texturePreset = `custom:${state.base.customTextures.length - 1}`;
              loaded++;
              if (loaded === files.length) {
                renderStudioTabContent(container, state, actions);
                actions.updateSectionOverlay?.();
              }
            };
            img.src = String(reader.result || '');
          };
          reader.readAsDataURL(f);
        }
      };
    }
    container.querySelector('#diagram-search').oninput = (e) => {
      state.diagramSearch = e.target.value;
      renderStudioTabContent(container, state, actions);
      const inp = container.querySelector('#diagram-search');
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    };
    container.querySelectorAll('.cat-pill').forEach((btn) => {
      btn.onclick = () => {
        state.diagramCat = btn.dataset.cat;
        renderStudioTabContent(container, state, actions);
      };
    });
    container.querySelectorAll('.diagram-item').forEach((btn) => {
      btn.onclick = () => actions.selectDiagram(btn.dataset.diag);
    });
    return;
  }

  if (tab === 'stack') {
    if (!state.stackCfg) state.stackCfg = createDefaultStackState();
    const st = state.stackCfg;
    const isDiag = st.mode === 'diagram';
    const list = isDiag ? st.diagramLayers : st.explodeLayers;
    const visibleList = list.filter((l) => !l.hidden);
    const hiddenList = list.filter((l) => l.hidden);
    const catalog = isDiag ? DIAGRAM_STACK_CATALOG : EXPLODE_CATALOG;

    container.innerHTML = `
      <div class="btn-row">
        <button class="pill-btn primary cad-rect-btn" id="stk-exp-png" style="flex:1">Xuất PNG</button>
        <button class="pill-btn cad-rect-btn" id="stk-exp-svg">SVG</button>
        <button class="pill-btn cad-rect-btn" id="stk-exp-pptx">PPTX</button>
      </div>
      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">CHẾ ĐỘ</span></div>
        <div class="seg-group" style="width:100%">
          <button class="seg-btn accent-active ${!isDiag ? 'active' : ''}" id="stk-mode-explode" style="flex:1">BÓC TÁCH LỚP</button>
          <button class="seg-btn accent-active ${isDiag ? 'active' : ''}" id="stk-mode-diag" style="flex:1">DIAGRAM XẾP LỚP</button>
        </div>
        <button class="pill-btn primary cad-rect-btn" id="stk-close">ĐÓNG</button>
      </div>

      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">CÁC LỚP</span><span class="ws-pill">${visibleList.length} / 12</span></div>
        <div style="font-size:9.5px;color:var(--cad-muted)">Dùng nút ↑ ↓ hoặc kéo xoay trực tiếp trên bản đồ. Danh sách từ trên xuống.</div>
        <div style="display:flex;flex-direction:column;gap:5px">
          ${visibleList.map((lyr, idx) => `
            <div style="border:1px solid var(--cad-line);border-radius:8px;padding:5px 7px;background:var(--cad-elevated);display:flex;align-items:center;justify-content:space-between;gap:4px">
              <div style="min-width:0;flex:1">
                <div style="font-size:10.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${idx + 1} · ${lyr.name}">⠿ ${idx + 1} · ${lyr.name}</div>
                <div style="font-size:9.5px;color:var(--cad-muted)">${countFeaturesForStackType(state.features, lyr.type)}</div>
              </div>
              <div style="display:flex;gap:2px;flex-shrink:0">
                <button class="mini-more stk-hide" data-uid="${lyr.uid}" title="Ẩn lớp">◌</button>
                <button class="mini-more stk-dup" data-uid="${lyr.uid}" title="Nhân đôi">⧉</button>
                <button class="mini-more stk-up" data-uid="${lyr.uid}" title="Lên">↑</button>
                <button class="mini-more stk-dn" data-uid="${lyr.uid}" title="Xuống">↓</button>
                <button class="mini-more stk-del" data-uid="${lyr.uid}" title="Xóa">×</button>
              </div>
            </div>`).join('')}
        </div>
        <div class="search-row" style="margin-top:4px">
          <select class="fa-select" id="stk-add-sel">
            ${catalog.map((c) => `<option value="${c.type}">${c.name}</option>`).join('')}
          </select>
          <button class="pill-btn cad-rect-btn" id="stk-add-btn" ${list.length >= 12 ? 'disabled' : ''}>+ Thêm Lớp</button>
        </div>
        <div style="font-size:9.5px;color:var(--cad-muted)">Tối đa 12 lớp.</div>
      </div>

      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">ĐANG ẨN</span><span class="ws-pill">${hiddenList.length}</span></div>
        ${hiddenList.length === 0
          ? `<div style="font-size:10px;color:var(--cad-muted)">Không có lớp đang ẩn.</div>`
          : `<div style="display:flex;flex-wrap:wrap;gap:4px">${hiddenList.map((l) => `<button class="cat-pill stk-unhide" data-uid="${l.uid}">+ ${l.name}</button>`).join('')}</div>`}
      </div>

      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">GÓC NHÌN</span><button class="mini-more" id="stk-reset-view" title="Đặt lại góc nhìn">↺</button></div>
        <div class="meta-line"><span>Khoảng Cách</span><b class="meta-val" id="stk-val-spacing">${st.spacing} px</b></div>
        <input type="range" class="fa-range" id="stk-spacing" min="40" max="420" value="${st.spacing}">
        <div class="seg-group" style="width:100%">
          ${[['Gọn', 95], ['Vừa', 175], ['Tách Rõ', 280], ['Rộng', 380]].map(([lbl, v]) => `<button class="seg-btn accent-active ${Math.abs(st.spacing - v) < 20 ? 'active' : ''}" data-sp="${v}" style="flex:1">${lbl}</button>`).join('')}
        </div>
        <div class="meta-line"><span>Góc Nghiêng</span><b class="meta-val" id="stk-val-tilt">${st.tiltDeg}°</b></div>
        <input type="range" class="fa-range" id="stk-tilt" min="15" max="75" value="${st.tiltDeg}">
        <div class="meta-line"><span>Góc Xoay</span><b class="meta-val" id="stk-val-rot">${Math.round(st.rotDeg)}°</b></div>
        <input type="range" class="fa-range" id="stk-rot" min="-180" max="180" value="${Math.round(st.rotDeg)}">
        <div class="meta-line"><span>Thu / Phóng</span><b class="meta-val" id="stk-val-zoom">${st.zoomPct}%</b></div>
        <input type="range" class="fa-range" id="stk-zoom" min="35" max="160" value="${Math.max(35, Math.min(160, st.zoomPct))}">
        <div class="meta-line"><span>Tốc Độ Xoay</span><b class="meta-val" id="stk-val-spin">${st.spinSpeed}°/s</b></div>
        <input type="range" class="fa-range" id="stk-spin-spd" min="1" max="30" value="${st.spinSpeed}">
        <div class="btn-row">
          <button class="pill-btn cad-rect-btn ${st.autoSpin ? 'primary' : ''}" id="stk-autospin">${st.autoSpin ? '❚❚ Dừng Xoay' : '▶ Xoay Tự Động'}</button>
          <button class="pill-btn cad-rect-btn" id="stk-rot-l">↶ 15°</button>
          <button class="pill-btn cad-rect-btn" id="stk-rot-r">↷ 15°</button>
        </div>
      </div>

      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">HIỂN THỊ</span></div>
        <div class="meta-line"><span>Độ Đục Nền Lớp</span><b class="meta-val" id="stk-val-alpha">${st.plateAlpha}%</b></div>
        <input type="range" class="fa-range" id="stk-alpha" min="15" max="98" value="${st.plateAlpha}">
        <div class="layer-item"><input type="checkbox" id="stk-show-border" ${st.showBorder ? 'checked' : ''}/><label for="stk-show-border">Đường Viền</label><input type="color" class="swatch-input" id="stk-col-border" value="${st.borderColor}"/></div>
        <div class="layer-item"><input type="checkbox" id="stk-show-labels" ${st.showLabels ? 'checked' : ''}/><label for="stk-show-labels">Nhãn Lớp</label><input type="color" class="swatch-input" id="stk-col-labels" value="${st.labelColor}"/></div>
        <div class="layer-item"><input type="checkbox" id="stk-show-guides" ${st.showGuides ? 'checked' : ''}/><label for="stk-show-guides">Đường Dẫn</label><input type="color" class="swatch-input" id="stk-col-guides" value="${st.guideColor}"/></div>
        <div class="layer-item"><input type="checkbox" id="stk-show-out" ${st.showOutsideContext ? 'checked' : ''}/><label for="stk-show-out">Bối Cảnh Bên Ngoài</label><input type="color" class="swatch-input" id="stk-col-out" value="${st.outsideColor}"/></div>
        <div class="layer-item"><input type="checkbox" id="stk-show-plot" ${st.showPlotBox !== false ? 'checked' : ''}/><label for="stk-show-plot">Khối Hộp Khu Đất</label><input type="color" class="swatch-input" id="stk-col-plot" value="${st.plotBoxColor || '#e11d48'}"/></div>
        <div class="meta-line"><span>Độ Mờ Khối Khu Đất</span><b class="meta-val" id="stk-val-plotop">${st.plotBoxOpacity ?? 90}%</b></div>
        <input type="range" class="fa-range" id="stk-plotop" min="0" max="100" value="${st.plotBoxOpacity ?? 90}">
      </div>`;

    const rerender = (invalidate = false) => {
      actions.updateStackCanvas?.(invalidate);
      renderStudioTabContent(container, state, actions);
    };

    container.querySelector('#stk-exp-png').onclick = () => exportPng(state, 4096, true);
    container.querySelector('#stk-exp-svg').onclick = () => exportStackToSvg(state);
    container.querySelector('#stk-exp-pptx').onclick = () => exportPptxStudio(state, isDiag ? 'Diagram Xếp Lớp' : 'Bóc Tách Lớp');
    container.querySelector('#stk-mode-explode').onclick = () => { st.mode = 'explode'; rerender(); };
    container.querySelector('#stk-mode-diag').onclick = () => { st.mode = 'diagram'; rerender(); };
    container.querySelector('#stk-close').onclick = () => actions.closeStackTab?.();

    const arrKey = isDiag ? 'diagramLayers' : 'explodeLayers';
    container.querySelectorAll('.stk-hide').forEach((b) => { b.onclick = () => { const it = st[arrKey].find((x) => x.uid === b.dataset.uid); if (it) it.hidden = true; rerender(); }; });
    container.querySelectorAll('.stk-unhide').forEach((b) => { b.onclick = () => { const it = st[arrKey].find((x) => x.uid === b.dataset.uid); if (it) it.hidden = false; rerender(); }; });
    container.querySelectorAll('.stk-dup').forEach((b) => {
      b.onclick = () => {
        if (st[arrKey].length >= 12) return;
        const i = st[arrKey].findIndex((x) => x.uid === b.dataset.uid);
        if (i >= 0) st[arrKey].splice(i + 1, 0, { ...st[arrKey][i], uid: `dup-${Date.now()}` });
        rerender();
      };
    });
    container.querySelectorAll('.stk-del').forEach((b) => {
      b.onclick = () => {
        if (st[arrKey].length <= 1) return;
        st[arrKey] = st[arrKey].filter((x) => x.uid !== b.dataset.uid);
        rerender();
      };
    });
    container.querySelectorAll('.stk-up').forEach((b) => {
      b.onclick = () => {
        const i = st[arrKey].findIndex((x) => x.uid === b.dataset.uid);
        if (i > 0) { [st[arrKey][i - 1], st[arrKey][i]] = [st[arrKey][i], st[arrKey][i - 1]]; rerender(); }
      };
    });
    container.querySelectorAll('.stk-dn').forEach((b) => {
      b.onclick = () => {
        const i = st[arrKey].findIndex((x) => x.uid === b.dataset.uid);
        if (i >= 0 && i < st[arrKey].length - 1) { [st[arrKey][i], st[arrKey][i + 1]] = [st[arrKey][i + 1], st[arrKey][i]]; rerender(); }
      };
    });
    container.querySelector('#stk-add-btn').onclick = () => {
      if (st[arrKey].length >= 12) return;
      const sel = container.querySelector('#stk-add-sel');
      const item = catalog.find((c) => c.type === sel.value) || catalog[0];
      st[arrKey].push({ uid: `add-${Date.now()}`, type: item.type, name: item.name, hidden: false });
      rerender();
    };

    container.querySelector('#stk-reset-view').onclick = () => {
      Object.assign(st, { spacing: 175, tiltDeg: 35, rotDeg: 45, zoomPct: 90, panX: 0, panY: 0, autoSpin: false, ortho: true, projKey: 'isometric' });
      document.querySelectorAll('#proj-group .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.proj === 'isometric'));
      rerender();
    };
    const softUpdate = (invalidate = false) => actions.updateStackCanvas?.(invalidate);
    container.querySelector('#stk-spacing').oninput = (e) => {
      st.spacing = Number(e.target.value);
      const lbl = container.querySelector('#stk-val-spacing');
      if (lbl) lbl.textContent = `${st.spacing} px`;
      softUpdate();
    };
    container.querySelectorAll('[data-sp]').forEach((b) => { b.onclick = () => { st.spacing = Number(b.dataset.sp); rerender(); }; });
    container.querySelector('#stk-tilt').oninput = (e) => {
      st.tiltDeg = Number(e.target.value);
      const lbl = container.querySelector('#stk-val-tilt');
      if (lbl) lbl.textContent = `${st.tiltDeg}°`;
      softUpdate();
    };
    container.querySelector('#stk-rot').oninput = (e) => {
      st.rotDeg = Number(e.target.value);
      const lbl = container.querySelector('#stk-val-rot');
      if (lbl) lbl.textContent = `${Math.round(st.rotDeg)}°`;
      softUpdate();
    };
    container.querySelector('#stk-zoom').oninput = (e) => {
      st.zoomPct = Number(e.target.value);
      const lbl = container.querySelector('#stk-val-zoom');
      if (lbl) lbl.textContent = `${st.zoomPct}%`;
      softUpdate();
    };
    container.querySelector('#stk-spin-spd').oninput = (e) => {
      st.spinSpeed = Number(e.target.value);
      const lbl = container.querySelector('#stk-val-spin');
      if (lbl) lbl.textContent = `${st.spinSpeed}°/s`;
      softUpdate();
    };
    container.querySelector('#stk-autospin').onclick = () => { st.autoSpin = !st.autoSpin; rerender(); };
    container.querySelector('#stk-rot-l').onclick = () => { st.rotDeg = Math.max(-180, st.rotDeg - 15); rerender(); };
    container.querySelector('#stk-rot-r').onclick = () => { st.rotDeg = Math.min(180, st.rotDeg + 15); rerender(); };

    container.querySelector('#stk-alpha').oninput = (e) => {
      st.plateAlpha = Number(e.target.value);
      const lbl = container.querySelector('#stk-val-alpha');
      if (lbl) lbl.textContent = `${st.plateAlpha}%`;
      softUpdate(true);
    };
    container.querySelector('#stk-show-border').onchange = (e) => { st.showBorder = e.target.checked; rerender(); };
    container.querySelector('#stk-col-border').oninput = (e) => { st.borderColor = e.target.value; softUpdate(); };
    container.querySelector('#stk-show-labels').onchange = (e) => { st.showLabels = e.target.checked; rerender(); };
    container.querySelector('#stk-col-labels').oninput = (e) => { st.labelColor = e.target.value; softUpdate(); };
    container.querySelector('#stk-show-guides').onchange = (e) => { st.showGuides = e.target.checked; rerender(); };
    container.querySelector('#stk-col-guides').oninput = (e) => { st.guideColor = e.target.value; softUpdate(); };
    container.querySelector('#stk-show-out').onchange = (e) => { st.showOutsideContext = e.target.checked; rerender(); };
    container.querySelector('#stk-col-out').oninput = (e) => { st.outsideColor = e.target.value; softUpdate(); };
    container.querySelector('#stk-show-plot').onchange = (e) => { st.showPlotBox = e.target.checked; rerender(); };
    container.querySelector('#stk-col-plot').oninput = (e) => { st.plotBoxColor = e.target.value; softUpdate(); };
    container.querySelector('#stk-plotop').oninput = (e) => {
      st.plotBoxOpacity = Number(e.target.value);
      const lbl = container.querySelector('#stk-val-plotop');
      if (lbl) lbl.textContent = `${st.plotBoxOpacity}%`;
      softUpdate();
    };
    return;
  }

  if (tab === 'metrics') {
    renderStatsTab(container, state, actions);
    return;
  }

  if (tab === 'analysis') {
    renderAnalysisTab(container, state, actions);
    return;
  }

  if (tab === 'laser') {
    renderLaserTab(container, state, actions);
    return;
  }

  if (tab === 'section') {
    const r = state.radiusM || 500;
    const data = extractSectionData(state);
    const compactSvg = buildSectionSvg(state, data, { compact: true });
    const planSvg = buildPlanThumbSvg(state, data, 210);
    const deg = Math.round(data.degNorth);
    const off = Math.round(data.offset);
    const terrainLabel = data.terrainMode === 'flat'
      ? 'Chế Độ Phẳng (Đô Thị) · Cốt Nền 0 m'
      : (state.envBundle?.gedtm30 ? 'Cao Độ Terrain Tiles · DEM Khu Vực' : 'Cao Độ Nội Suy Địa Hình');

    const openExpandedSectionModal = () => {
      const renderModalBody = (mb) => {
        const md = extractSectionData(state);
        const mPlan = buildPlanThumbSvg(state, md, 128);
        const mSvg = buildSectionSvg(state, md, { compact: false });
        const o = state.secOpts || {};
        mb.innerHTML = `
          <div class="sec-modal-bar">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <div class="seg-group">
                <button class="seg-btn accent-active ${md.terrainMode === 'dem' ? 'active' : ''}" id="md-dem">Địa Hình</button>
                <button class="seg-btn accent-active ${md.terrainMode === 'flat' ? 'active' : ''}" id="md-flat">Phẳng (Đô Thị)</button>
              </div>
              <div class="seg-group">
                <button class="seg-btn accent-active ${!state.sectionSpanM ? 'active' : ''}" data-span="0">Toàn Khu</button>
                <button class="seg-btn accent-active ${state.sectionSpanM === 300 ? 'active' : ''}" data-span="300">300 m</button>
                <button class="seg-btn accent-active ${state.sectionSpanM === 150 ? 'active' : ''}" data-span="150">150 m</button>
                <button class="seg-btn accent-active ${state.sectionSpanM === 80 ? 'active' : ''}" data-span="80">80 m</button>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">
              <button class="cat-pill ${o.entourage !== false ? 'active' : ''}" data-opt="entourage">Người &amp; Xe</button>
              <button class="cat-pill ${o.streetDetail !== false ? 'active' : ''}" data-opt="streetDetail">Chi Tiết Đường</button>
              <button class="cat-pill ${o.trees !== false ? 'active' : ''}" data-opt="trees">Cây 2D</button>
              <button class="cat-pill ${o.behind !== false ? 'active' : ''}" data-opt="behind">Nền Sau</button>
              <button class="cat-pill ${o.grid !== false ? 'active' : ''}" data-opt="grid">Lưới</button>
            </div>
          </div>

          <div class="sec-info-strip">
            <div>
              <div id="sec-modal-minimap" style="cursor:grab" title="Kéo đầu A / A′ để xoay hoặc kéo đường cắt để tịnh tiến">${mPlan}</div>
              <div style="font-size:9px;color:var(--cad-muted);text-align:center;margin-top:2px">Kéo A / A′ hoặc đường cắt để chỉnh trực tiếp</div>
            </div>
            <div><div class="sec-stat-num">${Math.round(md.spanM).toLocaleString('vi-VN')} m</div><div class="sec-stat-lbl">Chiều Dài Mặt Cắt</div></div>
            <div><div class="sec-stat-num">${md.terrainMode === 'flat' ? 'Phẳng · 0 m' : `${md.reliefM} m`}</div><div class="sec-stat-lbl">Chênh Cao Địa Hình</div></div>
            <div><div class="sec-stat-num">${md.terrainMode === 'flat' ? '0 m' : `${md.maxZ} m`}</div><div class="sec-stat-lbl">Cao Độ Cao Nhất</div></div>
            <div><div class="sec-stat-num">${md.terrainMode === 'flat' ? '0 m' : `${md.minZ} m`}</div><div class="sec-stat-lbl">Cao Độ Thấp Nhất</div></div>
          </div>

          <div style="display:flex;gap:8px;padding:0 12px 8px">
            <span class="sec-badge">${md.scaleMeta.scaleLabel} · ${md.scaleMeta.tag}</span>
            <span class="sec-badge">${md.terrainMode === 'flat' ? 'Phẳng · Đô Thị 0 m' : 'Địa Hình · DEM Khu Vực'}</span>
          </div>

          <div id="sec-modal-canvas" style="border:1px solid var(--cad-line);border-radius:10px;overflow:hidden">${mSvg}</div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px">
            <span style="font-size:10.5px;color:var(--cad-muted)">${md.cutBldgs.length} Đoạn Công Trình · ${md.missingHeightCount > 0 ? `<b style="color:#dc2626">${md.missingHeightCount} Đoạn Thiếu Chiều Cao (Nét đứt màu đất)</b>` : '0 Đoạn Thiếu Chiều Cao'} · Tỷ Lệ Đứng/Ngang 1:1</span>
            <div style="display:flex;gap:6px">
              <button class="pill-btn cad-rect-btn" id="md-flip">⇄ Đảo</button>
              <button class="pill-btn primary cad-rect-btn" id="md-export">EXPORT SVG</button>
            </div>
          </div>`;

        mb.querySelector('#md-dem').onclick = () => { state.sectionTerrainMode = 'dem'; renderModalBody(mb); refreshSec(); };
        mb.querySelector('#md-flat').onclick = () => { state.sectionTerrainMode = 'flat'; renderModalBody(mb); refreshSec(); };
        bindInteractiveSectionPlan(mb.querySelector('#sec-modal-minimap svg'), 128, state, () => {
          actions.updateSectionOverlay?.();
          renderModalBody(mb);
          renderStudioTabContent(container, state, actions);
        });
        mb.querySelectorAll('[data-span]').forEach((b) => {
          b.onclick = () => { state.sectionSpanM = Number(b.dataset.span); renderModalBody(mb); };
        });
        mb.querySelectorAll('[data-opt]').forEach((b) => {
          b.onclick = () => {
            state.secOpts = state.secOpts || {};
            state.secOpts[b.dataset.opt] = state.secOpts[b.dataset.opt] === false;
            renderModalBody(mb);
            renderStudioTabContent(container, state, actions);
          };
        });
        mb.querySelector('#md-flip').onclick = () => { state.sectionFlipAA = !state.sectionFlipAA; renderModalBody(mb); refreshSec(); };
        mb.querySelector('#md-export').onclick = () => {
          const svgStr = buildSectionSvg(state, extractSectionData(state), { compact: false });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([svgStr], { type: 'image/svg+xml' }));
          a.download = `archiGram_MatCat_${deg}deg_${Math.round(md.spanM)}m.svg`;
          a.click();
        };
      };
      actions.openSectionModal?.(`MẶT CẮT ĐỊA HÌNH · ${data.scaleMeta.scaleLabel} · ${data.scaleMeta.tag} · ${Math.round(data.spanM).toLocaleString('vi-VN')} m`, '<div id="sec-modal-host"></div>', (mb) => renderModalBody(mb));
    };

    const o = state.secOpts || {};
    container.innerHTML = `
      <div class="ws-card">
        <div class="ws-card-head">
          <span class="ws-card-title">MẶT CẮT</span>
          <div style="display:flex;gap:4px">
            <button class="mini-more" id="sec-flip-top" title="Flip A ↔ A′">⇄</button>
            <button class="mini-more" id="sec-expand-top" title="Mở Rộng Mặt Cắt Địa Hình">⤢</button>
          </div>
        </div>
        <div style="border:1px solid var(--cad-line);border-radius:7px;overflow:hidden;background:#fff;cursor:pointer" id="sec-mini-wrap">${compactSvg}</div>
        <div class="btn-row">
          <button class="pill-btn cad-rect-btn" id="sec-lot-sync">⬠ Khu Đất Đồ Án</button>
          <button class="pill-btn cad-rect-btn" id="sec-lot-dims">▭ ${state.plot?.w || 50}×${state.plot?.d || 80}m</button>
        </div>
        <div style="font-size:10px;color:var(--cad-muted)">${terrainLabel}</div>
      </div>

      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">Mặt Cắt</span><span class="ws-pill">${deg}° · Lệch ${off} m</span></div>
        <div id="sec-plan-wrap">${planSvg}</div>
        ${state.sectionDrawStep > 0 ? `<div style="font-size:10px;color:#dc2626;text-align:center;font-weight:600">Bấm Điểm ${state.sectionDrawStep === 1 ? 'A' : 'B'} Trên Mặt Bằng Tròn Ở Trên</div>` : ''}
        <div class="seg-group" style="width:100%;justify-content:space-between">
          <button class="seg-btn accent-active ${deg === 90 && !state.sectionDrawStep ? 'active' : ''}" id="sec-ew" style="flex:1">Đông–Tây</button>
          <button class="seg-btn accent-active ${deg === 0 && !state.sectionDrawStep ? 'active' : ''}" id="sec-ns" style="flex:1">Bắc–Nam</button>
          <button class="seg-btn accent-active ${state.sectionDrawStep > 0 ? 'active' : ''}" id="sec-two-pt" style="flex:1">Vẽ Hai Điểm</button>
        </div>
        <label class="field-label">Hướng A → A′ · Độ Bắc</label>
        <input type="range" class="fa-range" id="sec-ang" min="0" max="359" value="${deg}">
        <label class="field-label">Độ Lệch Tâm · m</label>
        <input type="range" class="fa-range" id="sec-off" min="${-r}" max="${r}" step="5" value="${off}">
        <div class="btn-row">
          <button class="pill-btn cad-rect-btn" id="sec-center">Qua Tâm</button>
          <button class="pill-btn cad-rect-btn" id="sec-invert">Đảo Phía Nhìn</button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:2px">
          <div class="layer-item"><input type="checkbox" class="sec-chk" data-k="grid" ${o.grid !== false ? 'checked' : ''}/><label>Lưới Chiều Cao</label></div>
          <div class="layer-item"><input type="checkbox" class="sec-chk" data-k="behind" ${o.behind !== false ? 'checked' : ''}/><label>Công Trình Sau</label></div>
          <div class="layer-item"><input type="checkbox" class="sec-chk" data-k="extrema" ${o.extrema !== false ? 'checked' : ''}/><label>Cao / Thấp Nhất</label></div>
          <div class="layer-item"><input type="checkbox" class="sec-chk" data-k="center" ${o.center !== false ? 'checked' : ''}/><label>Tâm Khu Đất</label></div>
          <div class="layer-item"><input type="checkbox" class="sec-chk" data-k="trees" ${o.trees !== false ? 'checked' : ''}/><label>Cây Mô Phỏng</label></div>
        </div>
        <div class="btn-row">
          <button class="pill-btn cad-rect-btn" id="sec-exp">↓ Mặt Cắt A–A′</button>
          <button class="pill-btn primary cad-rect-btn" id="sec-exp-sheet">↓ Bộ A-A′ · B-B′ · 3D</button>
        </div>
        <div style="font-size:10px;color:var(--cad-muted);line-height:1.4">
          ${data.cutBldgs.length} Đoạn Công Trình · ${data.missingHeightCount > 0 ? `<b style="color:#dc2626">${data.missingHeightCount} Đoạn Thiếu Chiều Cao</b>` : '0 Đoạn Thiếu Chiều Cao'} · ${data.terrainMode === 'dem' ? 'Cao Độ DEM Trong Bản Vẽ' : 'Nền Phẳng Đô Thị 0 m'}
        </div>
      </div>

      <div class="ws-card">
        <div class="ws-card-head"><span class="ws-card-title">Góc Nhìn</span></div>
        <div class="btn-row">
          <button class="pill-btn cad-rect-btn" id="sec-view-iso">Trục Đo Đẳng Cự</button>
          <button class="pill-btn cad-rect-btn" id="sec-view-top">Nhìn Từ Trên</button>
        </div>
        <button class="pill-btn cad-rect-btn" id="sec-view-north">Bắc Lên Trên</button>
        <div style="font-size:9.5px;color:var(--cad-muted)">Kéo thanh hoặc vẽ hai điểm trên mặt bằng để đặt đường cắt.</div>
      </div>`;

    const refreshSec = () => {
      actions.updateSectionOverlay?.();
      renderStudioTabContent(container, state, actions);
    };

    container.querySelector('#sec-mini-wrap').onclick = openExpandedSectionModal;
    container.querySelector('#sec-expand-top').onclick = openExpandedSectionModal;
    container.querySelector('#sec-flip-top').onclick = () => { state.sectionFlipAA = !state.sectionFlipAA; refreshSec(); };
    container.querySelector('#sec-ew').onclick = () => { state.sectionAngle = 90; state.sectionDrawStep = 0; refreshSec(); };
    container.querySelector('#sec-ns').onclick = () => { state.sectionAngle = 0; state.sectionDrawStep = 0; refreshSec(); };
    container.querySelector('#sec-two-pt').onclick = () => { state.sectionDrawStep = 1; state.sectionPtA = null; renderStudioTabContent(container, state, actions); };
    container.querySelector('#sec-center').onclick = () => { state.sectionOffset = 0; state.sectionCenterU = 0; refreshSec(); };
    container.querySelector('#sec-invert').onclick = () => { state.sectionInvertSide = !state.sectionInvertSide; refreshSec(); };
    container.querySelector('#sec-ang').oninput = (e) => { state.sectionAngle = Number(e.target.value); refreshSec(); };
    container.querySelector('#sec-off').oninput = (e) => { state.sectionOffset = Number(e.target.value); refreshSec(); };
    container.querySelectorAll('.sec-chk').forEach((chk) => {
      chk.onchange = () => { state.secOpts = state.secOpts || {}; state.secOpts[chk.dataset.k] = chk.checked; renderStudioTabContent(container, state, actions); };
    });
    container.querySelector('#sec-view-iso').onclick = () => actions.setSectionView?.('iso');
    container.querySelector('#sec-view-top').onclick = () => actions.setSectionView?.('top');
    container.querySelector('#sec-view-north').onclick = () => actions.setSectionView?.('north');
    container.querySelector('#sec-lot-sync').onclick = () => { state.sectionAngle = 90; state.sectionOffset = 0; refreshSec(); };
    container.querySelector('#sec-lot-dims').onclick = openExpandedSectionModal;
    container.querySelector('#sec-exp').onclick = () => {
      const svgStr = buildSectionSvg(state, extractSectionData(state), { compact: false });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([svgStr], { type: 'image/svg+xml' }));
      a.download = `archiGram_MatCat_${deg}deg.svg`;
      a.click();
    };
    container.querySelector('#sec-exp-sheet').onclick = () => {
      const svgStr = buildSiteSectionSheetSvg(state);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([svgStr], { type: 'image/svg+xml' }));
      a.download = `archiGram_SiteSection_Full_${Date.now()}.svg`;
      a.click();
    };

    // Interactive drag of A / A' endpoints or cut line + two-point placement on circular plan SVG
    const planEl = container.querySelector('#sec-plan-wrap svg');
    if (planEl) {
      bindInteractiveSectionPlan(
        planEl,
        210,
        state,
        () => refreshSec(),
        (xM, yM) => {
          if (!state.sectionDrawStep) {
            openExpandedSectionModal();
            return;
          }
          if (state.sectionDrawStep === 1) {
            state.sectionPtA = [xM, yM];
            state.sectionDrawStep = 2;
            renderStudioTabContent(container, state, actions);
          } else {
            const [ax, ay] = state.sectionPtA;
            const dx = xM - ax, dy = yM - ay;
            if (Math.hypot(dx, dy) > 8) {
              const azDeg = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
              const ux = Math.sin((azDeg * Math.PI) / 180), uy = Math.cos((azDeg * Math.PI) / 180);
              const nx = -uy, ny = ux;
              state.sectionAngle = Math.round(azDeg);
              state.sectionOffset = Math.round(((ax + xM) * 0.5) * nx + ((ay + yM) * 0.5) * ny);
              state.sectionInvertSide = false;
              state.sectionFlipAA = false;
            }
            state.sectionDrawStep = 0;
            refreshSec();
          }
        }
      );
    }
    return;
  }

  renderReportTab(container, state, actions);
}

function bindInteractiveSectionPlan(svgEl, svgSize, state, onLiveChange, onClickXY) {
  if (!svgEl) return;
  const r = state.radiusM || 500;
  const R = svgSize * 0.44;
  const toMetric = (ev) => {
    const rect = svgEl.getBoundingClientRect();
    const px = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * svgSize;
    const py = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * svgSize;
    return [((px - svgSize * 0.5) / R) * r, -((py - svgSize * 0.5) / R) * r];
  };
  svgEl.style.cursor = 'grab';
  svgEl.onmousedown = (downEv) => {
    if (state.sectionDrawStep > 0) return;
    downEv.preventDefault();
    const downX = downEv.clientX, downY = downEv.clientY;
    const [mx0, my0] = toMetric(downEv);
    const { ux, uy, nx, ny } = getSectionAxes(state);
    const off0 = Math.max(-r * 0.9, Math.min(r * 0.9, Number(state.sectionOffset || 0)));
    const half = Math.sqrt(Math.max(100, r * r - off0 * off0));
    const pA = [nx * off0 - ux * half, ny * off0 - uy * half];
    const pB = [nx * off0 + ux * half, ny * off0 + uy * half];
    const dA = Math.hypot(mx0 - pA[0], my0 - pA[1]);
    const dB = Math.hypot(mx0 - pB[0], my0 - pB[1]);
    const mode = dA < r * 0.34 ? 'endA' : dB < r * 0.34 ? 'endB' : 'offset';
    let moved = false;

    const onMove = (moveEv) => {
      if (Math.hypot(moveEv.clientX - downX, moveEv.clientY - downY) > 3) moved = true;
      if (!moved) return;
      const [xm, ym] = toMetric(moveEv);
      if (mode === 'endA' || mode === 'endB') {
        const vx = mode === 'endB' ? xm : -xm;
        const vy = mode === 'endB' ? ym : -ym;
        const ang = ((Math.atan2(vx, vy) * 180) / Math.PI + 360) % 360;
        state.sectionAngle = Math.round(ang);
      } else {
        const axes = getSectionAxes(state);
        state.sectionOffset = Math.round(Math.max(-r * 0.9, Math.min(r * 0.9, xm * axes.nx + ym * axes.ny)));
      }
      onLiveChange?.();
    };
    const onUp = (upEv) => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (!moved && onClickXY) {
        const [xm, ym] = toMetric(upEv);
        onClickXY(xm, ym);
      }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };
  if (state.sectionDrawStep > 0 && onClickXY) {
    svgEl.style.cursor = 'crosshair';
    svgEl.onclick = (ev) => {
      const [xm, ym] = toMetric(ev);
      onClickXY(xm, ym);
    };
  }
}

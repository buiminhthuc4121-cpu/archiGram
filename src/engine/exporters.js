// All 13 Save/Export Formats — 100% Unlocked Client-Side (SVG, PNG 2K/4K, DXF, STL, DAE, OBJ/3DM, GLB, PPTX, Report HTML/PDF, JSON Layout)

import JSZip from 'jszip';
import { buildExportSvgString, computeDiagramAnalysis, renderDiagram3DToCanvas, renderDiagramToCanvas } from './svgDiagram.js';
import { exportThreeGlbBlob } from './threeStudio.js';

function triggerDownload(blob, filename) {
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
  return true;
}

function slug(s) {
  return String(s || 'site').toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
}

export function exportSvg(state) {
  const analysis = state.lastAnalysis || computeDiagramAnalysis(state);
  const svg = buildExportSvgString(state, analysis);
  triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `archiGram_${slug(state.siteName)}_${state.activeDiagram}.svg`);
}

export function composeExportWithFooter(srcCanvas, state, analysis, targetPx) {
  const swatches = analysis?.legend?.swatches || [];
  const hasSwatches = swatches.length > 0;
  const footH = Math.round(targetPx * (hasSwatches ? 0.118 : 0.082));
  const padX = Math.round(targetPx * 0.036);
  const out = document.createElement('canvas');
  out.width = targetPx;
  out.height = targetPx + footH;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(srcCanvas, 0, 0, targetPx, targetPx);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = Math.max(1.5, Math.round(targetPx * 0.0014));
  ctx.beginPath();
  ctx.moveTo(padX, targetPx + Math.round(targetPx * 0.006));
  ctx.lineTo(targetPx - padX, targetPx + Math.round(targetPx * 0.006));
  ctx.stroke();

  const fontFam = '"Be Vietnam Pro", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 ${Math.round(targetPx * 0.021)}px ${fontFam}`;
  const diagTitle = state.activeDiagramObj?.vi || state.activeDiagram || '';
  ctx.fillText(`${diagTitle}`, padX, targetPx + Math.round(targetPx * 0.03));

  const leg = analysis?.legend?.sub || '';
  const subText = leg ? `${state.siteName}  ·  ${leg}` : `${state.siteName}`;
  ctx.fillStyle = '#475569';
  ctx.font = `600 ${Math.round(targetPx * 0.0135)}px ${fontFam}`;
  ctx.fillText(subText, padX, targetPx + Math.round(targetPx * 0.055));

  // Right-aligned Scale & North Indicator
  const rightX = targetPx - padX;
  const diamM = Math.round((state.radiusM || 1000) * 2);
  const viewTag = state.viewMode === '3d' ? '3D' : '2D';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 ${Math.round(targetPx * 0.0145)}px ${fontFam}`;
  ctx.fillText(`N ↑   ·   ${viewTag}   ·   Ø ${diamM.toLocaleString('vi-VN')} m`, rightX, targetPx + Math.round(targetPx * 0.03));
  ctx.fillStyle = '#64748b';
  ctx.font = `600 ${Math.round(targetPx * 0.0115)}px ${fontFam}`;
  ctx.fillText(`Tỷ lệ khu vực ${state.shape === 'square' ? 'Vuông' : state.shape === 'polygon' ? 'Đa Giác' : 'Tròn'}`, rightX, targetPx + Math.round(targetPx * 0.055));
  ctx.textAlign = 'left';

  if (hasSwatches) {
    const swY = targetPx + Math.round(targetPx * 0.089);
    const boxSz = Math.round(targetPx * 0.015);
    const fSw = Math.round(targetPx * 0.0128);
    ctx.font = `700 ${fSw}px ${fontFam}`;
    let curX = padX;
    ctx.fillStyle = '#334155';
    ctx.fillText('CHÚ THÍCH:', curX, swY);
    curX += ctx.measureText('CHÚ THÍCH:').width + Math.round(targetPx * 0.016);
    ctx.font = `600 ${fSw}px ${fontFam}`;
    for (const sw of swatches.slice(0, 8)) {
      const lbl = String(sw.label || '');
      const itemW = boxSz + Math.round(targetPx * 0.007) + ctx.measureText(lbl).width + Math.round(targetPx * 0.022);
      if (curX + itemW > targetPx - padX) break;
      ctx.fillStyle = sw.color || '#94a3b8';
      ctx.beginPath();
      ctx.roundRect(curX, swY - boxSz * 0.5, boxSz, boxSz, Math.max(2, boxSz * 0.2));
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,23,42,0.28)';
      ctx.lineWidth = Math.max(1, targetPx * 0.0007);
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillText(lbl, curX + boxSz + Math.round(targetPx * 0.007), swY);
      curX += itemW;
    }
  }
  return out;
}

export async function exportPng(state, pxSize = 4096, force3d = false) {
  let analysis = state.lastAnalysis || computeDiagramAnalysis(state);
  const inStack = state.activeStudioTab === 'stack';
  const use3d = inStack || force3d || state.viewMode === '3d';
  const runExport = async (targetPx) => {
    let c = null;
    let exportState = state;
    if (inStack && window.__faStackCtrl) {
      c = window.__faStackCtrl.captureStackCanvas(targetPx);
      const st = state.stackCfg || {};
      const isDiag = st.mode === 'diagram';
      const layers = (isDiag ? st.diagramLayers : st.explodeLayers || []).filter((l) => !l.hidden);
      const stackTitle = isDiag ? 'Diagram Xếp Lớp 3D' : 'Bóc Tách Lớp 3D';
      exportState = { ...state, viewMode: '3d', activeDiagram: isDiag ? 'stack-diagram' : 'stack-explode', activeDiagramObj: { vi: stackTitle } };
      analysis = {
        legend: {
          sub: `${layers.length} Lớp Phân Tách · Góc Nghiêng ${Math.round(st.tiltDeg || 35)}° · Xoay ${Math.round(st.rotDeg || 45)}°`,
          swatches: layers.slice(0, 6).map((l, idx) => ({
            color: ['#dc2626', '#64748b', '#475569', '#38bdf8', '#16a34a', '#a8a29e'][idx % 6],
            label: `${String(idx + 1).padStart(2, '0')} · ${l.name}`,
          })),
        },
      };
    } else if (window.__faViewportCtrl?.ready && !inStack) {
      c = await window.__faViewportCtrl.captureViewportCanvasAsync(targetPx);
    }
    if (!c) {
      c = document.createElement('canvas');
      if (use3d) renderDiagram3DToCanvas(c, state, analysis, targetPx);
      else renderDiagramToCanvas(c, state, analysis, targetPx);
    }
    const out = composeExportWithFooter(c, exportState, analysis, targetPx);
    const tag = `${use3d ? '3D_' : ''}${targetPx >= 7000 ? '8K' : targetPx >= 3800 ? '4K' : '2K'}`;
    out.toBlob((b) => {
      if (b) {
        triggerDownload(b, `archiGram_${slug(state.siteName)}_${exportState.activeDiagram}_${tag}_${targetPx}px.png`);
      } else if (targetPx > 4096) {
        runExport(4096);
      }
    }, 'image/png');
  };
  await runExport(pxSize);
}

export function exportDxf2D(state) {
  const lines = [
    '0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1015', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'ENTITIES',
  ];
  const pushPoly = (layer, pts, closed = true) => {
    if (!pts || pts.length < 2) return;
    lines.push('0', 'LWPOLYLINE', '8', layer, '90', String(pts.length), '70', closed ? '1' : '0');
    for (const [x, y] of pts) {
      lines.push('10', x.toFixed(3), '20', y.toFixed(3));
    }
  };

  for (const f of state.features) {
    const ring = f.rings?.[0];
    if (!ring) continue;
    if (f.layer === 'buildings' || f.layer === 'heritage' || f.layer === 'amenity-bldg') {
      pushPoly('BUILDINGS', ring, true);
    } else if (f.layer === 'roads' || f.layer === 'roads-primary') {
      pushPoly('ROADS', ring, false);
    } else if (f.layer === 'water') {
      pushPoly('WATER', ring, true);
    } else if (f.layer === 'green') {
      pushPoly('GREEN', ring, true);
    }
  }
  if (state.plot?.placed && state.plot.ring) pushPoly('PROJECT_PLOT', state.plot.ring, true);
  lines.push('0', 'ENDSEC', '0', 'EOF');
  triggerDownload(new Blob([lines.join('\n')], { type: 'application/dxf' }), `archiGram_${slug(state.siteName)}.dxf`);
}

export function exportStl3D(state) {
  const tris = [];
  const pushTri = (a, b, c) => {
    tris.push(`facet normal 0 0 1\n  outer loop\n    vertex ${a[0].toFixed(2)} ${a[1].toFixed(2)} ${a[2].toFixed(2)}\n    vertex ${b[0].toFixed(2)} ${b[1].toFixed(2)} ${b[2].toFixed(2)}\n    vertex ${c[0].toFixed(2)} ${c[1].toFixed(2)} ${c[2].toFixed(2)}\n  endloop\nendfacet`);
  };

  const rSite = state.radiusM || 500;
  const baseDepth = -Math.max(12, Math.min(45, rSite * 0.025));
  const baseRing = state.shape === 'square'
    ? [[-rSite, -rSite], [rSite, -rSite], [rSite, rSite], [-rSite, rSite]]
    : Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        return [Math.cos(a) * rSite, Math.sin(a) * rSite];
      });
  for (let i = 0; i < baseRing.length; i++) {
    const p1 = baseRing[i], p2 = baseRing[(i + 1) % baseRing.length];
    pushTri([p1[0], p1[1], baseDepth], [p2[0], p2[1], baseDepth], [p2[0], p2[1], 0]);
    pushTri([p1[0], p1[1], baseDepth], [p2[0], p2[1], 0], [p1[0], p1[1], 0]);
  }
  for (let i = 1; i < baseRing.length - 1; i++) {
    pushTri([baseRing[0][0], baseRing[0][1], 0], [baseRing[i][0], baseRing[i][1], 0], [baseRing[i + 1][0], baseRing[i + 1][1], 0]);
    pushTri([baseRing[0][0], baseRing[0][1], baseDepth], [baseRing[i + 1][0], baseRing[i + 1][1], baseDepth], [baseRing[i][0], baseRing[i][1], baseDepth]);
  }

  let count = 0;
  for (const f of state.features) {
    if (f.layer !== 'buildings' && f.layer !== 'heritage' && f.layer !== 'amenity-bldg') continue;
    const r = f.rings?.[0];
    if (!r || r.length < 3 || count > 2200) continue;
    count++;
    const h = Math.max(3, f.height || 9);
    for (let i = 0; i < r.length; i++) {
      const p1 = r[i];
      const p2 = r[(i + 1) % r.length];
      pushTri([p1[0], p1[1], 0], [p2[0], p2[1], 0], [p2[0], p2[1], h]);
      pushTri([p1[0], p1[1], 0], [p2[0], p2[1], h], [p1[0], p1[1], h]);
    }
    for (let i = 1; i < r.length - 1; i++) {
      pushTri([r[0][0], r[0][1], h], [r[i][0], r[i][1], h], [r[i + 1][0], r[i + 1][1], h]);
    }
  }
  const stl = `solid archiGram_${slug(state.siteName)}\n${tris.join('\n')}\nendsolid archiGram\n`;
  triggerDownload(new Blob([stl], { type: 'model/stl' }), `archiGram_${slug(state.siteName)}_3D.stl`);
}

export function exportObjOrRhino(state, ext = 'obj') {
  const verts = [];
  const faces = [];
  let vIdx = 1;
  const rSite = state.radiusM || 500;
  const baseDepth = -Math.max(12, Math.min(45, rSite * 0.025));
  const baseRing = state.shape === 'square'
    ? [[-rSite, -rSite], [rSite, -rSite], [rSite, rSite], [-rSite, rSite]]
    : Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        return [Math.cos(a) * rSite, Math.sin(a) * rSite];
      });
  {
    const start = vIdx;
    for (const [x, y] of baseRing) verts.push(`v ${x.toFixed(2)} ${baseDepth.toFixed(2)} ${(-y).toFixed(2)}`);
    for (const [x, y] of baseRing) verts.push(`v ${x.toFixed(2)} 0.00 ${(-y).toFixed(2)}`);
    const n = baseRing.length;
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n;
      faces.push(`f ${start + i} ${start + i2} ${start + n + i2} ${start + n + i}`);
    }
    faces.push(`f ${Array.from({ length: n }, (_, i) => start + n + i).join(' ')}`);
    vIdx += n * 2;
  }

  let count = 0;
  for (const f of state.features) {
    if (f.layer !== 'buildings' && f.layer !== 'heritage' && f.layer !== 'amenity-bldg') continue;
    const r = f.rings?.[0];
    if (!r || r.length < 3 || count > 2500) continue;
    count++;
    const h = Math.max(3, f.height || 9);
    const start = vIdx;
    for (const [x, y] of r) verts.push(`v ${x.toFixed(2)} 0.00 ${(-y).toFixed(2)}`);
    for (const [x, y] of r) verts.push(`v ${x.toFixed(2)} ${h.toFixed(2)} ${(-y).toFixed(2)}`);
    const n = r.length;
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n;
      faces.push(`f ${start + i} ${start + i2} ${start + n + i2} ${start + n + i}`);
    }
    const roofIdx = [];
    for (let i = 0; i < n; i++) roofIdx.push(start + n + i);
    faces.push(`f ${roofIdx.join(' ')}`);
    vIdx += n * 2;
  }
  const out = `# archiGram ${ext.toUpperCase()} Model\n# Site: ${state.siteName}\no archiGram_Buildings\n${verts.join('\n')}\n${faces.join('\n')}\n`;
  triggerDownload(new Blob([out], { type: 'text/plain' }), `archiGram_${slug(state.siteName)}.${ext}`);
}

export function exportColladaDae(state) {
  const pos = [];
  const polylist = [];
  let vCount = 0;
  let count = 0;
  for (const f of state.features) {
    if (f.layer !== 'buildings' && f.layer !== 'amenity-bldg') continue;
    const r = f.rings?.[0];
    if (!r || r.length < 3 || count > 1400) continue;
    count++;
    const h = Math.max(3, f.height || 9);
    const base = vCount;
    for (const [x, y] of r) { pos.push(x.toFixed(2), y.toFixed(2), '0'); vCount++; }
    for (const [x, y] of r) { pos.push(x.toFixed(2), y.toFixed(2), h.toFixed(2)); vCount++; }
    const n = r.length;
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n;
      polylist.push({ count: 4, idx: [base + i, base + i2, base + n + i2, base + n + i] });
    }
  }
  const vc = polylist.map((p) => p.count).join(' ');
  const p = polylist.flatMap((p) => p.idx).join(' ');
  const dae = `<?xml version="1.0" encoding="utf-8"?>
<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">
  <asset><contributor><author>archiGram Studio</author></contributor><unit name="meter" meter="1"/><up_axis>Z_UP</up_axis></asset>
  <library_geometries><geometry id="SiteGeo" name="SiteGeo"><mesh>
    <source id="Pos"><float_array id="PosArr" count="${pos.length}">${pos.join(' ')}</float_array><technique_common><accessor source="#PosArr" count="${vCount}" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source>
    <vertices id="Vtx"><input semantic="POSITION" source="#Pos"/></vertices>
    <polylist count="${polylist.length}"><input semantic="VERTEX" source="#Vtx" offset="0"/><vcount>${vc}</vcount><p>${p}</p></polylist>
  </mesh></geometry></library_geometries>
  <library_visual_scenes><visual_scene id="Scene"><node id="archiGram"><instance_geometry url="#SiteGeo"/></node></visual_scene></library_visual_scenes>
  <scene><instance_visual_scene url="#Scene"/></scene>
</COLLADA>`;
  triggerDownload(new Blob([dae], { type: 'model/vnd.collada+xml' }), `archiGram_${slug(state.siteName)}_SketchUp.dae`);
}

export async function exportGlb3D(state) {
  const blob = await exportThreeGlbBlob(state);
  triggerDownload(blob, `archiGram_${slug(state.siteName)}_3D.glb`);
}

export async function exportPptxStudio(state, theme = 'Editorial Studio') {
  const zip = new JSZip();
  const c1 = document.createElement('canvas');
  renderDiagramToCanvas(c1, state, state.lastAnalysis, 1280);
  const pngBytes = await (await fetch(c1.toDataURL('image/png'))).arrayBuffer();

  const isDark = theme === 'Dark Monograph';
  const bg = isDark ? '141417' : 'FFFFFF';
  const fg = isDark ? 'F5F5F7' : '18181B';
  const mut = isDark ? 'A1A1AA' : '64748B';

  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
  <Override PartName="/ppt/slides/slide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
</Types>`);

  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`);

  zip.file('ppt/presentation.xml', `<?xml version="1.0" encoding="UTF-8"?>
<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:sldIdLst><p:sldId id="256" r:id="rId1"/><p:sldId id="257" r:id="rId2"/></p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000" type="screen16x9"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`);

  zip.file('ppt/_rels/presentation.xml.rels', `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
</Relationships>`);

  const m = state.metrics;
  const textSlide = (title, sub) => `<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${bg}"/></a:solidFill></p:bgPr></p:bg>
    <p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>
      <p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="685800"/><a:ext cx="10820400" cy="900000"/></a:xfrm></p:spPr>
        <p:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="3400" b="1"><a:solidFill><a:srgbClr val="${fg}"/></a:solidFill></a:rPr><a:t>${title}</a:t></a:r></a:p></p:txBody>
      </p:sp>
      <p:sp><p:nvSpPr><p:cNvPr id="3" name="Sub"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="1700000"/><a:ext cx="10820400" cy="4000000"/></a:xfrm></p:spPr>
        <p:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="1600"><a:solidFill><a:srgbClr val="${mut}"/></a:solidFill></a:rPr><a:t>${sub}</a:t></a:r></a:p></p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:sld>`;

  zip.file('ppt/slides/slide1.xml', textSlide(
    `archiGram Dossier · ${state.siteName}`,
    `BCR ${m.bcr.toFixed(1)}% · FAR ${m.far.toFixed(2)}x · ${m.bldgCount} Công Trình · Chiều Cao TB ${m.avgHeight.toFixed(1)} m`
  ));

  zip.file('ppt/media/diagram1.png', pngBytes);
  zip.file('ppt/slides/slide2.xml', `<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${bg}"/></a:solidFill></p:bgPr></p:bg>
    <p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>
      <p:pic><p:nvPicPr><p:cNvPr id="4" name="Diagram"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
        <p:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
        <p:spPr><a:xfrm><a:off x="3048000" y="571500"/><a:ext cx="6096000" cy="6096000"/></a:xfrm><a:prstGeom prst="rect"/></p:spPr>
      </p:pic>
    </p:spTree>
  </p:cSld>
</p:sld>`);
  zip.file('ppt/slides/_rels/slide2.xml.rels', `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/diagram1.png"/>
</Relationships>`);

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, `archiGram_${slug(state.siteName)}_Studio.pptx`);
}

export function exportHtmlReport(state) {
  const c = document.createElement('canvas');
  renderDiagramToCanvas(c, state, state.lastAnalysis, 1200);
  const img = c.toDataURL('image/png');
  const m = state.metrics;
  const st = state.station;
  const html = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><title>archiGram Báo Cáo · ${state.siteName}</title>
<style>body{font-family:system-ui,sans-serif;max-width:960px;margin:32px auto;color:#18181b;line-height:1.5}
.hero{display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:center}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:20px 0}
.card{border:1px solid #e4e4e7;border-radius:12px;padding:12px;background:#fafafa}
.v{font-size:20px;font-weight:700;margin-top:4px} img{width:100%;border-radius:16px;border:1px solid #e4e4e7}
@media print{button{display:none}}</style></head>
<body>
<div style="display:flex;justify-content:space-between;align-items:center">
  <div><h1 style="margin:0">archiGram · Hồ Sơ Phân Tích Khu Đất</h1><p style="color:#64748b">${state.siteName} (${state.lat.toFixed(5)}, ${state.lon.toFixed(5)})</p></div>
  <button onclick="window.print()" style="padding:8px 16px;border-radius:8px;background:#0a84ff;color:#fff;border:none;cursor:pointer">In / Lưu PDF</button>
</div>
<div class="cards">
  <div class="card"><div>Số Công Trình</div><div class="v">${m.bldgCount.toLocaleString('vi-VN')}</div></div>
  <div class="card"><div>Mật Độ Xây Dựng (BCR)</div><div class="v">${m.bcr.toFixed(1)}%</div></div>
  <div class="card"><div>Hệ Số Sử Dụng Đất (FAR)</div><div class="v">${m.far.toFixed(2)}×</div></div>
  <div class="card"><div>Mảng Xanh / Mặt Nước</div><div class="v">${(m.greenPct + m.waterPct).toFixed(1)}%</div></div>
</div>
<div class="hero">
  <img src="${img}" alt="Diagram"/>
  <div>
    <h3>1. Chỉ Tiêu Hình Thái Đô Thị</h3>
    <p>Chiều cao trung bình: <b>${m.avgHeight.toFixed(1)} m</b> (Tối đa ${m.maxHeight.toFixed(1)} m). Tổng diện tích sàn (GFA): <b>${Math.round(m.gfaM2).toLocaleString('vi-VN')} m²</b>. Tổng chiều dài mạng giao thông: <b>${(m.roadM / 1000).toFixed(2)} km</b>.</p>
    <h3>2. Khí Hậu &amp; Kiến Nghị Thiết Kế (Site-To-Parti)</h3>
    <p>Trạm tham chiếu: <b>${st?.station || 'TMYx'}</b>. Gió chủ đạo hướng <b>${state.lastAnalysis?.wind?.dominantDir || 'SE'}</b> (${Math.round(state.lastAnalysis?.wind?.dominantDeg || 135)}°, TB ${(state.lastAnalysis?.wind?.meanSpeed || 2.4).toFixed(1)} m/s).</p>
    <ul>
      <li>Tổ chức hành lang thông gió theo trục ĐN–TB tận dụng gió mát mùa hè.</li>
      <li>Kiểm soát mặt đứng Tây–Tây Nam bằng lam che nắng &amp; cây xanh tán rộng để giảm UTCI.</li>
      <li>Khai thác liên kết đi bộ 400 m quanh tâm khu đất và không gian mở công cộng.</li>
    </ul>
  </div>
</div></body></html>`;
  triggerDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), `archiGram_${slug(state.siteName)}_BaoCao.html`);
}

export function exportLayoutJson(state) {
  const payload = {
    app: 'archiGram Web v2',
    author: 'archiGram',
    site: { name: state.siteName, lat: state.lat, lon: state.lon, radiusM: state.radiusM, shape: state.shape },
    activeDiagram: state.activeDiagram,
    layerMap: state.layerMap,
    base: state.base,
  };
  triggerDownload(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `archiGram_${slug(state.siteName)}_Layout.json`);
}

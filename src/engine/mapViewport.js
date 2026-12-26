// Unified GPU MapLibre GL Viewport — 100% Web v2 Parity
// Strict boundary clipping (circle/square/polygon), all 51 diagrams distinct, crisp environmental overlays

import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import polygonClipping from 'polygon-clipping';
import { PALETTES_USE, clipFeaturesToBoundary, toCssHex, filterBuildingsOutsidePlot } from '../data/catalog.js';
import { computeDiagramAnalysis, colorForHeightWeb, colorForFloorsWeb, RAMP_CONFIGS, interpolateRampColor } from './svgDiagram.js';
import { buildContourLines } from './analysis2d.js';
import { computeSolarPosition } from './solar.js';
import { getSectionAxes } from './sectionRenderer.js';

export const CAM_PROJECTIONS = {
  axonometric: { pitch: 42, bearing: 30, fov: 18, label: 'TĐ' },
  isometric: { pitch: 54.7356, bearing: 45, fov: 15, label: 'ĐC' },
  perspective: { pitch: 55, bearing: -18, fov: 36.87, label: 'PC' },
  'one-point': { pitch: 62, bearing: 0, fov: 44, label: '1Đ' },
  'two-point': { pitch: 58, bearing: -45, fov: 44, label: '2Đ' },
};

function closeRing(coords) {
  if (!coords || coords.length < 3) return [];
  const out = [...coords];
  const a = out[0], b = out[out.length - 1];
  if (a[0] !== b[0] || a[1] !== b[1]) out.push(a);
  return out;
}

export class MapViewportController {
  constructor(elGl, _unused, state, callbacks) {
    this.elGl = elGl;
    this.state = state;
    this.callbacks = callbacks;
    this.map = null;
    this.ready = false;
    this.simCanvas = document.createElement('canvas');
    this.topSimCanvas = document.createElement('canvas');
    this.drawMode = null;
    this.drawPts = [];
  }

  init() {
    this.map = new maplibregl.Map({
      container: this.elGl,
      style: 'https://tiles.openfreemap.org/styles/positron',
      center: [this.state.lon, this.state.lat],
      zoom: 16.0,
      pitch: 0,
      bearing: 0,
      maxZoom: 19.5,
      maxPitch: 82,
      attributionControl: false,
      antialias: true,
      preserveDrawingBuffer: true,
      canvasContextAttributes: { antialias: true, preserveDrawingBuffer: true },
    });
    this._syncRotationLock();

    this.map.on('style.load', () => {
      try {
        this._applyContextStyle();
        this._ensureCustomLayers();
        this.ready = true;
        if (this.state.features.length) this.renderDiagram(true);
        else this.updateSitePickerOnly();
      } catch (err) {
        console.error('Style layer init error:', err);
      }
    });

    this.map.on('error', () => {
      // Preserve OpenFreeMap Positron style on partial tile hiccups
    });

    this.map.on('zoom', () => this.callbacks.onZoomChanged?.(this.map.getZoom()));
    this.map.on('move', () => this._syncPlotDimPills());
    this.map.on('rotate', () => this.callbacks.onBearingChanged?.(this.map.getBearing()));
    this.map.on('mousedown', (ev) => {
      this._downPt = ev.point;
      this._draggedInteractive = false;
      if (this.drawMode || this.state.activeStudioTab === 'stack' || !this.ready) return;

      // 1. Hit-test Khu Đất Đồ Án vertex handles first (stretch / deform live, showing dashed ghost)
      if (this.state.plot?.placed && this.state.plot.ring?.length >= 3) {
        for (let i = 0; i < this.state.plot.ring.length; i++) {
          const sp = this.map.project(this.toLngLat(this.state.plot.ring[i]));
          if (Math.hypot(ev.point.x - sp.x, ev.point.y - sp.y) <= 13) {
            ev.preventDefault();
            this.map.dragPan.disable();
            const startRing = this.state.plot.ring.map((p) => [...p]);
            this._dragTask = { kind: 'plot-vertex', idx: i, startRing };
            this._plotGhostRing = startRing;
            this.map.getCanvas().style.cursor = 'crosshair';
            return;
          }
        }
      }

      // 2. Hit-test Blue Site Center Dot (drag whole analysis center smoothly)
      if (this.state.base?.showCenter !== false) {
        const cp = this.map.project([this.state.lon, this.state.lat]);
        if (Math.hypot(ev.point.x - cp.x, ev.point.y - cp.y) <= 12) {
          ev.preventDefault();
          this.map.dragPan.disable();
          this._dragTask = { kind: 'site-center' };
          this.map.getCanvas().style.cursor = 'grabbing';
          return;
        }
      }

      // 3. Hit-test inside Khu Đất Đồ Án polygon (drag entire plot smoothly)
      if (this.state.plot?.placed && this.state.plot.ring?.length >= 3) {
        const xy = this.toLocalXY(ev.lngLat);
        if (this._pointInPoly(xy[0], xy[1], this.state.plot.ring)) {
          ev.preventDefault();
          this.map.dragPan.disable();
          const startRing = this.state.plot.ring.map((p) => [...p]);
          this._dragTask = { kind: 'plot-move', startXY: xy, startRing };
          this._plotGhostRing = startRing;
          this.map.getCanvas().style.cursor = 'move';
        }
      }
    });

    this.map.on('mousemove', (ev) => {
      if (this._dragTask) {
        this._draggedInteractive = true;
        if (this._dragTask.kind === 'plot-vertex') {
          const xy = this.toLocalXY(ev.lngLat);
          this.state.plot.ring[this._dragTask.idx] = xy;
          this.state.plot.isRect = false;
          this._updateVectorSourcesPlotOnly();
          this.callbacks.onPlotChanged?.(this.state.plot, false);
        } else if (this._dragTask.kind === 'plot-move') {
          const xy = this.toLocalXY(ev.lngLat);
          const dx = xy[0] - this._dragTask.startXY[0];
          const dy = xy[1] - this._dragTask.startXY[1];
          this.state.plot.ring = this._dragTask.startRing.map(([px, py]) => [px + dx, py + dy]);
          this._updateVectorSourcesPlotOnly();
          this.callbacks.onPlotChanged?.(this.state.plot, false);
        } else if (this._dragTask.kind === 'site-center') {
          this.state.lat = ev.lngLat.lat;
          this.state.lon = ev.lngLat.lng;
          this.updateSitePickerOnly();
          this.callbacks.onSitePicked?.({ lat: this.state.lat, lon: this.state.lon, dragging: true });
        }
        return;
      }

      if (this.drawMode && this.drawPts.length) {
        this._drawCursorLL = ev.lngLat;
        this._drawCursorPt = ev.point;
        if (!this._drawRaf) {
          this._drawRaf = requestAnimationFrame(() => {
            this._drawRaf = null;
            this._updateDrawPreview();
          });
        }
        return;
      }

      // Hover cursor hints for interactive handles & plot interior
      if (!this.drawMode && this.ready && this.state.activeStudioTab !== 'stack') {
        let hoverCur = '';
        if (this.state.plot?.placed && this.state.plot.ring?.length >= 3) {
          for (let i = 0; i < this.state.plot.ring.length; i++) {
            const sp = this.map.project(this.toLngLat(this.state.plot.ring[i]));
            if (Math.hypot(ev.point.x - sp.x, ev.point.y - sp.y) <= 13) { hoverCur = 'crosshair'; break; }
          }
          if (!hoverCur) {
            const xy = this.toLocalXY(ev.lngLat);
            if (this._pointInPoly(xy[0], xy[1], this.state.plot.ring)) hoverCur = 'move';
          }
        }
        if (!hoverCur && this.state.base?.showCenter !== false) {
          const cp = this.map.project([this.state.lon, this.state.lat]);
          if (Math.hypot(ev.point.x - cp.x, ev.point.y - cp.y) <= 12) hoverCur = 'grab';
        }
        this.map.getCanvas().style.cursor = hoverCur;
      }
    });

    const endDrag = () => {
      if (!this._dragTask) return;
      const doneKind = this._dragTask.kind;
      this._dragTask = null;
      this._plotGhostRing = null;
      this.map.dragPan.enable();
      this.map.getCanvas().style.cursor = '';
      if (doneKind === 'plot-vertex' || doneKind === 'plot-move') {
        this._updateVectorSourcesPlotOnly();
        this.callbacks.onPlotChanged?.(this.state.plot, true);
      } else if (doneKind === 'site-center') {
        this.callbacks.onSitePicked?.({ lat: this.state.lat, lon: this.state.lon, dragging: false });
      }
    };
    this.map.on('mouseup', endDrag);
    window.addEventListener('mouseup', endDrag);

    this.map.on('click', (ev) => {
      if (this._draggedInteractive) { this._draggedInteractive = false; return; }
      if (this._downPt && Math.hypot(ev.point.x - this._downPt.x, ev.point.y - this._downPt.y) > 5) return;
      this._handleClick(ev);
    });
    this.map.on('dblclick', (ev) => {
      if (this.drawMode) {
        ev.preventDefault();
        this.finishDrawing();
      }
    });
  }

  _applyContextStyle() {
    const sync = this.state.base.syncContext !== false;
    const inStack = this.state.activeStudioTab === 'stack';
    const showBm = this.state.base.showBasemap !== false;
    const bmOp = showBm ? Math.max(0, Math.min(1, Number(this.state.base.basemapOpacity ?? 0.72))) : 0;
    const showLabels = showBm && Boolean(this.state.base.showMapLabels);
    const layers = this.map.getStyle()?.layers || [];
    for (const lyr of layers) {
      if (lyr.id.startsWith('fa-')) continue;
      if (lyr.type === 'symbol') {
        try { this.map.setLayoutProperty(lyr.id, 'visibility', (!inStack && showLabels) ? 'visible' : 'none'); } catch {}
        if (!inStack && showLabels) {
          try { this.map.setPaintProperty(lyr.id, 'text-opacity', Math.max(0.15, bmOp * 0.9)); } catch {}
        }
        continue;
      }
      try { this.map.setLayoutProperty(lyr.id, 'visibility', (inStack || showBm) ? 'visible' : 'none'); } catch {}
      if (!showBm && !inStack) continue;
      if (inStack) {
        if (lyr.type === 'background') this.map.setPaintProperty(lyr.id, 'background-color', '#f8f7f4');
        else if (lyr.type === 'fill') this.map.setPaintProperty(lyr.id, 'fill-opacity', Math.max(0.15, bmOp * 0.95));
        else if (lyr.type === 'line') this.map.setPaintProperty(lyr.id, 'line-opacity', Math.max(0.15, bmOp * 0.95));
        continue;
      }
      if (lyr.type === 'background') this.map.setPaintProperty(lyr.id, 'background-color', sync ? '#f2f2f0' : '#ffffff');
      else if (lyr.type === 'fill') this.map.setPaintProperty(lyr.id, 'fill-opacity', bmOp * 0.85);
      else if (lyr.type === 'line') this.map.setPaintProperty(lyr.id, 'line-opacity', bmOp * 0.92);
      else if (lyr.type === 'raster') this.map.setPaintProperty(lyr.id, 'raster-opacity', bmOp);
    }
  }

  toLngLat([xM, yM]) {
    const refLat = (this.state.features?.length && this.state.loadedCenter?.lat) ? this.state.loadedCenter.lat : this.state.lat;
    const refLon = (this.state.features?.length && this.state.loadedCenter?.lon) ? this.state.loadedCenter.lon : this.state.lon;
    const cosL = Math.cos((refLat * Math.PI) / 180);
    return [refLon + xM / (111320 * cosL), refLat + yM / 111320];
  }

  toLocalXY(lngLat) {
    const refLat = (this.state.features?.length && this.state.loadedCenter?.lat) ? this.state.loadedCenter.lat : this.state.lat;
    const refLon = (this.state.features?.length && this.state.loadedCenter?.lon) ? this.state.loadedCenter.lon : this.state.lon;
    const cosL = Math.cos((refLat * Math.PI) / 180);
    return [(lngLat.lng - refLon) * 111320 * cosL, (lngLat.lat - refLat) * 111320];
  }

  _getBoundaryXY() {
    const r = this.state.radiusM;
    if (this.state.shape === 'polygon' && this.state.sitePolygon?.length >= 3) return this.state.sitePolygon;
    if (this.state.shape === 'square') return [[-r, -r], [r, -r], [r, r], [-r, r]];
    const pts = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return pts;
  }

  _ensureCustomLayers() {
    const emptyFC = { type: 'FeatureCollection', features: [] };
    const srcs = ['fa-paper', 'fa-grid', 'fa-landuse', 'fa-water', 'fa-green', 'fa-roads', 'fa-walk', 'fa-trees', 'fa-trees-trunks', 'fa-shadows', 'fa-buildings', 'fa-pois', 'fa-plot', 'fa-section', 'fa-center-pt', 'fa-outer-mask'];
    for (const s of srcs) {
      if (!this.map.getSource(s)) this.map.addSource(s, { type: 'geojson', data: emptyFC });
    }

    const blankImg = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    const initCoords = [[105.84, 21.038], [105.86, 21.038], [105.86, 21.02], [105.84, 21.02]];
    if (!this.map.getSource('fa-sim-img')) this.map.addSource('fa-sim-img', { type: 'image', url: blankImg, coordinates: initCoords });
    if (!this.map.getSource('fa-sim-top-img')) this.map.addSource('fa-sim-top-img', { type: 'image', url: blankImg, coordinates: initCoords });

    const add = (spec) => { if (!this.map.getLayer(spec.id)) this.map.addLayer(spec); };
    const d = 1 / (78271.51696402048 * Math.cos((this.state.lat * Math.PI) / 180));
    const zoomScale = (propName, extra = 0) => [
      'interpolate', ['exponential', 2], ['zoom'],
      0, ['*', ['+', ['get', propName], extra], d],
      24, ['*', ['+', ['get', propName], extra], d * 16777216],
    ];

    // 1. Paper + Grid + Landuse Zones
    add({ id: 'fa-paper-fill', type: 'fill', source: 'fa-paper', paint: { 'fill-color': '#f5f5f4', 'fill-opacity': 0.04 } });
    add({ id: 'fa-grid-line', type: 'line', source: 'fa-grid', paint: { 'line-color': '#d4d4d8', 'line-width': 0.5, 'line-opacity': 0.5 } });
    add({ id: 'fa-landuse-fill', type: 'fill', source: 'fa-landuse', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.86 } });

    // 2. Base Environmental Raster Heatmap Layer (BELOW water, roads & building outlines so lakes/streets stay sharp!)
    add({ id: 'fa-sim-layer', type: 'raster', source: 'fa-sim-img', paint: { 'raster-opacity': 0.88, 'raster-fade-duration': 0 } });

    // 3. Base Water & Greenery (above heatmap with translucent tint so water & roads stay visible on all diagrams!)
    add({ id: 'fa-water-fill', type: 'fill', source: 'fa-water', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#d9e8f5', 'fill-opacity': 1 } });
    add({ id: 'fa-water-line', type: 'line', source: 'fa-water', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#d9e8f5', 'line-width': zoomScale('widthM', 0), 'line-opacity': 1 } });
    add({ id: 'fa-water-outline', type: 'line', source: 'fa-water', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'line-color': '#356977', 'line-width': 1.2, 'line-opacity': 0 } });
    add({ id: 'fa-green-fill', type: 'fill', source: 'fa-green', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 1 } });

    // 4. Hierarchical Roads + Walkways + Cycleways (sorted by widthM so major roads always sit cleanly over minor road ends)
    add({
      id: 'fa-roads-casing', type: 'line', source: 'fa-roads',
      layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['get', 'widthM'] },
      paint: { 'line-color': '#94a3b8', 'line-width': zoomScale('widthM', 2.2), 'line-opacity': 1 },
    });
    add({
      id: 'fa-roads-fill', type: 'line', source: 'fa-roads',
      layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['get', 'widthM'] },
      paint: { 'line-color': ['get', 'color'], 'line-width': zoomScale('widthM', 0), 'line-opacity': 1 },
    });
    add({
      id: 'fa-walk-line', type: 'line', source: 'fa-walk',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-width': zoomScale('widthM', 0), 'line-dasharray': [1.8, 1.1], 'line-opacity': 0.92 },
    });

    // 5. Trees (2D Circles + Lightweight 3D Trunk/Canopy Extrusions) & Solar Shadows
    add({ id: 'fa-trees-fill', type: 'fill', source: 'fa-trees', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.78 } });
    add({ id: 'fa-trees-outline', type: 'line', source: 'fa-trees', paint: { 'line-color': '#4e7741', 'line-width': 0.45, 'line-opacity': 0.75 } });
    add({
      id: 'fa-trees-3d-trunk', type: 'fill-extrusion', source: 'fa-trees-trunks',
      layout: { visibility: 'none' },
      paint: { 'fill-extrusion-color': '#6b5a4b', 'fill-extrusion-base': 0, 'fill-extrusion-height': ['*', ['get', 'height'], 0.38], 'fill-extrusion-opacity': 0.92 },
    });
    add({
      id: 'fa-trees-3d-crown', type: 'fill-extrusion', source: 'fa-trees',
      layout: { visibility: 'none' },
      paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-base': ['*', ['get', 'height'], 0.34], 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-opacity': 0.88, 'fill-extrusion-vertical-gradient': true },
    });
    add({ id: 'fa-shadows-fill', type: 'fill', source: 'fa-shadows', paint: { 'fill-color': '#2a2e35', 'fill-opacity': 0.28 } });

    // 6. Buildings (Fill + Crisp Hairline Outline + 3D Extrusion)
    add({ id: 'fa-buildings-2d', type: 'fill', source: 'fa-buildings', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['get', 'opacity'] } });
    add({ id: 'fa-buildings-outline', type: 'line', source: 'fa-buildings', layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'stroke'], 'line-width': ['get', 'strokeWidth'], 'line-opacity': ['get', 'strokeOpacity'] } });
    add({
      id: 'fa-buildings-3d', type: 'fill-extrusion', source: 'fa-buildings',
      layout: { visibility: 'none' },
      paint: {
        'fill-extrusion-color': ['get', 'color'],
        'fill-extrusion-height': ['get', 'height'],
        'fill-extrusion-base': 0,
        'fill-extrusion-opacity': 1,
        'fill-extrusion-vertical-gradient': true,
      },
    });

    // 7. Thematic Point POIs (Business, Facility, Transit, Heritage, Walkshed) & Top Vector Overlays
    add({
      id: 'fa-pois-dots', type: 'circle', source: 'fa-pois',
      paint: {
        'circle-color': ['get', 'color'],
        'circle-radius': ['get', 'radius'],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 1.2,
        'circle-opacity': 0.94,
      },
    });
    add({ id: 'fa-sim-top-layer', type: 'raster', source: 'fa-sim-top-img', paint: { 'raster-opacity': 0.95, 'raster-fade-duration': 0 } });

    // 8. Plot (Ghost Outline + Crisp Polygon + Crosshair + White/Red Corner Dots), Section Cut & Loaded Center Reticle
    add({ id: 'fa-plot-ghost', type: 'line', source: 'fa-plot', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'kind'], 'ghost']], paint: { 'line-color': '#e11d48', 'line-width': 1.8, 'line-dasharray': [4, 3], 'line-opacity': 0.85 } });
    add({ id: 'fa-plot-fill', type: 'fill', source: 'fa-plot', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#e11d48', 'fill-opacity': 0.38 } });
    add({ id: 'fa-plot-line', type: 'line', source: 'fa-plot', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'kind'], 'edge']], paint: { 'line-color': '#e11d48', 'line-width': 2.2 } });
    add({ id: 'fa-plot-cross', type: 'line', source: 'fa-plot', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'kind'], 'cross']], paint: { 'line-color': '#9f1239', 'line-width': 2.6 } });
    add({
      id: 'fa-plot-pts', type: 'circle', source: 'fa-plot', filter: ['all', ['==', ['geometry-type'], 'Point'], ['==', ['get', 'kind'], 'vertex']],
      paint: { 'circle-radius': 5.4, 'circle-color': '#ffffff', 'circle-stroke-color': '#e11d48', 'circle-stroke-width': 2.3 },
    });
    add({ id: 'fa-section-line', type: 'line', source: 'fa-section', paint: { 'line-color': '#e11d48', 'line-width': 2.4, 'line-dasharray': [4, 2.5] } });
    add({ id: 'fa-section-pts', type: 'circle', source: 'fa-section', filter: ['==', '$type', 'Point'], paint: { 'circle-color': '#e11d48', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2, 'circle-radius': 5.5 } });
    add({ id: 'fa-loaded-ref', type: 'line', source: 'fa-plot', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'kind'], 'loaded-ref']], paint: { 'line-color': '#dc2626', 'line-width': 2.0 } });
    add({ id: 'fa-outer-mask-fill', type: 'fill', source: 'fa-outer-mask', paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.28 } });
    add({ id: 'fa-site-ring', type: 'line', source: 'fa-paper', paint: { 'line-color': '#27272a', 'line-width': 1.4 } });
    add({
      id: 'fa-center-dot', type: 'circle', source: 'fa-center-pt',
      paint: { 'circle-color': '#1d4ed8', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2, 'circle-radius': 4.4 },
    });
  }

  // Distinct Web v2 Visual Profiles for ALL 31 Core Diagrams + ALL 20 Packs + All 96 Presentation Styles
  _resolveProfile(diag) {
    const activeStyleObj = this.state.activePack || this.state.activeStyle;
    const packCols = activeStyleObj?.colors || {};
    const hasStyle = Boolean(activeStyleObj && Object.keys(packCols).length);
    const cPaper = toCssHex(packCols.paper, '#f5f5f4');
    const cWater = toCssHex(packCols.water, '#d9e8f5');
    const cGreen = toCssHex(packCols.green, '#dce5d5');
    const cRoad = toCssHex(packCols.road, '#ffffff');
    const cRoadCasing = toCssHex(packCols.roadCasing, hasStyle ? toCssHex(packCols.ink, '#c3bdb3') : '#e4e5e9');
    const cBldg = toCssHex(packCols.building, '#dcdde0');
    const cInk = toCssHex(packCols.ink, '#b6b8be');
    const cShadow = toCssHex(packCols.shadow, '#2a2e35');
    const cSite = packCols.site ? toCssHex(packCols.site, '#27272a') : null;
    const cTree = packCols.tree ? toCssHex(packCols.tree, cGreen) : null;
    const cPal = Array.isArray(packCols.buildingPalette) && packCols.buildingPalette.length
      ? packCols.buildingPalette.map((x) => toCssHex(x, cBldg))
      : null;
    const cStrokeW = Number.isFinite(Number(packCols.strokeWidth)) ? Number(packCols.strokeWidth) : 0.72;
    const isDarkStyle = Boolean(activeStyleObj?.dark || (() => {
      const h = cPaper.replace('#', '');
      if (h.length < 6) return false;
      const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
      return (0.299 * r + 0.587 * g + 0.114 * b) < 110;
    })());

    const lmap = this.state.layerMap || {};
    const p = {
      paper: hasStyle ? cPaper : (this.state.base.paperColor && this.state.base.paperColor !== 'transparent' ? this.state.base.paperColor : '#f5f5f4'),
      paperOpacity: this.state.base.paperColor === 'transparent' ? 0 : 0.97,
      waterColor: hasStyle ? cWater : (lmap.water?.color || '#d9e8f5'), waterOpacity: 1, waterStrokeOpacity: 0, waterStrokeColor: hasStyle ? cInk : '#356977',
      greenColor: hasStyle ? cGreen : (lmap.green?.color || '#dce5d5'), greenOpacity: 1,
      showLanduse: false, landuseOpacity: 0.78,
      showWater: true, showGreen: true, showRoads: true, showWalk: true, showTrees: true,
      treeOpacity: 0.78,
      treeColor: hasStyle && cTree ? cTree : (diag === 'composite' && lmap.trees?.color && lmap.trees.color !== '#7da86e' ? lmap.trees.color : null),
      treeStroke: hasStyle && isDarkStyle ? cInk : '#4e7741',
      showBldgs: true,
      showShadows: this.state.showShadow,
      shadowColor: hasStyle ? cShadow : (this.state.shadowColor || '#2a2e35'),
      bldgColor: hasStyle ? cBldg : (lmap.buildings?.color || '#dcdde0'),
      bldgPalette: hasStyle ? cPal : null,
      bldgOpacity: 1,
      bldgStroke: hasStyle ? cInk : '#b6b8be', bldgStrokeW: hasStyle ? cStrokeW : 0.55, bldgStrokeOp: 1,
      roadColor: hasStyle ? cRoad : (lmap.roads?.color || '#ffffff'), roadCasing: hasStyle ? cRoadCasing : '#e4e5e9', roadOpacity: 1, roadMult: 1,
      walkOpacity: 0.9,
      gridColor: hasStyle && isDarkStyle ? cInk : (this.state.base?.gridColor || '#d4d4d8'),
      outerMaskColor: hasStyle && isDarkStyle ? cPaper : (this.state.base?.maskColor || '#ffffff'),
      outerMaskOpacity: hasStyle && isDarkStyle ? 0.78 : 0.28,
      siteColor: hasStyle ? (cSite || cInk) : null,
      centerDotColor: hasStyle && cSite ? cSite : '#1d4ed8',
      isDarkStyle,
      poiFilter: null,
    };

    if (diag === 'composite') {
      // Base CAD obeys active presentation style if selected
    } else if (diag === 'urban') {
      // Cấu Trúc Đô Thị: editorial palette
      p.paper = cPaper; p.waterColor = cWater; p.greenColor = cGreen;
      p.roadColor = cRoad; p.roadCasing = hasStyle ? cRoadCasing : '#c3bdb3';
      p.bldgColor = cBldg; p.bldgPalette = cPal; p.bldgStroke = hasStyle ? cInk : '#34332f'; p.bldgStrokeW = hasStyle ? cStrokeW : 0.65;
    } else if (diag === 'solid') {
      // Đặc · Dấu Chân Công Trình
      if (!hasStyle) {
        p.paper = '#faf9f5';
        p.bldgColor = '#292b2b'; p.bldgOpacity = 1; p.bldgStroke = '#18181b'; p.bldgStrokeW = 0.6;
        p.waterColor = '#a8bdc1'; p.waterOpacity = 0.48; p.waterStrokeOpacity = 0.42;
        p.greenColor = '#a4b09c'; p.greenOpacity = 0.36;
        p.roadColor = '#d2d3cf'; p.roadCasing = '#bebfbb'; p.roadOpacity = 0.52;
      } else {
        p.waterOpacity = 0.48; p.waterStrokeOpacity = 0.40; p.greenOpacity = 0.38; p.roadOpacity = 0.58;
      }
      p.showTrees = false; p.showWalk = false; p.showShadows = true;
    } else if (diag === 'figure') {
      // Đặc – Rỗng (Figure-Ground) Core: pure Nolli black footprints on clean white + whisper-faint streets & water
      p.paper = '#ffffff'; p.paperOpacity = 0.96;
      p.bldgColor = '#111827'; p.bldgPalette = null; p.bldgOpacity = 1; p.bldgStroke = '#09090b'; p.bldgStrokeW = 0.45;
      p.waterColor = '#cbd5e1'; p.waterOpacity = 0.44; p.waterStrokeColor = '#64748b'; p.waterStrokeOpacity = 0.52;
      p.greenOpacity = 0.16; p.greenColor = '#e4e4e7';
      p.roadColor = '#f4f4f5'; p.roadCasing = '#94a3b8'; p.roadOpacity = 0.48;
      p.showTrees = false; p.showWalk = false; p.showShadows = false;
      p.outerMaskColor = '#ffffff'; p.siteColor = null; p.centerDotColor = '#1d4ed8';
    } else if (diag === 'void') {
      // Rỗng · Đảo Nền Đen: Inverted dark void #18252C + warm cream buildings + faint warm gold/slate context
      p.paper = '#18252c'; p.paperOpacity = 0.96;
      p.bldgColor = '#c9c3b4'; p.bldgPalette = null; p.bldgOpacity = 0.96; p.bldgStroke = '#e1ded4'; p.bldgStrokeW = 0.45; p.bldgStrokeOp = 0.65;
      p.waterColor = '#284c61'; p.waterOpacity = 0.78; p.waterStrokeColor = '#5d8ba3'; p.waterStrokeOpacity = 0.45;
      p.greenColor = '#3c6659'; p.greenOpacity = 0.55;
      p.roadColor = '#2d3f48'; p.roadCasing = '#a48a62'; p.roadOpacity = 0.46;
      p.showTrees = false; p.showWalk = false; p.showShadows = false;
      p.outerMaskColor = '#ffffff'; p.siteColor = null; p.centerDotColor = '#1d4ed8';
    } else if (diag === 'footprint') {
      if (!hasStyle) {
        p.paper = '#fafaf9'; p.bldgColor = '#475569'; p.bldgStroke = '#0f172a'; p.bldgStrokeW = 0.75;
      }
      p.waterOpacity = 0.48; p.waterStrokeOpacity = 0.38; p.greenOpacity = 0.32; p.roadOpacity = 0.48; p.showTrees = false;
    } else if (diag === 'city-block') {
      p.paper = hasStyle ? cPaper : '#ebe7df'; p.bldgColor = hasStyle ? cBldg : '#d6d1c6'; p.bldgOpacity = 0.25; p.bldgStrokeOp = 0.35;
      p.waterOpacity = 0.52; p.waterStrokeOpacity = 0.38; p.roadOpacity = 0.72;
      p.roadColor = hasStyle ? cRoad : '#ffffff'; p.roadCasing = hasStyle ? cRoadCasing : '#94a3b8'; p.roadMult = 1.18; p.showTrees = false; p.showShadows = false;
    } else if (diag === 'landuse' || diag === 'parcels') {
      p.paper = diag === 'landuse' ? '#efe5d0' : '#faf8f5';
      p.showLanduse = true; p.landuseOpacity = diag === 'landuse' ? 0.85 : 0.45;
      p.waterColor = '#89a4a4'; p.waterOpacity = 0.82;
      p.greenColor = '#929c77'; p.greenOpacity = 0.75;
      p.roadColor = '#f4ead8'; p.roadCasing = '#d2c2a8'; p.roadOpacity = 0.58;
      p.bldgColor = '#b9a487'; p.bldgPalette = null; p.bldgOpacity = 0.22; p.bldgStroke = '#786852'; p.bldgStrokeW = 0.45; p.bldgStrokeOp = 0.55;
      p.showTrees = false; p.showShadows = false; p.outerMaskColor = '#ffffff';
    } else if (diag === 'use' || diag === 'height' || diag === 'floors' || diag === 'floor-area' || diag === 'age') {
      p.paper = hasStyle ? cPaper : '#f8f7f3';
      p.waterColor = hasStyle ? cWater : '#c8dce3'; p.waterOpacity = 0.55;
      p.greenColor = hasStyle ? cGreen : '#d8e0cf'; p.greenOpacity = 0.42;
      p.roadColor = hasStyle ? cRoad : '#ffffff'; p.roadCasing = hasStyle ? cRoadCasing : '#d4d0c6'; p.roadOpacity = 0.55;
      p.bldgStroke = hasStyle ? cInk : '#949088'; p.bldgStrokeW = 0.48; p.bldgStrokeOp = 0.75;
      p.showTrees = false; p.showShadows = false; p.bldgPalette = null;
    } else if (diag === 'green' || diag === 'planting' || diag === 'landscape') {
      p.paper = hasStyle ? cPaper : (diag === 'planting' ? '#f5f5ea' : '#f4f6f0');
      p.greenColor = hasStyle ? cGreen : (diag === 'landscape' ? '#5e7e5e' : '#69834c'); p.greenOpacity = 1;
      p.waterColor = hasStyle ? cWater : '#d3e1df'; p.waterOpacity = 0.48; p.waterStrokeOpacity = 0.38;
      p.roadColor = hasStyle ? cRoad : '#eceee0'; p.roadCasing = hasStyle ? cRoadCasing : '#b8bd9d'; p.roadOpacity = 0.50;
      p.bldgColor = hasStyle ? cBldg : '#dfdfcc'; p.bldgOpacity = 0.22; p.bldgStroke = hasStyle ? cInk : '#a6ab94'; p.bldgStrokeW = 0.4; p.bldgStrokeOp = 0.42;
      p.showTrees = true; p.treeOpacity = 0.92; p.showShadows = false;
    } else if (diag === 'waterside' || diag === 'port') {
      p.paper = hasStyle ? cPaper : '#fbfbf4';
      p.waterColor = hasStyle ? cWater : (diag === 'port' ? '#4d7d96' : '#356977'); p.waterOpacity = 1;
      p.waterStrokeOpacity = 0.9; p.waterStrokeColor = '#1e424d';
      p.greenColor = hasStyle ? cGreen : '#a5b29b'; p.greenOpacity = 0.32;
      p.roadColor = hasStyle ? cRoad : '#eaeeea'; p.roadCasing = hasStyle ? cRoadCasing : '#a6b3ac'; p.roadOpacity = diag === 'port' ? 0.65 : 0.48;
      p.bldgColor = hasStyle ? cBldg : '#e0e1d8'; p.bldgOpacity = 0.22; p.bldgStroke = hasStyle ? cInk : '#9ba8a3'; p.bldgStrokeW = 0.4; p.bldgStrokeOp = 0.45;
      p.showTrees = false; p.showShadows = false;
      if (diag === 'port') p.poiFilter = 'transit';
    } else if (diag === 'blue-green') {
      p.paper = hasStyle ? cPaper : '#fcfaf2';
      p.waterColor = hasStyle ? cWater : '#6fa3a0'; p.waterOpacity = 0.95; p.waterStrokeOpacity = 0.55; p.waterStrokeColor = '#3f6e6c';
      p.greenColor = hasStyle ? cGreen : '#75996b'; p.greenOpacity = 0.95;
      p.roadColor = hasStyle ? cRoad : '#ebe5d7'; p.roadCasing = hasStyle ? cRoadCasing : '#c5bca8'; p.roadOpacity = 0.48;
      p.bldgColor = hasStyle ? cBldg : '#e4e0d4'; p.bldgOpacity = 0.20; p.bldgStroke = hasStyle ? cInk : '#b2ac9c'; p.bldgStrokeW = 0.4; p.bldgStrokeOp = 0.40;
      p.showTrees = true; p.treeOpacity = 0.85; p.showShadows = false;
    } else if (diag === 'roads' || diag === 'streets' || diag === 'active' || diag === 'transit') {
      p.paper = hasStyle ? cPaper : '#fafaf8';
      p.waterColor = hasStyle ? cWater : '#c6d6da'; p.waterOpacity = 0.45;
      p.greenColor = hasStyle ? cGreen : '#d2dac9'; p.greenOpacity = 0.35;
      p.roadCasing = hasStyle ? cRoadCasing : '#cbd5e1'; p.roadColor = hasStyle ? cRoad : (diag === 'streets' ? '#587987' : diag === 'active' ? '#c38540' : diag === 'transit' ? '#bd7057' : '#334155');
      p.roadMult = 1.15; p.roadOpacity = 0.95;
      p.bldgColor = hasStyle ? cBldg : '#e2e2de'; p.bldgOpacity = 0.24; p.bldgStroke = hasStyle ? cInk : '#94a3b8'; p.bldgStrokeW = 0.4; p.bldgStrokeOp = 0.45;
      p.showTrees = false; p.showShadows = false;
      if (diag === 'transit' || diag === 'active') p.poiFilter = 'transit';
    } else if (diag === 'infrastructure') {
      // Dark technical blueprint network
      p.paper = '#102b40';
      p.waterColor = '#1b5574'; p.waterOpacity = 0.85;
      p.greenColor = '#214d56'; p.greenOpacity = 0.65;
      p.roadColor = '#75c4cf'; p.roadCasing = '#387e8a'; p.roadOpacity = 0.9; p.roadMult = 1.05;
      p.bldgColor = '#154767'; p.bldgPalette = null; p.bldgOpacity = 0.62; p.bldgStroke = '#4a8ea6'; p.bldgStrokeW = 0.45; p.bldgStrokeOp = 0.55;
      p.showTrees = false; p.showShadows = false; p.poiFilter = 'transit'; p.outerMaskColor = '#ffffff';
    } else if (diag === 'business' || diag === 'local-life') {
      p.paper = hasStyle ? cPaper : '#f8f2e6';
      p.waterColor = hasStyle ? cWater : '#b4c9cd'; p.waterOpacity = 0.65;
      p.greenColor = hasStyle ? cGreen : '#c4cdb9'; p.greenOpacity = 0.55;
      p.roadColor = hasStyle ? cRoad : '#fbf7ef'; p.roadCasing = hasStyle ? cRoadCasing : '#d0b89b'; p.roadOpacity = 0.62;
      p.bldgColor = hasStyle ? cBldg : '#dfd4c6'; p.bldgOpacity = 0.34; p.bldgStroke = hasStyle ? cInk : '#a68d75'; p.bldgStrokeW = 0.42; p.bldgStrokeOp = 0.52;
      p.showTrees = false; p.showShadows = false; p.poiFilter = 'business';
    } else if (diag === 'facility' || diag === 'civic-services') {
      p.paper = hasStyle ? cPaper : '#faf6ed';
      p.waterColor = hasStyle ? cWater : '#b8cdd2'; p.waterOpacity = 0.65;
      p.greenColor = hasStyle ? cGreen : '#c8d2bc'; p.greenOpacity = 0.55;
      p.roadColor = hasStyle ? cRoad : '#fcfaf4'; p.roadCasing = hasStyle ? cRoadCasing : '#c6bba7'; p.roadOpacity = 0.62;
      p.bldgColor = hasStyle ? cBldg : '#dcd7cd'; p.bldgOpacity = 0.32; p.bldgStroke = hasStyle ? cInk : '#948f84'; p.bldgStrokeW = 0.42; p.bldgStrokeOp = 0.52;
      p.showTrees = false; p.showShadows = false; p.poiFilter = 'facility';
    } else if (diag === 'heritage') {
      // ONLY genuine verified heritage landmarks glow #a95d4c; context buildings/roads remain muted & faint!
      p.paper = '#f8f5ec';
      p.waterColor = '#bfd3d6'; p.waterOpacity = 0.65;
      p.greenColor = '#c6cfb9'; p.greenOpacity = 0.58;
      p.roadColor = '#f5eee2'; p.roadCasing = '#d6c9b8'; p.roadOpacity = 0.55;
      p.bldgColor = '#dfd8cd'; p.bldgPalette = null; p.bldgOpacity = 0.32; p.bldgStroke = '#b8ae9e'; p.bldgStrokeW = 0.42; p.bldgStrokeOp = 0.48;
      p.showTrees = true; p.treeOpacity = 0.55; p.showShadows = false; p.poiFilter = 'heritage'; p.outerMaskColor = '#ffffff';
    } else if (diag === 'shadow-2d') {
      p.paper = hasStyle ? cPaper : '#ffffff'; p.showShadows = true; p.showTrees = false;
      p.bldgOpacity = 0.85; p.roadOpacity = 0.65;
    } else if (diag === 'flow-2d') {
      p.paper = '#eef4f7'; p.waterColor = '#bfd6e3'; p.waterOpacity = 0.72; p.greenColor = '#dce5d5'; p.greenOpacity = 0.45;
      p.roadColor = 'rgba(255,255,255,0.42)'; p.roadCasing = 'rgba(148,163,184,0.38)'; p.roadOpacity = 0.46;
      p.bldgColor = '#ffffff'; p.bldgPalette = null; p.bldgOpacity = 0.96; p.bldgStroke = '#475569'; p.bldgStrokeW = 0.65; p.bldgStrokeOp = 0.86;
      p.showTrees = false; p.showShadows = true; p.outerMaskColor = '#ffffff'; p.siteColor = null; p.centerDotColor = '#1d4ed8';
    } else if (diag === 'wind') {
      p.paper = '#f4f3ef'; p.waterColor = '#cfe0ea'; p.waterOpacity = 0.85; p.greenColor = '#dce3d2'; p.greenOpacity = 0.78;
      p.roadColor = '#ffffff'; p.roadCasing = '#d8d4cb'; p.roadOpacity = 0.52;
      p.bldgColor = '#e6e3db'; p.bldgPalette = null; p.bldgOpacity = 0.52; p.bldgStroke = '#b5afa4'; p.bldgStrokeW = 0.5; p.bldgStrokeOp = 0.65;
      p.showTrees = false; p.showShadows = false; p.outerMaskColor = '#ffffff'; p.siteColor = null;
    } else if (diag === 'sunpath-2d') {
      p.paper = '#fbfaf6'; p.waterColor = '#dce8ee'; p.waterOpacity = 0.55; p.greenColor = '#e6ece0'; p.greenOpacity = 0.45;
      p.roadColor = '#ffffff'; p.roadCasing = '#e2dfd7'; p.roadOpacity = 0.42;
      p.bldgColor = '#eae7df'; p.bldgPalette = null; p.bldgOpacity = 0.42; p.bldgStroke = '#c9c4b8'; p.bldgStrokeW = 0.4; p.bldgStrokeOp = 0.48;
      p.showTrees = false; p.showShadows = true; p.outerMaskColor = '#ffffff';
    } else if (diag === 'view-2d') {
      p.showShadows = false; p.showTrees = true; p.bldgOpacity = 0.85;
    } else if (diag === 'walkshed-2d') {
      p.showShadows = false; p.showTrees = false; p.bldgOpacity = 0.36; p.poiFilter = 'walkshed';
    } else if (diag === 'street-hw') {
      p.showShadows = false; p.showTrees = false; p.bldgColor = '#e5e2dc'; p.bldgOpacity = 0.52; p.roadMult = 1.25;
    } else if (diag === 'facade-orient') {
      p.showShadows = false; p.showTrees = false; p.bldgOpacity = 0.94; p.roadColor = '#ffffff';
    } else if (diag === 'intersections') {
      p.showShadows = false; p.showTrees = false; p.bldgOpacity = 0.32; p.roadColor = '#475569'; p.roadMult = 1.05;
    } else if (diag === 'transit-catchment') {
      p.showShadows = false; p.showTrees = false; p.bldgOpacity = 0.35; p.poiFilter = 'transit';
    } else if (diag === 'runoff-2d') {
      p.showShadows = false; p.showTrees = false; p.bldgOpacity = 0.32; p.waterOpacity = 0.92;
    } else if (diag === 'green-corridor') {
      p.showShadows = false; p.showTrees = true; p.greenColor = '#65a35a'; p.greenOpacity = 0.92; p.bldgColor = '#e6e4de'; p.bldgOpacity = 0.35; p.waterColor = '#9cc9cf'; p.waterOpacity = 0.85;
    } else if (RAMP_CONFIGS[diag]) {
      // Heatmap BELOW translucent water, crisp muted streets & faint building outlines — opaque paper under heatmap hides basemap text!
      p.paper = '#f6f6f4'; p.paperOpacity = this.state.base.paperColor === 'transparent' ? 0 : 0.95;
      p.waterColor = '#b9d7e8'; p.waterOpacity = 0.36;
      p.waterStrokeColor = '#3f6982'; p.waterStrokeOpacity = 0.62;
      p.greenColor = '#d2e2cc'; p.greenOpacity = 0.22;
      p.showTrees = false; p.showShadows = false;
      p.bldgColor = '#ffffff'; p.bldgPalette = null; p.bldgOpacity = diag === 'skyview-2d' ? 0.82 : 0.24;
      p.bldgStroke = '#7c828d'; p.bldgStrokeW = 0.48; p.bldgStrokeOp = 0.72;
      p.roadColor = '#ffffff'; p.roadCasing = '#94a3b8'; p.roadOpacity = 0.76;
      p.outerMaskColor = '#ffffff'; p.siteColor = null; p.centerDotColor = '#1d4ed8';
    }
    // Ensure roads, alleys, and water remain crisp and clearly recognizable across all diagrams
    p.showRoads = true;
    p.showWater = true;
    p.showWalk = true;
    p.roadOpacity = Math.max(0.92, Number(p.roadOpacity ?? 0.96));
    p.waterOpacity = Math.max(0.72, Number(p.waterOpacity ?? 0.78));
    p.waterStrokeOpacity = Math.max(0.45, Number(p.waterStrokeOpacity ?? 0.45));
    if (!p.waterStrokeColor) p.waterStrokeColor = p.isDarkStyle ? '#7dd3fc' : '#4a7c96';
    if (String(activeStyleObj?.id || '').startsWith('pts-')) {
      p.showShadows = true;
    }
    if (!hasStyle && (!p.roadCasing || ['#e4e5e9', '#d8d4cb', '#b6bec9', '#d4d0c6', '#bebfbb', '#94a3b8'].includes(String(p.roadCasing).toLowerCase()))) {
      p.roadCasing = p.isDarkStyle ? '#475569' : '#64748b';
    }
    return p;
  }

  // Ultra-fast Sutherland-Hodgman clip against viewing half-plane ((x-ox)*nx + (y-oy)*ny >= 0)
  _clipFeaturesForSectionHalf(features) {
    if (this.state.activeStudioTab !== 'section') return features;
    const { nx, ny } = getSectionAxes(this.state);
    const off = Number(this.state.sectionOffset || 0);
    const ox = nx * off, oy = ny * off;
    const side = (pt) => (pt[0] - ox) * nx + (pt[1] - oy) * ny;
    const interp = (a, b, sa, sb) => {
      const t = sa / (sa - sb);
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    };
    const clipPolyRing = (ring) => {
      const out = [];
      for (let i = 0; i < ring.length; i++) {
        const cur = ring[i], prev = ring[(i + ring.length - 1) % ring.length];
        const sc = side(cur), sp = side(prev);
        if (sc >= 0) {
          if (sp < 0) out.push(interp(prev, cur, sp, sc));
          out.push(cur);
        } else if (sp >= 0) {
          out.push(interp(prev, cur, sp, sc));
        }
      }
      return out;
    };

    const outFeats = [];
    for (const f of features) {
      if (f.geometry === 'Point') {
        if (side(f.center) >= 0) outFeats.push(f);
      } else if (f.geometry === 'LineString') {
        const r = f.rings?.[0] || [];
        let cur = [];
        for (let i = 0; i < r.length - 1; i++) {
          const a = r[i], b = r[i + 1], sa = side(a), sb = side(b);
          if (sa >= 0 && sb >= 0) {
            if (!cur.length) cur.push(a);
            cur.push(b);
          } else if (sa >= 0 || sb >= 0) {
            const m = interp(a, b, sa, sb);
            if (sa >= 0) { if (!cur.length) cur.push(a); cur.push(m); outFeats.push({ ...f, rings: [cur] }); cur = []; }
            else cur = [m, b];
          }
        }
        if (cur.length >= 2) outFeats.push({ ...f, rings: [cur] });
      } else if (f.rings?.[0]?.length >= 3) {
        const cr = clipPolyRing(f.rings[0]);
        if (cr.length >= 3) outFeats.push({ ...f, rings: [cr] });
      }
    }
    return outFeats;
  }

  _updateVectorSources() {
    const diag = this.state.activeDiagram || 'composite';
    const prof = this._resolveProfile(diag);
    const bXY = this._getBoundaryXY();
    const bLngLat = closeRing(bXY.map((p) => this.toLngLat(p)));

    this.map.getSource('fa-paper').setData({
      type: 'FeatureCollection',
      features: [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [bLngLat] } }],
    });

    const worldRing = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
    this.map.getSource('fa-outer-mask').setData(
      this.state.base.showMask
        ? { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [worldRing, bLngLat] } }] }
        : { type: 'FeatureCollection', features: [] }
    );

    this.map.getSource('fa-center-pt').setData(
      this.state.base.showCenter
        ? { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [this.state.lon, this.state.lat] } }] }
        : { type: 'FeatureCollection', features: [] }
    );

    const gridMode = this.state.settings?.cadGrid || 'solid';
    const gridFeats = [];
    if (this.state.base.showGrid && gridMode !== 'off') {
      const r = this.state.radiusM;
      const step = r / 6;
      if (gridMode === 'cross') {
        const tick = step * 0.14;
        for (let i = -5; i <= 5; i++) {
          for (let j = -5; j <= 5; j++) {
            const gx = i * step, gy = j * step;
            gridFeats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [this.toLngLat([gx - tick, gy]), this.toLngLat([gx + tick, gy])] } });
            gridFeats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [this.toLngLat([gx, gy - tick]), this.toLngLat([gx, gy + tick])] } });
          }
        }
      } else {
        for (let i = -5; i <= 5; i++) {
          const g = i * step;
          gridFeats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [this.toLngLat([g, -r]), this.toLngLat([g, r])] } });
          gridFeats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [this.toLngLat([-r, g]), this.toLngLat([r, g])] } });
        }
      }
    }
    this.map.getSource('fa-grid').setData({ type: 'FeatureCollection', features: gridFeats });

    const landusePal = {
      residential: '#e3cfa8', commercial: '#e8b499', retail: '#edd082',
      school: '#a9c3de', college: '#a9c3de', kindergarten: '#b8d1eb',
      hospital: '#e8b4b8', religious: '#c49a76', construction: '#d4cfc7', pedestrian: '#e5e0d4',
    };

    const landuseFeats = [], waterFeats = [], greenFeats = [], roadFeats = [], walkFeats = [], treeFeats = [], treeTrunkFeats = [], bldgFeats = [], poiFeats = [];
    const lmap = this.state.layerMap;
    const isHeat = Boolean(RAMP_CONFIGS[diag]);
    const activeFeats = this._clipFeaturesForSectionHalf(filterBuildingsOutsidePlot(this.state.features, this.state.plot));

    for (const f of activeFeats) {
      if (f.layer === 'landuse' && prof.showLanduse && f.rings?.length) {
        const cs = f.rings.map((r) => closeRing(r.map((p) => this.toLngLat(p)))).filter((r) => r.length >= 4);
        const luKey = String(f.tags?.landuse || '').toLowerCase();
        if (cs.length) landuseFeats.push({ type: 'Feature', properties: { color: landusePal[luKey] || '#ddd2b9' }, geometry: { type: 'Polygon', coordinates: cs } });
      } else if (f.layer === 'water' && prof.showWater && lmap.water?.visible !== false) {
        if (f.geometry === 'Polygon') {
          const cs = f.rings.map((r) => closeRing(r.map((p) => this.toLngLat(p)))).filter((r) => r.length >= 4);
          if (cs.length) waterFeats.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: cs } });
        } else if (f.geometry === 'LineString' && f.rings?.[0]?.length >= 2) {
          const coords = f.rings[0].map((p) => this.toLngLat(p));
          if (coords.length >= 2) {
            waterFeats.push({ type: 'Feature', properties: { widthM: Math.max(4, f.roadWidthM || 8) }, geometry: { type: 'LineString', coordinates: coords } });
          }
        }
      } else if (f.layer === 'green' && prof.showGreen && lmap.green?.visible !== false) {
        const cs = f.rings.map((r) => closeRing(r.map((p) => this.toLngLat(p)))).filter((r) => r.length >= 4);
        const luG = String(f.tags?.landuse || f.tags?.leisure || f.tags?.natural || '').toLowerCase();
        const gCol = diag === 'landscape'
          ? (luG === 'park' || luG === 'garden' ? '#5e8855' : luG === 'grass' || luG === 'flowerbed' ? '#9cb97c' : '#708c70')
          : prof.greenColor;
        if (cs.length) greenFeats.push({ type: 'Feature', properties: { color: gCol }, geometry: { type: 'Polygon', coordinates: cs } });
      } else if ((f.layer === 'roads' || f.layer === 'roads-primary') && prof.showRoads && lmap.roads?.visible !== false) {
        const coords = (f.rings[0] || []).map((p) => this.toLngLat(p));
        if (coords.length >= 2) {
          let col = prof.roadColor;
          if (diag === 'walkshed-2d') {
            const dist = Math.hypot(f.center[0], f.center[1]);
            col = dist <= 400 ? '#10b981' : dist <= 800 ? '#f59e0b' : dist <= 1200 ? '#ef4444' : '#94a3b8';
          } else if (diag === 'roads') {
            const hw = String(f.tags?.highway || '').toLowerCase();
            if (f.layer === 'roads-primary') col = '#dc2626';
            else if (hw === 'tertiary' || (f.roadWidthM || 0) >= 8) col = '#d97706';
            else col = '#475569';
          } else if (diag === 'street-hw') {
            const rw = Math.max(3, f.roadWidthM || 6);
            let sumH = 0, cntH = 0;
            const fx = f.center?.[0] || 0, fy = f.center?.[1] || 0;
            for (const bf of activeFeats) {
              if (bf.layer !== 'buildings' && bf.layer !== 'amenity-bldg' && bf.layer !== 'heritage') continue;
              if (Math.hypot((bf.center?.[0] || 0) - fx, (bf.center?.[1] || 0) - fy) < 42) {
                sumH += bf.height || 9;
                cntH++;
              }
            }
            const avgH = cntH ? sumH / cntH : 8;
            const hwRatio = avgH / rw;
            col = hwRatio < 0.5 ? '#0ea5e9' : hwRatio < 1.2 ? '#10b981' : hwRatio < 2.0 ? '#f59e0b' : '#dc2626';
          } else if (diag === 'fire-access') {
            const rw = f.roadWidthM || (f.layer === 'roads-primary' ? 12 : 5);
            col = rw >= 6 ? '#10b981' : rw >= 4 ? '#f59e0b' : '#dc2626';
          } else if (diag === 'streets') {
            col = f.layer === 'roads-primary' ? '#2c424b' : (f.roadWidthM >= 8 ? '#587987' : '#9fb6bf');
          } else if (diag === 'transit' && f.layer === 'roads-primary') {
            col = '#b84b2c';
          } else if (diag === 'active' || diag === 'city-block') {
            col = '#ffffff';
          }
          roadFeats.push({ type: 'Feature', properties: { color: col, widthM: (f.roadWidthM || 6) * prof.roadMult }, geometry: { type: 'LineString', coordinates: coords } });
        }
      } else if ((f.layer === 'walk' || f.layer === 'cycle') && prof.showWalk && lmap[f.layer]?.visible !== false) {
        const coords = (f.rings[0] || []).map((p) => this.toLngLat(p));
        if (coords.length >= 2) {
          const wCol = diag === 'active' ? (f.layer === 'cycle' ? '#16a34a' : '#d97706') : (f.layer === 'cycle' ? '#689f68' : '#8b95a5');
          walkFeats.push({ type: 'Feature', properties: { color: wCol, widthM: diag === 'active' ? 2.8 : 2.1 }, geometry: { type: 'LineString', coordinates: coords } });
        }
      } else if (f.layer === 'trees' && prof.showTrees && lmap.trees?.visible !== false) {
        const cr = f.canopyR || 2.8;
        const [cx, cy] = f.center;
        const treeH = Math.max(4.6, Math.min(18, f.height || cr * 2.5));
        const poly = [];
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          poly.push(this.toLngLat([cx + Math.cos(a) * cr, cy + Math.sin(a) * cr]));
        }
        treeFeats.push({ type: 'Feature', properties: { color: prof.treeColor || f.treeColor || '#7da86e', height: treeH }, geometry: { type: 'Polygon', coordinates: [closeRing(poly)] } });
        const tr = Math.max(0.32, Math.min(0.65, cr * 0.14));
        const tPoly = [];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          tPoly.push(this.toLngLat([cx + Math.cos(a) * tr, cy + Math.sin(a) * tr]));
        }
        treeTrunkFeats.push({ type: 'Feature', properties: { height: treeH }, geometry: { type: 'Polygon', coordinates: [closeRing(tPoly)] } });
      } else if ((f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') && prof.showBldgs && lmap.buildings?.visible !== false) {
        const cs = f.rings.map((r) => closeRing(r.map((p) => this.toLngLat(p)))).filter((r) => r.length >= 4);
        if (!cs.length) continue;

        let col = prof.bldgPalette
          ? prof.bldgPalette[Math.abs(Math.round((f.center?.[0] || 0) * 3 + (f.center?.[1] || 0) * 5 + bldgFeats.length * 7)) % prof.bldgPalette.length]
          : (prof.bldgColor || lmap.buildings?.color || '#dcdde0');
        let bOp = prof.bldgOpacity;
        let bStroke = prof.bldgStroke;
        let bStrokeW = prof.bldgStrokeW;
        let bStrokeOp = prof.bldgStrokeOp;

        if (diag === 'height') {
          col = colorForHeightWeb(f.height, f.hasExplicitHeight);
          bOp = f.hasExplicitHeight ? 0.96 : 0.35;
        } else if (diag === 'floors') {
          col = colorForFloorsWeb(f.floors, f.height, f.hasExplicitHeight);
          bOp = f.hasExplicitHeight ? 0.96 : 0.35;
        } else if (diag === 'floor-area') {
          col = f.area < 120 ? '#fef3c7' : f.area < 350 ? '#fbbf24' : f.area < 900 ? '#f59e0b' : '#b45309';
          bOp = 0.94;
        } else if (diag === 'use') {
          col = PALETTES_USE[f.use] || PALETTES_USE.residential;
          bOp = 0.96;
        } else if (diag === 'facade-orient') {
          const ring = f.rings?.[0] || [];
          let bestLen = 0, nx = 0, ny = 1;
          for (let i = 0; i < ring.length; i++) {
            const a = ring[i], b = ring[(i + 1) % ring.length];
            const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
            if (len > bestLen) { bestLen = len; nx = -dy / len; ny = dx / len; }
          }
          const deg = ((Math.atan2(nx, ny) * 180) / Math.PI + 360) % 360;
          col = (deg >= 45 && deg < 155) ? '#10b981' : (deg >= 155 && deg < 215) ? '#facc15' : (deg >= 215 && deg < 315) ? '#ef4444' : '#60a5fa';
          bOp = 0.94;
        } else if (diag === 'age') {
          const yr = f.year > 0 ? f.year : 2012;
          col = yr < 1954 ? '#78350f' : yr < 1986 ? '#d97706' : yr < 2005 ? '#38bdf8' : '#0284c7';
          bOp = 0.95;
        } else if (diag === 'heritage') {
          if (f.layer === 'heritage') {
            col = '#a95d4c'; bOp = 0.98; bStroke = '#684337'; bStrokeW = 1.3; bStrokeOp = 1;
          } else {
            col = '#dfd8cd'; bOp = 0.26; bStroke = '#b8ae9e'; bStrokeW = 0.4; bStrokeOp = 0.42;
          }
        } else if ((diag === 'facility' || diag === 'civic-services') && (f.layer === 'amenity-bldg' || (f.use === 'public' && f.layer !== 'heritage'))) {
          col = '#2563eb'; bOp = 0.94; bStroke = '#1e3a8a'; bStrokeW = 0.9; bStrokeOp = 0.9;
        } else if ((diag === 'business' || diag === 'local-life') && (f.use === 'commercial' || f.use === 'mixed')) {
          col = '#d97757'; bOp = 0.90; bStroke = '#9a3412'; bStrokeW = 0.8; bStrokeOp = 0.85;
        } else if (diag === 'public-private') {
          if (f.layer === 'amenity-bldg' || f.use === 'public') { col = '#2563eb'; bOp = 0.94; }
          else if (f.use === 'commercial' || f.use === 'retail') { col = '#10b981'; bOp = 0.92; }
          else if (f.use === 'mixed' || f.use === 'office') { col = '#f59e0b'; bOp = 0.9; }
          else { col = '#94a3b8'; bOp = 0.68; }
        } else if (diag === 'solar-rooftop') {
          const area = f.area || 90;
          if (area >= 300) { col = '#ea580c'; bOp = 0.95; }
          else if (area >= 120) { col = '#eab308'; bOp = 0.92; }
          else { col = '#cbd5e1'; bOp = 0.58; }
        } else if (diag === 'street-rhythm') {
          const nearPri = activeFeats.some((rf) => rf.layer === 'roads-primary' && rf.center && Math.hypot(rf.center[0] - (f.center?.[0] || 0), rf.center[1] - (f.center?.[1] || 0)) < 55);
          if (f.layer === 'amenity-bldg' || (f.height || 0) >= 24) { col = '#e11d48'; bOp = 0.96; }
          else if (nearPri) { col = '#3b82f6'; bOp = 0.9; }
          else { col = '#94a3b8'; bOp = 0.55; }
        } else if ((diag === 'composite' || diag === 'urban') && !prof.bldgPalette) {
          if (f.layer === 'heritage') col = '#b19168';
        } else if (isHeat) {
          col = '#ffffff';
        }

        bldgFeats.push({
          type: 'Feature',
          properties: { height: f.renderHeight || f.height || 10.5, color: col, opacity: bOp, stroke: bStroke, strokeWidth: bStrokeW, strokeOpacity: bStrokeOp },
          geometry: { type: 'Polygon', coordinates: cs },
        });

        if (prof.poiFilter === 'walkshed') {
          const dist = Math.hypot(f.center[0], f.center[1]);
          const wCol = dist <= 400 ? '#10b981' : dist <= 800 ? '#f59e0b' : dist <= 1200 ? '#ef4444' : '#94a3b8';
          poiFeats.push({ type: 'Feature', properties: { color: wCol, radius: 2.8 }, geometry: { type: 'Point', coordinates: this.toLngLat(f.center) } });
        }
      }

      if (f.geometry === 'Point' && prof.poiFilter) {
        if (prof.poiFilter === 'heritage' && f.layer === 'heritage') {
          poiFeats.push({ type: 'Feature', properties: { color: '#a95d4c', radius: 6.0 }, geometry: { type: 'Point', coordinates: this.toLngLat(f.center) } });
        } else if (prof.poiFilter === 'business' && f.layer === 'business') {
          const am = String(f.tags?.amenity || '').toLowerCase();
          const bCol = am === 'cafe' || am === 'bar' ? '#b45309' : am === 'hotel' ? '#7c3aed' : am === 'restaurant' ? '#ea580c' : '#d97706';
          poiFeats.push({ type: 'Feature', properties: { color: bCol, radius: 4.0 }, geometry: { type: 'Point', coordinates: this.toLngLat(f.center) } });
        } else if (prof.poiFilter === 'facility' && (f.layer === 'facility' || f.layer === 'transit')) {
          poiFeats.push({ type: 'Feature', properties: { color: f.layer === 'transit' ? '#0ea5e9' : '#2563eb', radius: 4.8 }, geometry: { type: 'Point', coordinates: this.toLngLat(f.center) } });
        } else if (prof.poiFilter === 'transit' && f.layer === 'transit') {
          poiFeats.push({ type: 'Feature', properties: { color: '#7c3aed', radius: 5.5 }, geometry: { type: 'Point', coordinates: this.toLngLat(f.center) } });
        }
      }
    }

    this.map.getSource('fa-landuse').setData({ type: 'FeatureCollection', features: landuseFeats });
    this.map.getSource('fa-water').setData({ type: 'FeatureCollection', features: waterFeats });
    this.map.getSource('fa-green').setData({ type: 'FeatureCollection', features: greenFeats });
    roadFeats.sort((a, b) => (a.properties.widthM || 0) - (b.properties.widthM || 0));
    this.map.getSource('fa-roads').setData({ type: 'FeatureCollection', features: roadFeats });
    this.map.getSource('fa-walk').setData({ type: 'FeatureCollection', features: walkFeats });
    this.map.getSource('fa-trees').setData({ type: 'FeatureCollection', features: treeFeats });
    this.map.getSource('fa-trees-trunks')?.setData({ type: 'FeatureCollection', features: treeTrunkFeats });
    this.map.getSource('fa-buildings').setData({ type: 'FeatureCollection', features: bldgFeats });
    this.map.getSource('fa-pois').setData({ type: 'FeatureCollection', features: poiFeats });

    this.map.setPaintProperty('fa-paper-fill', 'fill-color', prof.paper);
    this.map.setPaintProperty('fa-paper-fill', 'fill-opacity', this.state.features?.length ? (prof.paperOpacity ?? 0.97) : (this.state.shape === 'polygon' && this.state.sitePolygon?.length >= 3 ? 0.16 : 0.04));
    this.map.setPaintProperty('fa-grid-line', 'line-color', prof.gridColor);
    this.map.setPaintProperty('fa-grid-line', 'line-opacity', prof.isDarkStyle ? 0.32 : 0.5);
    this.map.setPaintProperty('fa-landuse-fill', 'fill-opacity', prof.showLanduse ? prof.landuseOpacity : 0);
    this.map.setPaintProperty('fa-water-fill', 'fill-color', prof.waterColor);
    this.map.setPaintProperty('fa-water-fill', 'fill-opacity', prof.waterOpacity);
    this.map.setPaintProperty('fa-water-line', 'line-color', prof.waterColor);
    this.map.setPaintProperty('fa-water-line', 'line-opacity', prof.waterOpacity);
    this.map.setPaintProperty('fa-water-outline', 'line-color', prof.waterStrokeColor);
    this.map.setPaintProperty('fa-water-outline', 'line-opacity', prof.waterStrokeOpacity);
    this.map.setPaintProperty('fa-green-fill', 'fill-opacity', prof.greenOpacity);
    this.map.setPaintProperty('fa-trees-fill', 'fill-opacity', prof.showTrees ? prof.treeOpacity : 0);
    this.map.setPaintProperty('fa-trees-outline', 'line-color', prof.treeStroke);
    this.map.setPaintProperty('fa-trees-outline', 'line-opacity', prof.showTrees ? Math.min(0.75, prof.treeOpacity) : 0);
    this.map.setPaintProperty('fa-trees-3d-crown', 'fill-extrusion-opacity', prof.showTrees ? 0.88 : 0);
    this.map.setPaintProperty('fa-trees-3d-trunk', 'fill-extrusion-opacity', prof.showTrees ? 0.92 : 0);
    this.map.setPaintProperty('fa-roads-casing', 'line-color', prof.roadCasing);
    this.map.setPaintProperty('fa-roads-casing', 'line-opacity', prof.roadOpacity);
    this.map.setPaintProperty('fa-roads-fill', 'line-opacity', prof.roadOpacity);
    this.map.setPaintProperty('fa-walk-line', 'line-opacity', prof.showWalk ? prof.walkOpacity : 0);
    this.map.setPaintProperty('fa-buildings-outline', 'line-opacity', prof.showBldgs ? 1 : 0);
    this.map.setPaintProperty('fa-shadows-fill', 'fill-color', prof.shadowColor);
    this.map.setPaintProperty('fa-shadows-fill', 'fill-opacity', diag === 'shadow-2d' ? 0.45 : (prof.showShadows ? 0.28 : 0));
    this.map.setPaintProperty('fa-outer-mask-fill', 'fill-color', prof.outerMaskColor);
    this.map.setPaintProperty('fa-outer-mask-fill', 'fill-opacity', prof.outerMaskOpacity);
    this.map.setPaintProperty('fa-site-ring', 'line-opacity', this.state.base.showBoundary === false ? 0 : 1);
    this.map.setPaintProperty('fa-site-ring', 'line-color', prof.siteColor || (diag === 'void' || diag === 'infrastructure' ? '#e1ded4' : (this.state.base.boundaryColor || '#27272a')));

    this.map.setPaintProperty('fa-center-dot', 'circle-color', prof.centerDotColor);
    this.map.setPaintProperty('fa-center-dot', 'circle-opacity', diag === 'wind' ? 0 : 1);
    this.map.setPaintProperty('fa-center-dot', 'circle-stroke-opacity', diag === 'wind' ? 0 : 1);

    this._updateVectorSourcesPlotOnly();
    this.updateSectionOverlay();
  }

  updateSectionOverlay() {
    const src = this.map?.getSource('fa-section');
    if (!src) return;
    const show = this.state.showSectionLine !== false && this.state.activeStudioTab === 'section';
    if (!show) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }
    const r = this.state.radiusM;
    const { ux, uy, nx, ny } = getSectionAxes(this.state);
    const off = Math.max(-r * 0.9, Math.min(r * 0.9, Number(this.state.sectionOffset || 0)));
    const span = Math.sqrt(Math.max(100, r * r - off * off)) * 0.98;
    const pA = [nx * off - ux * span, ny * off - uy * span];
    const pB = [nx * off + ux * span, ny * off + uy * span];
    src.setData({
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', geometry: { type: 'LineString', coordinates: [this.toLngLat(pA), this.toLngLat(pB)] } },
        { type: 'Feature', geometry: { type: 'Point', coordinates: this.toLngLat(pA) } },
        { type: 'Feature', geometry: { type: 'Point', coordinates: this.toLngLat(pB) } },
      ],
    });
  }

  setSectionViewPreset(preset) {
    if (!this.map) return;
    if (preset === 'iso') {
      if (this.state.viewMode !== '3d') this.setViewDimension('3d');
      this.map.easeTo({ pitch: 54.7, bearing: 35, zoom: 15.8, duration: 480 });
    } else if (preset === 'top') {
      this.map.easeTo({ pitch: 0, zoom: 15.8, duration: 420 });
    } else if (preset === 'north') {
      this.map.easeTo({ bearing: 0, duration: 380 });
      this.callbacks.onBearingChanged?.(0);
    }
  }

  _clipCanvasToBoundary(ctx, sizePx, r) {
    const scale = sizePx / (r * 2);
    const toPx = (x, y) => [sizePx * 0.5 + x * scale, sizePx * 0.5 - y * scale];
    const pts = this._getBoundaryXY();
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const [px, py] = toPx(x, y);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.clip();
    return toPx;
  }

  _getGroundTexturePattern(ctx, preset, scalePct = 100, isDark = false) {
    if (!preset || preset === 'none') return null;
    if (preset.startsWith('pat:')) {
      const item = (this.state.base?.builtinTextures || []).find((x) => x.id === preset);
      if (!item) return null;
      if (!this._loadedTextureImgs) this._loadedTextureImgs = {};
      let img = this._loadedTextureImgs[preset];
      if (!img) {
        img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => { this.renderDiagram(false); };
        img.src = item.url;
        this._loadedTextureImgs[preset] = img;
        return null;
      }
      if (!img.complete || img.naturalWidth <= 0) return null;
      const pat = ctx.createPattern(img, 'repeat');
      if (pat && pat.setTransform) {
        const s = Math.max(0.08, Math.min(4, (scalePct / 100) * (110 / Math.max(64, img.naturalWidth))));
        pat.setTransform(new DOMMatrix().scale(s, s));
      }
      return pat;
    }
    if (preset.startsWith('custom:')) {
      const idx = Number(preset.slice(7));
      const item = this.state.base?.customTextures?.[idx];
      if (item?.img && item.img.complete && item.img.naturalWidth > 0) {
        const pat = ctx.createPattern(item.img, 'repeat');
        if (pat && pat.setTransform) {
          const s = Math.max(0.15, Math.min(5, (scalePct / 100) * (180 / Math.max(64, item.img.naturalWidth))));
          pat.setTransform(new DOMMatrix().scale(s, s));
        }
        return pat;
      }
      return null;
    }
    return null;
  }

  _drawPtsAtmosphereGradient(ctx, r, styleObj, isDark = false) {
    const cols = styleObj?.colors;
    if (!cols) return;
    ctx.save();
    const toPx = this._clipCanvasToBoundary(ctx, 960, r);

    const cWater = toCssHex(cols.water, '#BBE2E5');
    const cGreen = toCssHex(cols.green, '#BBD4A2');
    const cAccent = Array.isArray(cols.buildingPalette) && cols.buildingPalette.length
      ? toCssHex(cols.buildingPalette[0], cols.building || '#E88B6E')
      : toCssHex(cols.site || cols.building, '#E88B6E');

    // 1. Soft Multi-Stop Photoshop Airbrush Diagonal Wash across ground plane
    const diagGrad = ctx.createLinearGradient(0, 0, 960, 960);
    diagGrad.addColorStop(0, cGreen);
    diagGrad.addColorStop(0.5, cAccent);
    diagGrad.addColorStop(1, cWater);
    ctx.globalAlpha = isDark ? 0.16 : 0.14;
    ctx.fillStyle = diagGrad;
    ctx.fillRect(0, 0, 960, 960);

    // 2. Soft Radial Center Highlight (airbrush glow in core site)
    const radGrad = ctx.createRadialGradient(480, 480, 30, 480, 480, 460);
    radGrad.addColorStop(0, isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.34)');
    radGrad.addColorStop(0.65, 'rgba(255,255,255,0)');
    radGrad.addColorStop(1, isDark ? 'rgba(0,0,0,0.22)' : 'rgba(15,23,42,0.06)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = radGrad;
    ctx.fillRect(0, 0, 960, 960);

    // 3. Soft Shoreline & Green Park Feather Glow (Photoshop outer-glow / watercolor bleed)
    const feats = this.state.features || [];
    if (feats.length) {
      ctx.save();
      ctx.shadowColor = cWater;
      ctx.shadowBlur = 22;
      ctx.strokeStyle = cWater;
      ctx.lineWidth = 6;
      ctx.globalAlpha = isDark ? 0.35 : 0.42;
      for (const f of feats) {
        if (f.layer !== 'water' || f.geometry !== 'Polygon' || !f.rings?.[0]) continue;
        ctx.beginPath();
        f.rings[0].forEach(([x, y], i) => {
          const [px, py] = toPx(x, y);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.shadowColor = cGreen;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = cGreen;
      ctx.lineWidth = 5;
      ctx.globalAlpha = isDark ? 0.25 : 0.32;
      for (const f of feats) {
        if (f.layer !== 'green' || !f.rings?.[0]) continue;
        ctx.beginPath();
        f.rings[0].forEach(([x, y], i) => {
          const [px, py] = toPx(x, y);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  _drawArchitecturalGroundTextures(ctx, r, diag, isDark = false) {
    const preset = this.state.base?.texturePreset || 'none';
    const scalePct = Number(this.state.base?.textureScale ?? 100);
    const opPct = Number(this.state.base?.textureOpacity ?? 28);
    if (!preset || preset === 'none' || opPct <= 0) return;

    ctx.save();
    this._clipCanvasToBoundary(ctx, 960, r);
    const pat = this._getGroundTexturePattern(ctx, preset, scalePct, isDark);
    if (pat) {
      if (preset.startsWith('pat:') || preset.startsWith('custom:')) {
        ctx.globalCompositeOperation = isDark ? 'screen' : 'multiply';
      }
      ctx.globalAlpha = Math.max(0.02, Math.min(0.9, opPct / 100));
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, 960, 960);
    }
    ctx.restore();
  }

  _updateSimOverlay(analysis) {
    const diag = this.state.activeDiagram || 'composite';
    const r = this.state.radiusM;
    const coords = [
      this.toLngLat([-r, r]),
      this.toLngLat([r, r]),
      this.toLngLat([r, -r]),
      this.toLngLat([-r, -r]),
    ];

    // 1. Base Heatmap Canvas (1920x1920 HiDPI BELOW roads & building outlines)
    const c = this.simCanvas;
    c.width = 1920; c.height = 1920;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 1920, 1920);
    ctx.save();
    ctx.scale(2, 2);

    const hasBaseHeat = Boolean(analysis.grid && (RAMP_CONFIGS[diag] || diag === 'flow-2d'));
    if (hasBaseHeat) {
      ctx.save();
      this._clipCanvasToBoundary(ctx, 960, r);
      const stops = diag === 'flow-2d'
        ? ['#eef4f7', '#d7e4ec', '#afc7d6', '#7fa1b7', '#4e7791']
        : RAMP_CONFIGS[diag].stops;
      const { N, values, min, max, colorMin, colorMax } = analysis.grid;
      const cMin = Number.isFinite(colorMin) ? colorMin : min;
      const cMax = Number.isFinite(colorMax) ? colorMax : max;
      const off = document.createElement('canvas');
      off.width = N; off.height = N;
      const octx = off.getContext('2d');
      const img = octx.createImageData(N, N);
      const baseAlpha = diag === 'flow-2d' ? 0.88 : (this.state.sim.heatmapStyle === 'pixel' ? 0.78 : 0.86);
      const isFlood = diag === 'flood';
      for (let i = 0; i < values.length; i++) {
        const v = values[i];
        if (!Number.isFinite(v)) continue;
        const t = Math.max(0, Math.min(1, (v - cMin) / Math.max(1e-5, cMax - cMin)));
        const m = interpolateRampColor(stops, t, 1).match(/\d+/g);
        const pxAlpha = isFlood ? Math.min(0.86, 0.34 + Math.min(1, v / 1.15) * 0.52) : baseAlpha;
        const k = i * 4;
        img.data[k] = Number(m[0]); img.data[k + 1] = Number(m[1]); img.data[k + 2] = Number(m[2]); img.data[k + 3] = Math.round(pxAlpha * 255);
      }
      octx.putImageData(img, 0, 0);
      if (this.state.sim.heatmapStyle !== 'pixel' || diag === 'flow-2d') {
        ctx.filter = diag === 'flow-2d' ? 'blur(16px)' : isFlood ? 'blur(18px)' : (['population', 'landsat', 'sentinel', 'slope-2d', 'terrain'].includes(diag) ? 'blur(16px)' : 'blur(14px)');
      }
      ctx.drawImage(off, 0, 0, 960, 960);
      ctx.restore();

      // Razor-sharp topographic & environmental isoline contour lines strictly clipped inside boundary
      if ((diag === 'terrain' || diag === 'thermal-2d' || diag === 'radiation-2d' || diag === 'noise-2d' || diag === 'uhi-albedo') && analysis.grid) {
        const contours = buildContourLines(analysis.grid, r);
        const toPx = (xm, ym) => [480 + (xm / r) * 480, 480 - (ym / r) * 480];
        ctx.save();
        this._clipCanvasToBoundary(ctx, 960, r);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const isTerr = diag === 'terrain';
        if (contours.minor.length) {
          ctx.beginPath();
          for (const [p1, p2] of contours.minor) {
            const [x1, y1] = toPx(p1[0], p1[1]);
            const [x2, y2] = toPx(p2[0], p2[1]);
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
          }
          ctx.strokeStyle = isTerr ? 'rgba(92, 61, 30, 0.36)' : 'rgba(15, 23, 42, 0.16)';
          ctx.lineWidth = isTerr ? 0.85 : 0.7;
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
          ctx.strokeStyle = isTerr ? 'rgba(72, 44, 18, 0.72)' : 'rgba(15, 23, 42, 0.34)';
          ctx.lineWidth = isTerr ? 1.55 : 1.15;
          ctx.stroke();
        }
        if (isTerr && contours.labels.length) {
          ctx.font = '600 10px "Be Vietnam Pro", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          for (const lb of contours.labels) {
            const [lx, ly] = toPx(lb.x, lb.y);
            ctx.strokeStyle = 'rgba(255, 252, 245, 0.92)';
            ctx.lineWidth = 3.2;
            ctx.strokeText(lb.text, lx, ly);
            ctx.fillStyle = '#4a2c11';
            ctx.fillText(lb.text, lx, ly);
          }
        }
        ctx.restore();
      }
    }
    // Apply Soft Photoshop Gradient Wash (when Presentation Style / PTS Style is active) + optional Ground Texture
    const activeStyleObj = this.state.activePack || this.state.activeStyle;
    const cPaper = toCssHex(activeStyleObj?.colors?.paper, '#f5f5f4');
    const isDarkTex = diag === 'void' || Boolean(activeStyleObj?.dark) || cPaper.startsWith('#1') || cPaper.startsWith('#0');
    const hasAtmosphere = Boolean(!hasBaseHeat && activeStyleObj?.colors && diag !== 'figure' && diag !== 'void');
    if (hasAtmosphere) this._drawPtsAtmosphereGradient(ctx, r, activeStyleObj, isDarkTex);

    const texPreset = this.state.base?.texturePreset || 'none';
    const hasTex = texPreset !== 'none' && Number(this.state.base?.textureOpacity ?? 28) > 0;
    if (hasTex) this._drawArchitecturalGroundTextures(ctx, r, diag, isDarkTex);
    ctx.restore();

    this.map.getSource('fa-sim-img')?.updateImage({ url: c.toDataURL('image/png'), coordinates: coords });
    this.map.setLayoutProperty('fa-sim-layer', 'visibility', (hasBaseHeat || hasTex || hasAtmosphere) ? 'visible' : 'none');

    // 2. Top Vector Overlays (1920x1920 HiDPI for razor-sharp text & lines even when zoomed in)
    const tc = this.topSimCanvas;
    tc.width = 1920; tc.height = 1920;
    const tctx = tc.getContext('2d');
    tctx.clearRect(0, 0, 1920, 1920);
    tctx.save();
    tctx.scale(2, 2);

    const hasTopSim = Boolean(
      (diag === 'view-2d' && analysis.isovist) ||
      (diag === 'flow-2d' && analysis.windField) ||
      diag === 'wind' ||
      diag === 'sunpath-2d' ||
      diag === 'walkshed-2d' ||
      diag === 'intersections' ||
      diag === 'transit-catchment' ||
      diag === 'runoff-2d' ||
      diag === 'green-corridor' ||
      diag === 'ponding' ||
      diag === 'riparian' ||
      diag === 'network-iso' ||
      diag === 'swot-site' ||
      diag === 'site-edge' ||
      diag === 'space-syntax' ||
      diag === 'barrier-free' ||
      diag === 'view-corridor' ||
      diag === 'pedestrian-conflict' ||
      diag === 'rain-garden' ||
      diag === 'parking-service' ||
      diag === 'social-nodes'
    );

    if (hasTopSim) {
      tctx.save();
      const toPx = this._clipCanvasToBoundary(tctx, 960, r);
      const scale = 960 / (r * 2);

      if (diag === 'view-2d' && analysis.isovist) {
        const [ox, oy] = toPx(analysis.isovist.origin[0], analysis.isovist.origin[1]);
        const ringStep = r > 700 ? 250 : 150;
        [ringStep, ringStep * 2, ringStep * 3].forEach((dm) => {
          if (dm > r * 0.98) return;
          tctx.beginPath(); tctx.arc(ox, oy, dm * scale, 0, Math.PI * 2);
          tctx.strokeStyle = 'rgba(5, 150, 105, 0.45)'; tctx.lineWidth = 1.1; tctx.setLineDash([5, 4]); tctx.stroke(); tctx.setLineDash([]);
          tctx.fillStyle = '#047857'; tctx.font = '700 10px sans-serif';
          tctx.fillText(`${dm} m`, ox + 4, oy - dm * scale - 3);
        });
        tctx.beginPath();
        analysis.isovist.polygon.forEach(([x, y], i) => {
          const [px, py] = toPx(x, y);
          if (i === 0) tctx.moveTo(px, py); else tctx.lineTo(px, py);
        });
        tctx.closePath();
        tctx.fillStyle = 'rgba(110, 231, 183, 0.36)';
        tctx.fill();
        tctx.strokeStyle = '#059669';
        tctx.lineWidth = 2.0;
        tctx.stroke();
        tctx.strokeStyle = 'rgba(16, 185, 129, 0.16)'; tctx.lineWidth = 0.6;
        for (let i = 0; i < analysis.isovist.polygon.length; i += 10) {
          const [px, py] = toPx(analysis.isovist.polygon[i][0], analysis.isovist.polygon[i][1]);
          tctx.beginPath(); tctx.moveTo(ox, oy); tctx.lineTo(px, py); tctx.stroke();
        }
      } else if (diag === 'flow-2d' && analysis.windField) {
        this._drawWindFlowCanvas(tctx, analysis, r, this._windPulsePhase || 0);
      } else if (diag === 'wind' && analysis.wind) {
        // msndiagram-grade Wind & Climate Overlay: Stepped Slate-Teal Wind Rose + Curved Terracotta Macro Flow Arrows
        const [cx, cy] = [480, 480];
        const maxR = 396;
        const coreR = 46;
        const bins = analysis.wind.bins;
        const maxPct = Math.max(...bins.map((b) => b.pct), 14.0);

        // Soft warm cream veil behind rose & arrows
        tctx.beginPath(); tctx.arc(cx, cy, maxR + 2, 0, Math.PI * 2);
        tctx.fillStyle = 'rgba(244, 243, 239, 0.28)'; tctx.fill();

        // Subtle 8 cardinal/intercardinal radial spokes
        for (let d = 0; d < 360; d += 45) {
          const rad = (d * Math.PI) / 180 - Math.PI / 2;
          tctx.beginPath();
          tctx.moveTo(cx + Math.cos(rad) * coreR, cy + Math.sin(rad) * coreR);
          tctx.lineTo(cx + Math.cos(rad) * maxR, cy + Math.sin(rad) * maxR);
          tctx.strokeStyle = d % 90 === 0 ? 'rgba(71, 85, 105, 0.30)' : 'rgba(100, 116, 139, 0.16)';
          tctx.lineWidth = d % 90 === 0 ? 1.0 : 0.7;
          tctx.stroke();
        }

        // Inner dashed 10% ring + mid dashed ring + crisp outer perimeter ring
        [0.42, 0.72, 1.0].forEach((k, ri) => {
          const rad = coreR + (maxR - coreR) * k;
          tctx.beginPath(); tctx.arc(cx, cy, rad, 0, Math.PI * 2);
          tctx.strokeStyle = ri === 2 ? 'rgba(38, 43, 48, 0.65)' : 'rgba(71, 85, 105, 0.38)';
          tctx.lineWidth = ri === 2 ? 1.35 : 1.0;
          if (ri < 2) tctx.setLineDash([4, 4]);
          tctx.stroke();
          tctx.setLineDash([]);
        });

        // 16 stepped slate-teal wedges (dark core #2a4a5a -> pale outer #b8cdd8) matching msndiagram.com 11/22
        const bandColors = ['#2a4a5a', '#43697c', '#62889b', '#87a8b9', '#b8cdd8'];
        const bandWeights = [0.24, 0.28, 0.24, 0.16, 0.08];
        bins.forEach((b, i) => {
          const a0 = ((i * 22.5 - 8.2) * Math.PI) / 180 - Math.PI / 2;
          const a1 = ((i * 22.5 + 8.2) * Math.PI) / 180 - Math.PI / 2;
          const totLen = coreR + (b.pct / maxPct) * (maxR - coreR - 14);
          let rAcc = coreR;
          bandColors.forEach((col, bi) => {
            const seg = (totLen - coreR) * bandWeights[bi];
            const rInner = rAcc;
            const rOuter = rAcc + seg;
            rAcc = rOuter;
            if (rOuter - rInner < 0.8) return;
            tctx.beginPath();
            tctx.arc(cx, cy, rOuter, a0, a1);
            tctx.arc(cx, cy, rInner, a1, a0, true);
            tctx.closePath();
            tctx.fillStyle = col; tctx.globalAlpha = 0.88; tctx.fill();
            tctx.strokeStyle = '#f4f3ef'; tctx.lineWidth = 1.0; tctx.stroke();
          });
        });
        tctx.globalAlpha = 1;

        // Inner dashed 10% label
        tctx.fillStyle = '#475569'; tctx.font = '700 11px sans-serif'; tctx.textAlign = 'center';
        tctx.fillText('10%', cx, cy - (coreR + (maxR - coreR) * 0.42) + 14);

        // Real Building-Aware Single-Color Terracotta Macro Wind Ribbons (#c24e2a) — NO white outline
        const arrowAlpha = Math.max(0.15, Math.min(1, Number(this.state.sim?.arrowOpacity ?? 0.68)));
        const mFlows = analysis.windField?.macroFlows || [];
        mFlows.forEach((ln) => {
          const pts = ln.pts.map(([wx, wy]) => toPx(wx, wy)).filter(([px, py]) => Math.hypot(px - cx, py - cy) <= maxR - 6);
          if (pts.length < 8) return;

          const drawWavePath = () => {
            tctx.beginPath();
            tctx.moveTo(pts[0][0], pts[0][1]);
            for (let i = 1; i < pts.length - 1; i++) {
              const mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
              const my = (pts[i][1] + pts[i + 1][1]) * 0.5;
              tctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
            }
            tctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
          };

          tctx.save();
          tctx.lineCap = 'round';
          tctx.lineJoin = 'round';
          tctx.globalAlpha = arrowAlpha;
          drawWavePath();
          tctx.strokeStyle = '#c24e2a';
          tctx.lineWidth = Math.max(1.2, (ln.weight || 2.0) * 0.86);
          tctx.stroke();

          // Sleek single-color chevron / filled triangular arrowhead (zero white border)
          const drawArrowHead = (idxA, idxB, sz, filled = false) => {
            const pPrev = pts[Math.max(0, idxA)], pEnd = pts[idxB];
            const tx = pEnd[0] - pPrev[0], ty = pEnd[1] - pPrev[1];
            const tLen = Math.hypot(tx, ty) || 1;
            const ux = tx / tLen, uy = ty / tLen;
            const ax = -uy, ay = ux;
            tctx.beginPath();
            if (filled) {
              tctx.moveTo(pEnd[0] + ux * 1.5, pEnd[1] + uy * 1.5);
              tctx.lineTo(pEnd[0] - ux * sz + ax * (sz * 0.44), pEnd[1] - uy * sz + ay * (sz * 0.44));
              tctx.lineTo(pEnd[0] - ux * (sz * 0.72), pEnd[1] - uy * (sz * 0.72));
              tctx.lineTo(pEnd[0] - ux * sz - ax * (sz * 0.44), pEnd[1] - uy * sz - ay * (sz * 0.44));
              tctx.closePath();
              tctx.fillStyle = '#c24e2a';
              tctx.fill();
            } else {
              tctx.moveTo(pEnd[0] - ux * sz + ax * (sz * 0.45), pEnd[1] - uy * sz + ay * (sz * 0.45));
              tctx.lineTo(pEnd[0] + ux * 1.2, pEnd[1] + uy * 1.2);
              tctx.lineTo(pEnd[0] - ux * sz - ax * (sz * 0.45), pEnd[1] - uy * sz - ay * (sz * 0.45));
              tctx.strokeStyle = '#c24e2a';
              tctx.lineWidth = Math.max(1.2, (ln.weight || 2.0) * 0.86);
              tctx.stroke();
            }
          };
          if (pts.length >= 26) drawArrowHead(Math.floor(pts.length * 0.48) - 2, Math.floor(pts.length * 0.48), 7.8, false);
          drawArrowHead(pts.length - 3, pts.length - 1, 10.5, true);
          tctx.restore();
        });

        // 8-point Vietnamese compass labels (B, ĐB, Đ, ĐN, N, TN, T, TB) cleanly placed inside/around ring
        const viCompass = ['B', 'ĐB', 'Đ', 'ĐN', 'N', 'TN', 'T', 'TB'];
        tctx.textAlign = 'center';
        viCompass.forEach((lbl, idx) => {
          const ang = (idx * 45 * Math.PI) / 180 - Math.PI / 2;
          const isCard = idx % 2 === 0;
          tctx.font = isCard ? 'bold 14px "Be Vietnam Pro", sans-serif' : '700 12px "Be Vietnam Pro", sans-serif';
          tctx.fillStyle = '#1e293b';
          tctx.strokeStyle = 'rgba(244, 243, 239, 0.92)';
          tctx.lineWidth = 3.5;
          const lx = cx + Math.cos(ang) * (maxR - 22);
          const ly = cy + Math.sin(ang) * (maxR - 22) + 4;
          tctx.strokeText(lbl, lx, ly);
          tctx.fillText(lbl, lx, ly);
        });

        // Central Site Focus Core Badge
        tctx.beginPath(); tctx.arc(cx, cy, coreR, 0, Math.PI * 2);
        tctx.fillStyle = 'rgba(255, 255, 255, 0.96)'; tctx.fill();
        tctx.strokeStyle = '#334155'; tctx.lineWidth = 1.5; tctx.stroke();
        tctx.fillStyle = '#64748b'; tctx.font = '600 10.5px sans-serif';
        tctx.fillText('LẶNG', cx, cy - 5);
        tctx.fillStyle = '#0f172a'; tctx.font = 'bold 14px sans-serif';
        tctx.fillText(`${(analysis.wind.calmPct ?? 11.7).toFixed(1).replace('.', ',')}%`, cx, cy + 13);
      } else if (diag === 'sunpath-2d') {
        // Exact Web v2 Stereographic Sunpath: 10°–80° rings, 15° spokes, shaded Miền nắng năm band, Analemma Figure-8 loops (07–17), active ray + opposite shadow ray
        const [cx, cy] = [480, 480];
        const rr = 406;
        const projPt = (sp) => {
          const rad = ((90 - sp.alt) / 90) * rr;
          const a = (sp.az * Math.PI) / 180;
          return [cx + Math.sin(a) * rad, cy - Math.cos(a) * rad];
        };

        // Soft paper dome veil for crisp diagram contrast
        tctx.beginPath(); tctx.arc(cx, cy, rr, 0, Math.PI * 2);
        tctx.fillStyle = 'rgba(255, 255, 255, 0.25)'; tctx.fill();

        // 360° Protractor Perimeter Ticks (every 5° / 15° / 30°)
        for (let d = 0; d < 360; d += 5) {
          const a = (d * Math.PI) / 180 - Math.PI / 2;
          const tLen = d % 30 === 0 ? 11 : d % 15 === 0 ? 7 : 4;
          tctx.beginPath();
          tctx.moveTo(cx + Math.cos(a) * (rr - tLen), cy + Math.sin(a) * (rr - tLen));
          tctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
          tctx.strokeStyle = d % 30 === 0 ? '#1e293b' : 'rgba(71, 85, 105, 0.45)';
          tctx.lineWidth = d % 30 === 0 ? 1.4 : 0.8;
          tctx.stroke();
        }
        // 24 radial 15° azimuth spokes
        for (let d = 0; d < 360; d += 15) {
          const a = (d * Math.PI) / 180 - Math.PI / 2;
          tctx.beginPath(); tctx.moveTo(cx, cy); tctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
          tctx.strokeStyle = d % 90 === 0 ? 'rgba(51, 65, 85, 0.34)' : 'rgba(100, 116, 139, 0.14)';
          tctx.lineWidth = d % 90 === 0 ? 1.1 : 0.65;
          tctx.stroke();
        }

        // 8 concentric altitude rings (10°..80°) + horizon ring (0°)
        for (let alt = 0; alt <= 80; alt += 10) {
          const rAlt = ((90 - alt) / 90) * rr;
          tctx.beginPath(); tctx.arc(cx, cy, rAlt, 0, Math.PI * 2);
          tctx.strokeStyle = alt === 0 ? 'rgba(30, 41, 59, 0.78)' : 'rgba(100, 116, 139, 0.30)';
          tctx.lineWidth = alt === 0 ? 1.5 : 0.9;
          if (alt % 20 === 10) tctx.setLineDash([4, 4]);
          tctx.stroke(); tctx.setLineDash([]);
          if (alt >= 10) {
            tctx.fillStyle = '#64748b'; tctx.font = '600 10px sans-serif'; tctx.textAlign = 'center';
            tctx.fillText(`${alt}°`, cx + 14, cy - rAlt + 10);
          }
        }

        // Shaded Annual Solar Envelope ("Miền nắng năm") between Summer Solstice (06/21) & Winter Solstice (12/21)
        const sumPts = [], winPts = [];
        for (let h = 5.2; h <= 18.8; h += 0.15) {
          const spS = computeSolarPosition('2026-06-21', h, this.state.lat, this.state.lon);
          if (spS.alt > 0) sumPts.push(projPt(spS));
          const spW = computeSolarPosition('2026-12-21', h, this.state.lat, this.state.lon);
          if (spW.alt > 0) winPts.push(projPt(spW));
        }
        if (sumPts.length > 2 && winPts.length > 2) {
          tctx.beginPath();
          sumPts.forEach(([x, y], i) => (i === 0 ? tctx.moveTo(x, y) : tctx.lineTo(x, y)));
          for (let i = winPts.length - 1; i >= 0; i--) tctx.lineTo(winPts[i][0], winPts[i][1]);
          tctx.closePath();
          tctx.fillStyle = 'rgba(245, 194, 95, 0.14)';
          tctx.fill();
        }

        // Subtle Figure-8 Analemma Loops & crisp white-halo hour markers (07h..17h)
        const analemmaDates = [];
        for (let m = 1; m <= 12; m++) {
          for (const d of [1, 15]) analemmaDates.push(`2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
        }
        for (let hr = 7; hr <= 17; hr++) {
          tctx.beginPath();
          let started = false;
          for (const dt of analemmaDates) {
            const sp = computeSolarPosition(dt, hr, this.state.lat, this.state.lon);
            if (sp.alt <= 0) continue;
            const [ax, ay] = projPt(sp);
            if (!started) { tctx.moveTo(ax, ay); started = true; } else tctx.lineTo(ax, ay);
          }
          tctx.closePath();
          tctx.strokeStyle = 'rgba(217, 119, 6, 0.22)';
          tctx.lineWidth = 0.9;
          tctx.stroke();

          // Hour dot & white-halo label along winter solstice arc
          const spH = computeSolarPosition('2026-12-21', hr, this.state.lat, this.state.lon);
          if (spH.alt > 2) {
            const [hx, hy] = projPt(spH);
            tctx.beginPath(); tctx.arc(hx, hy, 2.8, 0, Math.PI * 2);
            tctx.fillStyle = '#1d4ed8'; tctx.fill();
            tctx.font = '700 10.5px "Be Vietnam Pro", sans-serif'; tctx.textAlign = 'center';
            tctx.strokeStyle = 'rgba(255,255,255,0.92)'; tctx.lineWidth = 3;
            tctx.strokeText(`${String(hr).padStart(2, '0')}h`, hx, hy - 8);
            tctx.fillStyle = '#1e293b';
            tctx.fillText(`${String(hr).padStart(2, '0')}h`, hx, hy - 8);
          }
        }

        // Active Date Arc (highlighted gold dashed) + 3 Primary Curves (Hạ Chí / Phân / Đông Chí)
        if (this.state.sunDate) {
          tctx.beginPath();
          let st = false;
          for (let h = 5.2; h <= 18.8; h += 0.12) {
            const sp = computeSolarPosition(this.state.sunDate, h, this.state.lat, this.state.lon);
            if (sp.alt <= 0) continue;
            const [sx, sy] = projPt(sp);
            if (!st) { tctx.moveTo(sx, sy); st = true; } else tctx.lineTo(sx, sy);
          }
          tctx.strokeStyle = '#f59e0b'; tctx.lineWidth = 2.2; tctx.setLineDash([5, 3]); tctx.stroke(); tctx.setLineDash([]);
        }
        [
          { dt: '2026-06-21', col: '#d97706', w: 3.2, lbl: 'Hạ Chí (21/06)' },
          { dt: '2026-03-20', col: '#b91c1c', w: 2.2, lbl: 'Xuân / Thu Phân' },
          { dt: '2026-12-21', col: '#1d4ed8', w: 3.2, lbl: 'Đông Chí (21/12)' },
        ].forEach(({ dt, col, w, lbl }) => {
          tctx.beginPath();
          let st = false;
          let midPt = null;
          for (let h = 5.2; h <= 18.8; h += 0.15) {
            const sp = computeSolarPosition(dt, h, this.state.lat, this.state.lon);
            if (sp.alt <= 0) continue;
            const pt = projPt(sp);
            if (Math.abs(h - 12.0) < 0.16) midPt = pt;
            if (!st) { tctx.moveTo(pt[0], pt[1]); st = true; } else tctx.lineTo(pt[0], pt[1]);
          }
          tctx.strokeStyle = col; tctx.lineWidth = w; tctx.stroke();
          if (midPt) {
            tctx.font = '800 10.5px "Be Vietnam Pro", sans-serif'; tctx.textAlign = 'center';
            tctx.strokeStyle = 'rgba(255,255,255,0.95)'; tctx.lineWidth = 3.5;
            tctx.strokeText(lbl, midPt[0], midPt[1] - 9);
            tctx.fillStyle = col;
            tctx.fillText(lbl, midPt[0], midPt[1] - 9);
          }
        });

        // Active hour solar ray + opposite shadow azimuth ray + sun orb
        const cur = analysis.solar;
        if (cur.alt > 0) {
          const [sx, sy] = projPt(cur);
          const a = (cur.az * Math.PI) / 180;
          const shLen = rr * 0.24;
          // Opposite shadow ray
          tctx.beginPath();
          tctx.moveTo(cx, cy);
          tctx.lineTo(cx - Math.sin(a) * shLen, cy + Math.cos(a) * shLen);
          tctx.strokeStyle = '#334155'; tctx.lineWidth = 2.6; tctx.stroke();

          // Dashed active ray to orb
          tctx.beginPath(); tctx.moveTo(cx, cy); tctx.lineTo(sx, sy);
          tctx.strokeStyle = '#ea580c'; tctx.setLineDash([7, 5]); tctx.lineWidth = 2.4; tctx.stroke(); tctx.setLineDash([]);
          tctx.beginPath(); tctx.arc(sx, sy, 9.5, 0, Math.PI * 2);
          tctx.fillStyle = '#ea580c'; tctx.fill(); tctx.strokeStyle = '#fff'; tctx.lineWidth = 2.4; tctx.stroke();
          tctx.font = '800 10.5px "Be Vietnam Pro", sans-serif'; tctx.textAlign = 'left';
          tctx.strokeStyle = 'rgba(255,255,255,0.92)'; tctx.lineWidth = 3;
          const sunTxt = `${cur.clock} · Alt ${cur.alt.toFixed(0)}° · Az ${cur.az.toFixed(0)}°`;
          tctx.strokeText(sunTxt, sx + 13, sy + 3);
          tctx.fillStyle = '#9a3412';
          tctx.fillText(sunTxt, sx + 13, sy + 3);
        }

        // Azimuth cardinal & 30° tick perimeter labels with crisp white halos
        tctx.textAlign = 'center';
        for (let deg = 0; deg < 360; deg += 30) {
          const ang = (deg * Math.PI) / 180 - Math.PI / 2;
          const isCard = deg % 90 === 0;
          const lbl = deg === 0 ? '0° BẮC' : deg === 90 ? '90° ĐÔNG' : deg === 180 ? '180° NAM' : deg === 270 ? '270° TÂY' : `${deg}°`;
          tctx.font = isCard ? '800 13px "Be Vietnam Pro", sans-serif' : '600 10px "Be Vietnam Pro", sans-serif';
          const lx = cx + Math.cos(ang) * (rr + 22);
          const ly = cy + Math.sin(ang) * (rr + 22) + 4;
          tctx.strokeStyle = 'rgba(255,255,255,0.94)'; tctx.lineWidth = 3.5;
          tctx.strokeText(lbl, lx, ly);
          tctx.fillStyle = isCard ? '#0f172a' : '#475569';
          tctx.fillText(lbl, lx, ly);
        }
      } else if (diag === 'intersections' && analysis.roadNodes) {
        const drawDots = (arr, col, rad, haloCol) => {
          for (const pt of arr) {
            const [px, py] = toPx(pt.x, pt.y);
            if (haloCol) {
              tctx.beginPath(); tctx.arc(px, py, rad * 2.1, 0, Math.PI * 2);
              tctx.fillStyle = haloCol; tctx.fill();
            }
            tctx.beginPath(); tctx.arc(px, py, rad, 0, Math.PI * 2);
            tctx.fillStyle = col; tctx.fill();
            tctx.strokeStyle = '#ffffff'; tctx.lineWidth = 1.5; tctx.stroke();
          }
        };
        drawDots(analysis.roadNodes.culDeSacs, '#7c3aed', 4.6, 'rgba(124, 58, 237, 0.18)');
        drawDots(analysis.roadNodes.junctions3, '#f59e0b', 5.0, 'rgba(245, 158, 11, 0.2)');
        drawDots(analysis.roadNodes.junctions4, '#dc2626', 6.4, 'rgba(220, 38, 38, 0.26)');
      } else if (diag === 'transit-catchment') {
        const stops = this.state.features.filter((f) => f.layer === 'transit' && f.center);
        for (const st of stops) {
          const [px, py] = toPx(st.center[0], st.center[1]);
          for (const [dm, col, fillCol] of [
            [600, '#f59e0b', 'rgba(245, 158, 11, 0.06)'],
            [400, '#0ea5e9', 'rgba(14, 165, 233, 0.09)'],
            [200, '#10b981', 'rgba(16, 185, 129, 0.13)'],
          ]) {
            tctx.beginPath(); tctx.arc(px, py, dm * scale, 0, Math.PI * 2);
            tctx.fillStyle = fillCol; tctx.fill();
            tctx.strokeStyle = col; tctx.lineWidth = 1.6; tctx.setLineDash([5, 4]); tctx.stroke(); tctx.setLineDash([]);
          }
          tctx.beginPath(); tctx.arc(px, py, 5.2, 0, Math.PI * 2);
          tctx.fillStyle = '#7c3aed'; tctx.fill();
          tctx.strokeStyle = '#ffffff'; tctx.lineWidth = 1.8; tctx.stroke();
        }
      } else if (diag === 'runoff-2d' && analysis.runoff?.length) {
        tctx.lineCap = 'round';
        for (const a of analysis.runoff) {
          const [px, py] = toPx(a.x, a.y);
          const len = 24;
          const ex = px + a.vx * len, ey = py - a.vy * len;
          const grad = tctx.createLinearGradient(px, py, ex, ey);
          grad.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
          grad.addColorStop(1, '#0284c7');
          tctx.strokeStyle = 'rgba(255,255,255,0.88)'; tctx.lineWidth = 4.2;
          tctx.beginPath(); tctx.moveTo(px, py); tctx.lineTo(ex, ey); tctx.stroke();
          tctx.strokeStyle = grad; tctx.fillStyle = '#0284c7'; tctx.lineWidth = 2.4;
          tctx.beginPath(); tctx.moveTo(px, py); tctx.lineTo(ex, ey); tctx.stroke();
          const ang = Math.atan2(ey - py, ex - px);
          tctx.beginPath();
          tctx.moveTo(ex, ey);
          tctx.lineTo(ex - Math.cos(ang - 0.5) * 7.5, ey - Math.sin(ang - 0.5) * 7.5);
          tctx.lineTo(ex - Math.cos(ang + 0.5) * 7.5, ey - Math.sin(ang + 0.5) * 7.5);
          tctx.closePath(); tctx.fill();
        }
      } else if (diag === 'ponding' && analysis.ponding?.length) {
        for (const sp of analysis.ponding) {
          const [px, py] = toPx(sp.x, sp.y);
          const rad = 14 + sp.severity * 20;
          const rg = tctx.createRadialGradient(px, py, 2, px, py, rad);
          rg.addColorStop(0, 'rgba(29, 78, 216, 0.62)');
          rg.addColorStop(0.65, 'rgba(59, 130, 246, 0.28)');
          rg.addColorStop(1, 'rgba(59, 130, 246, 0.02)');
          tctx.beginPath(); tctx.arc(px, py, rad, 0, Math.PI * 2);
          tctx.fillStyle = rg; tctx.fill();
          tctx.strokeStyle = '#1d4ed8'; tctx.lineWidth = 1.8; tctx.stroke();
          tctx.beginPath(); tctx.arc(px, py, rad * 0.55, 0, Math.PI * 2);
          tctx.strokeStyle = 'rgba(255,255,255,0.65)'; tctx.lineWidth = 1.1; tctx.setLineDash([3, 3]); tctx.stroke(); tctx.setLineDash([]);
          tctx.beginPath(); tctx.arc(px, py, 4, 0, Math.PI * 2);
          tctx.fillStyle = '#ffffff'; tctx.fill();
        }
      } else if (diag === 'riparian' && analysis.riparian?.encroach?.length) {
        for (const b of analysis.riparian.encroach) {
          tctx.fillStyle = b.dist <= 20 ? 'rgba(220, 38, 38, 0.72)' : 'rgba(249, 115, 22, 0.58)';
          tctx.strokeStyle = b.dist <= 20 ? '#991b1b' : '#c2410c';
          tctx.lineWidth = 1.4;
          tctx.beginPath();
          b.rings.forEach((ring) => { ring.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) tctx.moveTo(px, py); else tctx.lineTo(px, py); }); tctx.closePath(); });
          tctx.fill('evenodd');
          tctx.stroke();
        }
      } else if (diag === 'network-iso' && analysis.networkIso) {
        for (const [arr, col, glow] of [
          [analysis.networkIso.p15, '#ef4444', 'rgba(239, 68, 68, 0.16)'],
          [analysis.networkIso.p10, '#f59e0b', 'rgba(245, 158, 11, 0.2)'],
          [analysis.networkIso.p5, '#10b981', 'rgba(16, 185, 129, 0.24)'],
        ]) {
          for (const [x, y] of arr) {
            const [px, py] = toPx(x, y);
            tctx.beginPath(); tctx.arc(px, py, 7.5, 0, Math.PI * 2);
            tctx.fillStyle = glow; tctx.fill();
            tctx.beginPath(); tctx.arc(px, py, 3.6, 0, Math.PI * 2);
            tctx.fillStyle = col; tctx.fill();
          }
        }
      } else if (diag === 'swot-site' && analysis.swot) {
        const sw = analysis.swot;
        const [ox, oy] = toPx(sw.origin[0], sw.origin[1]);
        const spanPx = Math.min(340, Math.max(200, sw.scaleSpan * scale));

        const placedBadges = [];
        if (this.state.plot?.placed && this.state.plot.ring?.length >= 3) {
          let pMinX = Infinity, pMaxX = -Infinity, pMinY = Infinity, pMaxY = -Infinity;
          for (const [pxM, pyM] of this.state.plot.ring) {
            const [sx, sy] = toPx(pxM, pyM);
            pMinX = Math.min(pMinX, sx); pMaxX = Math.max(pMaxX, sx);
            pMinY = Math.min(pMinY, sy); pMaxY = Math.max(pMaxY, sy);
          }
          placedBadges.push({ x: (pMinX + pMaxX) * 0.5, y: (pMinY + pMaxY) * 0.5, w: Math.max(96, pMaxX - pMinX + 34), h: Math.max(54, pMaxY - pMinY + 34) });
        }
        const drawBadge = (x, y, text, col) => {
          tctx.font = '800 10.5px "Be Vietnam Pro", sans-serif';
          const tw = tctx.measureText(text).width;
          const bw = tw + 14, bh = 20;
          let bx = Math.max(bw * 0.5 + 14, Math.min(960 - bw * 0.5 - 14, x));
          let by = Math.max(bh * 0.5 + 14, Math.min(960 - bh * 0.5 - 14, y));
          for (let pass = 0; pass < 6; pass++) {
            for (const pb of placedBadges) {
              const pbh = pb.h || bh;
              if (Math.abs(bx - pb.x) < (bw + pb.w) * 0.5 + 6 && Math.abs(by - pb.y) < (bh + pbh) * 0.5 + 6) {
                by += by >= pb.y ? 26 : -26;
              }
            }
          }
          placedBadges.push({ x: bx, y: by, w: bw, h: bh });
          tctx.fillStyle = 'rgba(255,255,255,0.95)';
          tctx.beginPath(); tctx.roundRect(bx - bw * 0.5, by - bh * 0.5, bw, bh, 6); tctx.fill();
          tctx.strokeStyle = col; tctx.lineWidth = 1.6; tctx.stroke();
          tctx.fillStyle = col; tctx.textAlign = 'center'; tctx.textBaseline = 'middle';
          tctx.fillText(text, bx, by + 0.5);
        };

        // 1. Concentric Analysis Rings (150m, 300m, 500m)
        [150, 300, 500].forEach((dm) => {
          if (dm > r * 0.94) return;
          const rr = dm * scale;
          tctx.beginPath(); tctx.arc(ox, oy, rr, 0, Math.PI * 2);
          tctx.strokeStyle = 'rgba(15, 23, 42, 0.25)'; tctx.lineWidth = 1.1; tctx.setLineDash([4, 4]); tctx.stroke(); tctx.setLineDash([]);
          tctx.fillStyle = '#475569'; tctx.font = '700 9.5px monospace'; tctx.textAlign = 'left';
          tctx.fillText(`${dm}m`, ox + 4, oy - rr + 11);
        });

        // 2. Morning East Sun (092°) + West Sun Glare Cone (258°)
        const eastA0 = ((sw.eastSunDeg - 18 - 90) * Math.PI) / 180;
        const eastA1 = ((sw.eastSunDeg + 18 - 90) * Math.PI) / 180;
        tctx.beginPath(); tctx.moveTo(ox, oy); tctx.arc(ox, oy, spanPx * 0.65, eastA0, eastA1); tctx.closePath();
        tctx.fillStyle = 'rgba(250, 204, 21, 0.16)'; tctx.fill();
        const eMid = (sw.eastSunDeg * Math.PI) / 180;
        drawBadge(ox + Math.sin(eMid) * spanPx * 0.58, oy - Math.cos(eMid) * spanPx * 0.58, 'NẮNG SÁNG DỊU', '#ca8a04');

        const sunA0 = ((sw.westSunDeg - 26 - 90) * Math.PI) / 180;
        const sunA1 = ((sw.westSunDeg + 26 - 90) * Math.PI) / 180;
        tctx.beginPath(); tctx.moveTo(ox, oy); tctx.arc(ox, oy, spanPx * 0.92, sunA0, sunA1); tctx.closePath();
        const sunGrad = tctx.createRadialGradient(ox, oy, 10, ox, oy, spanPx * 0.92);
        sunGrad.addColorStop(0, 'rgba(249, 115, 22, 0.36)');
        sunGrad.addColorStop(1, 'rgba(249, 115, 22, 0.04)');
        tctx.fillStyle = sunGrad; tctx.fill();
        tctx.strokeStyle = 'rgba(234, 88, 12, 0.65)'; tctx.lineWidth = 1.4; tctx.setLineDash([5, 3]); tctx.stroke(); tctx.setLineDash([]);
        const sMid = (sw.westSunDeg * Math.PI) / 180;
        drawBadge(ox + Math.sin(sMid) * spanPx * 0.76, oy - Math.cos(sMid) * spanPx * 0.76, `NẮNG TÂY GẮT (${Math.round(sw.westSunDeg)}°)`, '#ea580c');

        // 3. Prevailing Cool Wind Multi-Stream Fan
        const wRad = (sw.windFromDeg * Math.PI) / 180;
        const wPerpX = Math.cos(wRad), wPerpY = Math.sin(wRad);
        [-22, 0, 22].forEach((offPx, idx) => {
          const sx = ox + Math.sin(wRad) * spanPx * 0.95 + wPerpX * offPx;
          const sy = oy - Math.cos(wRad) * spanPx * 0.95 + wPerpY * offPx;
          const ex = ox + Math.sin(wRad) * 24 + wPerpX * offPx * 0.4;
          const ey = oy - Math.cos(wRad) * 24 + wPerpY * offPx * 0.4;
          tctx.strokeStyle = idx === 1 ? '#0891b2' : 'rgba(6, 182, 212, 0.65)';
          tctx.fillStyle = '#0891b2';
          tctx.lineWidth = idx === 1 ? 3.8 : 2.2;
          tctx.beginPath(); tctx.moveTo(sx, sy); tctx.lineTo(ex, ey); tctx.stroke();
          const ang = Math.atan2(ey - sy, ex - sx);
          tctx.beginPath(); tctx.moveTo(ex, ey);
          tctx.lineTo(ex - Math.cos(ang - 0.45) * 10, ey - Math.sin(ang - 0.45) * 10);
          tctx.lineTo(ex - Math.cos(ang + 0.45) * 10, ey - Math.sin(ang + 0.45) * 10);
          tctx.closePath(); tctx.fill();
        });
        drawBadge(ox + Math.sin(wRad) * spanPx * 0.95, oy - Math.cos(wRad) * spanPx * 0.95, `GIÓ MÁT ${Math.round(sw.windFromDeg)}° · ${sw.windSpeed.toFixed(1)} m/s`, '#0891b2');

        // 4. Scenic View Cone to Water + Green Park Link
        if (sw.viewTarget) {
          const [vx, vy] = toPx(sw.viewTarget[0], sw.viewTarget[1]);
          const vAng = Math.atan2(vy - oy, vx - ox);
          const vDist = Math.max(120, Math.min(spanPx * 0.92, Math.hypot(vx - ox, vy - oy)));
          tctx.beginPath(); tctx.moveTo(ox, oy); tctx.arc(ox, oy, vDist, vAng - 0.28, vAng + 0.28); tctx.closePath();
          tctx.fillStyle = 'rgba(16, 185, 129, 0.22)'; tctx.fill();
          tctx.strokeStyle = '#059669'; tctx.lineWidth = 1.6; tctx.setLineDash([6, 4]); tctx.stroke(); tctx.setLineDash([]);
          drawBadge(ox + Math.cos(vAng) * vDist * 0.85, oy + Math.sin(vAng) * vDist * 0.85, 'TẦM NHÌN MẶT NƯỚC', '#059669');
        }
        if (sw.greenTarget) {
          const [gx, gy] = toPx(sw.greenTarget[0], sw.greenTarget[1]);
          const gAng = Math.atan2(gy - oy, gx - ox);
          const gDist = Math.max(110, Math.min(spanPx * 0.82, Math.hypot(gx - ox, gy - oy)));
          tctx.strokeStyle = '#16a34a'; tctx.lineWidth = 2; tctx.setLineDash([4, 4]);
          tctx.beginPath(); tctx.moveTo(ox, oy); tctx.lineTo(ox + Math.cos(gAng) * gDist, oy + Math.sin(gAng) * gDist); tctx.stroke(); tctx.setLineDash([]);
          drawBadge(ox + Math.cos(gAng) * gDist * 0.82, oy + Math.sin(gAng) * gDist * 0.82, 'MẢNG XANH LÂN CẬN', '#16a34a');
        }

        // 5. Acoustic Noise Ripples & Access Arrow (pushed out cleanly)
        if (sw.noiseSource) {
          const [nx, ny] = toPx(sw.noiseSource[0], sw.noiseSource[1]);
          [16, 28, 40].forEach((nr, idx) => {
            tctx.beginPath(); tctx.arc(nx, ny, nr, 0, Math.PI * 2);
            tctx.strokeStyle = `rgba(220, 38, 38, ${(0.75 - idx * 0.22).toFixed(2)})`;
            tctx.lineWidth = 2.0; tctx.stroke();
          });
          drawBadge(nx, ny - 46, 'TIẾNG ỒN TRỤC CHÍNH', '#dc2626');
        }
        if (sw.accessPoint) {
          const [ax, ay] = toPx(sw.accessPoint[0], sw.accessPoint[1]);
          if (Math.hypot(ax - ox, ay - oy) > 16) {
            tctx.strokeStyle = '#18181b'; tctx.fillStyle = '#18181b'; tctx.lineWidth = 3.2;
            tctx.beginPath(); tctx.moveTo(ax, ay); tctx.lineTo(ox, oy); tctx.stroke();
            drawBadge(ax, ay + 24, 'TIẾP CẬN CHÍNH', '#18181b');
          }
        }
      } else if (diag === 'site-edge' && analysis.siteEdges?.length) {
        const placedEdgeCards = [];
        if (this.state.plot?.placed && this.state.plot.ring?.length >= 3) {
          let pMinX = Infinity, pMaxX = -Infinity, pMinY = Infinity, pMaxY = -Infinity;
          for (const [pxM, pyM] of this.state.plot.ring) {
            const [sx, sy] = toPx(pxM, pyM);
            pMinX = Math.min(pMinX, sx); pMaxX = Math.max(pMaxX, sx);
            pMinY = Math.min(pMinY, sy); pMaxY = Math.max(pMaxY, sy);
          }
          placedEdgeCards.push({ x: (pMinX + pMaxX) * 0.5, y: (pMinY + pMaxY) * 0.5, w: pMaxX - pMinX + 26, h: pMaxY - pMinY + 26 });
        }

        for (const ed of analysis.siteEdges) {
          const [x1, y1] = toPx(ed.a[0], ed.a[1]);
          const [x2, y2] = toPx(ed.b[0], ed.b[1]);
          tctx.strokeStyle = ed.col; tctx.lineWidth = 1.5;
          for (const t of [0.25, 0.5, 0.75]) {
            const px = x1 + (x2 - x1) * t, py = y1 + (y2 - y1) * t;
            tctx.beginPath(); tctx.moveTo(px, py); tctx.lineTo(px + ed.outX * 16, py - ed.outY * 16); tctx.stroke();
          }
          tctx.strokeStyle = ed.col; tctx.lineWidth = 5.5; tctx.lineCap = 'round';
          tctx.beginPath(); tctx.moveTo(x1, y1); tctx.lineTo(x2, y2); tctx.stroke();
        }

        for (const ed of analysis.siteEdges) {
          const [mx, my] = toPx(ed.mx, ed.my);
          tctx.font = '800 9.5px "Be Vietnam Pro", sans-serif';
          const tw = Math.max(tctx.measureText(ed.label).width, tctx.measureText(ed.sub || '').width);
          const bw = tw + 16, bh = 30;
          let oxP = mx + ed.outX * 68;
          let oyP = my - ed.outY * 68;
          for (let pass = 0; pass < 8; pass++) {
            for (const pb of placedEdgeCards) {
              if (Math.abs(oxP - pb.x) < (bw + pb.w) * 0.5 + 6 && Math.abs(oyP - pb.y) < (bh + pb.h) * 0.5 + 6) {
                const dx = oxP - pb.x, dy = oyP - pb.y;
                const dLen = Math.hypot(dx, dy) || 1;
                oxP += (dx / dLen) * 26 + ed.outX * 10;
                oyP += (dy / dLen) * 26 - ed.outY * 10;
              }
            }
          }
          oxP = Math.max(bw * 0.5 + 10, Math.min(960 - bw * 0.5 - 10, oxP));
          oyP = Math.max(bh * 0.5 + 10, Math.min(960 - bh * 0.5 - 10, oyP));
          placedEdgeCards.push({ x: oxP, y: oyP, w: bw, h: bh });

          tctx.strokeStyle = ed.col; tctx.lineWidth = 1.25; tctx.setLineDash([3, 2]);
          tctx.beginPath(); tctx.moveTo(mx, my); tctx.lineTo(oxP, oyP); tctx.stroke();
          tctx.setLineDash([]);
          tctx.beginPath(); tctx.arc(mx, my, 3.0, 0, Math.PI * 2); tctx.fillStyle = ed.col; tctx.fill();

          tctx.fillStyle = 'rgba(255,255,255,0.96)';
          tctx.beginPath(); tctx.roundRect(oxP - bw * 0.5, oyP - bh * 0.5, bw, bh, 6); tctx.fill();
          tctx.strokeStyle = ed.col; tctx.lineWidth = 1.5; tctx.stroke();
          tctx.fillStyle = ed.col; tctx.textAlign = 'center'; tctx.textBaseline = 'middle';
          tctx.fillText(ed.label, oxP, oyP - 5.5);
          tctx.fillStyle = '#475569'; tctx.font = '600 8.5px "Be Vietnam Pro", sans-serif';
          tctx.fillText(ed.sub || '', oxP, oyP + 6.5);
        }
      } else if (diag === 'space-syntax' && analysis.spaceSyntax?.length) {
        tctx.lineCap = 'round'; tctx.lineJoin = 'round';
        // Pass 1: Soft glow halo for high-integration corridors
        for (const seg of analysis.spaceSyntax) {
          if (seg.norm < 0.45) continue;
          tctx.strokeStyle = seg.norm >= 0.72 ? 'rgba(220, 38, 38, 0.24)' : 'rgba(245, 158, 11, 0.2)';
          tctx.lineWidth = seg.norm >= 0.72 ? 10.5 : 7.0;
          tctx.beginPath();
          seg.pts.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) tctx.moveTo(px, py); else tctx.lineTo(px, py); });
          tctx.stroke();
        }
        // Pass 2: Crisp integration core
        for (const seg of analysis.spaceSyntax) {
          tctx.strokeStyle = seg.norm >= 0.72 ? '#dc2626' : seg.norm >= 0.45 ? '#f59e0b' : '#0ea5e9';
          tctx.lineWidth = seg.norm >= 0.72 ? 4.2 : seg.norm >= 0.45 ? 2.8 : 1.6;
          tctx.beginPath();
          seg.pts.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) tctx.moveTo(px, py); else tctx.lineTo(px, py); });
          tctx.stroke();
        }
      } else if (diag === 'barrier-free') {
        tctx.lineCap = 'round';
        for (const f of this.state.features) {
          if (f.layer !== 'walk' && f.layer !== 'roads' && f.layer !== 'roads-primary') continue;
          const pts = f.rings?.[0];
          if (!pts || pts.length < 2) continue;
          const isPri = f.layer === 'roads-primary';
          const isWalk = f.layer === 'walk';
          tctx.strokeStyle = isPri ? 'rgba(245, 158, 11, 0.22)' : 'rgba(16, 185, 129, 0.2)';
          tctx.lineWidth = isWalk ? 7.5 : 5.2;
          tctx.beginPath();
          pts.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) tctx.moveTo(px, py); else tctx.lineTo(px, py); });
          tctx.stroke();
          tctx.strokeStyle = isPri ? '#f59e0b' : '#10b981';
          tctx.lineWidth = isWalk ? 3.2 : 2.0;
          tctx.beginPath();
          pts.forEach(([x, y], i) => { const [px, py] = toPx(x, y); if (i === 0) tctx.moveTo(px, py); else tctx.lineTo(px, py); });
          tctx.stroke();
        }
      } else if (diag === 'psychrometric' && analysis.psychro) {
        const ps = analysis.psychro;
        const bx = 180, by = 220, bw = 600, bh = 470;
        tctx.fillStyle = 'rgba(255,255,255,0.97)';
        tctx.strokeStyle = '#94a3b8'; tctx.lineWidth = 2;
        tctx.beginPath(); tctx.roundRect(bx, by, bw, bh, 14); tctx.fill(); tctx.stroke();

        // Header
        tctx.fillStyle = '#0f172a'; tctx.font = '800 15px "Be Vietnam Pro", sans-serif';
        tctx.textAlign = 'left';
        tctx.fillText('BIỂU ĐỒ PSYCHROMETRIC KHÍ HẬU TMYx (8760 GIỜ)', bx + 22, by + 30);
        tctx.fillStyle = '#64748b'; tctx.font = '600 11px "Be Vietnam Pro", sans-serif';
        tctx.fillText(`Trạm ${this.state.station?.station || 'TMYx'} · TB ${ps.meanTa.toFixed(1)}°C · Ẩm ${ps.meanRh}%`, bx + 22, by + 48);

        const gx = bx + 36, gy = by + 68, gw = bw - 82, gh = bh - 148;
        const toChart = (tC, rhFrac) => {
          const satW = 3.8 * Math.exp(0.062 * tC); // g/kg saturation approximation
          const w = Math.min(32, satW * rhFrac);
          return [gx + (tC / 45) * gw, gy + gh - (w / 32) * gh];
        };

        // Temperature & Humidity Grid
        tctx.strokeStyle = '#e2e8f0'; tctx.lineWidth = 1;
        tctx.font = '600 10px "JetBrains Mono", monospace';
        for (let t = 0; t <= 45; t += 5) {
          const xx = gx + (t / 45) * gw;
          tctx.beginPath(); tctx.moveTo(xx, gy); tctx.lineTo(xx, gy + gh); tctx.stroke();
          tctx.fillStyle = '#64748b'; tctx.textAlign = 'center';
          tctx.fillText(`${t}°`, xx, gy + gh + 14);
        }
        for (let w = 0; w <= 30; w += 5) {
          const yy = gy + gh - (w / 32) * gh;
          tctx.beginPath(); tctx.moveTo(gx, yy); tctx.lineTo(gx + gw, yy); tctx.stroke();
          tctx.fillStyle = '#64748b'; tctx.textAlign = 'left';
          tctx.fillText(`${w}g`, gx + gw + 6, yy + 3);
        }
        tctx.fillStyle = '#475569'; tctx.font = '700 10px "Be Vietnam Pro", sans-serif';
        tctx.textAlign = 'center';
        tctx.fillText('Nhiệt Độ Bầu Khô (°C)', gx + gw * 0.5, gy + gh + 30);

        // Relative Humidity Curves (20%, 40%, 60%, 80%, 100%)
        [0.2, 0.4, 0.6, 0.8, 1.0].forEach((rh) => {
          tctx.beginPath();
          let started = false;
          for (let t = 0; t <= 45; t += 1) {
            const [px, py] = toChart(t, rh);
            if (py < gy) continue;
            if (!started) { tctx.moveTo(px, py); started = true; } else tctx.lineTo(px, py);
          }
          tctx.strokeStyle = rh === 1.0 ? '#0284c7' : 'rgba(100, 116, 139, 0.42)';
          tctx.lineWidth = rh === 1.0 ? 2.4 : 1.1;
          tctx.stroke();
          const [lx, ly] = toChart(rh === 1.0 ? 31 : 42, rh);
          if (ly > gy + 10) {
            tctx.fillStyle = rh === 1.0 ? '#0284c7' : '#64748b';
            tctx.font = '700 9.5px "JetBrains Mono", monospace';
            tctx.fillText(`${Math.round(rh * 100)}%`, lx - 10, ly - 4);
          }
        });

        // 8760-hour synthetic climate cloud around station meanTa / meanRh
        for (let i = 0; i < 420; i++) {
          const s1 = Math.sin(i * 12.9898) * 43758.5453;
          const s2 = Math.sin(i * 78.233) * 24634.6345;
          const r1 = s1 - Math.floor(s1) - 0.5;
          const r2 = s2 - Math.floor(s2) - 0.5;
          const tPt = Math.max(8, Math.min(41, ps.meanTa + r1 * 13.5));
          const rhPt = Math.max(0.28, Math.min(0.98, ps.meanRh / 100 + r2 * 0.34 - r1 * 0.25));
          const [px, py] = toChart(tPt, rhPt);
          if (py < gy || py > gy + gh) continue;
          const inComf = tPt >= 20 && tPt <= 26.5 && rhPt <= 0.72;
          const inVent = tPt > 26.5 && tPt <= 32.5 && rhPt <= 0.85;
          tctx.fillStyle = inComf ? 'rgba(16, 185, 129, 0.55)' : inVent ? 'rgba(6, 182, 212, 0.45)' : 'rgba(245, 158, 11, 0.45)';
          tctx.beginPath(); tctx.arc(px, py, 2.3, 0, Math.PI * 2); tctx.fill();
        }

        // Passive Strategy Zones: ASHRAE 55 Comfort + Natural Ventilation
        const [c1x, c1y] = toChart(20, 0.70);
        const [c2x, c2y] = toChart(26.5, 0.25);
        tctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
        tctx.strokeStyle = '#059669'; tctx.lineWidth = 2.0;
        tctx.fillRect(c1x, c1y, c2x - c1x, c2y - c1y);
        tctx.strokeRect(c1x, c1y, c2x - c1x, c2y - c1y);
        tctx.fillStyle = '#065f46'; tctx.font = '800 10px "Be Vietnam Pro", sans-serif';
        tctx.textAlign = 'center';
        tctx.fillText('ASHRAE 55', (c1x + c2x) * 0.5, (c1y + c2y) * 0.5 + 3);

        const [v1x, v1y] = toChart(26.5, 0.82);
        const [v2x, v2y] = toChart(32.5, 0.22);
        tctx.strokeStyle = '#0891b2'; tctx.lineWidth = 1.8; tctx.setLineDash([5, 3]);
        tctx.strokeRect(v1x, v1y, v2x - v1x, v2y - v1y);
        tctx.setLineDash([]);
        tctx.fillStyle = '#0e7490';
        tctx.fillText('Thông Gió', (v1x + v2x) * 0.5, v1y + 14);

        // Active station mean dot
        const [sx, sy] = toChart(ps.meanTa, ps.meanRh / 100);
        tctx.beginPath(); tctx.arc(sx, sy, 7.5, 0, Math.PI * 2);
        tctx.fillStyle = '#ea580c'; tctx.fill(); tctx.strokeStyle = '#fff'; tctx.lineWidth = 2.2; tctx.stroke();

        // Bottom strategy pills
        tctx.textAlign = 'left';
        tctx.fillStyle = '#0f172a'; tctx.font = '700 11.5px "Be Vietnam Pro", sans-serif';
        tctx.fillText(`Tiện nghi: ${ps.comfortPct}%  ·  Thông gió tự nhiên: ${ps.natVentPct}%  ·  Che nắng: ${ps.shadingPct}%  ·  Bay hơi: ${ps.evapPct}%`, bx + 22, by + bh - 20);
      } else if (diag === 'green-corridor' && analysis.greenCorridors) {
        tctx.lineCap = 'round';
        for (const lk of analysis.greenCorridors.links) {
          const [x1, y1] = toPx(lk.a.x, lk.a.y);
          const [x2, y2] = toPx(lk.b.x, lk.b.y);
          const mx = (x1 + x2) * 0.5 + (y1 - y2) * 0.12;
          const my = (y1 + y2) * 0.5 + (x2 - x1) * 0.12;
          tctx.strokeStyle = 'rgba(22, 163, 74, 0.22)'; tctx.lineWidth = 7.5;
          tctx.beginPath(); tctx.moveTo(x1, y1); tctx.quadraticCurveTo(mx, my, x2, y2); tctx.stroke();
          tctx.strokeStyle = '#15803d'; tctx.lineWidth = 2.4; tctx.setLineDash([6, 4]);
          tctx.beginPath(); tctx.moveTo(x1, y1); tctx.quadraticCurveTo(mx, my, x2, y2); tctx.stroke();
        }
        tctx.setLineDash([]);
        for (const hb of analysis.greenCorridors.hubs) {
          const [px, py] = toPx(hb.x, hb.y);
          const rad = Math.max(6, hb.r * scale * 0.45);
          tctx.beginPath(); tctx.arc(px, py, rad, 0, Math.PI * 2);
          tctx.fillStyle = 'rgba(16, 185, 129, 0.28)'; tctx.fill();
          tctx.strokeStyle = '#059669'; tctx.lineWidth = 1.6; tctx.stroke();
          tctx.beginPath(); tctx.arc(px, py, 3.2, 0, Math.PI * 2);
          tctx.fillStyle = '#065f46'; tctx.fill();
        }
      } else if (diag === 'walkshed-2d') {
        const [cx, cy] = toPx(0, 0);
        for (const [dm, col, fillCol, lbl] of [
          [1200, '#0284c7', 'rgba(2, 132, 199, 0.05)', '15p · 1200m'],
          [800, '#0d9488', 'rgba(13, 148, 136, 0.07)', '10p · 800m'],
          [400, '#10b981', 'rgba(16, 185, 129, 0.11)', '5p · 400m'],
        ]) {
          if (dm > r * 0.98) continue;
          const rPx = dm * scale;
          tctx.beginPath(); tctx.arc(cx, cy, rPx, 0, Math.PI * 2);
          tctx.fillStyle = fillCol; tctx.fill();
          tctx.strokeStyle = col; tctx.lineWidth = 2.0; tctx.setLineDash([7, 5]); tctx.stroke(); tctx.setLineDash([]);
          tctx.font = '800 10px "Be Vietnam Pro", sans-serif';
          const tw = tctx.measureText(lbl).width + 12;
          tctx.fillStyle = 'rgba(255,255,255,0.92)';
          tctx.beginPath(); tctx.roundRect(cx - tw * 0.5, cy - rPx - 9, tw, 18, 9); tctx.fill();
          tctx.strokeStyle = col; tctx.lineWidth = 1.2; tctx.stroke();
          tctx.fillStyle = col; tctx.textAlign = 'center'; tctx.textBaseline = 'middle';
          tctx.fillText(lbl, cx, cy - rPx);
        }
      } else if (diag === 'view-corridor' && analysis.viewCorridors) {
        const vc = analysis.viewCorridors;
        const [ox, oy] = toPx(vc.origin[0], vc.origin[1]);
        for (const c of vc.corridors) {
          const [tx, ty] = toPx(c.x, c.y);
          const distPx = Math.min(340, Math.hypot(tx - ox, ty - oy));
          const ang = Math.atan2(ty - oy, tx - ox);
          tctx.beginPath();
          tctx.moveTo(ox, oy);
          tctx.arc(ox, oy, distPx, ang - 0.19, ang + 0.19);
          tctx.closePath();
          const cg = tctx.createRadialGradient(ox, oy, 8, ox, oy, distPx);
          cg.addColorStop(0, c.col + '55');
          cg.addColorStop(1, c.col + '0a');
          tctx.fillStyle = cg;
          tctx.fill();
          tctx.strokeStyle = c.col; tctx.lineWidth = 1.8; tctx.setLineDash([6, 4]); tctx.stroke(); tctx.setLineDash([]);
          const bx = ox + Math.cos(ang) * distPx * 0.72;
          const by = oy + Math.sin(ang) * distPx * 0.72;
          tctx.font = '800 9.5px "Be Vietnam Pro", sans-serif';
          const bw = tctx.measureText(c.label).width + 16;
          tctx.fillStyle = 'rgba(255,255,255,0.95)';
          tctx.beginPath(); tctx.roundRect(bx - bw * 0.5, by - 10, bw, 20, 6); tctx.fill();
          tctx.strokeStyle = c.col; tctx.lineWidth = 1.5; tctx.stroke();
          tctx.fillStyle = c.col; tctx.textAlign = 'center'; tctx.textBaseline = 'middle';
          tctx.fillText(c.label, bx, by + 0.5);
        }
      } else if (diag === 'pedestrian-conflict' && analysis.pedConflicts?.length) {
        for (const pt of analysis.pedConflicts) {
          const [px, py] = toPx(pt.x, pt.y);
          const col = pt.kind.includes('Trường') ? '#f59e0b' : '#dc2626';
          tctx.beginPath(); tctx.arc(px, py, 16, 0, Math.PI * 2);
          tctx.fillStyle = col + '33'; tctx.fill();
          tctx.strokeStyle = col; tctx.lineWidth = 1.8; tctx.stroke();
          tctx.beginPath(); tctx.moveTo(px - 5, py - 5); tctx.lineTo(px + 5, py + 5);
          tctx.moveTo(px + 5, py - 5); tctx.lineTo(px - 5, py + 5);
          tctx.strokeStyle = '#ffffff'; tctx.lineWidth = 2.4; tctx.stroke();
        }
      } else if (diag === 'rain-garden' && analysis.rainGardens) {
        const rg = analysis.rainGardens;
        tctx.lineCap = 'round';
        for (const a of rg.runoff) {
          const [px, py] = toPx(a.x, a.y);
          const ex = px + a.vx * 18, ey = py - a.vy * 18;
          tctx.strokeStyle = 'rgba(14, 165, 233, 0.72)'; tctx.lineWidth = 1.8;
          tctx.beginPath(); tctx.moveTo(px, py); tctx.lineTo(ex, ey); tctx.stroke();
        }
        for (const g of rg.gardens) {
          const [px, py] = toPx(g.x, g.y);
          const col = g.kind.includes('HỒ') ? '#1d4ed8' : '#10b981';
          const rad = Math.max(12, g.r * scale * 0.55);
          tctx.beginPath(); tctx.arc(px, py, rad, 0, Math.PI * 2);
          tctx.fillStyle = col + '38'; tctx.fill();
          tctx.strokeStyle = col; tctx.lineWidth = 2.0; tctx.setLineDash([4, 3]); tctx.stroke(); tctx.setLineDash([]);
          tctx.font = '800 8.5px "Be Vietnam Pro", sans-serif';
          const bw = tctx.measureText(g.kind).width + 12;
          tctx.fillStyle = 'rgba(255,255,255,0.94)';
          tctx.beginPath(); tctx.roundRect(px - bw * 0.5, py - 9, bw, 18, 5); tctx.fill();
          tctx.strokeStyle = col; tctx.lineWidth = 1.2; tctx.stroke();
          tctx.fillStyle = col; tctx.textAlign = 'center'; tctx.textBaseline = 'middle';
          tctx.fillText(g.kind, px, py + 0.5);
        }
      } else if (diag === 'parking-service' && analysis.parkingService) {
        const ps = analysis.parkingService;
        const placedPs = [];
        for (const ed of ps.edges) {
          const [x1, y1] = toPx(ed.a[0], ed.a[1]);
          const [x2, y2] = toPx(ed.b[0], ed.b[1]);
          const [mx, my] = toPx(ed.mx, ed.my);
          tctx.strokeStyle = ed.col; tctx.lineWidth = 5.5; tctx.lineCap = 'round';
          tctx.beginPath(); tctx.moveTo(x1, y1); tctx.lineTo(x2, y2); tctx.stroke();
          tctx.font = '800 9px "Be Vietnam Pro", sans-serif';
          const bw = Math.max(tctx.measureText(ed.label).width, tctx.measureText(ed.sub).width) + 14;
          const bh = 30;
          let oxP = mx + ed.outX * 74;
          let oyP = my - ed.outY * 74;
          for (let pass = 0; pass < 6; pass++) {
            for (const pb of placedPs) {
              if (Math.abs(oxP - pb.x) < (bw + pb.w) * 0.5 + 6 && Math.abs(oyP - pb.y) < bh + 6) {
                oyP += oyP >= pb.y ? 26 : -26;
                oxP += ed.outX * 10;
              }
            }
          }
          oxP = Math.max(bw * 0.5 + 12, Math.min(960 - bw * 0.5 - 12, oxP));
          oyP = Math.max(bh * 0.5 + 12, Math.min(960 - bh * 0.5 - 12, oyP));
          placedPs.push({ x: oxP, y: oyP, w: bw });
          tctx.strokeStyle = ed.col; tctx.lineWidth = 1.3; tctx.setLineDash([3, 2]);
          tctx.beginPath(); tctx.moveTo(mx, my); tctx.lineTo(oxP, oyP); tctx.stroke(); tctx.setLineDash([]);
          tctx.beginPath(); tctx.arc(mx, my, 3, 0, Math.PI * 2); tctx.fillStyle = ed.col; tctx.fill();
          tctx.fillStyle = 'rgba(255,255,255,0.96)';
          tctx.beginPath(); tctx.roundRect(oxP - bw * 0.5, oyP - 15, bw, 30, 6); tctx.fill();
          tctx.strokeStyle = ed.col; tctx.lineWidth = 1.5; tctx.stroke();
          tctx.fillStyle = ed.col; tctx.textAlign = 'center'; tctx.textBaseline = 'middle';
          tctx.fillText(ed.label, oxP, oyP - 5);
          tctx.fillStyle = '#475569'; tctx.font = '600 8px "Be Vietnam Pro", sans-serif';
          tctx.fillText(ed.sub, oxP, oyP + 6.5);
        }
      } else if (diag === 'social-nodes' && analysis.socialNodes?.length) {
        const placedSoc = [];
        for (const h of analysis.socialNodes) {
          const [px, py] = toPx(h.x, h.y);
          const rad = Math.max(14, h.r * scale * 0.65);
          const hg = tctx.createRadialGradient(px, py, 2, px, py, rad);
          hg.addColorStop(0, h.col + '66');
          hg.addColorStop(1, h.col + '08');
          tctx.beginPath(); tctx.arc(px, py, rad, 0, Math.PI * 2);
          tctx.fillStyle = hg; tctx.fill();
          tctx.strokeStyle = h.col; tctx.lineWidth = 1.8; tctx.stroke();
          tctx.beginPath(); tctx.arc(px, py, 4, 0, Math.PI * 2);
          tctx.fillStyle = '#ffffff'; tctx.fill();
          if (placedSoc.length < 6 && placedSoc.every((p) => Math.hypot(p.x - px, p.y - py) > 75)) {
            placedSoc.push({ x: px, y: py });
            const lbl = h.kind.includes('Quảng') ? 'QUẢNG TRƯỜNG' : 'CỘNG ĐỒNG';
            tctx.font = '800 8.5px "Be Vietnam Pro", sans-serif';
            const bw = tctx.measureText(lbl).width + 12;
            const ly = Math.max(20, py - rad - 11);
            tctx.fillStyle = 'rgba(255,255,255,0.94)';
            tctx.beginPath(); tctx.roundRect(px - bw * 0.5, ly - 9, bw, 18, 5); tctx.fill();
            tctx.strokeStyle = h.col; tctx.lineWidth = 1.2; tctx.stroke();
            tctx.fillStyle = h.col; tctx.textAlign = 'center'; tctx.textBaseline = 'middle';
            tctx.fillText(lbl, px, ly + 0.5);
          }
        }
      }
      tctx.restore();
    }
    tctx.restore();
    this.map.getSource('fa-sim-top-img')?.updateImage({ url: tc.toDataURL('image/png'), coordinates: coords });
    this.map.setLayoutProperty('fa-sim-top-layer', 'visibility', hasTopSim ? 'visible' : 'none');
    this._syncWindPulseLoop(analysis, coords);

    // Clip cast solar shadows strictly inside active boundary AND half-plane when Mặt Cắt 3D slice is active!
    let shFeats = [];
    if (analysis.shadows?.length) {
      const bRing = closeRing(this._getBoundaryXY());
      const clipBox = [bRing];
      const inSec = this.state.activeStudioTab === 'section';
      const secAxes = inSec ? getSectionAxes(this.state) : null;
      const secOff = inSec ? Number(this.state.sectionOffset || 0) : 0;
      const secOx = inSec ? secAxes.nx * secOff : 0;
      const secOy = inSec ? secAxes.ny * secOff : 0;
      const clipHalf = (ring) => {
        if (!inSec) return ring;
        const side = (pt) => (pt[0] - secOx) * secAxes.nx + (pt[1] - secOy) * secAxes.ny;
        const out = [];
        for (let i = 0; i < ring.length; i++) {
          const cur = ring[i], prev = ring[(i + ring.length - 1) % ring.length];
          const sc = side(cur), sp = side(prev);
          if (sc >= 0) {
            if (sp < 0) { const t = sp / (sp - sc); out.push([prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t]); }
            out.push(cur);
          } else if (sp >= 0) {
            const t = sp / (sp - sc);
            out.push([prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t]);
          }
        }
        return out;
      };

      for (const rawQ of analysis.shadows) {
        const q = clipHalf(rawQ);
        if (!q || q.length < 3) continue;
        let insideAll = true;
        for (const [qx, qy] of q) {
          const ok = this.state.shape === 'square'
            ? (Math.abs(qx) <= r && Math.abs(qy) <= r)
            : (qx * qx + qy * qy <= r * r);
          if (!ok) { insideAll = false; break; }
        }
        if (insideAll) {
          shFeats.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [closeRing(q.map((p) => this.toLngLat(p)))] } });
        } else {
          try {
            const inter = polygonClipping.intersection([closeRing(q)], clipBox);
            for (const poly of inter) {
              if (poly[0]?.length >= 4) shFeats.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [closeRing(poly[0].map((p) => this.toLngLat(p)))] } });
            }
          } catch {}
        }
      }
    }
    this.map.getSource('fa-shadows')?.setData({ type: 'FeatureCollection', features: shFeats });
  }

  _drawWindFlowCanvas(tctx, analysis, r, pulsePhase = 0) {
    const wf = analysis.windField;
    if (!wf?.streamlines?.length) return;
    const toPx = (x, y) => [480 + (x / r) * 480, 480 - (y / r) * 480];
    const u0 = Math.max(0.5, wf.windSpeedMs || 2.6);
    tctx.lineCap = 'round';
    tctx.lineJoin = 'round';

    const drawSplineSlice = (pts, startIdx, endIdx) => {
      if (endIdx - startIdx < 2) return;
      tctx.beginPath();
      const p0 = toPx(pts[startIdx][0], pts[startIdx][1]);
      tctx.moveTo(p0[0], p0[1]);
      for (let i = startIdx + 1; i < endIdx - 1; i++) {
        const [x1, y1] = toPx(pts[i][0], pts[i][1]);
        const [x2, y2] = toPx(pts[i + 1][0], pts[i + 1][1]);
        tctx.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
      }
      const pn = toPx(pts[endIdx - 1][0], pts[endIdx - 1][1]);
      tctx.lineTo(pn[0], pn[1]);
    };

    const drawChevron = (a, b, size = 4.2, strokeCol = '#1e465c', alpha = 0.9) => {
      const [x1, y1] = toPx(a[0], a[1]);
      const [x2, y2] = toPx(b[0], b[1]);
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 1.5) return;
      const ux = dx / len, uy = dy / len;
      const px = -uy, py = ux;
      tctx.save();
      tctx.strokeStyle = strokeCol;
      tctx.globalAlpha = alpha;
      tctx.lineWidth = 1.25;
      tctx.beginPath();
      tctx.moveTo(x2 - ux * size + px * (size * 0.58), y2 - uy * size + py * (size * 0.58));
      tctx.lineTo(x2, y2);
      tctx.lineTo(x2 - ux * size - px * (size * 0.58), y2 - uy * size - py * (size * 0.58));
      tctx.stroke();
      tctx.restore();
    };

    const arrowAlpha = Math.max(0.15, Math.min(1, Number(this.state.sim?.arrowOpacity ?? 0.68)));

    // Pass 1: Dense precision-curved single-color streamlines + inline chevron arrowheads
    for (const s of wf.streamlines) {
      const n = s.pts.length;
      const ratio = s.avgSpeed / u0;
      const col = ratio < 0.72 ? '#4d768d' : ratio < 1.05 ? '#26536b' : '#163c50';
      drawSplineSlice(s.pts, 0, n);
      tctx.strokeStyle = col;
      tctx.globalAlpha = (ratio < 0.75 ? 0.68 : 0.92) * arrowAlpha;
      tctx.lineWidth = ratio < 0.85 ? 0.95 : ratio < 1.15 ? 1.2 : 1.42;
      tctx.stroke();

      if (n >= 16) {
        const mid = Math.floor(n * 0.55);
        drawChevron(s.pts[mid - 1], s.pts[mid], 4.2, col, Math.min(1, 0.95 * arrowAlpha));
      }
      if (n >= 30) {
        const tail = n - 3;
        drawChevron(s.pts[tail - 1], s.pts[tail], 4.0, col, Math.min(1, 0.92 * arrowAlpha));
      }

      // Pass 2: Animated downstream pulse travelling along streamline (msndiagram scrollytelling feel)
      const head = Math.floor(((pulsePhase + (s.phase || 0)) % 1) * Math.max(8, n - 4)) + 3;
      const pStart = Math.max(0, head - Math.max(4, Math.floor(n * 0.22)));
      const pEnd = Math.min(n, head + 1);
      if (pEnd - pStart >= 3) {
        drawSplineSlice(s.pts, pStart, pEnd);
        tctx.strokeStyle = '#0e4a67';
        tctx.globalAlpha = Math.min(1, 0.98 * arrowAlpha);
        tctx.lineWidth = 1.95;
        tctx.stroke();
      }
    }
    tctx.globalAlpha = 1;

    // Pass 3: Pure Single-Color Gold/Ochre Incoming Prevailing Wind Entry Arrow (ZERO white border)
    const fromDeg = wf.windFromDeg ?? 135;
    const fromAng = (fromDeg * Math.PI) / 180 - Math.PI / 2;
    const startR = 456, endR = 382;
    const sx = 480 + Math.cos(fromAng) * startR;
    const sy = 480 + Math.sin(fromAng) * startR;
    const ex = 480 + Math.cos(fromAng) * endR;
    const ey = 480 + Math.sin(fromAng) * endR;
    const ux = (ex - sx) / Math.max(1, startR - endR);
    const uy = (ey - sy) / Math.max(1, startR - endR);
    const ax = -uy, ay = ux;

    tctx.save();
    tctx.globalAlpha = Math.min(1, 1.05 * arrowAlpha);
    tctx.strokeStyle = '#c98a1a';
    tctx.lineWidth = 3.2;
    tctx.beginPath(); tctx.moveTo(sx, sy); tctx.lineTo(ex - ux * 12, ey - uy * 12); tctx.stroke();
    tctx.beginPath();
    tctx.moveTo(ex, ey);
    tctx.lineTo(ex - ux * 18 + ax * 8.5, ey - uy * 18 + ay * 8.5);
    tctx.lineTo(ex - ux * 13.5, ey - uy * 13.5);
    tctx.lineTo(ex - ux * 18 - ax * 8.5, ey - uy * 18 - ay * 8.5);
    tctx.closePath();
    tctx.fillStyle = '#c98a1a';
    tctx.fill();
    tctx.restore();
  }

  _syncWindPulseLoop(analysis, coords) {
    const active = this.state.activeDiagram === 'flow-2d'
      && analysis?.windField?.streamlines?.length
      && this.state.activeStudioTab !== 'stack'
      && this.state.activeStudioTab !== 'laser';
    if (!active) {
      if (this._windRafId) {
        cancelAnimationFrame(this._windRafId);
        this._windRafId = null;
      }
      return;
    }
    this._windAnimCtx = { analysis, coords };
    if (this._windRafId) return;
    let lastDraw = 0;
    const tick = (now) => {
      const stillOn = this.state.activeDiagram === 'flow-2d'
        && this.state.activeStudioTab !== 'stack'
        && this.state.activeStudioTab !== 'laser';
      if (!stillOn) {
        this._windRafId = null;
        return;
      }
      if (now - lastDraw >= 65) {
        lastDraw = now;
        this._windPulsePhase = ((now * 0.00042) % 1);
        const cur = this._windAnimCtx;
        if (cur?.analysis?.windField) {
          const tc = this.topSimCanvas;
          const tctx = tc.getContext('2d');
          const r = this.state.radiusM;
          tctx.clearRect(0, 0, tc.width, tc.height);
          tctx.save();
          tctx.scale(2, 2);
          this._clipCanvasToBoundary(tctx, 960, r);
          this._drawWindFlowCanvas(tctx, cur.analysis, r, this._windPulsePhase);
          tctx.restore();
          this.map.getSource('fa-sim-top-img')?.updateImage({ url: tc.toDataURL('image/png'), coordinates: cur.coords });
        }
      }
      this._windRafId = requestAnimationFrame(tick);
    };
    this._windRafId = requestAnimationFrame(tick);
  }

  _syncRotationLock() {
    if (!this.map) return;
    const allowOrbit = this.state.viewMode === '3d' || this.state.activeStudioTab === 'stack';
    if (allowOrbit) {
      this.map.dragRotate?.enable();
      this.map.touchZoomRotate?.enableRotation();
      this.map.keyboard?.enableRotation?.();
    } else {
      this.map.dragRotate?.disable();
      this.map.touchZoomRotate?.disableRotation();
      this.map.keyboard?.disableRotation?.();
    }
  }

  _syncStackIsolation() {
    if (!this.map) return;
    this._syncRotationLock();
    const inStack = this.state.activeStudioTab === 'stack';
    const allFa = [
      'fa-paper-fill', 'fa-grid-line', 'fa-landuse-fill',
      'fa-water-fill', 'fa-water-outline', 'fa-green-fill',
      'fa-sim-layer', 'fa-roads-casing', 'fa-roads-fill', 'fa-walk-line',
      'fa-trees-fill', 'fa-trees-outline', 'fa-trees-3d-trunk', 'fa-trees-3d-crown', 'fa-shadows-fill',
      'fa-buildings-2d', 'fa-buildings-outline', 'fa-buildings-3d',
      'fa-pois-dots', 'fa-sim-top-layer',
      'fa-plot-ghost', 'fa-plot-fill', 'fa-plot-line', 'fa-plot-cross', 'fa-plot-pts', 'fa-loaded-ref', 'fa-section-line', 'fa-section-pts',
      'fa-outer-mask-fill', 'fa-site-ring', 'fa-center-dot',
    ];
    if (inStack) {
      for (const id of allFa) {
        if (this.map.getLayer(id)) this.map.setLayoutProperty(id, 'visibility', 'none');
      }
      this._syncPlotDimPills();
      return;
    }
    const is3d = this.state.viewMode === '3d';
    for (const id of allFa) {
      if (!this.map.getLayer(id)) continue;
      if (id === 'fa-sim-top-layer') continue; // controlled by _updateSimOverlay
      if (id === 'fa-buildings-3d' || id === 'fa-trees-3d-trunk' || id === 'fa-trees-3d-crown') this.map.setLayoutProperty(id, 'visibility', is3d ? 'visible' : 'none');
      else if (id === 'fa-buildings-2d' || id === 'fa-buildings-outline' || id === 'fa-trees-fill' || id === 'fa-trees-outline') this.map.setLayoutProperty(id, 'visibility', is3d ? 'none' : 'visible');
      else this.map.setLayoutProperty(id, 'visibility', 'visible');
    }
    this._syncPlotDimPills();
  }

  getCameraDistance(H = 800) {
    return this.map?.transform?.cameraToCenterDistance || H * 1.5;
  }

  syncStackCamera({ cx, cyBottom, plateR, tiltDeg, rotDeg }) {
    if (!this.ready || !this.map || this.state.activeStudioTab !== 'stack') return;
    if (!Number.isFinite(cx) || !Number.isFinite(cyBottom) || !Number.isFinite(plateR) || plateR <= 4) return;
    const rect = this.map.getContainer().getBoundingClientRect();
    const W = Math.max(200, Math.round(rect.width || window.innerWidth || 900));
    const H = Math.max(200, Math.round(rect.height || window.innerHeight || 700));
    const pitch = Math.max(0, Math.min(82, 90 - (Number.isFinite(tiltDeg) ? tiltDeg : 35)));
    const bearing = Number.isFinite(rotDeg) ? rotDeg : -14;

    // Native MapLibre camera padding pins [lon, lat] (Hoan Kiem Lake) EXACTLY at (cx, cyBottom) with zero horizon drift
    const dx = cx - W * 0.5;
    const dy = cyBottom - H * 0.5;
    const safePad = (v, lim) => (Number.isFinite(v) ? Math.max(0, Math.min(Math.max(0, lim), Math.round(v))) : 0);
    const pad = {
      left: dx >= 0 ? safePad(dx * 2, W - 80) : 0,
      right: dx < 0 ? safePad(-dx * 2, W - 80) : 0,
      top: dy >= 0 ? safePad(dy * 2, H - 80) : 0,
      bottom: dy < 0 ? safePad(-dy * 2, H - 80) : 0,
    };

    const earthCirc = 40075016.686 * Math.cos((this.state.lat * Math.PI) / 180);
    let zoom = Math.log2(Math.max(1e-6, (plateR * earthCirc) / (512 * Math.max(50, this.state.radiusM || 500))));
    if (!Number.isFinite(zoom)) zoom = 15;
    zoom = Math.max(4, Math.min(20, zoom));

    const rad = (bearing * Math.PI) / 180;
    const rxM = Math.cos(rad) * this.state.radiusM;
    const ryM = -Math.sin(rad) * this.state.radiusM;
    for (let iter = 0; iter < 4; iter++) {
      this.map.jumpTo({
        center: [this.state.lon, this.state.lat],
        padding: pad,
        zoom,
        pitch,
        bearing,
      });
      const p0 = this.map.project([this.state.lon, this.state.lat]);
      const pR = this.map.project(this.toLngLat([rxM, ryM]));
      const actualR = Math.hypot(pR.x - p0.x, pR.y - p0.y);
      if (Number.isFinite(actualR) && actualR > 6 && Math.abs(actualR - plateR) > 0.35) {
        zoom = Math.max(4, Math.min(20, zoom + Math.log2(plateR / actualR)));
      } else {
        break;
      }
    }
    this.callbacks.onBearingChanged?.(bearing);
    this.callbacks.onZoomChanged?.(zoom);
  }

  restoreDefaultCamera() {
    if (!this.ready || !this.map) return;
    if (this.state.viewMode === '3d') {
      this.map.easeTo({ center: [this.state.lon, this.state.lat], padding: { top: 0, bottom: 0, left: 0, right: 0 }, pitch: 55, bearing: -18, zoom: 16.0, duration: 480 });
      this.callbacks.onBearingChanged?.(-18);
    } else {
      this.map.easeTo({ center: [this.state.lon, this.state.lat], padding: { top: 0, bottom: 0, left: 0, right: 0 }, pitch: 0, bearing: 0, zoom: 16.0, duration: 480 });
      this.callbacks.onBearingChanged?.(0);
    }
  }

  updateSitePickerOnly() {
    if (!this.ready || !this.map) return;
    const bXY = this._getBoundaryXY();
    const bLngLat = closeRing(bXY.map((p) => this.toLngLat(p)));
    const worldRing = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
    this.map.getSource('fa-paper')?.setData({
      type: 'FeatureCollection',
      features: [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [bLngLat] } }],
    });
    this.map.getSource('fa-outer-mask')?.setData(
      this.state.base.showMask
        ? { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [worldRing, bLngLat] } }] }
        : { type: 'FeatureCollection', features: [] }
    );
    this.map.getSource('fa-center-pt')?.setData(
      this.state.base.showCenter
        ? { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [this.state.lon, this.state.lat] } }] }
        : { type: 'FeatureCollection', features: [] }
    );
    const hasClosedPoly = this.state.shape === 'polygon' && this.state.sitePolygon?.length >= 3;
    this.map.setPaintProperty('fa-paper-fill', 'fill-color', hasClosedPoly && !this.state.features.length ? '#e11d48' : '#f5f5f4');
    this.map.setPaintProperty('fa-paper-fill', 'fill-opacity', this.state.features.length ? (this.state.base.paperColor === 'transparent' ? 0 : 0.97) : (hasClosedPoly ? 0.16 : 0.04));
    this.map.setPaintProperty('fa-outer-mask-fill', 'fill-color', this.state.base.maskColor || '#ffffff');
    this.map.setPaintProperty('fa-outer-mask-fill', 'fill-opacity', 0.28);
    this.map.setPaintProperty('fa-site-ring', 'line-opacity', this.state.base.showBoundary === false ? 0 : 1);
    this.map.setPaintProperty('fa-site-ring', 'line-width', hasClosedPoly ? 2.4 : 1.4);
    this.map.setPaintProperty('fa-site-ring', 'line-color', hasClosedPoly ? '#e11d48' : (this.state.base.boundaryColor || '#27272a'));
    if (!this.state.features.length) {
      const emptyFc = { type: 'FeatureCollection', features: [] };
      for (const s of ['fa-landuse', 'fa-water', 'fa-green', 'fa-roads', 'fa-walk', 'fa-trees', 'fa-trees-trunks', 'fa-shadows', 'fa-buildings', 'fa-pois']) {
        this.map.getSource(s)?.setData(emptyFc);
      }
    }
    this._updateVectorSourcesPlotOnly();
  }

  _pointInPoly(px, py, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi) inside = !inside;
    }
    return inside;
  }

  _updateVectorSourcesPlotOnly() {
    if (!this.map?.getSource('fa-plot')) return;
    const plotCol = this.state.plot?.color || '#e11d48';
    const plotFillOp = Number.isFinite(Number(this.state.plot?.fillOpacity)) ? Number(this.state.plot.fillOpacity) : 0.36;
    this.map.setPaintProperty('fa-plot-ghost', 'line-color', plotCol);
    this.map.setPaintProperty('fa-plot-fill', 'fill-color', plotCol);
    this.map.setPaintProperty('fa-plot-fill', 'fill-opacity', plotFillOp);
    this.map.setPaintProperty('fa-plot-line', 'line-color', plotCol);
    this.map.setPaintProperty('fa-plot-cross', 'line-color', plotCol);
    this.map.setPaintProperty('fa-plot-pts', 'circle-stroke-color', plotCol);
    const plotFeatures = [];
    const midLabels = [];
    if (this._plotGhostRing?.length >= 3) {
      plotFeatures.push({
        type: 'Feature',
        properties: { kind: 'ghost' },
        geometry: { type: 'LineString', coordinates: closeRing(this._plotGhostRing.map((p) => this.toLngLat(p))) },
      });
    }
    const lc = this.state.loadedCenter;
    if (lc && Math.hypot((lc.lat - this.state.lat) * 111320, (lc.lon - this.state.lon) * 104000) > 6) {
      const dLat = 6 / 111320;
      const dLon = 6 / (111320 * Math.max(0.2, Math.cos((lc.lat * Math.PI) / 180)));
      plotFeatures.push({ type: 'Feature', properties: { kind: 'loaded-ref' }, geometry: { type: 'LineString', coordinates: [[lc.lon - dLon, lc.lat], [lc.lon + dLon, lc.lat]] } });
      plotFeatures.push({ type: 'Feature', properties: { kind: 'loaded-ref' }, geometry: { type: 'LineString', coordinates: [[lc.lon, lc.lat - dLat], [lc.lon, lc.lat + dLat]] } });
    }
    if (this.state.plot?.placed && this.state.plot.ring?.length >= 3) {
      const ringXY = this.state.plot.ring;
      const closedLL = closeRing(ringXY.map((p) => this.toLngLat(p)));
      plotFeatures.push({
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [closedLL] },
      });
      plotFeatures.push({
        type: 'Feature',
        properties: { kind: 'edge' },
        geometry: { type: 'LineString', coordinates: closedLL },
      });
      if (this.drawMode === 'plot-poly') {
        for (const p of ringXY) {
          plotFeatures.push({
            type: 'Feature',
            properties: { kind: 'vertex' },
            geometry: { type: 'Point', coordinates: this.toLngLat(p) },
          });
        }
      }
      {
        let sx = 0, sy = 0;
        for (const [px, py] of ringXY) { sx += px; sy += py; }
        const cx = sx / ringXY.length, cy = sy / ringXY.length;
        this._plotCenterLL = this.toLngLat([cx, cy]);
        plotFeatures.push({ type: 'Feature', properties: { kind: 'cross' }, geometry: { type: 'LineString', coordinates: [this.toLngLat([cx - 6, cy]), this.toLngLat([cx + 6, cy])] } });
        plotFeatures.push({ type: 'Feature', properties: { kind: 'cross' }, geometry: { type: 'LineString', coordinates: [this.toLngLat([cx, cy - 6]), this.toLngLat([cx, cy + 6])] } });
      }
      if (this.state.plot.showDims !== false) {
        let cx = 0, cy = 0;
        for (const p of ringXY) { cx += p[0]; cy += p[1]; }
        cx /= ringXY.length; cy /= ringXY.length;
        for (let i = 0; i < ringXY.length; i++) {
          const a = ringXY[i], b = ringXY[(i + 1) % ringXY.length];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (len < 2) continue;
          const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
          let outX = -(b[1] - a[1]) / len, outY = (b[0] - a[0]) / len;
          if ((mid[0] - cx) * outX + (mid[1] - cy) * outY < 0) { outX = -outX; outY = -outY; }
          const outPt = [mid[0] + outX * 14, mid[1] + outY * 14];
          const lbl = `${len.toFixed(1).replace(/\.0$/, '')} m`;
          midLabels.push({
            lngLat: this.toLngLat(mid),
            aLL: this.toLngLat(a),
            bLL: this.toLngLat(b),
            outLL: this.toLngLat(outPt),
            label: lbl,
            color: plotCol,
          });
        }
      }
    }
    this._plotMidLabels = midLabels;
    if (!this.state.plot?.placed) this._plotCenterLL = null;
    this.map.getSource('fa-plot').setData({ type: 'FeatureCollection', features: plotFeatures });
    this._syncPlotDimPills();
  }

  _syncPlotDimPills() {
    const host = document.getElementById('plot-dims-overlay');
    if (!host || !this.map) return;
    if ((!this._plotMidLabels?.length && !this._plotCenterLL) || this.state.activeStudioTab === 'stack' || this.state.activeStudioTab === 'laser') {
      host.innerHTML = '';
      return;
    }
    const hideEdgeDimPills = this.state.activeDiagram === 'site-edge';
    const items = (hideEdgeDimPills ? [] : (this._plotMidLabels || [])).map((item) => {
      const pt = this.map.project(item.lngLat);
      let x = pt.x, y = pt.y;
      if (item.aLL && item.bLL && item.outLL) {
        const pA = this.map.project(item.aLL);
        const pB = this.map.project(item.bLL);
        const pOut = this.map.project(item.outLL);
        const pxLen = Math.hypot(pB.x - pA.x, pB.y - pA.y);
        if (pxLen < 56) {
          const ox = pOut.x - pt.x, oy = pOut.y - pt.y;
          const oLen = Math.hypot(ox, oy) || 1;
          const push = Math.min(20, (56 - pxLen) * 0.44);
          x += (ox / oLen) * push;
          y += (oy / oLen) * push;
        }
      }
      return { x, y, label: item.label, color: item.color };
    });
    // Gentle 2-pass screen-space separation so compact 50x80m pills never collide when zoomed out
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const dx = items[j].x - items[i].x;
          const dy = items[j].y - items[i].y;
          if (Math.abs(dx) < 46 && Math.abs(dy) < 22) {
            const pushX = dx === 0 ? 0 : Math.sign(dx) * (46 - Math.abs(dx)) * 0.55;
            const pushY = dy === 0 ? (j % 2 === 0 ? 11 : -11) : Math.sign(dy) * (22 - Math.abs(dy)) * 0.55;
            items[i].x -= pushX * 0.5; items[j].x += pushX * 0.5;
            items[i].y -= pushY * 0.5; items[j].y += pushY * 0.5;
          }
        }
      }
    }
    let html = items.map((it) => `<div class="fa-plot-pill" style="left:${it.x.toFixed(1)}px;top:${it.y.toFixed(1)}px;border-color:${it.color};color:${it.color}">${it.label}</div>`).join('');
    if (this.state.plot?.placed && this._plotCenterLL) {
      const cPt = this.map.project(this._plotCenterLL);
      const pCol = this.state.plot?.color || '#e11d48';
      html += `<div style="position:absolute;left:${cPt.x.toFixed(1)}px;top:${cPt.y.toFixed(1)}px;pointer-events:none;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center">
        <div style="background:rgba(255,255,255,0.94);border:1.5px solid ${pCol};color:${pCol};font-size:10.5px;font-weight:800;letter-spacing:0.06em;padding:2px 8px;border-radius:5px;white-space:nowrap;box-shadow:0 2px 8px rgba(15,23,42,0.16)">KHU ĐẤT</div>
        <div style="width:1.5px;height:28px;background:${pCol}"></div>
        <div style="width:6px;height:6px;border-radius:50%;background:${pCol};border:1.5px solid #fff;margin-top:-3px"></div>
      </div>`;
    }
    host.innerHTML = html;
  }

  renderDiagram(forceVectors = true) {
    const analysis = computeDiagramAnalysis(this.state);
    this.state.lastAnalysis = analysis;
    if (this.ready) {
      this._applyContextStyle();
      if (forceVectors) this._updateVectorSources();
      this._updateSimOverlay(analysis);
      this._syncStackIsolation();
    }
    return analysis;
  }

  setViewDimension(dim, skipEase = false) {
    this.state.viewMode = dim;
    if (!this.ready) return;
    const inStack = this.state.activeStudioTab === 'stack';
    if (dim === '3d') {
      document.body.classList.add('view-3d');
      this.map.setLayoutProperty('fa-buildings-2d', 'visibility', 'none');
      this.map.setLayoutProperty('fa-buildings-outline', 'visibility', 'none');
      this.map.setLayoutProperty('fa-buildings-3d', 'visibility', inStack ? 'none' : 'visible');
      this.map.setLayoutProperty('fa-trees-fill', 'visibility', 'none');
      this.map.setLayoutProperty('fa-trees-outline', 'visibility', 'none');
      this.map.setLayoutProperty('fa-trees-3d-trunk', 'visibility', inStack ? 'none' : 'visible');
      this.map.setLayoutProperty('fa-trees-3d-crown', 'visibility', inStack ? 'none' : 'visible');
      this._syncRotationLock();
      if (!skipEase) {
        const key = this.state.projKey || 'isometric';
        const p = CAM_PROJECTIONS[key] || CAM_PROJECTIONS.isometric;
        try { this.map.setVerticalFieldOfView?.(p.fov); } catch {}
        this.map.stop();
        this.map.easeTo({ pitch: p.pitch, bearing: p.bearing, zoom: Math.max(15.2, this.map.getZoom()), duration: 420 });
      }
    } else {
      document.body.classList.remove('view-3d');
      this.map.setLayoutProperty('fa-buildings-3d', 'visibility', 'none');
      this.map.setLayoutProperty('fa-buildings-2d', 'visibility', inStack ? 'none' : 'visible');
      this.map.setLayoutProperty('fa-buildings-outline', 'visibility', inStack ? 'none' : 'visible');
      this.map.setLayoutProperty('fa-trees-3d-trunk', 'visibility', 'none');
      this.map.setLayoutProperty('fa-trees-3d-crown', 'visibility', 'none');
      this.map.setLayoutProperty('fa-trees-fill', 'visibility', inStack ? 'none' : 'visible');
      this.map.setLayoutProperty('fa-trees-outline', 'visibility', inStack ? 'none' : 'visible');
      this._syncRotationLock();
      if (!skipEase) {
        try { this.map.setVerticalFieldOfView?.(36.87); } catch {}
        this.map.stop();
        this.map.easeTo({ pitch: 0, bearing: 0, duration: 380 });
      }
      this.callbacks.onBearingChanged?.(0);
    }
  }

  setProjection(key) {
    const k = CAM_PROJECTIONS[key] ? key : 'isometric';
    const p = CAM_PROJECTIONS[k];
    this.state.projKey = k;
    if (this.state.viewMode !== '3d') this.setViewDimension('3d', true);
    if (!this.map) return;
    try { this.map.setVerticalFieldOfView?.(p.fov); } catch {}
    this.map.stop();
    this.map.easeTo({ pitch: p.pitch, bearing: p.bearing, duration: 380 });
    this.callbacks.onBearingChanged?.(p.bearing);
  }

  resetNorth() { this.map?.easeTo({ bearing: 0, duration: 380 }); this.callbacks.onBearingChanged?.(0); }
  resetTilt() {
    if (this.state.viewMode === '3d') {
      const p = CAM_PROJECTIONS[this.state.projKey || 'isometric'] || CAM_PROJECTIONS.isometric;
      try { this.map?.setVerticalFieldOfView?.(p.fov); } catch {}
      this.map?.easeTo({ pitch: p.pitch, bearing: p.bearing, duration: 420 });
    } else this.centerOnSite();
  }
  centerOnSite() { this.map?.easeTo({ center: [this.state.lon, this.state.lat], zoom: 16.0, duration: 380 }); }
  zoomDelta(d) { this.map?.zoomTo(this.map.getZoom() + d, { duration: 220 }); }

  startDrawing(mode) {
    this.drawMode = mode; this.drawPts = []; this._drawCursorLL = null; this._drawCursorPt = null;
    this.map.getCanvas().style.cursor = 'crosshair'; this.map.doubleClickZoom.disable();
    this._updateDrawPreview();
    this.callbacks.onDrawProgress?.(this.drawMode, 0, null);
  }
  cancelDrawing() {
    this.drawMode = null; this.drawPts = []; this._drawCursorLL = null; this._drawCursorPt = null;
    if (this.map) { this.map.getCanvas().style.cursor = ''; this.map.doubleClickZoom.enable(); }
    this._updateDrawPreview();
    this.callbacks.onDrawProgress?.(null, 0, null);
  }
  undoDrawingPoint() {
    if (!this.drawMode || !this.drawPts.length) return;
    this.drawPts.pop();
    this._updateDrawPreview();
    this.callbacks.onDrawProgress?.(this.drawMode, this.drawPts.length, null);
  }
  addDrawingLatLon(lat, lon) {
    if (!this.drawMode) this.startDrawing('site-poly');
    this.drawPts.push({ lat, lng: lon });
    this._updateDrawPreview();
    this.callbacks.onDrawProgress?.(this.drawMode, this.drawPts.length, null);
  }
  _handleClick(ev) {
    if (this.drawMode) {
      if (this.drawPts.length >= 3 && this.map) {
        const p0 = this.map.project([this.drawPts[0].lng, this.drawPts[0].lat]);
        const px = ev.point;
        if (Math.hypot(p0.x - px.x, p0.y - px.y) < 15) {
          this.finishDrawing();
          return;
        }
      }
      this.drawPts.push(ev.lngLat);
      this._updateDrawPreview();
      this.callbacks.onDrawProgress?.(this.drawMode, this.drawPts.length, null);
      return;
    }
    // Prevent accidental clicks inside an already-loaded diagram, while allowing clicks outside to pick a new AREA
    if (this.state.features?.length > 0 && this.state.loadedCenter) {
      const cosL = Math.cos((this.state.loadedCenter.lat * Math.PI) / 180);
      const dx = (ev.lngLat.lng - this.state.loadedCenter.lon) * 111320 * cosL;
      const dy = (ev.lngLat.lat - this.state.loadedCenter.lat) * 111320;
      if (Math.hypot(dx, dy) <= (this.state.radiusM || 500) * 1.05) return;
    }
    this.callbacks.onSitePicked?.({ lat: ev.lngLat.lat, lon: ev.lngLat.lng });
  }
  _updateDrawPreview() {
    if (!this.map) return;
    const srcId = 'fa-draw-preview';
    const features = [];
    let liveStats = null;
    if (this.drawMode && this.drawPts.length) {
      const coords = this.drawPts.map((p) => [p.lng, p.lat]);
      if (this._drawCursorLL) coords.push([this._drawCursorLL.lng, this._drawCursorLL.lat]);
      if (coords.length >= 3) {
        features.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...coords, coords[0]]] } });
        features.push({ type: 'Feature', properties: { closing: true }, geometry: { type: 'LineString', coordinates: [coords[coords.length - 1], coords[0]] } });
      }
      if (coords.length >= 2) features.push({ type: 'Feature', properties: { closing: false }, geometry: { type: 'LineString', coordinates: coords } });
      this.drawPts.forEach((p, idx) => {
        features.push({ type: 'Feature', properties: { first: idx === 0 && this.drawPts.length >= 3 }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } });
      });
      if (this._drawCursorLL && this._drawCursorPt) {
        const xyPts = coords.map(([lng, lat]) => this.toLocalXY({ lng, lat }));
        const last = xyPts[xyPts.length - 1], prev = xyPts[xyPts.length - 2];
        const segM = prev ? Math.hypot(last[0] - prev[0], last[1] - prev[1]) : 0;
        let area2 = 0;
        if (xyPts.length >= 3) {
          for (let i = 0; i < xyPts.length; i++) {
            const [x1, y1] = xyPts[i], [x2, y2] = xyPts[(i + 1) % xyPts.length];
            area2 += x1 * y2 - x2 * y1;
          }
        }
        liveStats = { x: this._drawCursorPt.x, y: this._drawCursorPt.y, segM, areaM2: Math.abs(area2) * 0.5, count: this.drawPts.length };
      }
    }
    this.callbacks.onDrawProgress?.(this.drawMode, this.drawPts.length, liveStats);
    const fc = { type: 'FeatureCollection', features };
    const src = this.map.getSource(srcId);
    if (src) { src.setData(fc); return; }
    if (!this.map.isStyleLoaded()) return;
    this.map.addSource(srcId, { type: 'geojson', data: fc });
    this.map.addLayer({ id: `${srcId}-fill`, type: 'fill', source: srcId, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#e11d48', 'fill-opacity': 0.16 } });
    this.map.addLayer({ id: `${srcId}-close`, type: 'line', source: srcId, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'closing'], true]], paint: { 'line-color': '#e11d48', 'line-width': 1.8, 'line-dasharray': [3, 3] } });
    this.map.addLayer({ id: `${srcId}-line`, type: 'line', source: srcId, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['!=', ['get', 'closing'], true]], paint: { 'line-color': '#e11d48', 'line-width': 2.2, 'line-dasharray': [4, 3] } });
    this.map.addLayer({ id: `${srcId}-pts`, type: 'circle', source: srcId, filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': ['case', ['boolean', ['get', 'first'], false], 7, 4.5], 'circle-color': ['case', ['boolean', ['get', 'first'], false], '#fef2f2', '#ffffff'], 'circle-stroke-color': '#e11d48', 'circle-stroke-width': 2.2 } });
  }
  finishDrawing() {
    if (!this.drawMode) return;
    const mode = this.drawMode, ptsXY = this.drawPts.map((ll) => this.toLocalXY(ll));
    while (ptsXY.length >= 4) {
      const a = ptsXY[ptsXY.length - 1], b = ptsXY[ptsXY.length - 2];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 2.0) ptsXY.pop();
      else break;
    }
    this.drawMode = null; this.drawPts = []; this._drawCursorLL = null; this._drawCursorPt = null; this.map.getCanvas().style.cursor = ''; this.map.doubleClickZoom.enable();
    this._updateDrawPreview();
    this.callbacks.onDrawProgress?.(null, ptsXY.length, null);
    if (ptsXY.length >= 2) this.callbacks.onDrawFinished?.(mode, ptsXY);
  }

  captureViewportCanvas(targetPx = 4096) {
    if (!this.map || !this.ready) return null;
    try { this.map.triggerRepaint(); } catch {}
    const glCanvas = this.map.getCanvas();
    if (!glCanvas || !glCanvas.width || !glCanvas.height) return null;

    const pts = this._getBoundaryXY();
    const projPts = pts.map(([x, y]) => this.map.project(this.toLngLat([x, y])));
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const sp of projPts) {
      if (sp.x < minX) minX = sp.x;
      if (sp.x > maxX) maxX = sp.x;
      if (sp.y < minY) minY = sp.y;
      if (sp.y > maxY) maxY = sp.y;
    }
    const is3d = this.state.viewMode === '3d';
    const plinthCssH = is3d ? Math.max(12, (maxY - minY) * 0.065) : 0;
    if (is3d) {
      minY -= Math.max(20, (maxY - minY) * 0.07);
      maxY += plinthCssH;
    }

    const cssW = glCanvas.clientWidth || glCanvas.width;
    const cssH = glCanvas.clientHeight || glCanvas.height;
    const dprX = glCanvas.width / Math.max(1, cssW);
    const dprY = glCanvas.height / Math.max(1, cssH);

    let cx = (minX + maxX) * 0.5 * dprX;
    let cy = (minY + maxY) * 0.5 * dprY;
    let span = Math.max(maxX - minX, maxY - minY) * 1.08 * Math.max(dprX, dprY);

    if (!Number.isFinite(span) || span < 40) {
      span = Math.min(glCanvas.width, glCanvas.height);
      cx = glCanvas.width * 0.5;
      cy = glCanvas.height * 0.5;
    }

    const sx0 = cx - span * 0.5;
    const sy0 = cy - span * 0.5;

    const out = document.createElement('canvas');
    out.width = targetPx;
    out.height = targetPx;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetPx, targetPx);

    const srcL = Math.max(0, sx0);
    const srcT = Math.max(0, sy0);
    const srcR = Math.min(glCanvas.width, sx0 + span);
    const srcB = Math.min(glCanvas.height, sy0 + span);
    const srcW = srcR - srcL;
    const srcH = srcB - srcT;
    if (srcW > 1 && srcH > 1) {
      const dstScale = targetPx / span;
      const dstX = (srcL - sx0) * dstScale;
      const dstY = (srcT - sy0) * dstScale;
      const dstW = srcW * dstScale;
      const dstH = srcH * dstScale;
      ctx.drawImage(glCanvas, srcL, srcT, srcW, srcH, dstX, dstY, dstW, dstH);
    }

    const dstScale = targetPx / span;
    const toOut = (sp) => [(sp.x * dprX - sx0) * dstScale, (sp.y * dprY - sy0) * dstScale];

    // Draw crisp 3D Dark Soil Plinth (Đế Đất) + soft ambient ground shadow along front silhouette in 3D mode
    if (is3d && projPts.length >= 3 && plinthCssH > 2) {
      const outPts = projPts.map(toOut);
      let cOutX = 0, cOutY = 0;
      for (const [ox, oy] of outPts) { cOutX += ox; cOutY += oy; }
      cOutX /= outPts.length; cOutY /= outPts.length;
      const plinthOutH = plinthCssH * Math.max(dprX, dprY) * dstScale;

      // Soft drop shadow beneath the 3D soil plinth
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
      ctx.shadowBlur = Math.round(targetPx * 0.016);
      ctx.shadowOffsetY = Math.round(targetPx * 0.01);
      ctx.fillStyle = '#27272a';
      ctx.beginPath();
      for (let i = 0; i < outPts.length; i++) {
        const [x1, y1] = outPts[i];
        const [x2, y2] = outPts[(i + 1) % outPts.length];
        const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5;
        let nx = -(y2 - y1), ny = (x2 - x1);
        if (nx * (mx - cOutX) + ny * (my - cOutY) < 0) { nx = -nx; ny = -ny; }
        if (ny <= 0.015) continue;
        ctx.moveTo(x1, y1 + plinthOutH * 0.7);
        ctx.lineTo(x2, y2 + plinthOutH * 0.7);
        ctx.lineTo(x2, y2 + plinthOutH);
        ctx.lineTo(x1, y1 + plinthOutH);
        ctx.closePath();
      }
      ctx.fill();
      ctx.restore();

      ctx.save();
      for (let i = 0; i < outPts.length; i++) {
        const [x1, y1] = outPts[i];
        const [x2, y2] = outPts[(i + 1) % outPts.length];
        const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5;
        let nx = -(y2 - y1), ny = (x2 - x1);
        if (nx * (mx - cOutX) + ny * (my - cOutY) < 0) { nx = -nx; ny = -ny; }
        const nLen = Math.hypot(nx, ny) || 1;
        nx /= nLen; ny /= nLen;
        if (ny <= 0.015) continue;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x2, y2 + plinthOutH);
        ctx.lineTo(x1, y1 + plinthOutH);
        ctx.closePath();
        ctx.fillStyle = nx < 0 ? '#27272a' : '#3f3f46';
        ctx.fill();
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = Math.max(1, targetPx * 0.0005);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw crisp vector KHU ĐẤT callout pill + stem + edge dimension pills (matching live HTML overlay 1:1)
    if (this.state.plot?.placed && this._plotCenterLL) {
      const pCol = this.state.plot?.color || '#e11d48';
      const fontFam = '"Be Vietnam Pro", "Segoe UI", Arial, sans-serif';
      ctx.save();
      if (this.state.plot.showDims !== false && this.state.activeDiagram !== 'site-edge' && this._plotMidLabels?.length) {
        const fDim = Math.round(targetPx * 0.0095);
        ctx.font = `700 ${fDim}px ${fontFam}`;
        for (const item of this._plotMidLabels) {
          const [px, py] = toOut(this.map.project(item.lngLat));
          const tw = ctx.measureText(item.label).width;
          const pw = tw + Math.round(targetPx * 0.012);
          const ph = Math.round(targetPx * 0.018);
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.beginPath();
          ctx.roundRect(px - pw * 0.5, py - ph * 0.5, pw, ph, Math.round(ph * 0.35));
          ctx.fill();
          ctx.strokeStyle = item.color || pCol;
          ctx.lineWidth = Math.max(1.2, targetPx * 0.0008);
          ctx.stroke();
          ctx.fillStyle = item.color || pCol;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(item.label, px, py + 1);
        }
      }

      const [kx, ky] = toOut(this.map.project(this._plotCenterLL));
      const stemH = Math.round(targetPx * 0.032);
      const pillH = Math.round(targetPx * 0.024);
      const fKhu = Math.round(targetPx * 0.012);
      ctx.font = `800 ${fKhu}px ${fontFam}`;
      const kLabel = 'KHU ĐẤT';
      const pillW = ctx.measureText(kLabel).width + Math.round(targetPx * 0.022);

      // Pin dot
      ctx.beginPath();
      ctx.arc(kx, ky, Math.round(targetPx * 0.0035), 0, Math.PI * 2);
      ctx.fillStyle = pCol;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, targetPx * 0.0012);
      ctx.stroke();

      // Stem
      ctx.beginPath();
      ctx.moveTo(kx, ky);
      ctx.lineTo(kx, ky - stemH);
      ctx.strokeStyle = pCol;
      ctx.lineWidth = Math.max(2, targetPx * 0.0014);
      ctx.stroke();

      // Callout pill with soft shadow
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.18)';
      ctx.shadowBlur = Math.round(targetPx * 0.008);
      ctx.shadowOffsetY = Math.round(targetPx * 0.003);
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.beginPath();
      ctx.roundRect(kx - pillW * 0.5, ky - stemH - pillH, pillW, pillH, Math.round(pillH * 0.28));
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = pCol;
      ctx.lineWidth = Math.max(1.5, targetPx * 0.0012);
      ctx.beginPath();
      ctx.roundRect(kx - pillW * 0.5, ky - stemH - pillH, pillW, pillH, Math.round(pillH * 0.28));
      ctx.stroke();

      ctx.fillStyle = pCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(kLabel, kx, ky - stemH - pillH * 0.5 + 1);
      ctx.restore();
    }

    try {
      let hasNonWhite = false;
      for (let sy = 0.2; sy <= 0.8 && !hasNonWhite; sy += 0.15) {
        for (let sx = 0.2; sx <= 0.8; sx += 0.15) {
          const px = ctx.getImageData(Math.floor(targetPx * sx), Math.floor(targetPx * sy), 1, 1).data;
          if (px[0] < 252 || px[1] < 252 || px[2] < 252) { hasNonWhite = true; break; }
        }
      }
      if (!hasNonWhite) return null;
    } catch {}
    return out;
  }

  async captureViewportCanvasAsync(targetPx = 4096) {
    if (!this.map || !this.ready) return null;
    const prevCenter = this.map.getCenter();
    const prevZoom = this.map.getZoom();
    const prevDpr = this.map.getPixelRatio?.() || window.devicePixelRatio || 1;
    const prevShowBm = this.state.base.showBasemap;
    const prevMaskOp = this.map.getLayer('fa-outer-mask-fill') ? this.map.getPaintProperty('fa-outer-mask-fill', 'fill-opacity') : 0.28;
    const prevMaskCol = this.map.getLayer('fa-outer-mask-fill') ? this.map.getPaintProperty('fa-outer-mask-fill', 'fill-color') : '#ffffff';
    const prevCenterVis = this.map.getLayer('fa-center-dot') ? (this.map.getLayoutProperty('fa-center-dot', 'visibility') || 'visible') : 'visible';

    try {
      const glCanvas = this.map.getCanvas();
      const cssW = glCanvas.clientWidth || glCanvas.width || 1000;
      const cssH = glCanvas.clientHeight || glCanvas.height || 800;

      // 0. Boost native WebGL pixel ratio up to GPU max renderbuffer (up to 8192px) for true crisp 4K/8K export
      const gl = this.map.painter?.context?.gl;
      const maxRb = gl ? Math.min(8192, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096) : 4096;
      const maxSafeDpr = maxRb / Math.max(1, cssW, cssH);
      const desiredDpr = targetPx / Math.max(240, Math.min(cssW, cssH) * 0.84);
      const exportDpr = Math.max(prevDpr, Math.min(maxSafeDpr, Math.min(7.5, desiredDpr)));
      try {
        if (exportDpr > prevDpr) {
          this.map.setPixelRatio?.(exportDpr);
          this.map.resize();
        }
      } catch {}

      // 1. Hide basemap & force pure white outer mask so exported diagram has NO basemap background
      this.state.base.showBasemap = false;
      this._applyContextStyle();
      if (this.map.getLayer('fa-outer-mask-fill')) {
        this.map.setPaintProperty('fa-outer-mask-fill', 'fill-color', '#ffffff');
        this.map.setPaintProperty('fa-outer-mask-fill', 'fill-opacity', 1);
      }
      if (this.map.getLayer('fa-center-dot')) {
        this.map.setLayoutProperty('fa-center-dot', 'visibility', 'none');
      }

      // 2. Auto-center on site & fit entire boundary cleanly inside viewport
      const [cLon, cLat] = this.toLngLat([0, 0]);
      this.map.jumpTo({ center: [cLon, cLat] });

      const pts = this._getBoundaryXY();
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const [x, y] of pts) {
        const sp = this.map.project(this.toLngLat([x, y]));
        if (sp.x < minX) minX = sp.x; if (sp.x > maxX) maxX = sp.x;
        if (sp.y < minY) minY = sp.y; if (sp.y > maxY) maxY = sp.y;
      }
      const needW = (maxX - minX) * 1.14;
      const needH = (maxY - minY) * (this.state.viewMode === '3d' ? 1.24 : 1.14);
      const ratio = Math.max(needW / Math.max(100, cssW), needH / Math.max(100, cssH));
      if (ratio > 0.96 || ratio < 0.62) {
        const dz = Math.log2(0.84 / Math.max(0.15, ratio));
        this.map.jumpTo({ center: [cLon, cLat], zoom: Math.max(12, Math.min(18.5, prevZoom + dz)) });
      }

      await new Promise((resolve) => {
        let done = false;
        const finish = () => { if (!done) { done = true; resolve(); } };
        this.map.once('idle', finish);
        try { this.map.triggerRepaint(); } catch { finish(); }
        setTimeout(finish, 650);
      });
      return this.captureViewportCanvas(targetPx);
    } finally {
      this.state.base.showBasemap = prevShowBm;
      this._applyContextStyle();
      if (this.map.getLayer('fa-outer-mask-fill')) {
        this.map.setPaintProperty('fa-outer-mask-fill', 'fill-color', prevMaskCol || '#ffffff');
        this.map.setPaintProperty('fa-outer-mask-fill', 'fill-opacity', prevMaskOp ?? 0.28);
      }
      if (this.map.getLayer('fa-center-dot')) {
        this.map.setLayoutProperty('fa-center-dot', 'visibility', prevCenterVis);
      }
      try {
        this.map.setPixelRatio?.(prevDpr);
        this.map.resize();
      } catch {}
      this.map.jumpTo({ center: prevCenter, zoom: prevZoom });
    }
  }
}

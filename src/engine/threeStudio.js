// Three.js 3D Architectural Studio Viewer & Real Geometry Builders — FormAtlas
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { colorForHeightWeb } from './svgDiagram.js';
import { filterBuildingsOutsidePlot } from '../data/catalog.js';

export function buildArchitecturalThreeScene(state, options = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(options.dark ? '#111317' : '#f1f5f9');

  const ambient = new THREE.AmbientLight(0xffffff, 0.72);
  scene.add(ambient);

  const sun = options.solar || { east: 0.4, north: -0.5, up: 0.75 };
  const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
  dirLight.position.set(sun.east * 800, Math.max(200, sun.up * 800), -sun.north * 800);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  scene.add(dirLight);

  const root = new THREE.Group();
  root.name = 'FormAtlas_Site';

  const r = state.radiusM;
  const baseDepth = Math.max(12, Math.min(45, r * 0.025));
  const baseGeo = state.shape === 'square'
    ? new THREE.BoxGeometry(r * 2, baseDepth, r * 2)
    : new THREE.CylinderGeometry(r, r, baseDepth, 64);
  const baseMat = new THREE.MeshStandardMaterial({ color: options.dark ? '#18181b' : '#3f3f46', roughness: 0.92 });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = -baseDepth * 0.5;
  baseMesh.receiveShadow = true;
  root.add(baseMesh);

  // Water patches
  const waterMat = new THREE.MeshStandardMaterial({ color: '#5c899d', roughness: 0.25, metalness: 0.1 });
  const greenMat = new THREE.MeshStandardMaterial({ color: '#86a97b', roughness: 0.95 });

  const activeFeats = filterBuildingsOutsidePlot(state.features, state.plot);
  let addedBldg = 0;
  for (const f of activeFeats) {
    const ring = f.rings?.[0];
    if (!ring || ring.length < 3) continue;
    if (Math.hypot(f.center[0], f.center[1]) > r * 1.02) continue;

    if (f.geometry === 'Polygon' && (f.layer === 'water' || f.layer === 'green')) {
      const shape = new THREE.Shape();
      ring.forEach(([x, y], i) => {
        if (i === 0) shape.moveTo(x, -y);
        else shape.lineTo(x, -y);
      });
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, f.layer === 'water' ? waterMat : greenMat);
      m.position.y = f.layer === 'water' ? 0.25 : 0.35;
      root.add(m);
    } else if ((f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') && addedBldg < 3200) {
      addedBldg++;
      const shape = new THREE.Shape();
      ring.forEach(([x, y], i) => {
        if (i === 0) shape.moveTo(x, -y);
        else shape.lineTo(x, -y);
      });
      const h = Math.max(3, f.height || 9);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      const col = state.activeDiagram === 'height' ? colorForHeightWeb(h) : f.layer === 'heritage' ? '#d97706' : '#ffffff';
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  }

  if (state.plot?.placed && state.plot.ring?.length >= 3) {
    const pShape = new THREE.Shape();
    state.plot.ring.forEach(([x, y], i) => {
      if (i === 0) pShape.moveTo(x, -y);
      else pShape.lineTo(x, -y);
    });
    const pGeo = new THREE.ShapeGeometry(pShape);
    pGeo.rotateX(-Math.PI / 2);
    const pOp = Number.isFinite(Number(state.plot?.fillOpacity)) ? Number(state.plot.fillOpacity) : 0.36;
    const pMat = new THREE.MeshBasicMaterial({ color: state.plot.color || '#e11d48', transparent: true, opacity: pOp, side: THREE.DoubleSide });
    const pMesh = new THREE.Mesh(pGeo, pMat);
    pMesh.position.y = 0.45;
    root.add(pMesh);
  }

  scene.add(root);
  return { scene, root };
}

export class ThreeStudioModalViewer {
  constructor(container, state) {
    this.container = container;
    this.state = state;
    this.renderer = null;
    this.camera = null;
    this.controls = null;
    this.scene = null;
    this.raf = null;
  }

  mount() {
    const w = this.container.clientWidth || 880;
    const h = this.container.clientHeight || 560;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    this.renderer.shadowMap.enabled = true;
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    const { scene, root } = buildArchitecturalThreeScene(this.state, {
      dark: document.documentElement.dataset.workspaceTheme === 'dark',
      solar: this.state.lastAnalysis?.solar,
    });
    this.scene = scene;
    this.root = root;

    this.camera = new THREE.PerspectiveCamera(42, w / h, 5, 12000);
    const d = this.state.radiusM * 1.45;
    this.camera.position.set(d * 0.75, d * 0.65, d * 0.85);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 10, 0);

    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  dispose() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.controls?.dispose();
    this.renderer?.dispose();
  }
}

export function exportThreeGlbBlob(state) {
  return new Promise((resolve, reject) => {
    const { scene } = buildArchitecturalThreeScene(state, { solar: state.lastAnalysis?.solar });
    const exporter = new GLTFExporter();
    exporter.parse(
      scene,
      (res) => resolve(new Blob([res], { type: 'model/gltf-binary' })),
      (err) => reject(err),
      { binary: true }
    );
  });
}

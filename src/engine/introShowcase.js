// archiGram Unified Architectural Gradient 3D Showcase (Three.js r172)
// Visual Philosophy: Seamless Height & Radial Atmospheric Gradient Integration — Continuous Contoured Bay Terrain,
// Sculptural Massing Dissolving Smoothly into Ground Mist & Twilight Haze, Monolithic Tapered Landmarks,
// Low Sculpted Park Terraces (Zero Toy Trees), Fine Translucent 6-Layer Strata, & Smooth 8-Phase Scroll Journey.

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { xmasMusic } from './xmasMusic.js';

const CinemaFinishShader = {
  uniforms: {
    tDiffuse: { value: null },
    uDarkMode: { value: 1.0 },
    uTime: { value: 0 },
    uAspect: { value: 1.5 },
    uCursorUV: { value: new THREE.Vector2(0.56, 0.52) },
    uCursorVel: { value: new THREE.Vector2(0, 0) },
    uRipples: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0.5, 0.5, 10.0, 0.0)) },
  },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uDarkMode, uTime, uAspect;
    uniform vec2 uCursorUV, uCursorVel;
    uniform vec4 uRipples[14];
    varying vec2 vUv;
    void main() {
      vec2 aspectVec = vec2(uAspect, 1.0);
      vec2 waveOffset = vec2(0.0);
      float causticCrest = 0.0;

      // GPU Screen-Space Liquid Water Wake Refraction across 14 active cursor ripples
      for (int i = 0; i < 14; i++) {
        vec4 rp = uRipples[i];
        float age = rp.z;
        float str = rp.w;
        if (age < 1.85 && str > 0.01) {
          vec2 d = (vUv - rp.xy) * aspectVec;
          float dist = length(d);
          float front = age * 0.36;
          float packet = exp(-pow((dist - front) * 11.5, 2.0)) * exp(-age * 2.1) * str;
          float wave = sin((dist - front) * 46.0) * packet;
          vec2 dir = dist > 0.001 ? d / dist : vec2(0.0);
          waveOffset += dir * wave * 0.0048;
          causticCrest += max(0.0, wave) * str * 0.65;
        }
      }

      // Subtle silky optical meniscus right under pointer
      vec2 curD = (vUv - uCursorUV) * aspectVec;
      float curDist = length(curD);
      float meniscus = exp(-curDist * curDist * 300.0) * sin(curDist * 75.0 - uTime * 4.5);
      vec2 curDir = curDist > 0.001 ? curD / curDist : vec2(0.0);
      waveOffset += curDir * meniscus * 0.0018 + uCursorVel * exp(-curDist * curDist * 160.0) * 0.0045;
      causticCrest += max(0.0, meniscus) * 0.25;

      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);
      vec2 edgeDisp = centered * (0.0009 * r2);
      vec2 uvR = clamp(vUv + waveOffset * 1.18 + edgeDisp, 0.001, 0.999);
      vec2 uvG = clamp(vUv + waveOffset * 1.00, 0.001, 0.999);
      vec2 uvB = clamp(vUv + waveOffset * 0.84 - edgeDisp, 0.001, 0.999);

      float cr = texture2D(tDiffuse, uvR).r;
      float cg = texture2D(tDiffuse, uvG).g;
      float cb = texture2D(tDiffuse, uvB).b;
      vec3 col = vec3(cr, cg, cb);

      // Subtle luminous water-crest sheen
      vec3 prism = mix(vec3(0.42, 0.88, 1.0), vec3(0.82, 0.86, 1.0), 0.5 + 0.5 * sin(vUv.x * 8.0 + uTime * 1.8));
      col += prism * causticCrest * mix(0.05, 0.14, uDarkMode);

      vec3 ldr = clamp(col, 0.0, 1.0);
      col = max(col, 0.0) + (ldr * ldr * (3.0 - 2.0 * ldr) - ldr) * 0.12;
      float vig = clamp(1.0 - r2 * mix(0.06, 0.28, uDarkMode), 0.0, 1.0);
      gl_FragColor = vec4(col * vig, 1.0);
    }
  `,
};

const SHOWCASE_STYLES = [
  { id: 'pres-ultra', vi: 'Đô Thị Đêm', zenith: '#05061c', mid: '#0c103b', horizon: '#1e1f68', fog: '#060821', primary: '#0ea5e9', accent: '#f0abfc', cyan: '#22d3ee', warm: '#fde68a', sunset: '#ec4899', violet: '#7c3aed', water: '#06b6d4', tower: '#1e1f64', road: '#38bdf8', foliage: '#10b981', dark: true, bloom: 0.30, applyId: 'pres-ultra' },
  { id: 'pres-banxanh', vi: 'Bản Vẽ Xanh', zenith: '#02081c', mid: '#072252', horizon: '#1554ad', fog: '#03102b', primary: '#38bdf8', accent: '#e0f2fe', cyan: '#67e8f9', warm: '#fde047', sunset: '#38bdf8', violet: '#3b82f6', water: '#0ea5e9', tower: '#0e3470', road: '#bae6fd', foliage: '#14b8a6', dark: true, bloom: 0.26, applyId: 'pres-banxanh' },
  { id: 'pres-sonmai', vi: 'Sơn Mài', zenith: '#120309', mid: '#2b0915', horizon: '#6b1426', fog: '#16040b', primary: '#f59e0b', accent: '#fef08a', cyan: '#fb7185', warm: '#fde68a', sunset: '#f97316', violet: '#be123c', water: '#0d9488', tower: '#4a121c', road: '#fbbf24', foliage: '#10b981', dark: true, bloom: 0.28, applyId: 'pres-sonmai' },
  { id: 'pres-circuit', vi: 'Vi Mạch', zenith: '#020c0e', mid: '#06262a', horizon: '#0c5252', fog: '#031416', primary: '#10b981', accent: '#bef264', cyan: '#22d3ee', warm: '#fde047', sunset: '#34d399', violet: '#0d9488', water: '#06b6d4', tower: '#0a3330', road: '#a3e635', foliage: '#22c55e', dark: true, bloom: 0.28, applyId: 'pres-circuit' },
];

const QUICK_SITES = [
  { id: 'saigon-thuthiem', vi: 'Thủ Thiêm, TP. Hồ Chí Minh', tag: 'TP.HCM · Đô Thị Mới', coord: '10.7745° N · 106.7215° E' },
  { id: 'hoankiem', vi: 'Hồ Hoàn Kiếm, Hà Nội', tag: 'Hà Nội · Đô Thị Lịch Sử', coord: '21.0285° N · 105.8542° E' },
  { id: 'caurong', vi: 'Cầu Rồng, Đà Nẵng', tag: 'Đà Nẵng · Ven Sông Hàn', coord: '16.0611° N · 108.2273° E' },
];

const LAYER_CALLOUTS = [
  '01 · Ranh Nghiên Cứu',
  '02 · Khối Kiến Trúc Tích Hợp',
  '03 · Đồi Cảnh Quan Sinh Thái',
  '04 · Hạ Tầng & Cầu Dây Văng',
  '05 · Thủy Văn & Mặt Sông',
  '06 · Đế Địa Hình Liên Hoàn',
];

const CAM_KEYS = [
  { pos: [-1.45, 3.30, 11.4], look: [1.45, 1.10, 0.0], explode: 0.0, wind: 0.30, sun: 0.55 },
  { pos: [-2.85, 5.10, 15.0], look: [1.60, 0.85, -1.0], explode: 0.0, wind: 0.20, sun: 0.45 },
  { pos: [-2.25, 4.75, 13.0], look: [1.75, 2.25, 0.0], explode: 1.0, wind: 0.14, sun: 0.25 },
  { pos: [1.45, 2.15, 10.6], look: [1.65, 1.15, 0.0], explode: 0.16, wind: 0.18, sun: 0.45 },
  { pos: [-0.25, 2.85, 10.0], look: [1.75, 1.38, -0.15], explode: 0.03, wind: 1.0, sun: 0.92 },
  { pos: [2.75, 4.15, 10.8], look: [1.55, 1.20, 0.0], explode: 0.0, wind: 0.26, sun: 1.0 },
  { pos: [2.50, 2.25, 9.6], look: [1.45, 1.15, 0.1], explode: 0.0, wind: 0.34, sun: 0.65 },
  { pos: [-0.20, 6.15, 12.0], look: [0.65, 0.25, -0.2], explode: 0.0, wind: 0.20, sun: 0.50 },
];
const CAM_EXPLODES = CAM_KEYS.map((k) => k.explode);
const CAM_WINDS = CAM_KEYS.map((k) => k.wind);
const CAM_SUNS = CAM_KEYS.map((k) => k.sun);
const CAM_LIDARS = [0, 0, 0, 0.72, 0, 0, 0, 0];

const GLSL_NOISE = `
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise3(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm3(vec3 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.03 + vec3(1.7, 9.2, 4.3);
      a *= 0.5;
    }
    return v;
  }
`;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstepJS(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

const BRAND_QUOTES = [
  'Hãy ngủ khi còn có thể, vì khi thức thì bạn cũng chẳng làm được chữ nào đâu.',
  'Muốn không phải sửa đồ án nữa thì chỉ có hai cách: một là làm hoàn hảo, hai là đừng làm.',
];

const COMIC_NOTES = [
  { id: 'santa', followSanta: true, range: [0.00, 0.72], anchor: [1.1, 2.55, 0.85], layerIdx: 0, mood: 'santa_hohoho', tag: 'HO HO HO~!', tagBg: '#fca5a5', text: 'Hô hô hô~! Giao quà Noel cho mấy bạn đang chạy deadline đồ án nè ><' },
  { id: 'traffic', range: [0.72, 1.38], anchor: [0.38, 0.14, 0.65], layerIdx: 3, mood: 's2_gloom', tag: 'KẸT XE', tagBg: '#fca5a5', text: 'Á tắc đường quá zậy nè, đứng im hoài mún xỉu lun á @_@' },
  { id: 'deadline', range: [1.38, 2.04], anchor: [-0.78, 2.25, -2.42], layerIdx: 1, mood: 's3_cry', tag: 'DEADLINE', tagBg: '#fde047', text: 'Chết rùi sắp trễ giờ nộp đồ án rùi!! Save lẹ đi mấy ông ơi T_T' },
  { id: 'hamster', range: [2.04, 2.70], anchor: [0.15, 1.55, -0.45], layerIdx: 1, mood: 'hamster', tag: 'CHÂN LÝ', tagBg: '#fde047', text: 'Hãy làm chủ đồ án, đừng để đồ án làm chủ bạn!!' },
  { id: 'explode', range: [2.70, 3.36], anchor: [-1.15, 0.95, 1.25], layerIdx: 2, mood: 's1_joy', tag: 'XỊN XỈU ><', tagBg: '#bae6fd', text: 'Tách 6 lớp sa bàn nhìn đã con mắt quá trời lun á ><' },
  { id: 'laser', range: [3.36, 4.02], anchor: [0.10, 0.55, 0.15], layerIdx: 3, mood: 'happySquint', tag: 'ĐÃ QUÁ >_<', tagBg: '#d9f99d', text: 'Mặt cắt nét căng vầy khỏi thức đêm cắt bìa mô hình rùi ^o^' },
  { id: 'wind', range: [4.02, 4.68], anchor: [-1.14, 1.68, 1.08], layerIdx: 1, mood: 's4_tears_sparkle', tag: 'MÁT RƯỢI', tagBg: '#a7f3d0', text: 'Woa đứng dưới đây mà vẫn sáng với thoáng gió ghê lum ><' },
  { id: 'sun', range: [4.68, 5.34], anchor: [1.25, 0.85, 2.35], layerIdx: 1, mood: 's6_panic_blue', tag: 'NẮNG GẮT', tagBg: '#fed7aa', text: 'Nắng giữa trưa gắt xỉu, né vô bóng râm tòa tháp trú lẹ thui :<' },
  { id: 'flag', range: [5.34, 6.00], anchor: [2.05, 1.85, -2.02], layerIdx: 1, mood: 's5_heart_eyes', tag: 'TỰ HÀO', tagBg: '#fecaca', text: 'Tháp cờ Tổ quốc với ông già Noel & trực thăng mê chữ ê kéo dài lun á :3' },
  { id: 'park', range: [6.00, 6.66], anchor: [-0.30, 0.18, 1.75], layerIdx: 2, mood: 's7_shock', tag: 'CHILL XỈU', tagBg: '#bbf7d0', text: 'Ủa ven sông vừa có cây xanh lại có tàu chạy xịn thế nhờ ^o^' },
];

function buildChibiComicSvg(note) {
  const { mood } = note;
  const ink = '#1e293b';

  if (mood === 'santa_hohoho') {
    return `
      <svg viewBox="0 0 84 84" width="72" height="72" aria-hidden="true">
        <path d="M27 59 C27 50, 57 50, 57 59 L59 71 H25 Z" fill="#ef4444" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
        <rect x="27" y="61" width="30" height="5" fill="#1e293b"/>
        <rect x="38" y="60" width="8" height="7" rx="1.2" fill="#fde047" stroke="${ink}" stroke-width="1.6"/>
        <circle cx="42" cy="40" r="19" fill="#fed7aa" stroke="${ink}" stroke-width="2.4"/>
        <path d="M22 41 C22 57, 32 64, 42 64 C52 64, 62 57, 62 41 C57 44, 52 43, 48 41 C45 45, 39 45, 36 41 C32 43, 27 44, 22 41 Z" fill="#ffffff" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M34 45 Q42 54 50 45 Z" fill="#fb7185" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M31 42 Q35 46 39 42 M45 42 Q49 46 53 42" fill="#ffffff" stroke="${ink}" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="29" cy="39" r="3.4" fill="#fda4af" opacity="0.8"/>
        <circle cx="55" cy="39" r="3.4" fill="#fda4af" opacity="0.8"/>
        <path d="M30 33 Q34 29 38 33 M46 33 Q50 29 54 33" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="42" cy="38" r="2.6" fill="#f87171" stroke="${ink}" stroke-width="1.6"/>
        <path d="M23 28 C25 13, 47 10, 62 20 L65 26 C55 24, 34 24, 23 28 Z" fill="#ef4444" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
        <rect x="21" y="24" width="41" height="7" rx="3.5" fill="#ffffff" stroke="${ink}" stroke-width="2.3"/>
        <circle cx="65" cy="23" r="4.5" fill="#ffffff" stroke="${ink}" stroke-width="2.1" class="fi-chibi-pulse"/>
        <path d="M13 17 L15 21 L19 23 L15 25 L13 29 L11 25 L7 23 L11 21 Z" fill="#fde047" stroke="${ink}" stroke-width="1.2" class="fi-chibi-pulse"/>
        <g class="fi-chibi-wave">
          <rect x="57" y="49" width="12" height="12" rx="2" fill="#fde047" stroke="${ink}" stroke-width="2"/>
          <path d="M63 49 V61 M57 55 H69" stroke="#ef4444" stroke-width="2"/>
        </g>
      </svg>`;
  }

  if (mood === 'hamster') {
    return `
      <svg viewBox="0 0 84 84" width="72" height="72" aria-hidden="true">
        <path d="M23 29 C22 16, 35 16, 38 25 L46 25 C49 16, 62 16, 61 29 L61 46 C64 49, 64 53, 60 54 L60 66 C56 68, 53 66, 52 63 L32 63 C31 66, 28 68, 24 66 L24 50" fill="#ffffff" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M38 22 V29 M42 21 V29 M46 22 V29" stroke="#9ca3af" stroke-width="2.3" stroke-linecap="round"/>
        <path d="M12 34 L19 36 M11 40 L18 40 M65 36 L72 34 M66 40 L73 40" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
        <rect x="20" y="30" width="18" height="14" rx="1.5" fill="#ffffff" stroke="${ink}" stroke-width="3"/>
        <rect x="46" y="30" width="18" height="14" rx="1.5" fill="#ffffff" stroke="${ink}" stroke-width="3"/>
        <line x1="38" y1="36" x2="46" y2="36" stroke="${ink}" stroke-width="3"/>
        <circle cx="33" cy="39" r="1.9" fill="${ink}"/>
        <circle cx="57" cy="39" r="1.9" fill="${ink}"/>
        <rect x="38" y="45" width="4" height="5" fill="#ffffff" stroke="${ink}" stroke-width="2"/>
        <rect x="42" y="45" width="4" height="5" fill="#ffffff" stroke="${ink}" stroke-width="2"/>
        <path d="M40 57 L44 61 M44 57 L40 61" stroke="#9ca3af" stroke-width="1.8" stroke-linecap="round"/>
        <g class="fi-chibi-wave">
          <path d="M22 44 C22 39, 26 39, 26 44 L26 48 C29 48, 30 52, 28 56 C25 60, 17 59, 15 55 C13 51, 17 47, 22 48 Z" fill="#fde047" stroke="#b45309" stroke-width="2.1" stroke-linejoin="round"/>
        </g>
      </svg>`;
  }

  if (mood === 'happySquint') {
    return `
      <svg viewBox="0 0 84 84" width="72" height="72" aria-hidden="true">
        <path d="M31 58 V70 M53 58 V70" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
        <ellipse cx="42" cy="40" rx="22" ry="19" fill="#ffffff" stroke="${ink}" stroke-width="2.4"/>
        <path d="M36 28 Q39 24.5 42 27 M50 26 Q53.5 23 56.5 26" fill="none" stroke="${ink}" stroke-width="1.9" stroke-linecap="round"/>
        <path d="M27 35 L36 39 L27 42" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M57 34 L48 38.5 L57 41.5" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M25 45 L27 48 M29 45 L31 48 M33 45 L35 48 M51 44 L53 47 M55 44 L57 47" stroke="#fb7185" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M35 44 Q40 48 44 43 Q48 48 53 44 C53.5 53, 46.5 57, 39 54.5 C35 53, 34.5 48, 35 44 Z" fill="#fda4af" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
      </svg>`;
  }

  // Unified crisp vector Mochi stickers (uniform size & 2.4px ink sharpness across all 7!)
  if (mood === 's1_joy') {
    return `
      <svg viewBox="0 0 84 84" width="72" height="72" aria-hidden="true">
        <path d="M32 57 V69 M52 57 V69" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
        <ellipse cx="44" cy="43" rx="22" ry="18.5" fill="#ffffff" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="29" cy="48" r="4" fill="#fda4af" opacity="0.78"/>
        <circle cx="57" cy="46" r="4" fill="#fda4af" opacity="0.78"/>
        <path d="M36 33 Q39 30 42 32" fill="none" stroke="${ink}" stroke-width="1.9" stroke-linecap="round"/>
        <path d="M31 39 H37 M51 39 H57" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M41 42 L47 41 L44 52 Z" fill="#ffffff" stroke="${ink}" stroke-width="2.1" stroke-linejoin="round"/>
        <path d="M31 43 Q25 46 27 50 Q31 48 31 43 Z M57 42 Q64 45 63 50 Q58 48 57 42 Z" fill="#bae6fd" stroke="${ink}" stroke-width="1.6"/>
        <g class="fi-chibi-wave">
          <path d="M29 62 C23 57, 21 49, 25 47 C29 46, 32 52, 34 59" fill="#ffffff" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
        </g>
        <path d="M45 62 C51 58, 55 62, 51 66 C48 68, 44 65, 45 62 Z" fill="#ffffff" stroke="${ink}" stroke-width="2.1"/>
        <path d="M16 17 L23 23 M25 13 L28 21 M34 14 L33 21" stroke="#eab308" stroke-width="2.3" stroke-linecap="round" class="fi-chibi-pulse"/>
        <path d="M64 21 L69 26 M69 21 L64 26 M14 55 L19 59 M19 55 L14 59" stroke="${ink}" stroke-width="1.7" stroke-linecap="round"/>
      </svg>`;
  }

  if (mood === 's2_gloom') {
    return `
      <svg viewBox="0 0 84 84" width="72" height="72" aria-hidden="true">
        <defs><linearGradient id="faGloom" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#f3f4f6"/><stop offset="45%" stop-color="#9ca3af"/><stop offset="100%" stop-color="#6b7280"/></linearGradient></defs>
        <path d="M31 58 V72 H53 V58" fill="url(#faGloom)" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
        <ellipse cx="40" cy="41" rx="22" ry="19" fill="url(#faGloom)" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="26" cy="49" r="4.2" fill="#fda4af" opacity="0.72"/>
        <circle cx="54" cy="49" r="4.2" fill="#fda4af" opacity="0.72"/>
        <circle cx="31" cy="45" r="2.2" fill="#ffffff" stroke="${ink}" stroke-width="1.8"/>
        <circle cx="49" cy="45" r="2.2" fill="#ffffff" stroke="${ink}" stroke-width="1.8"/>
        <line x1="35" y1="51" x2="45" y2="51" stroke="${ink}" stroke-width="2.3" stroke-linecap="round"/>
        <path d="M51 20 H71 M48 25 H69 M52 30 H72 M49 35 H68 M53 40 H73 M50 45 H70 M54 50 H71 M51 55 H69 M49 60 H70 M50 65 H67 M49 70 H65" stroke="${ink}" stroke-width="2.1" stroke-linecap="round"/>
      </svg>`;
  }

  if (mood === 's3_cry') {
    return `
      <svg viewBox="0 0 84 84" width="72" height="72" aria-hidden="true">
        <path d="M30 59 V71 M54 59 V71" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
        <ellipse cx="42" cy="44" rx="22" ry="18.5" fill="#ffffff" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="25" cy="47" r="4.2" fill="#fda4af" opacity="0.78"/>
        <circle cx="59" cy="47" r="4.2" fill="#fda4af" opacity="0.78"/>
        <path d="M28 34 L36 31 M56 34 L48 31" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>
        <path d="M28 39 L36 41 L29 44 M56 39 L48 41 L55 44" fill="none" stroke="${ink}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M28 45 C25 50, 24 55, 26.5 58 C28.5 60, 31 58, 30.5 54 C30 50, 29 47, 28 45 Z" fill="#bae6fd" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M56 45 C59 50, 60 55, 57.5 58 C55.5 60, 53 58, 53.5 54 C54 50, 55 47, 56 45 Z" fill="#bae6fd" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M34 52 Q38 47 42 49 Q46 47 50 52" fill="none" stroke="${ink}" stroke-width="2.3" stroke-linecap="round"/>
        <ellipse cx="37" cy="65" rx="4.4" ry="3.3" fill="#ffffff" stroke="${ink}" stroke-width="2"/>
        <ellipse cx="47" cy="65" rx="4.4" ry="3.3" fill="#ffffff" stroke="${ink}" stroke-width="2"/>
        <path d="M13 18 Q19 21 17 27 Q11 24 13 18 Z M69 18 Q63 21 65 27 Q71 24 69 18 Z" fill="#bae6fd" stroke="${ink}" stroke-width="1.6" class="fi-chibi-pulse"/>
      </svg>`;
  }

  if (mood === 's4_tears_sparkle') {
    return `
      <svg viewBox="0 0 84 84" width="72" height="72" aria-hidden="true">
        <path d="M30 59 V71 M54 59 V71" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
        <ellipse cx="42" cy="43" rx="22" ry="18.5" fill="#ffffff" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="27" cy="46" r="4.3" fill="#fda4af" opacity="0.82"/>
        <circle cx="57" cy="46" r="4.3" fill="#fda4af" opacity="0.82"/>
        <path d="M31 32 Q35 29 38 32 M46 32 Q49 29 53 32" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="33" cy="39" r="3" fill="${ink}"/><circle cx="32" cy="38" r="1" fill="#ffffff"/>
        <circle cx="51" cy="39" r="3" fill="${ink}"/><circle cx="50" cy="38" r="1" fill="#ffffff"/>
        <path d="M31 43 V57 H35 V43 Z M49 43 V57 H53 V43 Z" fill="#bae6fd" stroke="${ink}" stroke-width="1.6"/>
        <path d="M38 41 H46 L42 52 Z" fill="#ffffff" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>
        <g class="fi-chibi-wave">
          <path d="M27 59 C20 55, 19 49, 24 49 C28 49, 30 53, 31 58" fill="#ffffff" stroke="${ink}" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M57 59 C64 55, 65 49, 60 49 C56 49, 54 53, 53 58" fill="#ffffff" stroke="${ink}" stroke-width="2.1" stroke-linecap="round"/>
        </g>
        <path d="M19 15 L21 19 L25 21 L21 23 L19 27 L17 23 L13 21 L17 19 Z" fill="#fde047" stroke="${ink}" stroke-width="1.3" class="fi-chibi-pulse"/>
        <path d="M64 14 L66 18 L70 20 L66 22 L64 26 L62 22 L58 20 L62 18 Z" fill="#fde047" stroke="${ink}" stroke-width="1.3" class="fi-chibi-pulse"/>
      </svg>`;
  }

  if (mood === 's5_heart_eyes') {
    return `
      <svg viewBox="0 0 84 84" width="72" height="72" aria-hidden="true">
        <path d="M30 60 V71 M54 60 V71" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
        <ellipse cx="42" cy="45" rx="22" ry="18.5" fill="#ffffff" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="27" cy="49" r="4.3" fill="#fda4af" opacity="0.82"/>
        <circle cx="57" cy="49" r="4.3" fill="#fda4af" opacity="0.82"/>
        <path d="M26 40 C26 36, 31 36, 31 40 C31 36, 36 36, 36 40 C36 44, 31 47, 31 47 C31 47, 26 44, 26 40 Z" fill="#fb7185" stroke="${ink}" stroke-width="1.8"/>
        <path d="M48 40 C48 36, 53 36, 53 40 C53 36, 58 36, 58 40 C58 44, 53 47, 53 47 C53 47, 48 44, 48 40 Z" fill="#fb7185" stroke="${ink}" stroke-width="1.8"/>
        <path d="M39 45 H45 L42 54 Z" fill="#ffffff" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M36 66 C36 59, 41 56, 42 62 C43 56, 48 59, 48 66" fill="#ffffff" stroke="${ink}" stroke-width="2.1" stroke-linecap="round"/>
        <path d="M21 15 C21 11, 26 11, 26 15 C26 11, 31 11, 31 15 C31 19, 26 22, 26 22 C26 22, 21 19, 21 15 Z" fill="#fb7185" stroke="${ink}" stroke-width="1.5" class="fi-chibi-pulse"/>
        <path d="M55 17 C55 13, 60 13, 60 17 C60 13, 65 13, 65 17 C65 21, 60 24, 60 24 C60 24, 55 21, 55 17 Z" fill="#fb7185" stroke="${ink}" stroke-width="1.5" class="fi-chibi-pulse"/>
      </svg>`;
  }

  if (mood === 's6_panic_blue') {
    return `
      <svg viewBox="0 0 84 84" width="72" height="72" aria-hidden="true">
        <defs><linearGradient id="faBlueFore" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#93c5fd"/><stop offset="65%" stop-color="#ffffff"/></linearGradient></defs>
        <path d="M31 59 V71 M53 59 V71" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
        <ellipse cx="42" cy="44" rx="22" ry="18.5" fill="url(#faBlueFore)" stroke="${ink}" stroke-width="2.4"/>
        <circle cx="27" cy="49" r="4.2" fill="#fda4af" opacity="0.78"/>
        <circle cx="57" cy="49" r="4.2" fill="#fda4af" opacity="0.78"/>
        <path d="M44 16 V28 M48 15 V28 M52 15 V28 M56 16 V28 M60 17 V28" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>
        <circle cx="32" cy="44" r="2.2" fill="#ffffff" stroke="${ink}" stroke-width="1.9"/>
        <circle cx="52" cy="44" r="2.2" fill="#ffffff" stroke="${ink}" stroke-width="1.9"/>
        <path d="M34 50 Q37 47 40 50 Q42 47 44 50 Q47 47 50 50 Q46 55 42 53 Q38 55 34 50 Z" fill="#ffffff" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M39 70 C39 61, 44 59, 45 66" fill="#ffffff" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`;
  }

  // s7_shock — Giant shocked jaw-drop
  return `
    <svg viewBox="0 0 84 84" width="72" height="72" aria-hidden="true">
      <path d="M31 58 V71 M53 58 V71" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="42" cy="41" rx="22" ry="19" fill="#ffffff" stroke="${ink}" stroke-width="2.4"/>
      <circle cx="27" cy="44" r="4.5" fill="#fda4af" opacity="0.82"/>
      <circle cx="57" cy="44" r="4.5" fill="#fda4af" opacity="0.82"/>
      <circle cx="32" cy="39" r="2.3" fill="#ffffff" stroke="${ink}" stroke-width="1.9"/>
      <circle cx="52" cy="39" r="2.3" fill="#ffffff" stroke="${ink}" stroke-width="1.9"/>
      <path d="M36 42 H48 L50 61 H34 Z" fill="#ffffff" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
    </svg>`;
}

function buildComicCardHtml(note, idx) {
  return `
    <div class="fi-comic-pop" data-cidx="${idx}">
      <div class="fi-comic-stage">
        <div class="fi-comic-bubble">
          <svg class="fi-comic-poly" viewBox="0 0 248 118" preserveAspectRatio="none" aria-hidden="true">
            <polygon points="10,9 240,3 245,86 156,90 128,116 124,90 5,86" fill="#0f172a" opacity="0.88" transform="translate(4,4)"/>
            <polygon points="10,9 240,3 245,86 156,90 128,116 124,90 5,86" fill="#fffef7" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
            <polygon points="14,13 236,7 240,82 153,86 130,109 127,86 9,82" fill="none" stroke="rgba(15,23,42,0.18)" stroke-width="1" stroke-dasharray="6 4"/>
          </svg>
          <div class="fi-comic-body">
            <span class="fi-comic-tag" style="background:${note.tagBg}">${note.tag}</span>
            <p class="fi-comic-text">${note.text}</p>
          </div>
        </div>
        <div class="fi-comic-avatar">${buildChibiComicSvg(note)}</div>
      </div>
    </div>`;
}

function seededRand(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function sampleSpline1D(values, tNorm) {
  const n = values.length - 1;
  const f = clamp01(tNorm) * n;
  const i = Math.min(n - 1, Math.floor(f));
  const u = f - i;
  const p0 = values[Math.max(0, i - 1)];
  const p1 = values[i];
  const p2 = values[i + 1];
  const p3 = values[Math.min(n, i + 2)];
  const u2 = u * u, u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}

function splitHeadlineWords(text) {
  return text
    .split('\n')
    .map((line, li) =>
      `<span class="fi-line">${line
        .split(' ')
        .map((w, wi) => `<span class="fi-word" style="--wi:${li * 4 + wi}"><span>${w}</span></span>`)
        .join(' ')}</span>`
    )
    .join('');
}

function createBokehTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.24, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createSunCoronaTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 126);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.10, 'rgba(255,244,215,0.92)');
  g.addColorStop(0.28, 'rgba(255,215,150,0.36)');
  g.addColorStop(0.62, 'rgba(255,190,120,0.08)');
  g.addColorStop(1, 'rgba(255,190,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  const streak = ctx.createLinearGradient(0, 128, 256, 128);
  streak.addColorStop(0, 'rgba(255,255,255,0)');
  streak.addColorStop(0.32, 'rgba(255,245,220,0.18)');
  streak.addColorStop(0.50, 'rgba(255,255,255,0.62)');
  streak.addColorStop(0.68, 'rgba(255,245,220,0.18)');
  streak.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = streak;
  ctx.fillRect(0, 125, 256, 6);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function buildStudioEnvironment(renderer, st) {
  try {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    const bg = ctx.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, st.zenith);
    bg.addColorStop(0.45, st.horizon);
    bg.addColorStop(0.53, st.cyan);
    bg.addColorStop(0.65, st.mid);
    bg.addColorStop(1, st.fog);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 128);

    const k1 = ctx.createRadialGradient(68, 46, 2, 68, 46, 48);
    k1.addColorStop(0, '#ffffff');
    k1.addColorStop(0.35, st.warm);
    k1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = k1;
    ctx.fillRect(0, 0, 140, 100);

    const eqTex = new THREE.CanvasTexture(c);
    eqTex.mapping = THREE.EquirectangularReflectionMapping;
    eqTex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envRT = pmrem.fromEquirectangular(eqTex);
    eqTex.dispose();
    pmrem.dispose();
    return envRT;
  } catch {
    return null;
  }
}

export class IntroShowcaseController {
  constructor({ hostEl, state, onEnterWorkspace }) {
    this.hostEl = hostEl;
    this.state = state;
    this.onEnterWorkspace = onEnterWorkspace;
    this.step = 0;
    this.scrollTarget = 0;
    this.scrollPos = 0;
    this.selectedStyleId = 'pres-ultra';
    this.selectedSiteId = 'saigon-thuthiem';
    this.menuOpen = false;
    this.active = true;
    this._raf = null;

    this.mx = 0; this.my = 0;
    this.curX = 0; this.curY = 0;
    this.ringX = 0; this.ringY = 0;
    this.ringVx = 0; this.ringVy = 0;
    this.trail = Array.from({ length: 8 }, () => ({ x: 0, y: 0 }));
    this.nx = 0; this.ny = 0;
    this.curNx = 0; this.curNy = 0;
    this.ringCollapse = 1.0;
    this.ringCollapseTarget = 1.0;
    this.isHoveringControl = false;

    this.isDragging = false;
    this.dragStartX = 0;
    this.dragYaw = 0;
    this.dragYawTarget = 0;
    this.autoYaw = 0;
    this.lastTime = 0;
    this.clickRipples = [];
    this.waterRipples = Array.from({ length: 14 }, () => ({ x: 0.5, y: 0.5, age: 10.0, str: 0.0 }));
    this._rippleIdx = 0;
    this._lastRippleX = 0;
    this._lastRippleY = 0;
    this.curVelX = 0;
    this.curVelY = 0;

    this.gl = { renderer: null, composer: null, bloom: null, scene: null, camera: null };
    this._projVec = new THREE.Vector3();
    this._camRight = new THREE.Vector3();
  }

  mount() {
    if (!this.hostEl) return;
    this.hostEl.innerHTML = `
      <div class="fi-stage fi-dark" id="fi-stage">
        <canvas id="fi-webgl-canvas"></canvas>
        <div class="fi-hud-frame"></div>
        <div class="fi-film-grain"></div>
        <div class="fi-3d-labels" id="fi-3d-labels">
          ${LAYER_CALLOUTS.map((txt, idx) => `<div class="fi-3d-lbl" data-lidx="${idx}"><i></i><span>${txt}</span></div>`).join('')}
        </div>
        <div class="fi-comic-layer" id="fi-comic-layer">
          ${COMIC_NOTES.map((note, idx) => buildComicCardHtml(note, idx)).join('')}
        </div>
        <canvas id="fi-cursor-canvas"></canvas>

        <header class="fi-header">
          <div class="fi-brand fi-hoverable" id="fi-brand-btn">
            <img src="./logo.svg" alt="archiGram"/>
            <span>archiGram</span>
          </div>
          <div class="fi-brand-comic" id="fi-brand-comic" aria-live="polite">
            <div class="fi-brand-comic-inner">
              <svg class="fi-brand-comic-poly" viewBox="0 0 320 106" preserveAspectRatio="none" aria-hidden="true">
                <polygon points="34,2 44,17 312,15 316,99 8,101 12,17 24,17" fill="#0f172a" opacity="0.88" transform="translate(4,4)"/>
                <polygon points="34,2 44,17 312,15 316,99 8,101 12,17 24,17" fill="#fffef7" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
                <polygon points="34,7 42,21 307,19 311,95 13,97 17,21 26,21" fill="none" stroke="rgba(15,23,42,0.18)" stroke-width="1" stroke-dasharray="6 4"/>
              </svg>
              <div class="fi-brand-comic-body">
                <div class="fi-brand-comic-head">
                  <span class="fi-comic-tag" style="background:#fde047;margin-bottom:0">NOTE ĐỒ ÁN</span>
                </div>
                <p class="fi-brand-comic-text" id="fi-brand-comic-text"></p>
              </div>
            </div>
          </div>

          <div class="fi-dots" id="fi-dots" title="Lăn chuột từng nấc hoặc kéo xoay 360°">
            ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<button class="fi-dot fi-hoverable ${i === 0 ? 'active' : ''}" data-step="${i}" title="Phase 0${i + 1}"></button>`).join('')}
            <span class="fi-step-txt" id="fi-step-txt">01 / 08</span>
          </div>

          <div style="display:flex;align-items:center;gap:10px">
            <button class="fi-menu-btn fi-hoverable" id="fi-menu-toggle">
              <span>MENU</span>
              <svg class="fi-menu-svg" viewBox="0 0 28 9" width="28" height="9">
                <line x1="0" y1="2" x2="28" y2="2" stroke="currentColor" stroke-width="1.3"/>
                <polyline points="10,7 14,3 18,7" fill="none" stroke="currentColor" stroke-width="1.3"/>
              </svg>
            </button>
            <button class="fi-enter-pill fi-hoverable" id="fi-enter-fast">Vào Lấy Khu Đất →</button>
          </div>
        </header>

        <aside class="fi-menu-drawer" id="fi-menu-drawer">
          <div class="fi-drawer-head">
            <b>CÁC LỚP HỆ THỐNG ARCHIGRAM</b>
            <button class="fi-drawer-x fi-hoverable" id="fi-drawer-close">✕</button>
          </div>
          <div class="fi-drawer-list">
            <button class="fi-drawer-item fi-hoverable" data-jump-step="0"><span>01 · Sa Bàn Kiến Trúc Hòa Sương</span><small>Gradient 3D</small></button>
            <button class="fi-drawer-item fi-hoverable" data-jump-step="1"><span>02 · Đại Đô Thị Vịnh &amp; Cao Tốc</span><small>Bối Cảnh Thực</small></button>
            <button class="fi-drawer-item fi-hoverable" data-jump-step="2"><span>03 · Phân Lớp Đĩa Kính 6 Tầng</span><small>TĐ · ĐC · 2Đ</small></button>
            <button class="fi-drawer-item fi-hoverable" data-jump-step="3"><span>04 · Mặt Cắt Địa Hình &amp; Cắt Laser</span><small>DXF / STL</small></button>
            <button class="fi-drawer-item fi-hoverable" data-jump-step="4"><span>05 · Mô Phỏng Luồng Gió CFD</span><small>180 Hạt Khí</small></button>
            <button class="fi-drawer-item fi-hoverable" data-jump-step="5"><span>06 · Nhật Đạo Nắng &amp; Bóng Đổ Thực</span><small>TMYx 8760h</small></button>
            <button class="fi-drawer-item fi-hoverable" data-jump-step="6"><span>07 · Kho 96 Phong Cách Trình Bày</span><small>Live GLSL</small></button>
            <button class="fi-drawer-item fi-hoverable" data-jump-step="7"><span>08 · Cổng Mở Khu Đất Thực</span><small>Studio</small></button>
            <div class="fi-drawer-sep"></div>
            <button class="fi-drawer-item accent fi-hoverable" data-open-tab="diagram"><span>→ Vào Studio 54+ Diagram</span><small>CAD / SVG</small></button>
            <button class="fi-drawer-item accent fi-hoverable" data-open-tab="stack"><span>→ Vào Tách Lớp Đĩa Nổi</span><small>3D Stack</small></button>
            <button class="fi-drawer-item accent fi-hoverable" data-open-tab="laser"><span>→ Vào Cắt Laser &amp; Mặt Cắt</span><small>DXF / STL</small></button>
          </div>
        </aside>

        <div class="fi-scenes" id="fi-scenes">
          <!-- PHASE 01 -->
          <section class="fi-scene active" data-scene="0">
            <div class="fi-hatom-layout">
              <div class="fi-hero-left">
                <span class="fi-phase-badge">01 · SA BÀN KHỐI ĐÔ THỊ HÒA SƯƠNG</span>
                <h1 class="fi-headline">${splitHeadlineWords('KIẾN TẠO BẢN VẼ\nPHÂN TÍCH ĐÔ THỊ\nTRONG TỨC THÌ')}</h1>
                <div class="fi-focus-cta fi-hoverable" data-next-step="1">
                  <div class="fi-emblem-box">
                    <svg viewBox="0 0 36 36">
                      <circle class="fi-em-spin" cx="18" cy="18" r="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="6 3"/>
                      <path d="M18 3 V8 M18 28 V33 M3 18 H8 M28 18 H33" stroke="#b8ff00" stroke-width="1.8" stroke-linecap="round"/>
                      <rect class="fi-em-pulse" x="14.5" y="14.5" width="7" height="7" rx="1.2" transform="rotate(45 18 18)" fill="none" stroke="#38bdf8" stroke-width="1.8"/>
                    </svg>
                  </div>
                  <div class="fi-focus-lines">
                    <span class="fi-focus-dot"></span>
                    <span class="fi-focus-lbl">Khám Phá Bối Cảnh Đô Thị</span>
                    <svg class="fi-focus-svg" viewBox="0 0 110 4"><line x1="0" y1="2" x2="110" y2="2" stroke="currentColor" stroke-width="1"/></svg>
                  </div>
                </div>
              </div>
              <div class="fi-float-layers fi-info-only" aria-hidden="true">
                <div class="fi-info-card"><b>Khối Gradient Liền Mạch Bao Cảnh</b><span>Địa Hình Thung Lũng · Vịnh Sông Phản Chiếu</span></div>
                <div class="fi-info-card"><b>Kéo Xoay 360° · Cuộn Mượt 8 Góc Nhìn</b><span>Trục Đo · Đẳng Cự · Phối Cảnh 1Đ / 2Đ</span></div>
              </div>
            </div>
          </section>

          <!-- PHASE 02 -->
          <section class="fi-scene" data-scene="1">
            <div class="fi-hatom-layout">
              <div class="fi-hero-left">
                <span class="fi-phase-badge">02 · ĐẠI ĐÔ THỊ VỊNH &amp; ĐỒNG MỨC</span>
                <h1 class="fi-headline">${splitHeadlineWords('TOÀN CẢNH BỐI CẢNH\nHẠ TẦNG &amp; ĐÔ THỊ\nBAO QUANH')}</h1>
                <div class="fi-focus-cta fi-hoverable" data-next-step="2">
                  <div class="fi-emblem-box">
                    <svg viewBox="0 0 36 36">
                      <circle class="fi-em-spin" cx="18" cy="18" r="12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 3"/>
                      <circle class="fi-em-spin-rev" cx="18" cy="18" r="7.5" fill="none" stroke="#38bdf8" stroke-width="1.7" stroke-dasharray="9 4"/>
                      <circle class="fi-em-pulse" cx="18" cy="18" r="2.6" fill="#b8ff00"/>
                    </svg>
                  </div>
                  <div class="fi-focus-lines">
                    <span class="fi-focus-dot"></span>
                    <span class="fi-focus-lbl">Bóc Tách 6 Lớp Địa Hình</span>
                    <svg class="fi-focus-svg" viewBox="0 0 110 4"><line x1="0" y1="2" x2="110" y2="2" stroke="currentColor" stroke-width="1"/></svg>
                  </div>
                </div>
              </div>
              <div class="fi-float-layers fi-info-only" aria-hidden="true">
                <div class="fi-info-card"><b>300+ Khối Khí Quyển Hòa Sương</b><span>Vành Đai Cao Tốc &amp; Dải Núi Xa</span></div>
                <div class="fi-info-card"><b>Mặt Nền Đô Thị Chuyển Sắc Mịn</b><span>Phản Chiếu Kính &amp; Cao Độ Thực</span></div>
              </div>
            </div>
          </section>

          <!-- PHASE 03 -->
          <section class="fi-scene" data-scene="2">
            <div class="fi-hatom-layout">
              <div class="fi-hero-left">
                <span class="fi-phase-badge">03 · TÁCH LỚP ĐỊA HÌNH 6 TẦNG</span>
                <h1 class="fi-headline">${splitHeadlineWords('BÓC TÁCH 6 LỚP\nĐỊA HÌNH &amp; CẤU TRÚC\nKHU ĐẤT')}</h1>
                <div class="fi-focus-cta fi-hoverable" data-next-step="3">
                  <div class="fi-emblem-box">
                    <svg viewBox="0 0 36 36">
                      <ellipse class="fi-em-l1" cx="18" cy="11" rx="11" ry="3.8" fill="rgba(184,255,0,0.14)" stroke="#b8ff00" stroke-width="1.6"/>
                      <ellipse cx="18" cy="18" rx="11" ry="3.8" fill="rgba(56,189,248,0.14)" stroke="#38bdf8" stroke-width="1.6"/>
                      <ellipse class="fi-em-l3" cx="18" cy="25" rx="11" ry="3.8" fill="none" stroke="currentColor" stroke-width="1.6"/>
                    </svg>
                  </div>
                  <div class="fi-focus-lines">
                    <span class="fi-focus-dot"></span>
                    <span class="fi-focus-lbl">Xem Mặt Cắt &amp; Cắt Laser</span>
                    <svg class="fi-focus-svg" viewBox="0 0 110 4"><line x1="0" y1="2" x2="110" y2="2" stroke="currentColor" stroke-width="1"/></svg>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- PHASE 04 -->
          <section class="fi-scene" data-scene="3">
            <div class="fi-hatom-layout">
              <div class="fi-hero-left">
                <span class="fi-phase-badge">04 · MẶT CẮT &amp; CẮT LASER KỸ THUẬT</span>
                <h1 class="fi-headline">${splitHeadlineWords('CHI TIẾT CỐT CAO ĐỘ\nMẶT CẮT &amp; ĐẾ MÔ HÌNH\nXUẤT CAD')}</h1>
                <div class="fi-focus-cta fi-hoverable" data-next-step="4">
                  <div class="fi-emblem-box">
                    <svg viewBox="0 0 36 36">
                      <path d="M6 26 H30 M9 21 H27 M13 16 H23" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                      <line class="fi-em-scan" x1="5" y1="18" x2="31" y2="18" stroke="#b8ff00" stroke-width="2" stroke-linecap="round"/>
                    </svg>
                  </div>
                  <div class="fi-focus-lines">
                    <span class="fi-focus-dot"></span>
                    <span class="fi-focus-lbl">Vào Hầm Gió Động Học CFD</span>
                    <svg class="fi-focus-svg" viewBox="0 0 110 4"><line x1="0" y1="2" x2="110" y2="2" stroke="currentColor" stroke-width="1"/></svg>
                  </div>
                </div>
              </div>
              <div class="fi-float-layers fi-info-only" aria-hidden="true">
                <div class="fi-info-card"><b>Xuất Vector DXF · STL · SVG</b><span>Lọc Cầu Cạn &amp; Đường Đồng Mức Thực</span></div>
                <div class="fi-info-card"><b>57+ Lớp Cấu Trúc &amp; Chi Tiết Kiến Trúc</b><span>Sẵn Sàng In Mô Hình Sa Bàn Thực</span></div>
              </div>
            </div>
          </section>

          <!-- PHASE 05 -->
          <section class="fi-scene" data-scene="4">
            <div class="fi-hatom-layout">
              <div class="fi-hero-left">
                <span class="fi-phase-badge">05 · VI KHÍ HẬU &amp; GIÓ CFD</span>
                <h1 class="fi-headline">${splitHeadlineWords('LUỒNG GIÓ ZIC-ZAC\nUỐN LƯỢN TỰ NHIÊN\nQUANH CAO ỐC')}</h1>
                <div class="fi-focus-cta fi-hoverable" data-next-step="5">
                  <div class="fi-emblem-box">
                    <svg viewBox="0 0 36 36">
                      <path class="fi-em-wind" d="M4 12 Q12 6 20 12 T32 11" fill="none" stroke="#38bdf8" stroke-width="1.9" stroke-linecap="round"/>
                      <path class="fi-em-wind" d="M4 19 Q13 13 22 19 T32 18" fill="none" stroke="#b8ff00" stroke-width="1.9" stroke-linecap="round" style="animation-delay:-0.6s"/>
                      <path class="fi-em-wind" d="M6 26 Q14 21 21 26 T31 25" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" style="animation-delay:-1.2s"/>
                    </svg>
                  </div>
                  <div class="fi-focus-lines">
                    <span class="fi-focus-dot"></span>
                    <span class="fi-focus-lbl">Xem Quỹ Đạo Nắng &amp; Bóng Đổ</span>
                    <svg class="fi-focus-svg" viewBox="0 0 110 4"><line x1="0" y1="2" x2="110" y2="2" stroke="currentColor" stroke-width="1"/></svg>
                  </div>
                </div>
              </div>
              <div class="fi-float-layers fi-info-only" aria-hidden="true">
                <div class="fi-info-card"><b>180 Hạt Dòng Khí Động Học</b><span>Tách Luồng Tự Nhiên Theo Khối Cao Tầng</span></div>
                <div class="fi-info-card"><b>Hoa Gió Khí Hậu TMYx 8760h</b><span>Dữ Liệu 36 Trạm Khí Tượng Thực Tế</span></div>
              </div>
            </div>
          </section>

          <!-- PHASE 06 -->
          <section class="fi-scene" data-scene="5">
            <div class="fi-hatom-layout">
              <div class="fi-hero-left">
                <span class="fi-phase-badge">06 · NHẬT ĐẠO MẶT TRỜI &amp; BÓNG ĐỔ</span>
                <h1 class="fi-headline">${splitHeadlineWords('QUỸ ĐẠO MẶT TRỜI\n&amp; ĐỔ BÓNG THỜI GIAN\nTHỰC 4 MÙA')}</h1>
                <div class="fi-focus-cta fi-hoverable" data-next-step="6">
                  <div class="fi-emblem-box">
                    <svg viewBox="0 0 36 36">
                      <line x1="5" y1="25" x2="31" y2="25" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity="0.6"/>
                      <path d="M6 25 Q18 6 30 25" fill="none" stroke="#38bdf8" stroke-width="1.7" stroke-dasharray="3 2.5"/>
                      <g class="fi-em-sun">
                        <circle cx="18" cy="11.5" r="3.6" fill="#fde047" stroke="#f59e0b" stroke-width="1.3"/>
                        <circle cx="18" cy="11.5" r="5.6" fill="none" stroke="#fde047" stroke-width="1" opacity="0.65"/>
                      </g>
                    </svg>
                  </div>
                  <div class="fi-focus-lines">
                    <span class="fi-focus-dot"></span>
                    <span class="fi-focus-lbl">Thử 96 Phong Cách Trực Tiếp</span>
                    <svg class="fi-focus-svg" viewBox="0 0 110 4"><line x1="0" y1="2" x2="110" y2="2" stroke="currentColor" stroke-width="1"/></svg>
                  </div>
                </div>
              </div>
              <div class="fi-float-layers fi-info-only" aria-hidden="true">
                <div class="fi-info-card"><b>Bóng Đổ Kiến Trúc PCFSoftShadow</b><span>Chiếu Bóng Chính Xác Từng Khung Giờ</span></div>
                <div class="fi-info-card"><b>Biểu Đồ Bức Xạ &amp; Góc Cao Alt/Az</b><span>Phân Tích Che Nắng Đô Thị Chuyên Sâu</span></div>
              </div>
            </div>
          </section>

          <!-- PHASE 07 -->
          <section class="fi-scene" data-scene="6">
            <div class="fi-hatom-layout">
              <div class="fi-hero-left" style="max-width:600px">
                <span class="fi-phase-badge">07 · HỆ THỐNG 96 PHONG CÁCH</span>
                <h1 class="fi-headline">${splitHeadlineWords('ĐỔI PHONG CÁCH\nKIẾN TRÚC NGAY TRÊN\nMÔ HÌNH 3D')}</h1>
                <div class="fi-style-grid" id="fi-style-strip">
                  ${SHOWCASE_STYLES.map((st) => `
                    <button class="fi-style-pill fi-hoverable ${st.id === this.selectedStyleId ? 'active' : ''}" data-stid="${st.id}">
                      <div class="fi-st-swatches">${[st.mid, st.primary, st.accent, st.cyan].map((c) => `<span style="background:${c}"></span>`).join('')}</div>
                      <b>${st.vi}</b>
                    </button>`).join('')}
                </div>
                <div class="fi-focus-cta fi-hoverable" data-next-step="7" style="margin-top:16px">
                  <div class="fi-emblem-box">
                    <svg viewBox="0 0 36 36">
                      <circle class="fi-em-spin" cx="18" cy="18" r="11.5" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="8 4"/>
                      <rect class="fi-em-pulse" x="14.5" y="14.5" width="7" height="7" rx="1.2" transform="rotate(45 18 18)" fill="#b8ff00"/>
                    </svg>
                  </div>
                  <div class="fi-focus-lines">
                    <span class="fi-focus-dot"></span>
                    <span class="fi-focus-lbl">Vào Cổng Lấy Khu Đất</span>
                    <svg class="fi-focus-svg" viewBox="0 0 110 4"><line x1="0" y1="2" x2="110" y2="2" stroke="currentColor" stroke-width="1"/></svg>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- PHASE 08 -->
          <section class="fi-scene" data-scene="7">
            <div class="fi-launch-card">
              <span class="fi-phase-badge" style="margin-bottom:12px">08 · CỔNG VÀO STUDIO KHU ĐẤT</span>
              <h2>Chọn Khu Đất Thực Tế Để Bắt Đầu</h2>
              <div class="fi-search-box">
                <svg class="fi-search-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.5" y2="16.5"/></svg>
                <input type="text" id="fi-site-input" class="fi-hoverable" placeholder="Nhập địa điểm Việt Nam hoặc tọa độ lat, lon..." value="Thủ Thiêm, TP. Hồ Chí Minh"/>
                <button class="fi-btn-primary fi-hoverable" id="fi-launch-btn">Mở Khu Đất →</button>
              </div>
              <div class="fi-cities-grid">
                ${QUICK_SITES.map((s) => `
                  <button class="fi-city-tile fi-hoverable ${s.id === this.selectedSiteId ? 'active' : ''}" data-qsite="${s.id}">
                    <div class="fi-city-head"><b>${s.vi}</b><i class="fi-city-dot"></i></div>
                    <span>${s.tag}</span>
                    <small class="fi-city-coord">${s.coord}</small>
                  </button>`).join('')}
              </div>
            </div>
          </section>
        </div>

        <footer class="fi-footer">
          <span id="fi-tagline">Khối kiến trúc chuyển sắc gradient · Địa hình bao cảnh liền mạch hòa sương</span>
          <span class="fi-scroll-cue" id="fi-scroll-cue">Cuộn Mượt 8 Phase ↕ · Kéo Nền Xoay 360°</span>
          <span style="font-family:var(--font-mono);font-size:10.5px;opacity:.85" id="fi-active-style-foot">Đô Thị Đêm · 10.7745° N, 106.7215° E</span>
        </footer>
      </div>`;

    this._initThree();
    this._wire();
    this._resize();
    this._loop();
  }

  show() {
    this.active = true;
    document.body.classList.remove('fa-workspace-ready');
    if (this.hostEl) this.hostEl.classList.remove('hidden');
    this._resize();
    if (!this._raf) this._loop();
  }

  hide() {
    this.active = false;
    document.body.classList.add('fa-workspace-ready');
    if (this.hostEl) this.hostEl.classList.add('hidden');
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
  }

  setStep(next) {
    const clamped = Math.max(0, Math.min(7, next));
    if (this.step !== clamped) {
      this.step = clamped;
      this.scrollTarget = clamped;
      this.hostEl.querySelectorAll('.fi-scene').forEach((el, i) => {
        el.classList.toggle('active', i === clamped);
        el.classList.toggle('above', i < clamped);
        el.classList.toggle('below', i > clamped);
      });
      this.hostEl.querySelectorAll('.fi-dot').forEach((el, i) => el.classList.toggle('active', i === clamped));
      const txt = this.hostEl.querySelector('#fi-step-txt');
      if (txt) txt.textContent = `0${clamped + 1} / 08`;
      const taglines = [
        'Khối kiến trúc chuyển sắc gradient · Địa hình bao cảnh liền mạch hòa sương',
        'Toàn cảnh mạng lưới cao tốc vành đai, dãy núi vịnh & 300+ khối đô thị hòa sương',
        'Phân tách 6 tầng đĩa kính mờ — Gắn nhãn tọa độ sống đồng bộ từng lớp bản vẽ',
        'Chi tiết mặt cắt địa hình, cốt cao độ và đế mô hình CNC xuất DXF · STL',
        '180 hạt dòng khí CFD uốn lượn tự nhiên qua tháp xoắn & tháp đôi cầu kính',
        'Quét nhật đạo 4 mùa & bóng đổ kiến trúc thời gian thực từng khung giờ',
        '96 phong cách kiến trúc & bản vẽ kỹ thuật — Biến đổi trực tiếp toàn bộ chất liệu 3D',
        'Sẵn sàng tải dữ liệu thực OSM · Overture · GEDTM30 · TMYx cho bất kỳ khu đất nào',
      ];
      const tl = this.hostEl.querySelector('#fi-tagline');
      if (tl) tl.textContent = taglines[clamped] || taglines[0];
    }
  }

  _curStyle() {
    return SHOWCASE_STYLES.find((s) => s.id === this.selectedStyleId) || SHOWCASE_STYLES[0];
  }

  _curSite() {
    return QUICK_SITES.find((s) => s.id === this.selectedSiteId) || QUICK_SITES[0];
  }

  _initThree() {
    const canvas = this.hostEl.querySelector('#fi-webgl-canvas');
    if (!canvas) return;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const st = this._curStyle();
    renderer.toneMappingExposure = st.dark ? 1.15 : 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(st.fog, 0.032);

    let envRT = buildStudioEnvironment(renderer, st);
    if (envRT) scene.environment = envRT.texture;

    const camera = new THREE.PerspectiveCamera(39, 1.5, 0.1, 180);
    camera.position.set(...CAM_KEYS[0].pos);

    const bokehTex = createBokehTexture();

    // 1. Clean Silky Studio Atmosphere Sky (Zero harsh jagged horizon seams)
    const skyShaderMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color(st.zenith) },
        uMid: { value: new THREE.Color(st.mid) },
        uHorizon: { value: new THREE.Color(st.horizon) },
        uFog: { value: new THREE.Color(st.fog) },
        uBeam: { value: new THREE.Color(st.primary) },
        uWarm: { value: new THREE.Color(st.warm) },
        uSunset: { value: new THREE.Color(st.sunset) },
        uDarkMode: { value: st.dark ? 1.0 : 0.0 },
        uTime: { value: 0 },
      },
      vertexShader: `varying vec3 vWorld; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform vec3 uZenith, uMid, uHorizon, uFog, uBeam, uWarm, uSunset;
        uniform float uDarkMode, uTime;
        varying vec3 vWorld;
        ${GLSL_NOISE}
        void main() {
          vec3 d = normalize(vWorld);
          float h = clamp(d.y * 1.45 + 0.06, 0.0, 1.0);
          vec3 skyCol = mix(uHorizon, uMid, smoothstep(0.0, 0.38, h));
          skyCol = mix(skyCol, uZenith, smoothstep(0.32, 0.88, h));
          float auroraGlow = exp(-pow((d.y - 0.14) * 5.2, 2.0)) * (0.45 + 0.55 * clamp(d.x * 0.5 + 0.5, 0.0, 1.0));
          skyCol = mix(skyCol, mix(uBeam, uSunset, 0.42), auroraGlow * mix(0.06, 0.22, uDarkMode));
          float haze = fbm3(vec3(d.x * 1.8 + uTime * 0.012, d.y * 3.2, d.z * 1.8));
          skyCol += uBeam * smoothstep(0.50, 0.90, haze) * smoothstep(0.06, 0.48, h) * mix(0.03, 0.10, uDarkMode);
          vec3 col = mix(uFog, skyCol, smoothstep(-0.02, 0.18, d.y));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(86, 32, 24), skyShaderMat));

    const ambient = new THREE.AmbientLight('#cbd5e1', st.dark ? 0.52 : 0.95);
    scene.add(ambient);
    const hemiLight = new THREE.HemisphereLight('#93c5fd', '#1e1b4b', st.dark ? 0.42 : 0.78);
    scene.add(hemiLight);
    const sunLight = new THREE.DirectionalLight(st.warm, 2.35);
    sunLight.position.set(7.5, 9.5, 6.0);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 32;
    sunLight.shadow.camera.left = -7;
    sunLight.shadow.camera.right = 7;
    sunLight.shadow.camera.top = 7;
    sunLight.shadow.camera.bottom = -7;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    scene.add(sunLight.target);
    sunLight.target.position.set(2.25, 0.0, 0.2);

    const rimLight = new THREE.PointLight(st.cyan, 11, 45);
    rimLight.position.set(-7, 6, 6);
    scene.add(rimLight);

    // Focused architectural museum spotlight onto the central sa ban maquette (keeps outer surround moody!)
    const maquetteSpot = new THREE.SpotLight('#e0f2fe', 46, 22, Math.PI * 0.22, 0.58, 1.35);
    maquetteSpot.position.set(1.2, 9.6, 4.4);
    maquetteSpot.target.position.set(2.25, 0.0, 0.2);
    scene.add(maquetteSpot);
    scene.add(maquetteSpot.target);

    // 2. ONE CONTINUOUS 360-DEGREE ORBITAL MASTERPLAN PIVOT (Entire Metropolis & Site Orbit Together on Scroll!)
    const worldPivot = new THREE.Group();
    worldPivot.position.set(2.25, -0.32, 0.2);
    scene.add(worldPivot);

    const sampleTerrainY = (gx, gz) => {
      const distSite = Math.hypot(gx, gz);
      const riverCenter = Math.sin(gx * 0.22) * 1.65 - 0.35;
      const distRiv = Math.abs(gz - riverCenter);
      const plateauLift = Math.exp(-Math.pow(Math.max(0, distSite - 3.4) * 0.28, 2.0)) * 0.44;
      const riverCarve = distRiv < 2.5 ? -0.52 * Math.pow(1 - distRiv / 2.5, 2.0) : 0;
      const outerMask = Math.min(1, Math.max(0, (distSite - 4.4) / 4.0)) * Math.min(1, distRiv / 2.0);
      const gentleUndulation = (Math.sin(gx * 0.20 + Math.cos(gz * 0.16) * 1.4) * 0.22 + Math.cos(gz * 0.24 - gx * 0.14) * 0.14) * outerMask * Math.exp(-distSite * 0.025);
      return plateauLift + riverCarve + gentleUndulation - 0.50;
    };

    const groundGeo = new THREE.PlaneGeometry(160, 130, 150, 120);
    groundGeo.rotateX(-Math.PI / 2);
    const gPosArr = groundGeo.attributes.position;
    for (let i = 0; i < gPosArr.count; i++) {
      const gx = gPosArr.getX(i), gz = gPosArr.getZ(i);
      gPosArr.setY(i, sampleTerrainY(gx, gz));
    }
    groundGeo.computeVertexNormals();

    const terrainGradientMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFog: { value: new THREE.Color(st.fog) },
        uMid: { value: new THREE.Color(st.mid) },
        uPrimary: { value: new THREE.Color(st.primary) },
        uCyan: { value: new THREE.Color(st.cyan) },
        uWarm: { value: new THREE.Color(st.warm) },
        uViolet: { value: new THREE.Color(st.violet) },
        uFoliage: { value: new THREE.Color(st.foliage) },
      },
      vertexShader: `
        varying vec3 vLocal, vNorm;
        varying float vDist;
        void main() {
          vLocal = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNorm = normalize(normalMatrix * normal);
          vDist = length((viewMatrix * wp).xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uFog, uMid, uPrimary, uCyan, uWarm, uViolet, uFoliage;
        varying vec3 vLocal, vNorm;
        varying float vDist;
        void main() {
          float r = length(vLocal.xz);
          float ang = atan(vLocal.z, vLocal.x);
          float h = clamp((vLocal.y + 0.9) * 0.48, 0.0, 1.0);
          float rim = pow(clamp(1.0 - abs(vNorm.y), 0.0, 1.0), 1.7);
          float siteGlow = exp(-pow(r * 0.14, 2.0));

          // Silky Gaussian Topographic Elevation Contours + Undulating Curved Radial Isolines (ZERO jagged rings!)
          float hillPhase = vLocal.y * 19.0 + sin(vLocal.x * 0.42 + cos(vLocal.z * 0.38)) * 0.65;
          float softTopo = exp(-pow(sin(hillPhase), 2.0) * 14.0) * smoothstep(26.0, 4.1, r);
          float organicCurve = r * 0.78 + sin(ang * 3.0 + r * 0.18) * 0.36 + cos(ang * 2.0 - r * 0.14) * 0.28;
          float softCurveLine = exp(-pow(sin(organicCurve * 1.45), 2.0) * 12.0) * smoothstep(24.0, 4.3, r) * smoothstep(3.8, 5.2, r);

          float flowHue = 0.5 + 0.5 * sin(r * 0.35 - uTime * 0.48 + ang * 2.0);
          vec3 contourGrad = mix(uCyan, mix(uViolet, uWarm, 0.32 * flowHue), 0.5 + 0.5 * cos(r * 0.28 - uTime * 0.32));

          vec3 terrainTint = mix(uMid, mix(uPrimary * 0.56, uViolet * 0.60, flowHue), 0.44);
          vec3 col = mix(uFog, terrainTint * 1.15, siteGlow * 0.88 + h * 0.40);
          col += mix(uPrimary, uViolet, flowHue) * rim * 0.28;
          col += contourGrad * (softTopo * 0.25 + softCurveLine * 0.19);

          float farFade = 1.0 - exp(-pow(vDist * 0.032, 2.0));
          gl_FragColor = vec4(mix(col, uFog, clamp(farFade, 0.0, 1.0)), 1.0);
        }
      `,
    });
    const terrainMesh = new THREE.Mesh(groundGeo, terrainGradientMat);
    worldPivot.add(terrainMesh);

    // Seamless Gradient Mirrored Bay Water flowing through river valley (Living Multi-Color Liquid Current, ZERO Zebra Stripes!)
    const basinWaterMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uDeep: { value: new THREE.Color(st.fog) }, uRim: { value: new THREE.Color(st.water) },
        uSpec: { value: new THREE.Color(st.cyan) }, uViolet: { value: new THREE.Color(st.violet) }, uWarm: { value: new THREE.Color(st.warm) },
      },
      vertexShader: `varying vec3 vLocal; void main() { vLocal = position; vec4 wp = modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uDeep, uRim, uSpec, uViolet, uWarm;
        varying vec3 vLocal;
        void main() {
          vec2 local = vLocal.xz;
          float riverCenter = sin(local.x * 0.22) * 1.65 - 0.35;
          float dRiv = abs(local.y - riverCenter);
          float inCanal = 1.0 - smoothstep(0.65, 2.1, dRiv);
          float d = length(local);
          float flowA = 0.5 + 0.5 * sin(local.x * 0.55 - uTime * 1.15 + cos(local.y * 0.85 + local.x * 0.35));
          float flowB = 0.5 + 0.5 * cos(local.x * 0.38 - uTime * 0.72 - sin(local.y * 0.65 - uTime * 0.35));
          float centerDepth = exp(-pow(dRiv / 0.90, 2.0));
          vec3 deepTone = mix(uDeep * 0.9, uViolet * 0.75, flowB * 0.52);
          vec3 midTone = mix(uRim, uSpec, 0.52 * flowA + 0.28 * centerDepth);
          vec3 col = mix(deepTone, midTone, inCanal * (0.72 + 0.28 * centerDepth)) + uWarm * pow(flowA * flowB, 2.5) * centerDepth * exp(-d * 0.06) * 0.32;
          float fadeEdge = smoothstep(32.0, 3.5, d);
          gl_FragColor = vec4(col, inCanal * 0.86 * fadeEdge);
        }
      `,
    });
    const basinWater = new THREE.Mesh(new THREE.PlaneGeometry(80, 64), basinWaterMat);
    basinWater.rotation.x = -Math.PI / 2;
    basinWater.position.set(0, -0.52, 0);
    worldPivot.add(basinWater);

    // 300 Unified Multi-Tone Luminous Gradient Surrounding Metropolis Massing Blocks
    const ctxUniforms = {
      uBase: { value: new THREE.Color(st.fog) },
      uTop: { value: new THREE.Color(st.violet) },
      uCyan: { value: new THREE.Color(st.cyan) },
      uWarm: { value: new THREE.Color(st.warm) },
      uSunset: { value: new THREE.Color(st.sunset) },
      uFog: { value: new THREE.Color(st.fog) },
    };
    const ctxShaderMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: true,
      uniforms: ctxUniforms,
      vertexShader: `
        varying vec3 vLocal, vNorm; varying float vUvY, vDist;
        void main() {
          vUvY = position.y + 0.5;
          vec4 lp = instanceMatrix * vec4(position, 1.0);
          vLocal = lp.xyz;
          vec4 wp = modelMatrix * lp;
          vNorm = normalize(mat3(modelMatrix * instanceMatrix) * normal);
          vDist = length((viewMatrix * wp).xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uBase, uTop, uCyan, uWarm, uSunset, uFog;
        varying vec3 vLocal, vNorm; varying float vUvY, vDist;
        void main() {
          float rim = pow(clamp(1.0 - abs(vNorm.y), 0.0, 1.0), 2.0);
          float hGrad = smoothstep(0.0, 1.0, vUvY);
          float r = length(vLocal.xz);
          float phase = 0.5 + 0.5 * sin(vLocal.x * 0.38 - vLocal.z * 0.32);
          vec3 crownCol = mix(uTop, mix(uCyan, uSunset, phase * 0.45), rim * 0.66) * 0.74;
          vec3 col = mix(uBase, crownCol, pow(hGrad, 0.92));
          float fogFactor = 1.0 - exp(-pow(vDist * 0.032, 2.0));
          float nearCam = smoothstep(5.4, 10.0, vDist);
          float alpha = smoothstep(26.0, 5.6, r) * 0.64 * nearCam;
          gl_FragColor = vec4(mix(col, uFog, clamp(fogFactor, 0.0, 1.0)), alpha);
        }
      `,
    });

    const ctxGeo = new THREE.BoxGeometry(1, 1, 1);
    const ctxCount = 1800;
    const ctxInst = new THREE.InstancedMesh(ctxGeo, ctxShaderMat, ctxCount);
    const dummy = new THREE.Object3D();
    const cityPinPts = [];
    let placedCtx = 0;

    const tryPlaceOuterRowhouse = (wx, wz, yaw, seed) => {
      if (placedCtx >= ctxCount) return;
      if (Math.hypot(wx, wz) < 5.25) return;
      const riv = Math.sin(wx * 0.22) * 1.65 - 0.35;
      if (Math.abs(wz - riv) < 3.45) return;
      const gy = sampleTerrainY(wx, wz);
      if (gy > -0.24 || gy < -0.50) return;
      const cw = 0.14 + seededRand(seed + 1) * 0.12;
      const cd = 0.20 + seededRand(seed + 2) * 0.18;
      const ch = 0.14 + seededRand(seed + 3) * 0.32;
      dummy.position.set(wx, gy - 0.02 + ch * 0.5, wz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(cw, ch, cd);
      dummy.updateMatrix();
      ctxInst.setMatrixAt(placedCtx++, dummy.matrix);
      if (cityPinPts.length < 750 * 3 && seededRand(seed + 7) > 0.45) {
        cityPinPts.push(wx, gy - 0.02 + ch + 0.025, wz);
      }
    };

    // Organic, dense Vietnamese urban neighborhood blocks (short rowhouse strips on dry flat lowland!)
    for (let bi = 0; bi < 540 && placedCtx < ctxCount; bi++) {
      const a = seededRand(bi * 11.3 + 1.7) * Math.PI * 2;
      const rad = 5.35 + Math.pow(seededRand(bi * 7.9 + 2.3), 0.90) * 13.5;
      const cx = Math.cos(a) * rad + (seededRand(bi * 3.1) - 0.5) * 0.85;
      const cz = Math.sin(a) * rad + (seededRand(bi * 5.3) - 0.5) * 0.85;
      const blockYaw = seededRand(bi * 17.1) * Math.PI;
      const dirX = Math.cos(blockYaw), dirZ = Math.sin(blockYaw);
      const rowLen = 3 + Math.floor(seededRand(bi * 13.7) * 5);
      for (let k = 0; k < rowLen && placedCtx < ctxCount; k++) {
        const offset = (k - (rowLen - 1) * 0.5) * 0.26;
        const wx = cx + dirX * offset;
        const wz = cz + dirZ * offset;
        tryPlaceOuterRowhouse(wx, wz, -blockYaw, bi * 41 + k * 7);
      }
    }
    ctxInst.count = placedCtx;
    ctxInst.instanceMatrix.needsUpdate = true;
    worldPivot.add(ctxInst);

    // Outer Surrounding 3D Green Trees (strictly on dry land around outer neighborhood & away from river!)
    const outerTreeCount = 340;
    const outerTrunkInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.014, 0.020, 0.11, 6),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 }),
      outerTreeCount
    );
    const outerCrownInst = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.068, 1),
      new THREE.MeshStandardMaterial({ color: st.foliage, emissive: 0x064e3b, emissiveIntensity: 0.42, roughness: 0.55 }),
      outerTreeCount
    );
    let placedOuterTrees = 0;
    for (let ti = 0; ti < 1600 && placedOuterTrees < outerTreeCount; ti++) {
      const a = seededRand(ti * 19.7 + 4.1) * Math.PI * 2;
      const rad = 5.38 + Math.pow(seededRand(ti * 13.1 + 1.9), 0.95) * 11.2;
      const tx = Math.cos(a) * rad + (seededRand(ti * 7.3) - 0.5) * 0.65;
      const tz = Math.sin(a) * rad + (seededRand(ti * 5.9) - 0.5) * 0.65;
      const riv = Math.sin(tx * 0.22) * 1.65 - 0.35;
      if (Math.abs(tz - riv) < 3.45) continue;
      const gy = sampleTerrainY(tx, tz);
      if (gy > -0.24 || gy < -0.50) continue;
      const sc = 0.85 + seededRand(ti * 3.7) * 0.65;
      dummy.position.set(tx, gy + 0.05 * sc, tz);
      dummy.rotation.set(0, seededRand(ti * 2.9) * Math.PI, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      outerTrunkInst.setMatrixAt(placedOuterTrees, dummy.matrix);
      dummy.position.set(tx, gy + 0.13 * sc, tz);
      dummy.scale.set(sc * 1.08, sc * 0.96, sc * 1.08);
      dummy.updateMatrix();
      outerCrownInst.setMatrixAt(placedOuterTrees, dummy.matrix);
      placedOuterTrees++;
    }
    outerTrunkInst.count = placedOuterTrees;
    outerCrownInst.count = placedOuterTrees;
    outerTrunkInst.instanceMatrix.needsUpdate = true;
    outerCrownInst.instanceMatrix.needsUpdate = true;
    worldPivot.add(outerTrunkInst);
    worldPivot.add(outerCrownInst);

    const distLightsGeo = new THREE.BufferGeometry();
    distLightsGeo.setAttribute('position', new THREE.Float32BufferAttribute(cityPinPts, 3));
    const distLightsMat = new THREE.PointsMaterial({
      color: st.warm, map: bokehTex, size: 0.16, transparent: true, opacity: 0.62,
      blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.01,
    });
    worldPivot.add(new THREE.Points(distLightsGeo, distLightsMat));

    // 3 Softly Glowing Outer Orbital Coastal Highways + 6 Radial Connectors + Light Streams
    const outerRoadCurves = [];
    const outerRoadShader = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uRoad: { value: new THREE.Color(st.primary) }, uWarm: { value: new THREE.Color(st.warm) } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTime; uniform vec3 uRoad, uWarm; varying vec2 vUv; void main() { float p = pow(sin(vUv.x * 14.0 - uTime * 0.55) * 0.5 + 0.5, 4.0); gl_FragColor = vec4(mix(uRoad, uWarm, p * 0.50), 0.16 + p * 0.30); }`,
    });
    for (const rOrbit of [5.8, 8.8, 12.6, 16.8]) {
      const oPts = [];
      for (let k = 0; k <= 28; k++) {
        const ang = (k / 28) * Math.PI * 2;
        oPts.push(new THREE.Vector3(Math.cos(ang) * rOrbit, -0.44, Math.sin(ang) * rOrbit));
      }
      const oCurve = new THREE.CatmullRomCurve3(oPts, true);
      outerRoadCurves.push(oCurve);
      worldPivot.add(new THREE.Mesh(new THREE.TubeGeometry(oCurve, 96, 0.024, 6, true), outerRoadShader));
    }
    for (const radAng of [0.38, 1.28, 2.25, 3.45, 4.45, 5.45]) {
      const rPts = [];
      for (let k = 0; k <= 12; k++) {
        const r = 4.35 + (k / 12) * 13.0;
        rPts.push(new THREE.Vector3(Math.cos(radAng) * r, -0.44, Math.sin(radAng) * r));
      }
      const rCurve = new THREE.CatmullRomCurve3(rPts, false);
      outerRoadCurves.push(rCurve);
      worldPivot.add(new THREE.Mesh(new THREE.TubeGeometry(rCurve, 32, 0.020, 6, false), outerRoadShader));
    }
    const outerTrafficGeo = new THREE.BufferGeometry();
    outerTrafficGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(160 * 3), 3));
    const outerTrafficMat = new THREE.PointsMaterial({
      color: st.warm, map: bokehTex, size: 0.15, transparent: true, opacity: 0.72,
      blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.01,
    });
    worldPivot.add(new THREE.Points(outerTrafficGeo, outerTrafficMat));

    // =========================================================================
    // 3. CENTERPIECE: SEAMLESS ARCHITECTURAL GRADIENT MASTERPLAN DIORAMA
    // =========================================================================
    const dioramaRoot = new THREE.Group();
    worldPivot.add(dioramaRoot);

    const rayGeo = new THREE.CylinderGeometry(0.55, 2.9, 13.5, 24, 1, true);
    const rayMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(st.violet) }, uWarm: { value: new THREE.Color(st.warm) } },
      vertexShader: `varying vec2 vUv; varying vec3 vNorm, vView; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vNorm = normalize(normalMatrix * normal); vView = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uColor, uWarm; varying vec2 vUv; varying vec3 vNorm, vView; void main() { float edge = pow(abs(dot(vNorm, vView)), 1.8); float vert = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y)); vec3 rc = mix(uWarm, uColor, smoothstep(0.15, 0.85, vUv.y)); gl_FragColor = vec4(rc, edge * vert * 0.13); }`,
    });
    const godRay = new THREE.Mesh(rayGeo, rayMat);
    godRay.position.set(2.4, 5.2, -3.2);
    godRay.rotation.z = -0.18;
    scene.add(godRay);

    const godRay2 = new THREE.Mesh(rayGeo, rayMat);
    godRay2.position.set(3.8, 5.0, -4.5);
    godRay2.rotation.z = 0.22;
    scene.add(godRay2);

    const layerGroups = Array.from({ length: 6 }, () => new THREE.Group());
    layerGroups.forEach((lg) => dioramaRoot.add(lg));
    const SITE_R = 3.85;

    // --- L06 (index 5): Feathered Translucent CNC Plinth & Delicate Azimuth Hairline (No toy saucer!) ---
    const plinthDiscMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uCenter: { value: new THREE.Color(st.mid) }, uEdge: { value: new THREE.Color(st.primary) } },
      vertexShader: `varying vec3 vLocal; void main() { vLocal = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uCenter, uEdge; varying vec3 vLocal;
        void main() {
          float r = length(vLocal.xy) / ${SITE_R};
          float rimGlow = smoothstep(0.88, 1.0, r) * (1.0 - smoothstep(0.995, 1.01, r));
          vec3 col = mix(uCenter * 1.28, uEdge * 1.15, pow(r, 2.0) * 0.72);
          float alpha = mix(0.76, 0.14, pow(r, 2.0)) + rimGlow * 0.52;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const plinthTop = new THREE.Mesh(new THREE.CircleGeometry(SITE_R, 96), plinthDiscMat);
    plinthTop.rotation.x = -Math.PI / 2;
    plinthTop.position.y = 0.005;
    plinthTop.receiveShadow = true;
    layerGroups[5].add(plinthTop);

    const compassRingMat = new THREE.MeshBasicMaterial({ color: st.primary, transparent: true, opacity: 0.42 });
    const compassHalo = new THREE.Mesh(new THREE.TorusGeometry(SITE_R + 0.36, 0.009, 10, 128), compassRingMat);
    compassHalo.rotation.x = Math.PI / 2;
    compassHalo.position.y = 0.02;
    layerGroups[5].add(compassHalo);

    const tickGeo = new THREE.BoxGeometry(0.015, 0.010, 0.11);
    const tickMat = new THREE.MeshBasicMaterial({ color: st.cyan, transparent: true, opacity: 0.45 });
    const compassTicks = new THREE.InstancedMesh(tickGeo, tickMat, 72);
    for (let i = 0; i < 72; i++) {
      const ang = (i / 72) * Math.PI * 2;
      const major = i % 6 === 0;
      const rTick = SITE_R + (major ? 0.44 : 0.40);
      dummy.position.set(Math.cos(ang) * rTick, 0.02, Math.sin(ang) * rTick);
      dummy.rotation.set(0, -ang + Math.PI / 2, 0);
      dummy.scale.set(major ? 1.6 : 0.8, 1, major ? 1.4 : 0.8);
      dummy.updateMatrix();
      compassTicks.setMatrixAt(i, dummy.matrix);
    }
    compassTicks.instanceMatrix.needsUpdate = true;
    layerGroups[5].add(compassTicks);

    // --- L05 (index 4): Feathered River Stratum Disc (Living Multi-Tone Flowing Liquid Gradient — ZERO Stripes!) ---
    const waterDiscRimMat = new THREE.MeshBasicMaterial({ color: st.water, transparent: true, opacity: 0.62 });
    const riverShaderMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uCyan: { value: new THREE.Color(st.water) },
        uDeep: { value: new THREE.Color(st.mid) },
        uViolet: { value: new THREE.Color(st.violet) },
        uAccent: { value: new THREE.Color(st.accent) },
        uWarm: { value: new THREE.Color(st.warm) },
      },
      vertexShader: `varying vec3 vLocal; void main() { vLocal = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uCyan, uDeep, uViolet, uAccent, uWarm; varying vec3 vLocal;
        void main() {
          float r = length(vLocal.xy);
          float curve = sin(vLocal.x * 0.48) * 0.85 - 0.35;
          float dRiv = abs(vLocal.y + curve);
          float inRiver = 1.0 - smoothstep(0.38, 0.54, dRiv);
          float centerGrad = exp(-pow(dRiv / 0.34, 2.0));
          // Broad sweeping liquid current harmonics flowing smoothly downstream (ZERO narrow stripes!)
          float flowA = 0.5 + 0.5 * sin(vLocal.x * 0.95 - uTime * 1.40 + cos(vLocal.y * 1.65 + vLocal.x * 0.55));
          float flowB = 0.5 + 0.5 * cos(vLocal.x * 0.62 - uTime * 0.90 - sin(vLocal.y * 1.25 - uTime * 0.42));
          vec3 bankCol = mix(uDeep * 0.85, uViolet * 0.72, 0.52 * flowB);
          vec3 streamCol = mix(uCyan, uAccent, 0.58 * flowA + 0.25 * centerGrad);
          vec3 riverMix = mix(bankCol, streamCol, inRiver * (0.68 + 0.32 * centerGrad));
          riverMix += uWarm * pow(flowA * flowB, 2.6) * centerGrad * inRiver * 0.35;
          float edge = smoothstep(${SITE_R - 0.24}, ${SITE_R - 0.12}, r);
          float alpha = max(edge * 0.42, inRiver * 0.86 + 0.04);
          gl_FragColor = vec4(riverMix, alpha);
        }
      `,
    });
    const riverPlane = new THREE.Mesh(new THREE.CircleGeometry(SITE_R - 0.10, 96), riverShaderMat);
    riverPlane.rotation.x = -Math.PI / 2;
    riverPlane.position.y = 0.03;
    layerGroups[4].add(riverPlane);
    const l5Rim = new THREE.Mesh(new THREE.TorusGeometry(SITE_R - 0.10, 0.009, 10, 96), waterDiscRimMat);
    l5Rim.rotation.x = Math.PI / 2;
    l5Rim.position.y = 0.03;
    layerGroups[4].add(l5Rim);

    const boatGeo = new THREE.BufferGeometry();
    boatGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
    const boatMat = new THREE.PointsMaterial({
      color: st.warm, map: bokehTex, size: 0.16, transparent: true, opacity: 0.88,
      blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.01,
    });
    layerGroups[4].add(new THREE.Points(boatGeo, boatMat));

    // Continuous Riverbank Embankment Seawalls + Promenade Railings (bờ hàng rào sông dọc hai bờ!)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.58, metalness: 0.32 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, emissive: st.cyan, emissiveIntensity: 0.28, roughness: 0.25, metalness: 0.72 });
    const railPostPos = [];
    const rivBankCurveZ = (x) => Math.sin(x * 0.48) * 0.85 - 0.35;
    for (const bankSide of [-1, 1]) {
      const gapCenterX = -0.35 + Math.sin(0.18) * (bankSide * 0.56);
      const segments = [
        { x0: -SITE_R + 0.14, x1: gapCenterX - 0.20 },
        { x0: gapCenterX + 0.20, x1: SITE_R - 0.14 },
      ];
      for (const seg of segments) {
        if (seg.x1 - seg.x0 < 0.25) continue;
        const wallPts = [];
        const barPtsLo = [];
        const barPtsHi = [];
        const nSteps = Math.max(8, Math.floor((seg.x1 - seg.x0) / 0.14));
        for (let si = 0; si <= nSteps; si++) {
          const rx = seg.x0 + (si / nSteps) * (seg.x1 - seg.x0);
          const rz = rivBankCurveZ(rx) + bankSide * 0.56;
          if (Math.hypot(rx, rz) > SITE_R - 0.10) continue;
          wallPts.push(new THREE.Vector3(rx, 0.044, rz));
          barPtsLo.push(new THREE.Vector3(rx, 0.072, rz));
          barPtsHi.push(new THREE.Vector3(rx, 0.092, rz));
          railPostPos.push({ x: rx, z: rz });
        }
        if (wallPts.length >= 2) {
          const wc = new THREE.CatmullRomCurve3(wallPts);
          const wallMesh = new THREE.Mesh(new THREE.TubeGeometry(wc, 28, 0.014, 6, false), wallMat);
          wallMesh.scale.set(1, 1.4, 1);
          layerGroups[4].add(wallMesh);
          layerGroups[4].add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(barPtsLo), 28, 0.0032, 5, false), railMat));
          layerGroups[4].add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(barPtsHi), 28, 0.0038, 5, false), railMat));
        }
      }
    }
    if (railPostPos.length > 0) {
      const rPostGeo = new THREE.CylinderGeometry(0.0032, 0.0038, 0.056, 5);
      rPostGeo.translate(0, 0.028, 0);
      const railPostsInst = new THREE.InstancedMesh(rPostGeo, railMat, railPostPos.length);
      for (let pi = 0; pi < railPostPos.length; pi++) {
        dummy.position.set(railPostPos[pi].x, 0.040, railPostPos[pi].z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        railPostsInst.setMatrixAt(pi, dummy.matrix);
      }
      railPostsInst.instanceMatrix.needsUpdate = true;
      layerGroups[4].add(railPostsInst);
    }

    // Sculpted 3D Saigon River Vessels (Cruise Yachts & Waterbuses with illuminated decks & water wakes!)
    const riverBoats = [];
    const hullMat = new THREE.MeshPhysicalMaterial({ color: '#dbeafe', roughness: 0.25, metalness: 0.55, clearcoat: 0.8 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: '#fffbeb', emissive: '#fbbf24', emissiveIntensity: 1.35, roughness: 0.2 });
    const wakeMat = new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const boatHullGeo = new THREE.CylinderGeometry(0.012, 0.044, 0.24, 6);
    boatHullGeo.rotateZ(-Math.PI / 2);
    const boatCabinGeo = new THREE.BoxGeometry(0.12, 0.036, 0.048);
    const boatWakeGeo = new THREE.PlaneGeometry(0.28, 0.075);
    boatWakeGeo.rotateX(-Math.PI / 2);
    for (let bi = 0; bi < 8; bi++) {
      const bGrp = new THREE.Group();
      const isCruise = bi % 2 === 0;
      const hull = new THREE.Mesh(boatHullGeo, hullMat);
      hull.scale.set(isCruise ? 1.15 : 0.95, 0.42, isCruise ? 0.88 : 0.72);
      hull.position.y = 0.044;
      bGrp.add(hull);

      const cabin = new THREE.Mesh(boatCabinGeo, cabinMat);
      cabin.scale.set(isCruise ? 1.1 : 0.75, isCruise ? 1.0 : 0.8, 1.0);
      cabin.position.set(-0.02, 0.068, 0);
      bGrp.add(cabin);

      const wake = new THREE.Mesh(boatWakeGeo, wakeMat);
      wake.position.set(-0.20, 0.036, 0);
      bGrp.add(wake);

      layerGroups[4].add(bGrp);
      riverBoats.push(bGrp);
    }

    // --- L04 (index 3): Silk Road Veins + Cable Bridge + 240 Traffic Sparks ---
    const roadDiscMat = new THREE.MeshBasicMaterial({ color: st.tower, transparent: true, opacity: 0.14, depthWrite: false });
    const roadDisc = new THREE.Mesh(new THREE.CircleGeometry(SITE_R - 0.08, 96), roadDiscMat);
    roadDisc.rotation.x = -Math.PI / 2;
    roadDisc.position.y = 0.045;
    roadDisc.receiveShadow = true;
    layerGroups[3].add(roadDisc);

    const roadPulseShader = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uRoad: { value: new THREE.Color(st.road) }, uAccent: { value: new THREE.Color(st.accent) } },
      vertexShader: `varying vec2 vUv; varying vec3 vLocalXZ; void main() { vUv = uv; vLocalXZ = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uRoad, uAccent; varying vec2 vUv; varying vec3 vLocalXZ;
        void main() {
          float pulse = pow(sin(vUv.x * 10.0 - uTime * 0.72) * 0.5 + 0.5, 4.0);
          float rimClip = 1.0 - smoothstep(${SITE_R - 0.06}, ${SITE_R - 0.02}, length(vLocalXZ.xz));
          gl_FragColor = vec4(mix(uRoad, uAccent, pulse * 0.58), (0.18 + pulse * 0.28) * rimClip);
        }
      `,
    });

    // Calm Volumetric Traffic Acoustic Noise Buffer Corridor (dB Sound Dispersion Halo around Avenues)
    const roadNoiseShader = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uWarm: { value: new THREE.Color(st.warm) },
        uNoise: { value: new THREE.Color(st.sunset) },
      },
      vertexShader: `
        varying vec2 vUv; varying vec3 vNorm, vView, vLocalXZ;
        void main() {
          vUv = uv;
          vLocalXZ = position;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNorm = normalize(normalMatrix * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime; uniform vec3 uWarm, uNoise;
        varying vec2 vUv; varying vec3 vNorm, vView, vLocalXZ;
        void main() {
          float radial = pow(abs(dot(vNorm, vView)), 2.2);
          float dbWave = 0.5 + 0.5 * sin(vUv.x * 12.0 - uTime * 0.85 + sin(uTime * 0.45));
          float rimClip = 1.0 - smoothstep(${SITE_R - 0.08}, ${SITE_R - 0.02}, length(vLocalXZ.xz));
          vec3 col = mix(uWarm, uNoise, 0.45 + 0.45 * dbWave);
          gl_FragColor = vec4(col, radial * rimClip * (0.10 + 0.12 * dbWave));
        }
      `,
    });

    // Solid Crisp Illuminated Road Pavement Ribbons (Asphalt + Clean Intersection Suppression + Reaches Outer Circle Rim!)
    const uJuncVecs = Array.from({ length: 12 }, () => new THREE.Vector3(99, 99, 0));
    const roadDeckShaderMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uRoad: { value: new THREE.Color(st.road) },
        uWarm: { value: new THREE.Color(st.warm) },
        uCyan: { value: new THREE.Color(st.cyan) },
        uDarkMode: { value: st.dark ? 1.0 : 0.0 },
        uJuncs: { value: uJuncVecs },
      },
      vertexShader: `varying vec2 vUv; varying vec3 vLocalXZ; void main() { vUv = uv; vLocalXZ = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uDarkMode;
        uniform vec3 uRoad, uWarm, uCyan;
        uniform vec3 uJuncs[12];
        varying vec2 vUv; varying vec3 vLocalXZ;
        void main() {
          float rFromCenter = length(vLocalXZ.xz);
          if (rFromCenter > ${SITE_R}) discard;
          float jFade = 1.0;
          for (int k = 0; k < 12; k++) {
            float dj = distance(vLocalXZ.xz, uJuncs[k].xy);
            jFade = min(jFade, smoothstep(0.072, 0.122, dj));
          }
          float edgeDist = abs(vUv.y - 0.5) * 2.0; // 0 center -> 1 curb
          float curbLine = smoothstep(0.83, 0.96, edgeDist) * jFade;
          float centerDash = (1.0 - smoothstep(0.03, 0.075, edgeDist)) * step(0.45, fract(vUv.x * 42.0)) * jFade;

          vec3 asphaltDark = mix(vec3(0.11, 0.15, 0.29), mix(uRoad, uWarm, 0.35), 0.26);
          vec3 curbCol = mix(uWarm, uCyan, 0.35) * 1.12;
          vec3 dashCol = vec3(1.0, 0.97, 0.86);

          vec3 colDark = mix(asphaltDark, curbCol, curbLine * 0.88);
          colDark = mix(colDark, dashCol, centerDash * 0.72);
          colDark += uWarm * (0.12 + 0.06 * sin(vUv.x * 28.0)) * (1.0 - curbLine * 0.4);

          vec3 colLight = mix(vec3(0.76, 0.80, 0.88), uRoad * 0.75, curbLine * 0.65);
          colLight = mix(colLight, vec3(0.98), centerDash * 0.6);

          vec3 col = mix(colLight, colDark, uDarkMode);
          float alpha = mix(0.90, 0.98, curbLine);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const bridgeX = -0.35;
    const bridgeRiverZ = Math.sin(bridgeX * 0.48) * 0.85 - 0.35;
    const clipCurvePoints = (rawPts, maxR = SITE_R) => {
      const out = [];
      for (let i = 0; i < rawPts.length; i++) {
        const p = rawPts[i];
        const inside = Math.hypot(p.x, p.z) <= maxR;
        if (i > 0) {
          const prev = rawPts[i - 1];
          const prevIn = Math.hypot(prev.x, prev.z) <= maxR;
          if (inside !== prevIn) {
            let lo = 0, hi = 1;
            for (let it = 0; it < 14; it++) {
              const mid = 0.5 * (lo + hi);
              const mx = prev.x + (p.x - prev.x) * mid;
              const mz = prev.z + (p.z - prev.z) * mid;
              if ((Math.hypot(mx, mz) <= maxR) === prevIn) lo = mid; else hi = mid;
            }
            const tHit = 0.5 * (lo + hi);
            out.push(new THREE.Vector3(
              prev.x + (p.x - prev.x) * tHit,
              prev.y + (p.y - prev.y) * tHit,
              prev.z + (p.z - prev.z) * tHit
            ));
          }
        }
        if (inside) out.push(p);
      }
      return out;
    };

    const roadCurves = [];
    const addRoadCurve = (pts, isMajor = false) => {
      if (pts.length < 2) return;
      const rIdx = roadCurves.length;
      const rCurve = new THREE.CatmullRomCurve3(pts);
      roadCurves.push(rCurve);
      const segs = 56;
      const hw = isMajor ? 0.068 : 0.052;
      const pos = [];
      const uvs = [];
      const idx = [];
      const yOff = rIdx * 0.0005;
      for (let si = 0; si <= segs; si++) {
        const u = si / segs;
        const p = rCurve.getPointAt(u);
        const tan = rCurve.getTangentAt(u);
        const lenXZ = Math.hypot(tan.x, tan.z) || 1;
        const nx = -tan.z / lenXZ;
        const nz = tan.x / lenXZ;
        pos.push(p.x - nx * hw, p.y - 0.002 + yOff, p.z - nz * hw);
        pos.push(p.x + nx * hw, p.y - 0.002 + yOff, p.z + nz * hw);
        uvs.push(u, 0, u, 1);
        if (si < segs) {
          const b = si * 2;
          idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const deckGeo = new THREE.BufferGeometry();
      deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      deckGeo.setIndex(idx);
      deckGeo.computeVertexNormals();
      layerGroups[3].add(new THREE.Mesh(deckGeo, roadDeckShaderMat));

      layerGroups[3].add(new THREE.Mesh(new THREE.TubeGeometry(rCurve, 40, isMajor ? 0.012 : 0.009, 6, false), roadPulseShader));
      const noiseRibbon = new THREE.Mesh(new THREE.TubeGeometry(rCurve, 42, isMajor ? 0.084 : 0.054, 8, false), roadNoiseShader);
      noiseRibbon.scale.set(1, 0.14, 1);
      noiseRibbon.position.y = 0.002;
      layerGroups[3].add(noiseRibbon);
    };

    const rivZ = (x) => Math.sin(x * 0.48) * 0.85 - 0.35;
    // 1. Two scenic riverside boulevards set strictly on dry shore outside the ±0.56 riverbank fence & ±0.63 tree promenade!
    for (const sideSign of [-1, 1]) {
      const rawBank = [];
      for (let k = -36; k <= 36; k++) {
        const rx = (k / 36) * (SITE_R + 1.25);
        const rz = rivZ(rx) + sideSign * 0.76;
        rawBank.push(new THREE.Vector3(rx, 0.068, rz));
      }
      addRoadCurve(clipCurvePoints(rawBank, SITE_R), true);
    }

    // 2. Shore-confined avenues strictly on the North bank OR South bank, extending cleanly ALL the way to SITE_R rim!
    const shoreSpokes = [
      { ang: 0.35, off: -1.45, shore: -1, major: true },
      { ang: -0.32, off: 1.55, shore: 1, major: true },
      { ang: 1.18, off: -1.10, shore: -1, major: false },
      { ang: -1.12, off: 1.05, shore: 1, major: false },
    ];
    for (const spk of shoreSpokes) {
      const nx = -Math.sin(spk.ang) * spk.off, nz = Math.cos(spk.ang) * spk.off;
      const samples = [];
      for (let k = -44; k <= 44; k++) {
        const s = (k / 44) * (SITE_R + 1.45);
        const bx = nx + Math.cos(spk.ang) * s, bz = nz + Math.sin(spk.ang) * s;
        const rCenter = rivZ(bx);
        const bankLim = spk.shore < 0 ? (rCenter - 0.76) : (rCenter + 0.76);
        const diff = spk.shore < 0 ? (bankLim - bz) : (bz - bankLim);
        samples.push({ bx, bz, diff });
      }
      const rawPts = [];
      for (let i = 0; i < samples.length; i++) {
        const cur = samples[i];
        const prev = i > 0 ? samples[i - 1] : null;
        if (prev && (cur.diff >= 0) !== (prev.diff >= 0)) {
          const frac = prev.diff / (prev.diff - cur.diff);
          rawPts.push(new THREE.Vector3(
            prev.bx + (cur.bx - prev.bx) * frac,
            0.068,
            prev.bz + (cur.bz - prev.bz) * frac
          ));
        }
        if (cur.diff >= 0) rawPts.push(new THREE.Vector3(cur.bx, 0.068, cur.bz));
      }
      addRoadCurve(clipCurvePoints(rawPts, SITE_R), spk.major);
    }

    // 3. Seamless Unbroken Bridge Boulevard (uniform road ribbon from South rim -> Bridge span -> North rim!)
    const rawBridgeRoad = [];
    for (let k = -48; k <= 48; k++) {
      const zOff = (k / 48) * (SITE_R + 1.45);
      const bx = bridgeX + Math.sin(0.18) * zOff;
      const bz = bridgeRiverZ + Math.cos(0.18) * zOff;
      const overSpan = Math.max(0, 1 - Math.abs(zOff) / 1.44);
      const archY = 0.068 + Math.pow(Math.sin(overSpan * Math.PI * 0.5), 1.35) * 0.32;
      rawBridgeRoad.push(new THREE.Vector3(bx, archY, bz));
    }
    addRoadCurve(clipCurvePoints(rawBridgeRoad, SITE_R), true);

    // Collect ALL pairwise road crossings (including bridge boulevard!) & populate shader uJuncs + flush asphalt pads
    const juncPositions = [];
    const sampledAllRoads = roadCurves.map((c) => {
      const arr = [];
      for (let k = 0; k <= 64; k++) arr.push(c.getPointAt(k / 64));
      return arr;
    });
    for (let a = 0; a < sampledAllRoads.length; a++) {
      for (let b = a + 1; b < sampledAllRoads.length; b++) {
        for (const pa of sampledAllRoads[a]) {
          for (const pb of sampledAllRoads[b]) {
            if (pa.y > 0.11 || pb.y > 0.11) continue; // Only flatten land-level intersections
            if (Math.hypot(pa.x - pb.x, pa.z - pb.z) < 0.095) {
              const mx = 0.5 * (pa.x + pb.x), mz = 0.5 * (pa.z + pb.z);
              if (!juncPositions.some((jp) => Math.hypot(jp.x - mx, jp.z - mz) < 0.25)) {
                juncPositions.push({ x: mx, z: mz });
              }
            }
          }
        }
      }
    }
    for (let ji = 0; ji < Math.min(12, juncPositions.length); ji++) {
      uJuncVecs[ji].set(juncPositions[ji].x, juncPositions[ji].z, 1.0);
    }
    if (juncPositions.length > 0) {
      const juncGeo = new THREE.CylinderGeometry(0.088, 0.090, 0.004, 24);
      const juncMat = new THREE.MeshBasicMaterial({ color: 0x26324d });
      for (const jp of juncPositions) {
        const jm = new THREE.Mesh(juncGeo, juncMat);
        jm.position.set(jp.x, 0.066, jp.z);
        layerGroups[3].add(jm);
      }
    }

    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(bridgeX, 0.068, bridgeRiverZ);
    bridgeGroup.rotation.y = 0.18;

    const bridgeDeckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.004, -1.44), new THREE.Vector3(0, 0.22, -0.72),
      new THREE.Vector3(0, 0.32, 0.0), new THREE.Vector3(0, 0.22, 0.72), new THREE.Vector3(0, 0.004, 1.44),
    ]);
    const bridgeDeckMat = new THREE.MeshPhysicalMaterial({ color: 0x273352, emissive: st.primary, emissiveIntensity: 0.08, roughness: 0.75, metalness: 0.20, clearcoat: 0.15, envMapIntensity: 0.8 });
    // Structural bridge box girder sitting directly BENEATH the continuous asphalt road ribbon (no overhanging step!)
    const deckSegs = 40;
    const deckRibbonGeo = new THREE.BoxGeometry(0.19, 0.028, 2.88, 2, 1, deckSegs);
    const dPos = deckRibbonGeo.attributes.position;
    for (let vi = 0; vi < dPos.count; vi++) {
      const z = dPos.getZ(vi);
      const u = clamp01((z + 1.44) / 2.88);
      const sU = Math.sin(u * Math.PI);
      dPos.setY(vi, dPos.getY(vi) * (0.12 + 0.88 * sU) + Math.pow(sU, 1.35) * 0.32 - 0.017);
    }
    deckRibbonGeo.computeVertexNormals();
    const bridgeDeckMesh = new THREE.Mesh(deckRibbonGeo, bridgeDeckMat);
    bridgeDeckMesh.castShadow = true;
    bridgeGroup.add(bridgeDeckMesh);
    bridgeGroup.add(new THREE.Mesh(new THREE.TubeGeometry(bridgeDeckCurve, 48, 0.013, 8, false), roadPulseShader));

    const pylonGeo = new THREE.CylinderGeometry(0.018, 0.042, 1.48, 24);
    const pylonMat = new THREE.MeshPhysicalMaterial({ color: st.cyan, emissive: st.primary, emissiveIntensity: 0.28, roughness: 0.18, metalness: 0.88, clearcoat: 1.0, envMapIntensity: 1.6 });
    for (const side of [-1, 1]) {
      const pMesh = new THREE.Mesh(pylonGeo, pylonMat);
      pMesh.position.set(side * 0.16, 0.73, 0);
      pMesh.rotation.z = side * 0.11;
      pMesh.castShadow = true;
      bridgeGroup.add(pMesh);
    }
    const cablePts = [];
    const cableTs = [];
    const cablePhases = [];
    for (let c = 1; c <= 7; c++) {
      const zSpan = (c / 7) * 1.18;
      const pyAnchor = 0.95 + (1 - c / 7) * 0.42;
      const deckPos = bridgeDeckCurve.getPointAt(0.5 + zSpan / 2.96);
      const deckNeg = bridgeDeckCurve.getPointAt(0.5 - zSpan / 2.96);
      for (const side of [-0.08, 0.08]) {
        const ph = c * 0.24 + (side > 0 ? 0.15 : 0.0);
        cablePts.push(side, pyAnchor, 0, side, deckPos.y, deckPos.z);
        cableTs.push(0.0, 1.0);
        cablePhases.push(ph, ph);
        cablePts.push(side, pyAnchor, 0, side, deckNeg.y, deckNeg.z);
        cableTs.push(0.0, 1.0);
        cablePhases.push(ph + 0.12, ph + 0.12);
      }
    }
    const cableGeo = new THREE.BufferGeometry();
    cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(cablePts, 3));
    cableGeo.setAttribute('aCableT', new THREE.Float32BufferAttribute(cableTs, 1));
    cableGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(cablePhases, 1));
    const bridgeCableMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uCyan: { value: new THREE.Color(st.cyan) },
        uViolet: { value: new THREE.Color(st.violet) },
        uSunset: { value: new THREE.Color(st.sunset) },
        uWarm: { value: new THREE.Color(st.warm) },
      },
      vertexShader: `
        attribute float aCableT, aPhase;
        varying float vT, vPhase;
        void main() { vT = aCableT; vPhase = aPhase; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform float uTime; uniform vec3 uCyan, uViolet, uSunset, uWarm;
        varying float vT, vPhase;
        void main() {
          float flow = fract(vT * 1.45 - uTime * 0.65 + vPhase);
          float pulse = smoothstep(0.0, 0.35, flow) * (1.0 - smoothstep(0.45, 0.95, flow));
          float hue = fract(vT * 0.65 - uTime * 0.22 + vPhase * 0.5);
          vec3 gradCol = hue < 0.33
            ? mix(uCyan, uViolet, hue * 3.0)
            : hue < 0.66
            ? mix(uViolet, uSunset, (hue - 0.33) * 3.0)
            : mix(uSunset, uWarm, (hue - 0.66) * 3.0);
          gl_FragColor = vec4(mix(gradCol, vec3(1.0), pulse * 0.38), 0.42 + pulse * 0.56);
        }
      `,
    });
    bridgeGroup.add(new THREE.LineSegments(cableGeo, bridgeCableMat));
    layerGroups[3].add(bridgeGroup);

    // --- Curbs Streetlights (strictly cleared from crossing intersections so poles never stand in traffic!) ---
    const allCurveSamples = roadCurves.map((c) => {
      const arr = [];
      for (let k = 0; k <= 56; k++) arr.push(c.getPointAt(k / 56));
      return arr;
    });
    const lampTransforms = [];
    for (let ri = 0; ri < roadCurves.length; ri++) {
      const road = roadCurves[ri];
      const rLen = road.getLength();
      const stepCount = Math.max(5, Math.floor(rLen / 0.54));
      for (let si = 1; si < stepCount; si++) {
        const u = si / stepCount;
        const pt = road.getPointAt(u);
        if (Math.hypot(pt.x, pt.z) > SITE_R - 0.14) continue;
        const tan = road.getTangentAt(u);
        const lenXZ = Math.hypot(tan.x, tan.z) || 1;
        const tx = tan.x / lenXZ;
        const tz = tan.z / lenXZ;
        const nx = -tz;
        const nz = tx;
        const isBridge = pt.y > 0.09;
        const curbOff = isBridge ? 0.082 : 0.074;
        for (const side of [-1, 1]) {
          if (isBridge && ((si + (side > 0 ? 1 : 0)) % 2 === 1)) continue;
          const px = pt.x + nx * side * curbOff;
          const pz = pt.z + nz * side * curbOff;
          if (Math.hypot(px, pz) > SITE_R - 0.09) continue;
          // Ensure zero poles fall inside ANY coplanar crossing avenue or junction plaza
          let hitsOtherRoad = false;
          for (let ori = 0; ori < allCurveSamples.length; ori++) {
            if (ori === ri) continue;
            for (const op of allCurveSamples[ori]) {
              if (Math.abs(pt.y - op.y) < 0.06 && Math.hypot(px - op.x, pz - op.z) < 0.096) { hitsOtherRoad = true; break; }
            }
            if (hitsOtherRoad) break;
          }
          if (!hitsOtherRoad && !isBridge && juncPositions.some((jp) => Math.hypot(px - jp.x, pz - jp.z) < 0.115)) hitsOtherRoad = true;
          if (hitsOtherRoad) continue;
          lampTransforms.push({
            px, py: pt.y - 0.004, pz,
            inX: -side * nx, inZ: -side * nz,
            yaw: Math.atan2(-side * nx, -side * nz),
          });
        }
      }
    }

    const poleCount = Math.max(1, lampTransforms.length);
    const poleGeo = new THREE.CylinderGeometry(0.0032, 0.0055, 0.145, 6);
    poleGeo.translate(0, 0.0725, 0);
    const poleMat = new THREE.MeshPhysicalMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.85, envMapIntensity: 1.3 });
    const streetPolesInst = new THREE.InstancedMesh(poleGeo, poleMat, poleCount);

    const headGeo = new THREE.BoxGeometry(0.014, 0.007, 0.044);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 1.9, roughness: 0.2,
    });
    const streetHeadsInst = new THREE.InstancedMesh(headGeo, headMat, poleCount);

    const lampOrbPos = new Float32Array(poleCount * 3);
    const lampPoolPos = new Float32Array(poleCount * 3);
    const streetDummy = new THREE.Object3D();
    for (let li = 0; li < lampTransforms.length; li++) {
      const lp = lampTransforms[li];
      streetDummy.position.set(lp.px, lp.py, lp.pz);
      streetDummy.rotation.set(0, lp.yaw, 0);
      streetDummy.scale.set(1, 1, 1);
      streetDummy.updateMatrix();
      streetPolesInst.setMatrixAt(li, streetDummy.matrix);

      streetDummy.position.set(lp.px + lp.inX * 0.017, lp.py + 0.142, lp.pz + lp.inZ * 0.017);
      streetDummy.rotation.set(-0.08, lp.yaw, 0);
      streetDummy.updateMatrix();
      streetHeadsInst.setMatrixAt(li, streetDummy.matrix);

      lampOrbPos[li * 3] = lp.px + lp.inX * 0.032;
      lampOrbPos[li * 3 + 1] = lp.py + 0.138;
      lampOrbPos[li * 3 + 2] = lp.pz + lp.inZ * 0.032;

      lampPoolPos[li * 3] = lp.px + lp.inX * 0.038;
      lampPoolPos[li * 3 + 1] = lp.py + 0.008;
      lampPoolPos[li * 3 + 2] = lp.pz + lp.inZ * 0.038;
    }
    streetPolesInst.instanceMatrix.needsUpdate = true;
    streetHeadsInst.instanceMatrix.needsUpdate = true;
    layerGroups[3].add(streetPolesInst);
    layerGroups[3].add(streetHeadsInst);

    const streetLampGeo = new THREE.BufferGeometry();
    streetLampGeo.setAttribute('position', new THREE.BufferAttribute(lampOrbPos, 3));
    const streetLampMat = new THREE.PointsMaterial({
      color: 0xfef9c3, map: bokehTex, size: 0.128, transparent: true, opacity: 1.0,
      blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.01,
    });
    layerGroups[3].add(new THREE.Points(streetLampGeo, streetLampMat));

    const streetPoolGeo = new THREE.BufferGeometry();
    streetPoolGeo.setAttribute('position', new THREE.BufferAttribute(lampPoolPos, 3));
    const streetPoolMat = new THREE.PointsMaterial({
      color: 0xfde68a, map: bokehTex, size: 0.21, transparent: true, opacity: 0.28,
      blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.01,
    });
    layerGroups[3].add(new THREE.Points(streetPoolGeo, streetPoolMat));

    // Localized real streetlamp PointLights inside the sa ban city so streets, vehicles & lower building bases glow brightly
    const cityStreetLightA = new THREE.PointLight('#fde68a', 13.5, 5.2, 1.4);
    cityStreetLightA.position.set(0.0, 0.95, -0.35);
    layerGroups[3].add(cityStreetLightA);
    const cityStreetLightB = new THREE.PointLight('#fef3c7', 10.5, 4.6, 1.4);
    cityStreetLightB.position.set(-1.55, 0.85, -1.05);
    layerGroups[3].add(cityStreetLightB);
    const cityStreetLightC = new THREE.PointLight('#fde68a', 10.5, 4.6, 1.4);
    cityStreetLightC.position.set(1.55, 0.85, 1.05);
    layerGroups[3].add(cityStreetLightC);
    const cityStreetLightD = new THREE.PointLight('#fef3c7', 9.5, 4.6, 1.4);
    cityStreetLightD.position.set(-1.55, 0.85, 1.15);
    layerGroups[3].add(cityStreetLightD);

    // --- 3D Urban Vehicle Fleet + Realistic Traffic Jam (Stop-and-Go Shockwave & Brake-Light Queue) ---
    const roadLengths = roadCurves.map((c) => Math.max(0.5, c.getLength()));
    const N_CARS = 148;
    const carShape = new THREE.Shape();
    carShape.moveTo(0.031, 0.002);
    carShape.lineTo(0.030, 0.010);
    carShape.lineTo(0.014, 0.012);
    carShape.lineTo(0.005, 0.021);
    carShape.lineTo(-0.016, 0.021);
    carShape.lineTo(-0.027, 0.012);
    carShape.lineTo(-0.032, 0.010);
    carShape.lineTo(-0.032, 0.002);
    carShape.closePath();
    const carGeo = new THREE.ExtrudeGeometry(carShape, {
      depth: 0.024, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1,
    });
    carGeo.translate(0, 0, -0.012);
    carGeo.rotateY(-Math.PI * 0.5);
    carGeo.computeVertexNormals();

    const vehiclesMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, emissive: 0x0f172a, emissiveIntensity: 0.16, roughness: 0.30, metalness: 0.42, clearcoat: 1.0, envMapIntensity: 1.4,
    });
    const vehiclesInst = new THREE.InstancedMesh(carGeo, vehiclesMat, N_CARS);
    // Restrained, realistic architectural urban fleet (pearl white, silver, slate, obsidian — zero toy rainbow colors!)
    const carPalette = [
      new THREE.Color('#f1f5f9'), // pearl white
      new THREE.Color('#cbd5e1'), // metallic silver
      new THREE.Color('#f8fafc'), // ceramic white
      new THREE.Color('#64748b'), // urban slate
      new THREE.Color('#334155'), // obsidian grey
      new THREE.Color('#94a3b8'), // titanium silver
    ];

    const simCars = [];
    const rc0 = Math.max(1, roadCurves.length);
    for (let i = 0; i < N_CARS; i++) {
      // Weight busier boulevards & bridge corridor heavily for dir=+1 commuter jam, lighter on dir=-1 counterflow
      const roadIdx = i < 78 ? (i % 3 === 0 ? rc0 - 1 : i % 2) : (i % rc0);
      const dir = (i % 4 === 0) ? -1 : 1; // 75% incoming rush vs 25% free-flowing counterflow
      const isBus = i % 17 === 0;
      const maxSpeed = isBus ? 0.20 : (0.26 + ((i * 37) % 10) * 0.018);
      const slotCount = Math.ceil(N_CARS / rc0) + 2;
      const slotIdx = Math.floor(i / rc0);
      const u = (0.04 + ((slotIdx * 0.87 / slotCount + (i % 5) * 0.015) % 0.92));
      simCars.push({
        roadIdx, dir, u, speed: maxSpeed * 0.45, maxSpeed,
        braking: 0.0, isBus,
        laneOff: dir * 0.030,
        scaleX: isBus ? 1.48 : (1.28 + (i % 3) * 0.08),
        scaleY: isBus ? 1.85 : (1.32 + (i % 4) * 0.07),
        scaleZ: isBus ? 2.05 : (1.36 + (i % 3) * 0.09),
      });
      vehiclesInst.setColorAt(i, isBus ? new THREE.Color('#e2e8f0') : carPalette[(i * 5 + roadIdx) % carPalette.length]);
    }
    vehiclesInst.instanceColor.needsUpdate = true;
    vehiclesInst.castShadow = false;
    layerGroups[3].add(vehiclesInst);

    const headLightGeo = new THREE.BufferGeometry();
    headLightGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_CARS * 2 * 3), 3));
    headLightGeo.setAttribute('aHead', new THREE.BufferAttribute(new Float32Array(N_CARS * 2), 1));
    const headLightMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uMap: { value: bokehTex }, uPixelRatio: { value: Math.min(2, window.devicePixelRatio || 1) }, uFade: { value: st.dark ? 1.0 : 0.65 } },
      vertexShader: `
        attribute float aHead;
        uniform float uPixelRatio;
        varying float vHead;
        void main() {
          vHead = aHead;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float baseSz = mix(0.0, 9.2, aHead);
          gl_PointSize = clamp(baseSz * uPixelRatio * (5.2 / max(1.0, -mv.z)), 0.0, 18.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uFade;
        varying float vHead;
        void main() {
          if (vHead < 0.05) discard;
          vec4 tex = texture2D(uMap, gl_PointCoord);
          if (tex.a < 0.03) discard;
          gl_FragColor = vec4(vec3(1.0, 0.99, 0.95), tex.a * vHead * 0.94 * uFade);
        }
      `,
    });
    layerGroups[3].add(new THREE.Points(headLightGeo, headLightMat));

    const brakeGeo = new THREE.BufferGeometry();
    brakeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_CARS * 2 * 3), 3));
    const brakeIntensityArr = new Float32Array(N_CARS * 2);
    brakeGeo.setAttribute('aBrake', new THREE.BufferAttribute(brakeIntensityArr, 1));
    const brakeLightMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uMap: { value: bokehTex }, uPixelRatio: { value: Math.min(2, window.devicePixelRatio || 1) } },
      vertexShader: `
        attribute float aBrake;
        uniform float uPixelRatio;
        varying float vBrake;
        void main() {
          vBrake = aBrake;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float baseSz = mix(0.0, 12.2, aBrake);
          gl_PointSize = clamp(baseSz * uPixelRatio * (5.2 / max(1.0, -mv.z)), 0.0, 22.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying float vBrake;
        void main() {
          if (vBrake < 0.05) discard;
          vec4 tex = texture2D(uMap, gl_PointCoord);
          if (tex.a < 0.03) discard;
          vec3 jamBrake = vec3(1.0, 0.10, 0.16);
          gl_FragColor = vec4(jamBrake * 1.35, tex.a * vBrake * 0.96);
        }
      `,
    });
    layerGroups[3].add(new THREE.Points(brakeGeo, brakeLightMat));

    const trafficGeo = new THREE.BufferGeometry();
    trafficGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3));
    const trafficMat = new THREE.PointsMaterial({
      color: st.warm, map: bokehTex, size: 0.035, transparent: true, opacity: 0.0,
      blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.01,
    });
    layerGroups[3].add(new THREE.Points(trafficGeo, trafficMat));

    // --- Neighborhood Residential Alleys (ngõ dân cư nhỏ đan xen trong các ô phố ở) ---
    const alleyCurves = [];
    const alleySamples = [];
    const alleyDeckMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uRoad: { value: new THREE.Color(st.road) }, uWarm: { value: new THREE.Color(st.warm) }, uDarkMode: { value: st.dark ? 1.0 : 0.0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uRoad, uWarm; uniform float uDarkMode; varying vec2 vUv;
        void main() {
          float edge = abs(vUv.y - 0.5) * 2.0;
          float curb = smoothstep(0.76, 0.96, edge);
          vec3 colDark = mix(vec3(0.14, 0.19, 0.34), mix(uRoad, uWarm, 0.55) * 0.85, curb * 0.72);
          vec3 colLight = mix(vec3(0.78, 0.82, 0.88), uRoad * 0.65, curb * 0.55);
          gl_FragColor = vec4(mix(colLight, colDark, uDarkMode), mix(0.84, 0.92, curb));
        }
      `,
    });
    const alleySpecs = [
      // South-side residential quarters — extending outer alleys cleanly out to SITE_R rim & cleared of Hero landmarks!
      { x0: -2.45, z0: 0.78, x1: -3.20, z1: 3.10 },
      { x0: -1.85, z0: 1.15, x1: -2.35, z1: 3.85 },
      { x0: -1.15, z0: 1.35, x1: -1.45, z1: 4.10 },
      { x0: -3.95, z0: 1.45, x1: -1.25, z1: 2.15 },
      { x0: -3.35, z0: 2.55, x1: -0.65, z1: 2.75 },
      { x0: 0.35, z0: 1.45, x1: 0.45, z1: 4.15 },
      { x0: 1.95, z0: 2.35, x1: 3.65, z1: 2.15 },
      { x0: 0.25, z0: 1.85, x1: 3.85, z1: 1.45 },
      { x0: 0.45, z0: 2.95, x1: 2.85, z1: 2.95 },
      // North-side residential quarters — extending outer alleys cleanly to SITE_R & cleared of Twin/VN towers!
      { x0: -2.55, z0: -1.15, x1: -3.45, z1: -2.85 },
      { x0: -1.85, z0: -1.35, x1: -2.45, z1: -3.85 },
      { x0: -3.85, z0: -1.85, x1: -0.95, z1: -2.35 },
      { x0: 1.05, z0: -2.80, x1: 3.45, z1: -2.95 },
      { x0: 2.88, z0: -1.05, x1: 3.35, z1: -3.35 },
    ];
    const heroAvoidZones = [
      { x: -0.78, z: -2.42, r: 0.90 }, // Twin Towers
      { x: -1.42, z: 1.28, r: 0.64 }, // Twisted Helix
      { x: 1.25, z: 2.35, r: 0.72 }, // Opera Sails
      { x: 2.05, z: -2.02, r: 0.72 }, // VN Flag Tower
    ];
    const alleyLampItems = [];
    for (const as of alleySpecs) {
      const samples = [];
      for (let k = 0; k <= 36; k++) {
        const f = k / 36;
        const ax = as.x0 + (as.x1 - as.x0) * f + Math.sin(f * Math.PI) * 0.08;
        const az = as.z0 + (as.z1 - as.z0) * f;
        if (Math.abs(az - rivZ(ax)) < 0.86) continue;
        if (Math.abs(ax - bridgeX) < 0.28 && Math.abs(az - bridgeRiverZ) < 1.52) continue;
        if (heroAvoidZones.some((hz) => Math.hypot(ax - hz.x, az - hz.z) < hz.r)) continue;
        samples.push(new THREE.Vector3(ax, 0.066, az));
      }
      const aPts = clipCurvePoints(samples, SITE_R);
      if (aPts.length < 2) continue;
      const ac = new THREE.CatmullRomCurve3(aPts);
      alleyCurves.push(ac);
      const segs = 28, hw = 0.022, pos = [], uvs = [], idx = [];
      for (let si = 0; si <= segs; si++) {
        const u = si / segs, p = ac.getPointAt(u), tan = ac.getTangentAt(u);
        const lxz = Math.hypot(tan.x, tan.z) || 1, rnx = -tan.z / lxz, rnz = tan.x / lxz;
        pos.push(p.x - rnx * hw, 0.0655, p.z - rnz * hw, p.x + rnx * hw, 0.0655, p.z + rnz * hw);
        uvs.push(u, 0, u, 1);
        if (si < segs) { const b = si * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
        if (si > 1 && si < segs - 1 && si % 5 === 0 && Math.hypot(p.x, p.z) < SITE_R - 0.10) {
          const sSide = (si / 5) % 2 === 0 ? 1 : -1;
          alleyLampItems.push({
            px: p.x + rnx * sSide * 0.025,
            pz: p.z + rnz * sSide * 0.025,
            inX: -sSide * rnx,
            inZ: -sSide * rnz,
            yaw: Math.atan2(-sSide * rnx, -sSide * rnz),
          });
        }
      }
      // Dense alley collision sampling (120 steps -> zero trees/houses crossing alley lanes)
      for (let ds = 0; ds <= 120; ds++) {
        const dp = ac.getPointAt(ds / 120);
        alleySamples.push({ x: dp.x, z: dp.z });
      }
      const ag = new THREE.BufferGeometry();
      ag.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      ag.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      ag.setIndex(idx);
      ag.computeVertexNormals();
      layerGroups[3].add(new THREE.Mesh(ag, alleyDeckMat));
    }

    // Visible 3D Alternating Traffic Light Totems at main bridge-boulevard crossroads (East-West vs North-South right-of-way!)
    const signalNodes = [];
    const sigPoleGeo = new THREE.CylinderGeometry(0.004, 0.005, 0.14, 6);
    sigPoleGeo.translate(0, 0.07, 0);
    const sigOrbGeo = new THREE.SphereGeometry(0.013, 8, 8);
    const sigPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.8 });
    for (const bankSide of [-1, 1]) {
      const ix = bridgeX + Math.sin(0.18) * (bankSide * 0.76);
      const iz = rivZ(ix) + bankSide * 0.76;
      const totGrp = new THREE.Group();
      totGrp.position.set(ix + 0.115, 0.068, iz + bankSide * 0.115);
      totGrp.add(new THREE.Mesh(sigPoleGeo, sigPoleMat));
      const nsMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const ewMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const nsBulb = new THREE.Mesh(sigOrbGeo, nsMat);
      nsBulb.position.set(0, 0.145, 0);
      const ewBulb = new THREE.Mesh(sigOrbGeo, ewMat);
      ewBulb.position.set(-0.022, 0.125, 0);
      totGrp.add(nsBulb, ewBulb);
      layerGroups[3].add(totGrp);
      signalNodes.push({ nsMat, ewMat });
    }
    const alleyPoleCnt = Math.max(1, alleyLampItems.length);
    const alleyPoleGeo = new THREE.CylinderGeometry(0.0022, 0.0036, 0.105, 5);
    alleyPoleGeo.translate(0, 0.0525, 0);
    const alleyHeadGeo = new THREE.BoxGeometry(0.009, 0.005, 0.024);
    const alleyPolesInst = new THREE.InstancedMesh(alleyPoleGeo, poleMat, alleyPoleCnt);
    const alleyHeadsInst = new THREE.InstancedMesh(alleyHeadGeo, headMat, alleyPoleCnt);
    const alleyLampPts = new Float32Array(alleyPoleCnt * 3);
    const alleyDummy = new THREE.Object3D();
    for (let li = 0; li < alleyLampItems.length; li++) {
      const lp = alleyLampItems[li];
      alleyDummy.position.set(lp.px, 0.064, lp.pz);
      alleyDummy.rotation.set(0, lp.yaw, 0);
      alleyDummy.updateMatrix();
      alleyPolesInst.setMatrixAt(li, alleyDummy.matrix);

      alleyDummy.position.set(lp.px + lp.inX * 0.010, 0.166, lp.pz + lp.inZ * 0.010);
      alleyDummy.rotation.set(-0.08, lp.yaw, 0);
      alleyDummy.updateMatrix();
      alleyHeadsInst.setMatrixAt(li, alleyDummy.matrix);

      alleyLampPts[li * 3] = lp.px + lp.inX * 0.018;
      alleyLampPts[li * 3 + 1] = 0.163;
      alleyLampPts[li * 3 + 2] = lp.pz + lp.inZ * 0.018;
    }
    if (alleyLampItems.length === 0) alleyLampPts[1] = -20;
    alleyPolesInst.count = alleyLampItems.length;
    alleyHeadsInst.count = alleyLampItems.length;
    alleyPolesInst.instanceMatrix.needsUpdate = true;
    alleyHeadsInst.instanceMatrix.needsUpdate = true;
    layerGroups[3].add(alleyPolesInst);
    layerGroups[3].add(alleyHeadsInst);

    const alleyLampGeo = new THREE.BufferGeometry();
    alleyLampGeo.setAttribute('position', new THREE.BufferAttribute(alleyLampPts, 3));
    const alleyLampMat = new THREE.PointsMaterial({
      color: 0xfef08a, map: bokehTex, size: 0.072, transparent: true, opacity: alleyLampItems.length ? 0.94 : 0.0,
      blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.01,
    });
    layerGroups[3].add(new THREE.Points(alleyLampGeo, alleyLampMat));

    // --- L03 (index 2): Clean Architectural Layered Landscape Groves + 260 Sculpted 3D Urban Trees ---
    const canopyRingMat = new THREE.MeshBasicMaterial({ color: st.foliage, transparent: true, opacity: 0.42 });
    const canopyRing = new THREE.Mesh(new THREE.TorusGeometry(SITE_R - 0.06, 0.006, 10, 96), canopyRingMat);
    canopyRing.rotation.x = Math.PI / 2;
    canopyRing.position.y = 0.06;
    layerGroups[2].add(canopyRing);

    const bermGeo = new THREE.CylinderGeometry(0.088, 0.096, 0.010, 20);
    const bermMat = new THREE.MeshPhysicalMaterial({
      color: 0x065f46, roughness: 0.65, metalness: 0.05, clearcoat: 0.05, transparent: true, opacity: 0.72, envMapIntensity: 0.7,
    });
    const bermCount = 34;
    const bermsInst = new THREE.InstancedMesh(bermGeo, bermMat, bermCount);
    layerGroups[2].add(bermsInst);

    const N_TREES = 310;
    const trunkGeo = new THREE.CylinderGeometry(0.005, 0.007, 0.042, 5);
    trunkGeo.translate(0, 0.021, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, metalness: 0.1 });
    const treeTrunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, N_TREES);

    const crownGeo = new THREE.IcosahedronGeometry(0.036, 1);
    crownGeo.translate(0, 0.062, 0);
    const crownMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.52, metalness: 0.06, clearcoat: 0.25, envMapIntensity: 1.1,
    });
    const treeCrownsInst = new THREE.InstancedMesh(crownGeo, crownMat, N_TREES);
    layerGroups[2].add(treeTrunksInst);
    layerGroups[2].add(treeCrownsInst);

    const promPts = [];
    for (let pi = 0; pi < 32; pi++) {
      const px = -3.1 + (pi / 31) * 6.2;
      const riv = Math.sin(px * 0.48) * 0.85 - 0.35;
      for (const bank of [-0.58, 0.58]) {
        const pz = riv + bank;
        if (Math.hypot(px, pz) < SITE_R - 0.25) promPts.push(px, 0.065, pz);
      }
    }
    const promGeo = new THREE.BufferGeometry();
    promGeo.setAttribute('position', new THREE.Float32BufferAttribute(promPts, 3));
    const promMat = new THREE.PointsMaterial({
      color: st.warm, map: bokehTex, size: 0.095, transparent: true, opacity: 0.70,
      blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.01,
    });
    layerGroups[2].add(new THREE.Points(promGeo, promMat));

    // --- L02 (index 1): CRISP ARCHITECTURAL GLASS SKYSCRAPERS & MULTI-TONE GRADIENT MASSING ---
    const bldgUniforms = {
      uBase: { value: new THREE.Color(st.fog) },
      uBody: { value: new THREE.Color(st.tower) },
      uGlow: { value: new THREE.Color(st.cyan) },
      uWarm: { value: new THREE.Color(st.warm) },
      uSunset: { value: new THREE.Color(st.sunset) },
      uViolet: { value: new THREE.Color(st.violet) },
      uAccent: { value: new THREE.Color(st.accent) },
      uPrimary: { value: new THREE.Color(st.primary) },
      uHorizon: { value: new THREE.Color(st.horizon) },
      uSunDir: { value: new THREE.Vector3(0.6, 0.75, 0.45).normalize() },
      uHeliPos: { value: new THREE.Vector3(2.8, 3.2, 1.5) },
      uHeliDir: { value: new THREE.Vector3(-0.6, -0.65, -0.45).normalize() },
      uDarkMode: { value: st.dark ? 1.0 : 0.0 },
      uExplode: { value: 0 },
      uTime: { value: 0 },
    };
    const bldgShaderMat = new THREE.ShaderMaterial({
      uniforms: bldgUniforms,
      vertexShader: `
        varying vec3 vNormal, vWorld, vView; varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          vec4 mv = viewMatrix * wp;
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uBase, uBody, uGlow, uWarm, uSunset, uViolet, uAccent, uPrimary, uHorizon, uSunDir, uHeliPos, uHeliDir;
        uniform float uDarkMode, uExplode, uTime;
        varying vec3 vNormal, vWorld, vView; varying vec2 vUv;
        void main() {
          float sunDiff = max(dot(vNormal, uSunDir), 0.0);
          float wrapSun = dot(vNormal, uSunDir) * 0.5 + 0.5;
          float topCap = step(0.75, vNormal.y);
          float ndv = max(dot(vNormal, vView), 0.0);
          float fres = pow(1.0 - ndv, 2.4);

          float yBase = vWorld.y - uExplode;
          float hNorm = clamp((yBase + 0.08) / 3.25, 0.0, 1.0);

          // Ultra-silky continuous gradient across height & corners (ZERO sharp seams, ZERO branch jumps, ZERO abrupt mid-height bands!)
          float spatialPhase = 0.5 + 0.5 * sin(vWorld.x * 0.42 - vWorld.z * 0.38);
          float hCurve = pow(hNorm, 0.90);
          vec3 colBaseTone = mix(uPrimary * 0.78, uBody * 1.45, 0.35);
          vec3 colMidTone = mix(uPrimary * 1.02, uGlow * 0.95, 0.42 + 0.25 * spatialPhase);
          vec3 colTopTone = mix(uGlow, mix(uAccent, uSunset, 0.45), smoothstep(0.45, 1.0, hCurve + fres * 0.18));

          vec3 multiGrad = mix(colBaseTone, colMidTone, smoothstep(0.0, 0.55, hCurve));
          multiGrad = mix(multiGrad, colTopTone, smoothstep(0.38, 1.0, hCurve));

          // Subtle silky rim sheen only (ZERO horizontal cornice seams between stacked sub-volumes!)
          float ledShift = fract(hNorm * 0.65 - uTime * 0.16 + vWorld.x * 0.10);
          vec3 ledGrad = mix(uGlow, mix(uViolet, uAccent, 0.5 + 0.5 * sin(ledShift * 6.28318)), 0.55);
          float ledRibbon = fres * 0.28 * (1.0 - topCap);

          vec3 reflDir = reflect(-vView, vNormal);
          float skyRefl = clamp(reflDir.y * 0.9 + 0.35, 0.0, 1.0);
          vec3 envSpec = uWarm * pow(max(dot(reflDir, uSunDir), 0.0), 20.0) * 0.38;

          // Smooth gentle base warmth (broad decay, ZERO sharp cutoff line at podium top!)
          float streetBounce = exp(-max(0.0, yBase) * 1.4) * (0.45 + 0.55 * wrapSun);

          // Sparse, architecturally scaled miniature apartment/office windows ONLY on vertical tower shafts!
          float verticalWall = 1.0 - smoothstep(0.12, 0.32, abs(vNormal.y));
          vec3 wallTan = abs(vNormal.x) > 0.6 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
          vec2 wUV = vec2(dot(vWorld, wallTan) * 44.0, yBase * 34.0);
          vec2 wf = fract(wUV);
          float paneMask = step(0.26, wf.x) * step(wf.x, 0.74) * step(0.20, wf.y) * step(wf.y, 0.80) * verticalWall;
          vec2 wid = floor(wUV);
          float winSeed = fract(sin(dot(wid, vec2(127.1, 311.7))) * 43758.5453);
          float winOcc = step(0.84, fract(winSeed * 5.7 + step(0.85, winSeed) * floor(uTime * (0.40 + winSeed * 0.45)) * 0.37));
          float winPulse = 0.76 + 0.24 * sin(uTime * (0.9 + winSeed * 2.5) + winSeed * 62.83);
          vec3 winCol = winSeed > 0.65 ? vec3(0.90, 0.96, 1.0) : mix(uWarm, vec3(1.0, 0.88, 0.58), winSeed);
          float winGlow = paneMask * winOcc * winPulse * smoothstep(0.12, 0.24, yBase);

          // Flying Helicopter Searchlight Spot Illumination sweeping across tall skyscraper facades!
          vec3 toFrag = vWorld - uHeliPos;
          float fragDist = length(toFrag);
          float spotCos = dot(toFrag / max(0.01, fragDist), normalize(uHeliDir));
          float heliSpot = smoothstep(0.925, 0.988, spotCos) * exp(-fragDist * 0.14) * max(0.15, wrapSun);

          vec3 glassDark = mix(multiGrad * (0.64 + wrapSun * 0.42), mix(uHorizon * 1.08, uGlow * 0.80, skyRefl), 0.14);
          vec3 colDark = glassDark
            + uWarm * (streetBounce * 0.10)
            + vec3(1.0, 0.96, 0.82) * heliSpot * 0.95
            + winCol * winGlow * 0.54
            + ledGrad * ledRibbon
            + envSpec
            + mix(uGlow, uAccent, 0.40) * topCap * 0.18;

          vec3 glassLight = mix(uBase * 0.94, mix(uBody, mix(uPrimary, uWarm, spatialPhase * 0.42), 0.32) * (0.76 + wrapSun * 0.32), smoothstep(-0.35, 0.20, yBase));
          glassLight = mix(glassLight, mix(uSunset, uWarm, 0.5), pow(hNorm, 1.7) * 0.22);
          vec3 colLight = glassLight + mix(vec3(1.0), ledGrad, 0.35) * (fres * 0.20 + topCap * 0.14);

          gl_FragColor = vec4(mix(colLight, colDark, uDarkMode), 1.0);
        }
      `,
    });

    // Helper: Tight ultra-dense architectural parcel & road clearance (220 samples/road -> ZERO overlap!)
    const placedZones = [];
    const roadSamples = [];
    for (const rcCurve of roadCurves) {
      for (let si = 0; si <= 220; si++) {
        const pt = rcCurve.getPointAt(si / 220);
        roadSamples.push({ x: pt.x, z: pt.z });
      }
    }
    const isSpotClear = (x, z, r, gap = 0.055) => {
      if (Math.hypot(x, z) > SITE_R - 0.30 - r) return false;
      const riv = Math.sin(x * 0.48) * 0.85 - 0.35;
      if (Math.abs(z - riv) < 0.66 + r) return false;
      if (Math.abs(x - bridgeX) < 0.38 + r && Math.abs(z - bridgeRiverZ) < 1.44 + r) return false;
      for (const rs of roadSamples) {
        if (Math.hypot(x - rs.x, z - rs.z) < r + 0.088) return false;
      }
      for (const als of alleySamples) {
        if (Math.hypot(x - als.x, z - als.z) < r + 0.042) return false;
      }
      for (const pz of placedZones) {
        if (Math.hypot(x - pz.x, z - pz.z) < r + pz.r + gap) return false;
      }
      return true;
    };

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const hexFloorGeo = new THREE.CylinderGeometry(0.36, 0.38, 0.044, 6);
    const obstacleTowers = [];

    // HERO 1: Sleek Faceted Octagonal Architectural Twin Towers (placed strictly clear of ALL North spokes & boulevards!)
    const twinX = -0.78, twinZ = -2.42;
    for (const sOffset of [-0.38, 0.38]) {
      const tx = twinX + sOffset;
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.25, 2.38, 8), bldgShaderMat);
      lower.position.set(tx, 0.06 + 1.19, twinZ);
      lower.scale.set(0.92, 1, 1.18);
      lower.rotation.y = Math.PI / 8;
      lower.castShadow = true; lower.receiveShadow = true;
      layerGroups[1].add(lower);

      const midTier = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.165, 0.72, 8), bldgShaderMat);
      midTier.position.set(tx, 0.06 + 2.38 + 0.36, twinZ);
      midTier.scale.set(0.92, 1, 1.16);
      midTier.rotation.y = Math.PI / 8;
      midTier.castShadow = true;
      layerGroups[1].add(midTier);

      const crownTier = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.105, 0.42, 8), bldgShaderMat);
      crownTier.position.set(tx, 0.06 + 3.10 + 0.21, twinZ);
      crownTier.scale.set(0.90, 1, 1.12);
      crownTier.rotation.y = Math.PI / 8;
      layerGroups[1].add(crownTier);

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.011, 0.60, 8), bldgShaderMat);
      spire.position.set(tx, 0.06 + 3.52 + 0.30, twinZ);
      layerGroups[1].add(spire);
    }
    const skybridge = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.085, 0.20), bldgShaderMat);
    skybridge.position.set(twinX, 1.98, twinZ);
    skybridge.castShadow = true;
    layerGroups[1].add(skybridge);
    const skybridgeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.15), bldgShaderMat);
    skybridgeUpper.position.set(twinX, 2.58, twinZ);
    layerGroups[1].add(skybridgeUpper);
    placedZones.push({ x: twinX, z: twinZ, r: 0.74 });
    obstacleTowers.push({ x: twinX, z: twinZ, h: 3.5, r: 0.96 });

    // HERO 2: Architectural Twisting 40-Floor Crystal Helix Tower (Sleek Sharp Hex Slabs + 4 Fine Helical Ribs!)
    const twistX = -1.42, twistZ = 1.28;
    for (let fl = 0; fl < 40; fl++) {
      const shrink = 1 - fl * 0.0145;
      const seg = new THREE.Mesh(hexFloorGeo, bldgShaderMat);
      seg.position.set(twistX, 0.06 + fl * 0.064, twistZ);
      seg.scale.set(shrink, 1, shrink * 0.86);
      seg.rotation.y = fl * 0.055;
      seg.castShadow = true; seg.receiveShadow = true;
      layerGroups[1].add(seg);
    }
    for (let colI = 0; colI < 4; colI++) {
      const hPts = [];
      for (let step = 0; step <= 32; step++) {
        const u = step / 32;
        const ang = (colI * Math.PI) / 2 + u * 2.15;
        const rRad = 0.365 * (1 - u * 0.56);
        hPts.push(new THREE.Vector3(twistX + Math.cos(ang) * rRad, 0.06 + u * 2.56, twistZ + Math.sin(ang) * rRad * 0.86));
      }
      const helixMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hPts), 64, 0.0085, 6, false), bldgShaderMat);
      helixMesh.castShadow = true;
      layerGroups[1].add(helixMesh);
    }
    placedZones.push({ x: twistX, z: twistZ, r: 0.54 });
    obstacleTowers.push({ x: twistX, z: twistZ, h: 2.6, r: 0.76 });

    // HERO 3: Silky Waterfront Opera Sails (placed strictly on open South-East plaza cleared from roads!)
    const pavX = 1.25, pavZ = 2.35;
    for (let sh = 0; sh < 3; sh++) {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.38 - sh * 0.06, 40, 24, 0, Math.PI * 1.4, 0, Math.PI * 0.52), bldgShaderMat);
      shell.position.set(pavX + (sh - 1) * 0.20, 0.06, pavZ);
      shell.rotation.y = sh * 0.45 - 0.5;
      shell.scale.set(1.24, 0.78 + sh * 0.14, 0.90);
      shell.castShadow = true; shell.receiveShadow = true;
      layerGroups[1].add(shell);
    }
    placedZones.push({ x: pavX, z: pavZ, r: 0.64 });

    // HERO 4: Square Ho Chi Minh City Landmark Skyscraper (placed strictly clear of NE road!)
    const vnX = 2.05, vnZ = -2.02;
    const vnFlagLedMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uDarkMode: { value: st.dark ? 1.0 : 0.0 } },
      vertexShader: `
        varying vec2 vUv; varying vec3 vNormal, vView, vLocalNorm;
        void main() {
          vUv = uv;
          vLocalNorm = normal;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(mat3(modelMatrix) * normal);
          vec4 mv = viewMatrix * wp;
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime, uDarkMode;
        varying vec2 vUv; varying vec3 vNormal, vView, vLocalNorm;
        // Mathematically exact unit-radius 5-pointed star SDF (1.0 radius -> zero distortion!)
        float sdStar5(in vec2 p, in float r, in float rf) {
          const vec2 k1 = vec2(0.809016994375, -0.587785252292);
          const vec2 k2 = vec2(-k1.x, k1.y);
          vec2 q = p / r;
          q.x = abs(q.x);
          q -= 2.0 * max(dot(k1, q), 0.0) * k1;
          q -= 2.0 * max(dot(k2, q), 0.0) * k2;
          q.x = abs(q.x);
          q.y -= 1.0;
          vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
          float h = clamp(dot(q, ba) / dot(ba, ba), 0.0, 1.0);
          return length(q - ba * h) * sign(q.y * ba.x - q.x * ba.y) * r;
        }
        void main() {
          // Square facade proportion 0.64 wide x 0.46 tall -> true ~1.39 aspect ratio on all 4 vertical faces
          vec2 ledGrid = vec2(44.0, 30.0);
          vec2 qUv = (floor(vUv * ledGrid) + 0.5) / ledGrid;
          vec2 cell = fract(vUv * ledGrid) - 0.5;
          float ledDot = 1.0 - smoothstep(0.24, 0.44, length(cell));

          float wave = sin(qUv.x * 9.0 - uTime * 3.8 + qUv.y * 2.4) * 0.055 * (0.35 + 0.65 * sin(qUv.x * 3.14159265));
          float fold = 0.80 + 0.25 * cos(qUv.x * 9.0 - uTime * 3.8 + qUv.y * 2.4);
          vec2 flagUv = vec2(qUv.x, clamp(qUv.y + wave, 0.0, 1.0));

          // Isotropic coordinates scaled cleanly to box face physical aspect ratio (0.64 / 0.46 = 1.3913)
          vec2 sp = vec2((flagUv.x - 0.5) * 1.3913, flagUv.y - 0.5);
          float dStar = sdStar5(sp, 0.24, 0.381966);
          float starMask = 1.0 - smoothstep(-0.008, 0.008, dStar);

          vec3 redLed = vec3(0.95, 0.06, 0.08) * fold;
          vec3 goldLed = vec3(1.00, 0.88, 0.06) * (0.95 + 0.14 * fold);
          vec3 flagCol = mix(redLed, goldLed, starMask);

          // Crisp LED pixel aperture glow over dark anodized facade backing
          vec3 diodeCol = mix(flagCol * 0.18, flagCol * 1.25, ledDot);
          float ndv = max(dot(vNormal, vView), 0.0);
          float fres = pow(1.0 - ndv, 2.4);
          vec3 col = diodeCol * mix(0.92, 1.15, uDarkMode) + vec3(1.0, 0.82, 0.35) * fres * 0.20;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const vnGrp = new THREE.Group();
    vnGrp.position.set(vnX, 0.05, vnZ);
    vnGrp.rotation.y = -0.34;
    const vnPodium = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.14, 0.74), bldgShaderMat);
    vnPodium.position.y = 0.07;
    vnPodium.castShadow = true; vnPodium.receiveShadow = true;
    vnGrp.add(vnPodium);

    const vnBase = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.28, 0.64), bldgShaderMat);
    vnBase.position.y = 0.14 + 0.64;
    vnBase.castShadow = true; vnBase.receiveShadow = true;
    vnGrp.add(vnBase);

    const vnLedBody = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.46, 0.64), vnFlagLedMat);
    vnLedBody.position.y = 1.42 + 0.23;
    vnLedBody.castShadow = true;
    vnGrp.add(vnLedBody);

    const vnCrown = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.24, 0.50), bldgShaderMat);
    vnCrown.position.y = 1.88 + 0.12;
    vnCrown.castShadow = true;
    vnGrp.add(vnCrown);

    const vnSpire = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.56, 0.025), bldgShaderMat);
    vnSpire.position.y = 2.12 + 0.28;
    vnGrp.add(vnSpire);
    layerGroups[1].add(vnGrp);
    placedZones.push({ x: vnX, z: vnZ, r: 0.62 });
    obstacleTowers.push({ x: vnX, z: vnZ, h: 2.4, r: 0.72 });

    // DENSE COLLISION-FREE URBAN SKYLINE: ~85 Architectural Setback Skyscrapers & Courtyard Blocks!
    for (let i = 0; i < 420 && placedZones.length < 88; i++) {
      const a = i * 2.39996 + seededRand(i) * 0.22;
      const frac = Math.sqrt((i + 0.5) / 420);
      const rad = 0.36 + frac * (SITE_R - 0.62);
      const bx = Math.cos(a) * rad, bz = Math.sin(a) * rad;
      const isMedHigh = rad < 2.35 && i % 4 === 0;
      const w = isMedHigh ? 0.26 + seededRand(i + 2) * 0.14 : 0.18 + seededRand(i + 3) * 0.15;
      const d = isMedHigh ? 0.26 + seededRand(i + 5) * 0.14 : 0.18 + seededRand(i + 7) * 0.15;
      const footprintR = Math.hypot(w, d) * 0.54;
      if (!isSpotClear(bx, bz, footprintR, 0.045)) continue;

      const centerBoost = Math.max(0.28, 1.0 - rad / (SITE_R * 0.96));
      const h = (isMedHigh ? 0.95 + seededRand(i + 9) * 0.78 : 0.24 + seededRand(i + 11) * 0.66) * (0.50 + centerBoost * 0.85);
      const yaw = seededRand(i * 4.1) * 0.65;

      // Clean Podium Deck
      const pod = new THREE.Mesh(boxGeo, bldgShaderMat);
      pod.position.set(bx, 0.04 + 0.055, bz);
      pod.scale.set(w * 1.14, 0.11, d * 1.14);
      pod.rotation.y = yaw;
      pod.castShadow = true; pod.receiveShadow = true;
      layerGroups[1].add(pod);

      // Crisp Architectural Main Tower Shaft (Sharp Rectilinear & Chamfered Setbacks!)
      const tower = new THREE.Mesh(boxGeo, bldgShaderMat);
      tower.position.set(bx, 0.04 + h * 0.5, bz);
      tower.scale.set(w, h, d);
      tower.rotation.y = yaw;
      tower.castShadow = true; tower.receiveShadow = true;
      layerGroups[1].add(tower);

      // Setback Penthouse Crown on medium/tall towers for genuine skyline rhythm
      if (h > 0.52) {
        const crown = new THREE.Mesh(boxGeo, bldgShaderMat);
        crown.position.set(bx, 0.04 + h + 0.075, bz);
        crown.scale.set(w * 0.66, 0.15, d * 0.66);
        crown.rotation.y = yaw;
        layerGroups[1].add(crown);
      }

      placedZones.push({ x: bx, z: bz, r: footprintR });
      if (isMedHigh) obstacleTowers.push({ x: bx, z: bz, h, r: footprintR * 1.15 });
    }

    // Dense Vietnamese Rowhouses & Townhouses (dãy nhà phố đơn giản hộp box nhiều kích cỡ xếp liền sát ven đường & ngõ — nhà sáng đèn xen kẽ nhà tắt đèn!)
    const MAX_RES = 280;
    const resBoxGeo = boxGeo.clone();
    const resLitArr = new Float32Array(MAX_RES);
    resBoxGeo.setAttribute('aHouseLit', new THREE.InstancedBufferAttribute(resLitArr, 1));
    const resHouseMat = new THREE.ShaderMaterial({
      uniforms: {
        uBody: { value: new THREE.Color(st.tower) },
        uPrimary: { value: new THREE.Color(st.primary) },
        uWarm: { value: new THREE.Color(st.warm) },
        uSunDir: { value: new THREE.Vector3(0.6, 0.75, 0.45).normalize() },
        uExplode: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: `
        attribute float aHouseLit;
        varying float vLit;
        varying vec3 vNormal, vWorld, vInstCol;
        void main() {
          vLit = aHouseLit;
          #ifdef USE_INSTANCING_COLOR
            vInstCol = instanceColor;
          #else
            vInstCol = vec3(0.32, 0.42, 0.65);
          #endif
          vec4 lp = instanceMatrix * vec4(position, 1.0);
          vWorld = (modelMatrix * lp).xyz;
          vNormal = normalize(mat3(modelMatrix * instanceMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * lp;
        }
      `,
      fragmentShader: `
        uniform vec3 uBody, uPrimary, uWarm, uSunDir;
        uniform float uExplode, uTime;
        varying float vLit;
        varying vec3 vNormal, vWorld, vInstCol;
        void main() {
          float wrap = dot(vNormal, uSunDir) * 0.5 + 0.5;
          float topCap = step(0.75, vNormal.y);
          vec3 baseWall = mix(vInstCol, uPrimary * 0.85, 0.25) * (0.62 + wrap * 0.42);
          baseWall += uPrimary * topCap * 0.14;

          // Lit houses (~45%) feature warm ground-floor storefront light + subtle 1-2 lit upstairs windows; unlit houses stay calm & dark!
          float vertical = 1.0 - smoothstep(0.15, 0.35, abs(vNormal.y));
          float yLocal = max(0.0, (vWorld.y - uExplode) - 0.055);
          float shopGlow = exp(-yLocal * 22.0) * vertical * 0.42;
          vec3 wt = abs(vNormal.x) > 0.6 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
          vec2 wuv = vec2(dot(vWorld, wt) * 52.0, yLocal * 38.0);
          vec2 wf = fract(wuv);
          float pane = step(0.28, wf.x) * step(wf.x, 0.72) * step(0.24, wf.y) * step(wf.y, 0.78) * vertical;
          float rnd = fract(sin(dot(floor(wuv), vec2(91.7, 213.3))) * 43758.5453);
          float win = pane * step(0.62, rnd) * (0.78 + 0.22 * sin(uTime * 1.4 + rnd * 31.4)) * step(0.032, yLocal);

          vec3 col = baseWall + uWarm * (shopGlow + win * 0.65) * vLit;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const resHousesInst = new THREE.InstancedMesh(resBoxGeo, resHouseMat, MAX_RES);
    const resRoofMat = resHouseMat;
    const resZones = [];
    const resPalette = [
      new THREE.Color('#2c3d68'),
      new THREE.Color('#354a7c'),
      new THREE.Color('#27365c'),
      new THREE.Color('#3f568e'),
      new THREE.Color('#314472'),
    ];
    const tryAddResHouse = (hx, hz, yaw, rw, rd, rh, isLitSeed) => {
      if (resZones.length >= MAX_RES) return false;
      const fr = Math.hypot(rw, rd) * 0.42;
      if (Math.hypot(hx, hz) > SITE_R - 0.12 - fr) return false;
      const rCenter = rivZ(hx);
      if (Math.abs(hz - rCenter) < 0.86 + fr) return false;
      if (Math.abs(hx - bridgeX) < 0.26 + fr && Math.abs(hz - bridgeRiverZ) < 1.48 + fr) return false;
      for (const rs of roadSamples) {
        if (Math.hypot(hx - rs.x, hz - rs.z) < rd * 0.5 + 0.095) return false;
      }
      for (const als of alleySamples) {
        if (Math.hypot(hx - als.x, hz - als.z) < rd * 0.5 + 0.032) return false;
      }
      for (const jp of juncPositions) {
        if (Math.hypot(hx - jp.x, hz - jp.z) < fr + 0.14) return false;
      }
      for (const pz of placedZones) {
        if (Math.hypot(hx - pz.x, hz - pz.z) < fr + pz.r + 0.030) return false;
      }
      for (const rz of resZones) {
        // Tight shophouse spacing along frontage!
        if (Math.hypot(hx - rz.x, hz - rz.z) < Math.min(rw, rz.rw) * 0.92 + 0.008) return false;
      }
      const ri = resZones.length;
      dummy.position.set(hx, 0.052 + rh * 0.5, hz);
      dummy.rotation.set(0, yaw, 0);
      // Narrow shophouse frontage rw along Z (street tangent), deep lot rd along X (perpendicular into block!)
      dummy.scale.set(rd, rh, rw);
      dummy.updateMatrix();
      resHousesInst.setMatrixAt(ri, dummy.matrix);
      resHousesInst.setColorAt(ri, resPalette[ri % resPalette.length]);
      resLitArr[ri] = isLitSeed > 0.55 ? 1.0 : 0.0;
      resZones.push({ x: hx, z: hz, r: fr, rw });
      return true;
    };
    // A) Wall-to-wall Vietnamese tube-house rows along BOTH sides of every residential alley!
    for (let ai = 0; ai < alleyCurves.length; ai++) {
      const ac = alleyCurves[ai];
      const steps = Math.max(6, Math.floor(ac.getLength() / 0.052));
      for (let si = 1; si < steps; si++) {
        const u = si / steps;
        const pt = ac.getPointAt(u);
        const tan = ac.getTangentAt(u);
        const lxz = Math.hypot(tan.x, tan.z) || 1;
        const nx = -tan.z / lxz, nz = tan.x / lxz;
        const yaw = Math.atan2(tan.x, tan.z);
        for (const side of [-1, 1]) {
          const rw = 0.036 + seededRand(ai * 17 + si * 3 + side) * 0.016; // narrow frontage along alley
          const rd = 0.072 + seededRand(ai * 23 + si * 5 + side) * 0.038; // deeper residential tube lot
          const rh = 0.068 + seededRand(ai * 31 + si * 7 + side) * 0.115; // varied 2-4 floor rhythm
          const lotDist = 0.034 + rd * 0.5;
          tryAddResHouse(pt.x + nx * side * lotDist, pt.z + nz * side * lotDist, yaw, rw, rd, rh, seededRand(ai * 41 + si * 11 + side));
        }
      }
    }
    // B) Shophouse rows lining main boulevards & shore avenues where clear of towers!
    for (let ri = 0; ri < roadCurves.length - 1; ri++) {
      const rc = roadCurves[ri];
      const rSteps = Math.max(12, Math.floor(rc.getLength() / 0.064));
      for (let si = 2; si < rSteps - 1; si++) {
        const u = si / rSteps;
        const pt = rc.getPointAt(u);
        const tan = rc.getTangentAt(u);
        const lxz = Math.hypot(tan.x, tan.z) || 1;
        const nx = -tan.z / lxz, nz = tan.x / lxz;
        const yaw = Math.atan2(tan.x, tan.z);
        for (const side of [-1, 1]) {
          const rw = 0.042 + seededRand(ri * 19 + si * 3 + side) * 0.018;
          const rd = 0.082 + seededRand(ri * 29 + si * 5 + side) * 0.038;
          const rh = 0.085 + seededRand(ri * 37 + si * 7 + side) * 0.125;
          const lotDist = 0.092 + rd * 0.5;
          tryAddResHouse(pt.x + nx * side * lotDist, pt.z + nz * side * lotDist, yaw, rw, rd, rh, seededRand(ri * 47 + si * 13 + side));
        }
      }
    }
    resHousesInst.count = resZones.length;
    resHousesInst.instanceMatrix.needsUpdate = true;
    resBoxGeo.attributes.aHouseLit.needsUpdate = true;
    if (resHousesInst.instanceColor) resHousesInst.instanceColor.needsUpdate = true;
    layerGroups[1].add(resHousesInst);

    // Populate L03 Landscape Turf Groves & 260 Sculpted 3D Urban Trees (Waterfront Parks + Boulevard Sidewalks + Courtyards!)
    const placedBermsList = [];
    let placedBerms = 0;
    for (let i = 0; i < 420 && placedBerms < bermCount; i++) {
      const a = seededRand(i * 3.1) * Math.PI * 2;
      const rad = (0.28 + seededRand(i * 7.7) * 0.64) * (SITE_R - 0.28);
      const tx = Math.cos(a) * rad, tz = Math.sin(a) * rad;
      const sc = 0.68 + seededRand(i * 5.9) * 0.45;
      const bRad = 0.095 * sc;
      if (!isSpotClear(tx, tz, bRad, 0.05)) continue;
      if (placedBermsList.some((pb) => Math.hypot(tx - pb.x, tz - pb.z) < bRad + pb.r + 0.06)) continue;
      dummy.position.set(tx, 0.055, tz);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(sc * 1.15, 1, sc * 0.85);
      dummy.updateMatrix();
      bermsInst.setMatrixAt(placedBerms++, dummy.matrix);
      placedBermsList.push({ x: tx, z: tz, r: bRad });
    }
    bermsInst.count = placedBerms;
    bermsInst.instanceMatrix.needsUpdate = true;

    const treeColors = [
      new THREE.Color('#10b981'),
      new THREE.Color('#059669'),
      new THREE.Color('#34d399'),
      new THREE.Color('#14b8a6'),
      new THREE.Color('#047857'),
    ];
    const placedTrees = [];
    const tryAddTree = (tx, tz, scaleMul = 1.0) => {
      if (placedTrees.length >= N_TREES) return false;
      if (Math.hypot(tx, tz) > SITE_R - 0.14) return false;
      const rCenter = Math.sin(tx * 0.48) * 0.85 - 0.35;
      if (Math.abs(tz - rCenter) < 0.59) return false; // Strictly OUTSIDE river water (<=0.54) & riverbank railing (0.56)!
      if (Math.abs(tx - bridgeX) < 0.25 && Math.abs(tz - bridgeRiverZ) < 1.52) return false;
      for (const rs of roadSamples) {
        if (Math.hypot(tx - rs.x, tz - rs.z) < 0.114) return false; // Strict asphalt + curb clearance
      }
      for (const als of alleySamples) {
        if (Math.hypot(tx - als.x, tz - als.z) < 0.044) return false;
      }
      for (const jp of juncPositions) {
        if (Math.hypot(tx - jp.x, tz - jp.z) < 0.15) return false;
      }
      for (const pz of placedZones) {
        if (Math.hypot(tx - pz.x, tz - pz.z) < pz.r + 0.045) return false;
      }
      for (const rz of resZones) {
        if (Math.hypot(tx - rz.x, tz - rz.z) < rz.r + 0.028) return false;
      }
      for (const pt of placedTrees) {
        if (Math.hypot(tx - pt.x, tz - pt.z) < 0.078) return false;
      }
      const ti = placedTrees.length;
      const sc = scaleMul * (0.78 + seededRand(ti * 4.3) * 0.56);
      dummy.position.set(tx, 0.062, tz);
      dummy.rotation.set(0, seededRand(ti * 7.1) * Math.PI * 2, 0);
      dummy.scale.set(sc, sc * (0.9 + seededRand(ti * 2.9) * 0.35), sc);
      dummy.updateMatrix();
      treeTrunksInst.setMatrixAt(ti, dummy.matrix);
      treeCrownsInst.setMatrixAt(ti, dummy.matrix);
      treeCrownsInst.setColorAt(ti, treeColors[ti % treeColors.length]);
      placedTrees.push({ x: tx, z: tz });
      return true;
    };

    // A) Waterfront Promenade Trees strictly on DRY shore embankment (±0.635, between 0.56 railing & 0.76 boulevard)
    for (let k = 0; k < 46; k++) {
      const px = -3.45 + (k / 45) * 6.90;
      const rz = rivZ(px);
      for (const bankSide of [-1, 1]) {
        tryAddTree(px + (seededRand(k + bankSide) - 0.5) * 0.04, rz + bankSide * 0.635, 1.02);
      }
    }
    // B) Boulevard Sidewalk Trees along shore avenues
    for (let ri = 0; ri < roadCurves.length - 1; ri++) {
      const road = roadCurves[ri];
      for (let si = 1; si < 32; si++) {
        const u = si / 32;
        const p = road.getPointAt(u);
        const tan = road.getTangentAt(u);
        const lxz = Math.hypot(tan.x, tan.z) || 1;
        const nx = -tan.z / lxz, nz = tan.x / lxz;
        for (const side of [-1, 1]) {
          tryAddTree(p.x + nx * side * 0.112, p.z + nz * side * 0.112, 0.92);
        }
      }
    }
    // B2) Residential Alley Roadside Shade Trees (cây ven đường ngõ dân cư)
    for (let ai = 0; ai < alleyCurves.length; ai++) {
      const ac = alleyCurves[ai];
      const aSteps = Math.max(4, Math.floor(ac.getLength() / 0.24));
      for (let si = 1; si < aSteps; si++) {
        const u = si / aSteps;
        const p = ac.getPointAt(u);
        const tan = ac.getTangentAt(u);
        const lxz = Math.hypot(tan.x, tan.z) || 1;
        const nx = -tan.z / lxz, nz = tan.x / lxz;
        const side = si % 2 === 0 ? 1 : -1;
        tryAddTree(p.x + nx * side * 0.038, p.z + nz * side * 0.038, 0.72);
      }
    }
    // C) Pocket Groves & Park Clusters between blocks
    for (const bg of placedBermsList) {
      for (let ti = 0; ti < 4; ti++) {
        const ang = (ti / 4) * Math.PI * 2 + seededRand(bg.x + ti);
        tryAddTree(bg.x + Math.cos(ang) * 0.06, bg.z + Math.sin(ang) * 0.06, 1.15);
      }
    }
    for (let i = 0; i < 650 && placedTrees.length < N_TREES; i++) {
      const a = i * 2.39996;
      const rad = 0.5 + Math.sqrt((i + 1) / 650) * (SITE_R - 0.7);
      tryAddTree(Math.cos(a) * rad, Math.sin(a) * rad, 0.95);
    }
    treeTrunksInst.count = placedTrees.length;
    treeCrownsInst.count = placedTrees.length;
    treeTrunksInst.instanceMatrix.needsUpdate = true;
    treeCrownsInst.instanceMatrix.needsUpdate = true;
    if (treeCrownsInst.instanceColor) treeCrownsInst.instanceColor.needsUpdate = true;

    // --- L01 (index 0): Hair-Fine Frosted Study Boundary Halo ---
    const bndRingMat = new THREE.MeshBasicMaterial({ color: st.accent, transparent: true, opacity: 0.72 });
    const bndHalo = new THREE.Mesh(new THREE.TorusGeometry(SITE_R, 0.012, 12, 128), bndRingMat);
    bndHalo.rotation.x = Math.PI / 2;
    bndHalo.position.y = 0.08;
    layerGroups[0].add(bndHalo);

    const guidePts = new Float32Array(8 * 2 * 3);
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2;
      const gx = Math.cos(ang) * (SITE_R - 0.04), gz = Math.sin(ang) * (SITE_R - 0.04);
      guidePts[k * 6] = gx; guidePts[k * 6 + 1] = 0; guidePts[k * 6 + 2] = gz;
      guidePts[k * 6 + 3] = gx; guidePts[k * 6 + 4] = 1; guidePts[k * 6 + 5] = gz;
    }
    const guideGeo = new THREE.BufferGeometry();
    guideGeo.setAttribute('position', new THREE.BufferAttribute(guidePts, 3));
    const guideMat = new THREE.LineBasicMaterial({ color: st.cyan, transparent: true, opacity: 0.0 });
    const guideLines = new THREE.LineSegments(guideGeo, guideMat);
    dioramaRoot.add(guideLines);

    // =========================================================================
    // 4. ULTRA-SMOOTH LAMINAR CFD WIND STREAMLINES (44 Sample Points, Zero Kinks!) + HELIODON
    // =========================================================================
    const climateGroup = new THREE.Group();
    dioramaRoot.add(climateGroup);

    const windShaderMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uBoost: { value: 0.30 }, uWind: { value: new THREE.Color(st.cyan) }, uCrest: { value: new THREE.Color(st.accent) },
      },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uBoost; uniform vec3 uWind, uCrest; varying vec2 vUv;
        void main() {
          float endFade = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
          float wave = fract(vUv.x * 3.0 - uTime * 0.62);
          float packet = smoothstep(0.18, 0.55, wave) * (1.0 - smoothstep(0.55, 0.88, wave));
          vec3 col = mix(uWind, uCrest, pow(packet, 1.8) * 0.45);
          // Subtle soft secondary air currents so key wind vectors stand out cleanly!
          gl_FragColor = vec4(col, endFade * (0.045 + packet * 0.28) * uBoost);
        }
      `,
    });

    const windHeroMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uBoost: { value: 0.30 }, uWind: { value: new THREE.Color(st.cyan) }, uCrest: { value: new THREE.Color('#ffffff') },
      },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uBoost; uniform vec3 uWind, uCrest; varying vec2 vUv;
        void main() {
          float endFade = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
          float wave = fract(vUv.x * 2.4 - uTime * 0.72);
          float packet = smoothstep(0.12, 0.55, wave) * (1.0 - smoothstep(0.55, 0.92, wave));
          vec3 col = mix(uWind, uCrest, pow(packet, 1.5) * 0.72);
          gl_FragColor = vec4(col, endFade * (0.24 + packet * 0.88) * (0.35 + uBoost * 0.95));
        }
      `,
    });

    const windCurves = [];
    const heroWindCurveIndices = [2, 5, 8, 11];
    for (let wi = 0; wi < 14; wi++) {
      const zLane = -2.75 + (wi / 13) * 5.5;
      const baseAlt = 0.55 + (wi % 4) * 0.44 + seededRand(wi * 2.3) * 0.22;
      const pts = [];
      for (let s = 0; s <= 44; s++) {
        const px = -4.6 + (s / 44) * 9.2;
        let pz = zLane + Math.sin(px * 0.65 + wi * 0.9) * 0.28;
        let py = baseAlt + Math.cos(px * 0.55 + wi) * 0.10;
        for (const ob of obstacleTowers) {
          const dx = px - ob.x, dz = pz - ob.z;
          const rInf = ob.r + 1.35;
          const dNorm = Math.hypot(dx, dz) / rInf;
          if (dNorm < 1.0) {
            const bell = 0.5 + 0.5 * Math.cos(dNorm * Math.PI);
            pz += (dz >= 0 ? 1 : -1) * bell * 0.72;
            py += bell * Math.min(0.82, ob.h * 0.28);
          }
        }
        pts.push(new THREE.Vector3(px, py, pz));
      }
      const windCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
      windCurves.push(windCurve);
      const isHeroWind = heroWindCurveIndices.includes(wi);
      climateGroup.add(new THREE.Mesh(
        new THREE.TubeGeometry(windCurve, 96, isHeroWind ? 0.022 : 0.009 + (wi % 2) * 0.002, 8, false),
        isHeroWind ? windHeroMat : windShaderMat
      ));
    }

    // Crisp 3D directional chevron cones gliding along ONLY the 4 emphasized prevailing wind vectors
    const windArrowGeo = new THREE.ConeGeometry(0.032, 0.098, 6);
    windArrowGeo.rotateX(Math.PI * 0.5);
    const windArrowMat = new THREE.MeshBasicMaterial({ color: st.cyan, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false });
    const windArrowInst = new THREE.InstancedMesh(windArrowGeo, windArrowMat, 12);
    climateGroup.add(windArrowInst);

    const tracerCount = 180;
    const tracerPos = new Float32Array(tracerCount * 3);
    const tracerGeo = new THREE.BufferGeometry();
    tracerGeo.setAttribute('position', new THREE.BufferAttribute(tracerPos, 3));
    const tracerMat = new THREE.PointsMaterial({
      color: st.accent, map: bokehTex, size: 0.16, transparent: true, opacity: 0.58,
      blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.01,
    });
    climateGroup.add(new THREE.Points(tracerGeo, tracerMat));

    const sunArcGroup = new THREE.Group();
    sunArcGroup.position.y = 0.35;
    sunArcGroup.rotation.set(0.24, 0.35, 0.0);
    const sunTrackMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uSunU: { value: 0.5 },
        uOpacity: { value: 0.55 },
        uWarm: { value: new THREE.Color(st.warm) },
        uSunset: { value: new THREE.Color(st.sunset) },
        uCyan: { value: new THREE.Color(st.cyan) },
      },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uSunU, uOpacity;
        uniform vec3 uWarm, uSunset, uCyan;
        varying vec2 vUv;
        void main() {
          float endFade = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
          float flow = fract(vUv.x * 1.6 - uTime * 0.24);
          float pulse = smoothstep(0.05, 0.45, flow) * (1.0 - smoothstep(0.45, 0.90, flow));
          float nearOrb = exp(-pow((vUv.x - uSunU) * 5.2, 2.0));
          float hue = fract(vUv.x * 0.85 - uTime * 0.14);
          vec3 gradCol = mix(uCyan, mix(uWarm, uSunset, 0.5 + 0.5 * sin(hue * 6.28318)), 0.35 + 0.65 * nearOrb + 0.35 * pulse);
          vec3 col = mix(gradCol, vec3(1.0, 0.98, 0.90), nearOrb * 0.55 + pulse * 0.28);
          float alpha = endFade * (0.42 + pulse * 0.45 + nearOrb * 0.65) * max(0.70, uOpacity);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const sunTrack = new THREE.Mesh(new THREE.TorusGeometry(4.85, 0.021, 10, 128, Math.PI * 0.78), sunTrackMat);
    sunTrack.rotation.z = Math.PI * 0.11;
    sunArcGroup.add(sunTrack);

    const sunCoronaTex = createSunCoronaTexture();
    const sunSpriteMat = new THREE.SpriteMaterial({
      map: sunCoronaTex, color: 0xfff5c0, transparent: true, opacity: 1.0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const sunOrb = new THREE.Sprite(sunSpriteMat);
    sunOrb.scale.set(2.15, 2.15, 1.0);
    const sunCoreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0xfffdf2 })
    );
    sunArcGroup.add(sunOrb);
    sunArcGroup.add(sunCoreMesh);
    climateGroup.add(sunArcGroup);

    // --- Flying Skyline Patrol Helicopter with Volumetric Sweeping Searchlight ---
    const heliGroup = new THREE.Group();
    const heliBodyMat = new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.65, clearcoat: 0.9 });
    const heliGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, emissive: 0x38bdf8, emissiveIntensity: 0.35, roughness: 0.1, metalness: 0.8 });
    const heliHull = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), heliBodyMat);
    heliHull.scale.set(0.75, 0.68, 1.48);
    heliGroup.add(heliHull);

    const heliCanopy = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 10), heliGlassMat);
    heliCanopy.position.set(0, 0.008, 0.042);
    heliCanopy.scale.set(0.72, 0.62, 0.95);
    heliGroup.add(heliCanopy);

    const heliTailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.016, 0.24, 8), heliBodyMat);
    heliTailBoom.rotation.x = Math.PI * 0.5;
    heliTailBoom.position.set(0, 0.010, -0.17);
    heliGroup.add(heliTailBoom);

    const heliFin = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.052, 0.036), heliBodyMat);
    heliFin.position.set(0, 0.030, -0.28);
    heliGroup.add(heliFin);

    for (const skSide of [-0.038, 0.038]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.16, 6), sigPoleMat);
      skid.rotation.x = Math.PI * 0.5;
      skid.position.set(skSide, -0.052, 0.01);
      heliGroup.add(skid);
    }

    const heliMainRotor = new THREE.Group();
    heliMainRotor.position.set(0, 0.055, 0);
    const bladeMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.72 });
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.003, 0.018), bladeMat);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.003, 0.42), bladeMat);
    heliMainRotor.add(bladeA, bladeB);
    heliGroup.add(heliMainRotor);

    const heliTailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.075, 0.012), bladeMat);
    heliTailRotor.position.set(0.012, 0.034, -0.28);
    heliGroup.add(heliTailRotor);

    const heliStrobeMat = new THREE.MeshBasicMaterial({ color: 0xff2233 });
    const heliStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.010, 8, 8), heliStrobeMat);
    heliStrobe.position.set(0, 0.058, -0.28);
    heliGroup.add(heliStrobe);

    const heliBeamPivot = new THREE.Group();
    heliBeamPivot.position.set(0, -0.025, 0.068);
    const heliBeamGeo = new THREE.CylinderGeometry(0.018, 0.62, 4.4, 24, 1, true);
    heliBeamGeo.translate(0, -2.2, 0);
    heliBeamGeo.rotateX(-Math.PI * 0.5);
    const heliBeamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uBeamCol: { value: new THREE.Color('#fef9c3') } },
      vertexShader: `varying vec2 vUv; varying vec3 vNorm, vView; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vNorm = normalize(normalMatrix * normal); vView = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform vec3 uBeamCol; varying vec2 vUv; varying vec3 vNorm, vView;
        void main() {
          float edge = pow(abs(dot(vNorm, vView)), 1.6);
          float along = smoothstep(0.0, 0.85, vUv.y) * (1.0 - smoothstep(0.96, 1.0, vUv.y));
          gl_FragColor = vec4(uBeamCol, edge * along * 0.24);
        }
      `,
    });
    const heliBeamMesh = new THREE.Mesh(heliBeamGeo, heliBeamMat);
    heliBeamPivot.add(heliBeamMesh);
    heliGroup.add(heliBeamPivot);

    const heliSpotMarker = new THREE.Object3D();
    heliSpotMarker.position.set(0, 0, 0);
    heliBeamPivot.add(heliSpotMarker);
    const heliAimTarget = new THREE.Object3D();
    heliAimTarget.position.set(0, 0, 2.0);
    heliBeamPivot.add(heliAimTarget);
    dioramaRoot.add(heliGroup);

    // --- 3D Flying Santa Claus Sleigh + 4 Reindeer + Gift Delivery ---
    const santaGroup = new THREE.Group();
    const santaSleighRed = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, emissive: 0x450a0a, emissiveIntensity: 0.35, roughness: 0.28, metalness: 0.35, clearcoat: 0.85 });
    const santaGoldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.85 });
    const santaWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe2e8f0, emissiveIntensity: 0.25, roughness: 0.85 });
    const santaSkinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.72 });
    const santaBeltMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
    const deerFurMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 });
    const antlersMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.25, roughness: 0.5 });
    const rudolphNoseMat = new THREE.MeshBasicMaterial({ color: 0xff1e38 });

    const sleighUnit = new THREE.Group();
    // Runners
    for (const rx of [-0.055, 0.055]) {
      const runnerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(rx, -0.042, -0.115),
        new THREE.Vector3(rx, -0.042, 0.095),
        new THREE.Vector3(rx, -0.012, 0.145),
        new THREE.Vector3(rx, 0.018, 0.130),
      ]);
      sleighUnit.add(new THREE.Mesh(new THREE.TubeGeometry(runnerCurve, 14, 0.0042, 6, false), santaGoldMat));
      for (const sz of [-0.065, 0.065]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.036, 5), santaGoldMat);
        strut.position.set(rx, -0.024, sz);
        sleighUnit.add(strut);
      }
    }
    const sleighHull = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.048, 0.195), santaSleighRed);
    sleighHull.position.set(0, 0.006, 0);
    sleighUnit.add(sleighHull);
    const sleighBack = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.062, 0.024), santaSleighRed);
    sleighBack.position.set(0, 0.045, -0.085);
    sleighBack.rotation.x = -0.22;
    sleighUnit.add(sleighBack);
    const sleighTrim = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.008, 0.20), santaGoldMat);
    sleighTrim.position.set(0, 0.032, 0);
    sleighUnit.add(sleighTrim);

    // Sack overflowing with gifts at back of sleigh
    const giftSack = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.88 }));
    giftSack.scale.set(1.05, 1.15, 0.92);
    giftSack.position.set(0, 0.056, -0.048);
    sleighUnit.add(giftSack);
    const sackColors = [0xf59e0b, 0x10b981, 0x3b82f6];
    for (let gi = 0; gi < 3; gi++) {
      const miniGift = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.026), new THREE.MeshStandardMaterial({ color: sackColors[gi], roughness: 0.45 }));
      miniGift.position.set((gi - 1) * 0.024, 0.095 + (gi === 1 ? 0.012 : 0), -0.045 + (gi % 2) * 0.012);
      miniGift.rotation.set(gi * 0.4, gi * 0.7, 0.2);
      sleighUnit.add(miniGift);
    }

    // Santa Claus figure sitting in sleigh
    const santaTorso = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), santaSleighRed);
    santaTorso.scale.set(1.05, 1.05, 0.92);
    santaTorso.position.set(0, 0.058, 0.030);
    sleighUnit.add(santaTorso);
    const santaBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.011, 12), santaBeltMat);
    santaBelt.position.set(0, 0.053, 0.030);
    sleighUnit.add(santaBelt);
    const santaHead = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), santaSkinMat);
    santaHead.position.set(0, 0.104, 0.034);
    sleighUnit.add(santaHead);
    const santaBeard = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), santaWhiteMat);
    santaBeard.scale.set(1.02, 0.92, 0.85);
    santaBeard.position.set(0, 0.090, 0.048);
    sleighUnit.add(santaBeard);
    const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 14), santaWhiteMat);
    hatBrim.rotation.x = Math.PI * 0.5;
    hatBrim.position.set(0, 0.120, 0.033);
    sleighUnit.add(hatBrim);
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.021, 0.044, 10), santaSleighRed);
    hatCone.position.set(0, 0.140, 0.026);
    hatCone.rotation.x = -0.35;
    sleighUnit.add(hatCone);
    const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), santaWhiteMat);
    hatPom.position.set(0, 0.157, 0.012);
    sleighUnit.add(hatPom);
    santaGroup.add(sleighUnit);

    // 4 Reindeer (2x2 team) with animated legs + Rudolph glow nose
    const santaReindeers = [];
    const deerOffsets = [
      { x: -0.055, z: 0.23, lead: false, phase: 0.0 },
      { x: 0.055, z: 0.23, lead: false, phase: 1.4 },
      { x: -0.055, z: 0.37, lead: true, phase: 0.7 },
      { x: 0.055, z: 0.37, lead: false, phase: 2.2 },
    ];
    for (const doff of deerOffsets) {
      const dg = new THREE.Group();
      dg.position.set(doff.x, 0.005, doff.z);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), deerFurMat);
      body.scale.set(0.75, 0.78, 1.55);
      dg.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.013, 0.038, 7), deerFurMat);
      neck.position.set(0, 0.024, 0.028);
      neck.rotation.x = 0.42;
      dg.add(neck);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.014, 9, 8), deerFurMat);
      head.scale.set(0.85, 0.85, 1.25);
      head.position.set(0, 0.042, 0.042);
      dg.add(head);
      for (const side of [-1, 1]) {
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0025, 0.028, 5), antlersMat);
        ant.position.set(side * 0.010, 0.060, 0.036);
        ant.rotation.z = -side * 0.35;
        dg.add(ant);
      }
      if (doff.lead) {
        const rudolphNose = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), rudolphNoseMat);
        rudolphNose.position.set(0, 0.042, 0.058);
        dg.add(rudolphNose);
      }
      const legs = [];
      for (const lx of [-0.010, 0.010]) {
        for (const lz of [-0.020, 0.022]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0024, 0.034, 5), deerFurMat);
          leg.position.set(lx, -0.020, lz);
          dg.add(leg);
          legs.push(leg);
        }
      }
      // Golden harness rein line back to sleigh
      const rein = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, doff.z - 0.08, 4), santaGoldMat);
      rein.rotation.x = Math.PI * 0.5;
      rein.position.set(doff.x, 0.015, (doff.z + 0.08) * 0.5);
      santaGroup.add(rein);

      santaGroup.add(dg);
      santaReindeers.push({ group: dg, legs, phase: doff.phase, baseY: 0.005 });
    }
    dioramaRoot.add(santaGroup);

    // Falling festive gift boxes delivered from Santa's sleigh
    const santaGifts = [];
    const giftWrapCols = [0xef4444, 0x10b981, 0x3b82f6, 0xf59e0b];
    for (let gi = 0; gi < 8; gi++) {
      const gg = new THREE.Group();
      const boxCol = giftWrapCols[gi % giftWrapCols.length];
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.044, 0.048), new THREE.MeshStandardMaterial({ color: boxCol, emissive: boxCol, emissiveIntensity: 0.35, roughness: 0.35 }));
      const ribA = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.046, 0.011), santaGoldMat);
      const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.046, 0.052), santaGoldMat);
      gg.add(box, ribA, ribB);
      gg.visible = false;
      dioramaRoot.add(gg);
      santaGifts.push({ mesh: gg, active: false, age: gi * 0.45, start: new THREE.Vector3(), vx: 0, vz: 0, groundY: 0.25 });
    }

    // Golden stardust magic trail behind Santa's sleigh
    const santaTrailCount = 26;
    const santaTrailPos = new Float32Array(santaTrailCount * 3);
    const santaTrailGeo = new THREE.BufferGeometry();
    santaTrailGeo.setAttribute('position', new THREE.BufferAttribute(santaTrailPos, 3));
    const santaTrailMat = new THREE.PointsMaterial({ color: 0xfde047, size: 0.055, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const santaTrail = new THREE.Points(santaTrailGeo, santaTrailMat);
    dioramaRoot.add(santaTrail);
    const santaTrailHistory = Array.from({ length: santaTrailCount }, () => new THREE.Vector3(1.1, 2.55, 0.85));

    // --- Flying Iron Man (superman pose, repulsor glow, jet flames) ---
    const ironGroup = new THREE.Group();
    const ironRedMat = new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.28, metalness: 0.75, clearcoat: 0.8 });
    const ironGoldMat = new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85, emissive: 0x7c4a03, emissiveIntensity: 0.25 });
    const ironGlowMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    const ironFlameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const ironFlameCore = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const ironTorso = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.034, 0.082), ironRedMat);
    ironGroup.add(ironTorso);
    const ironChest = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), ironGlowMat);
    ironChest.position.set(0, -0.018, 0.012);
    ironGroup.add(ironChest);
    const ironHead = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 10), ironGoldMat);
    ironHead.position.set(0, 0.004, 0.064);
    ironGroup.add(ironHead);
    for (const ex of [-0.0075, 0.0075]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.0035, 0.004), ironGlowMat);
      eye.position.set(ex, -0.001, 0.082);
      ironGroup.add(eye);
    }
    const ironFlames = [];
    const addFlame = (x, y, z, len, rad) => {
      const fl = new THREE.Mesh(new THREE.ConeGeometry(rad, len, 8), ironFlameMat);
      fl.rotation.x = -Math.PI / 2;
      fl.position.set(x, y, z - len * 0.5);
      const core = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.45, len * 0.7, 6), ironFlameCore);
      core.rotation.x = -Math.PI / 2;
      core.position.set(x, y, z - len * 0.35);
      ironGroup.add(fl, core);
      ironFlames.push({ fl, core });
    };
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0095, 0.07, 8), ironRedMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(sx * 0.034, 0.002, 0.075);
      ironGroup.add(arm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 8), ironGoldMat);
      hand.position.set(sx * 0.034, 0.002, 0.113);
      ironGroup.add(hand);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0065, 0.085, 8), ironRedMat);
      leg.rotation.x = Math.PI / 2;
      leg.position.set(sx * 0.0135, -0.002, -0.082);
      ironGroup.add(leg);
      const boot = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), ironGoldMat);
      boot.position.set(sx * 0.0135, -0.002, -0.127);
      ironGroup.add(boot);
      addFlame(sx * 0.0135, -0.002, -0.135, 0.075, 0.0085);
    }
    ironGroup.scale.setScalar(1.35);
    dioramaRoot.add(ironGroup);

    // --- Doraemon & Nobita flying with bamboo-copters (chong chóng tre) ---
    const mk = (c, r = 0.6) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const dBlue = mk(0x1e90ff, 0.5), dWhite = mk(0xffffff, 0.6), dRed = mk(0xe11d48, 0.45);
    const dGold = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.7 });
    const dBlack = new THREE.MeshBasicMaterial({ color: 0x111827 });
    const copterMat = mk(0xfbbf24, 0.5);
    const buildCopter = (y) => {
      const rot = new THREE.Group();
      rot.position.y = y;
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.024, 6), mk(0x854d0e));
      stick.position.y = -0.012;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.003, 0.02), copterMat);
      rot.add(stick, blade);
      return rot;
    };
    const doraGroup = new THREE.Group();
    const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 12), dBlue);
    dBody.scale.set(1, 0.95, 0.9);
    doraGroup.add(dBody);
    const dBelly = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), dWhite);
    dBelly.position.set(0, -0.004, 0.017);
    dBelly.scale.set(1, 1, 0.55);
    doraGroup.add(dBelly);
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 14), dBlue);
    dHead.position.y = 0.062;
    doraGroup.add(dHead);
    const dFace = new THREE.Mesh(new THREE.SphereGeometry(0.039, 14, 12), dWhite);
    dFace.position.set(0, 0.056, 0.019);
    dFace.scale.set(1, 0.92, 0.7);
    doraGroup.add(dFace);
    for (const ex of [-0.011, 0.011]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 8), dWhite);
      eye.position.set(ex, 0.078, 0.047);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0033, 6, 6), dBlack);
      pupil.position.set(ex * 0.9, 0.078, 0.0535);
      doraGroup.add(eye, pupil);
    }
    const dNose = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 8), dRed);
    dNose.position.set(0, 0.066, 0.056);
    doraGroup.add(dNose);
    const dCollar = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.005, 6, 18), dRed);
    dCollar.rotation.x = Math.PI / 2;
    dCollar.position.y = 0.026;
    doraGroup.add(dCollar);
    const dBell = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), dGold);
    dBell.position.set(0, 0.02, 0.032);
    doraGroup.add(dBell);
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), dBlue);
      arm.position.set(sx * 0.038, 0.012, 0.01);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), dWhite);
      foot.position.set(sx * 0.016, -0.036, 0.008);
      doraGroup.add(arm, foot);
    }
    const doraCopter = buildCopter(0.122);
    doraGroup.add(doraCopter);
    doraGroup.scale.setScalar(1.5);
    dioramaRoot.add(doraGroup);

    const nobiGroup = new THREE.Group();
    const nShirt = mk(0xfde047, 0.6), nShort = mk(0x1d4ed8, 0.6), nSkin = mk(0xfed7aa, 0.7);
    const nBody = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.05, 10), nShirt);
    nBody.position.y = 0.012;
    const nShorts = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.02, 10), nShort);
    nShorts.position.y = -0.022;
    const nHead = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 12), nSkin);
    nHead.position.y = 0.062;
    const nHair = new THREE.Mesh(new THREE.SphereGeometry(0.031, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), dBlack);
    nHair.position.set(0, 0.066, -0.003);
    nobiGroup.add(nBody, nShorts, nHead, nHair);
    for (const ex of [-0.0115, 0.0115]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.0075, 0.0014, 6, 14), dBlack);
      lens.position.set(ex, 0.064, 0.0285);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 6, 6), dBlack);
      dot.position.set(ex, 0.064, 0.0295);
      nobiGroup.add(lens, dot);
    }
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.034, 6), nSkin);
      arm.position.set(sx * 0.016, 0.062 - 0.004 + 0.012, 0);
      arm.rotation.z = sx * 0.22;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 6), nSkin);
      leg.position.set(sx * 0.013, -0.046, 0);
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), mk(0xffffff));
      shoe.position.set(sx * 0.013, -0.063, 0.004);
      nobiGroup.add(arm, leg, shoe);
    }
    const nobiCopter = buildCopter(0.102);
    nobiGroup.add(nobiCopter);
    nobiGroup.scale.setScalar(1.5);
    dioramaRoot.add(nobiGroup);

    const lidarGroup = new THREE.Group();
    const lidarMat = new THREE.MeshBasicMaterial({ color: st.accent, transparent: true, opacity: 0 });
    const lidarRing = new THREE.Mesh(new THREE.TorusGeometry(SITE_R + 0.55, 0.012, 12, 128), lidarMat);
    lidarRing.rotation.x = Math.PI / 2;
    lidarGroup.add(lidarRing);
    dioramaRoot.add(lidarGroup);

    const spCount = 200;
    const spPos = new Float32Array(spCount * 3);
    for (let i = 0; i < spCount; i++) {
      spPos[i * 3] = (Math.random() - 0.5) * 44;
      spPos[i * 3 + 1] = 0.8 + Math.random() * 14;
      spPos[i * 3 + 2] = -2 - Math.random() * 24;
    }
    const spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    const spMat = new THREE.PointsMaterial({
      color: st.cyan, map: bokehTex, size: 0.16, transparent: true, opacity: 0.25,
      blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.01,
    });
    const spores = new THREE.Points(spGeo, spMat);
    scene.add(spores);

    let composer = null, bloom = null, finishPass = null;
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(800, 600), st.bloom, 0.62, 0.68);
      composer.addPass(bloom);
      finishPass = new ShaderPass(CinemaFinishShader);
      finishPass.uniforms.uDarkMode.value = st.dark ? 1.0 : 0.0;
      composer.addPass(finishPass);
    } catch {
      composer = null;
    }

    const camPosSpline = new THREE.CatmullRomCurve3(
      CAM_KEYS.map((k) => new THREE.Vector3(...k.pos)),
      false,
      'centripetal',
      0.5
    );
    const camLookSpline = new THREE.CatmullRomCurve3(
      CAM_KEYS.map((k) => new THREE.Vector3(...k.look)),
      false,
      'centripetal',
      0.5
    );
    const camTmpPos = new THREE.Vector3();
    const camTmpLook = new THREE.Vector3();

    this.gl = {
      renderer, composer, bloom, finishPass, scene, camera, envRT, worldPivot,
      camPosSpline, camLookSpline, camTmpPos, camTmpLook,
      skyShaderMat, ambient, hemiLight, sunLight, rimLight, maquetteSpot, rayMat, godRay, godRay2,
      terrainGradientMat, ctxUniforms, distLightsMat, outerRoadCurves, outerRoadShader, outerTrafficGeo, outerTrafficMat, basinWaterMat,
      dioramaRoot, layerGroups, plinthDiscMat, compassRingMat, tickMat,
      waterDiscRimMat, riverShaderMat, boatGeo, boatMat, riverBoats, bermMat, promMat, canopyRingMat, roadDiscMat, roadPulseShader, roadNoiseShader,
      roadCurves, roadLengths, roadDeckShaderMat, alleyDeckMat, alleyLampMat, resHouseMat, resRoofMat, simCars, vehiclesInst, headLightGeo, headLightMat, brakeGeo, brakeLightMat, streetLampMat, streetPoolMat, signalNodes,
      trafficGeo, trafficMat, bridgeDeckMat, pylonMat, bridgeCableMat,
      bldgUniforms, vnFlagLedMat, bndRingMat, guideLines, guideGeo, guideMat,
      climateGroup, windShaderMat, windHeroMat, windArrowInst, windArrowMat, heroWindCurveIndices, windCurves, tracerGeo, tracerMat,
      sunArcGroup, sunTrackMat, sunOrb, sunCoreMesh, sunSpriteMat,
      heliGroup, heliMainRotor, heliTailRotor, heliStrobeMat, heliBeamPivot, heliSpotMarker, heliAimTarget, heliBeamMat,
      santaGroup, santaReindeers, santaGifts, santaTrail, santaTrailGeo, santaTrailHistory, santaTrailMat,
      ironGroup, ironFlames, doraGroup, doraCopter, nobiGroup, nobiCopter,
      lidarGroup, lidarMat, spores, spMat,
    };
    for (let wi = 0; wi < 140; wi++) this._stepAndRenderTraffic(wi * 0.05, 0.05);
  }

  _applyThemeToThree() {
    const st = this._curStyle();
    const g = this.gl;
    if (!g.scene) return;
    g.scene.fog.color.set(st.fog);
    const nextEnv = buildStudioEnvironment(g.renderer, st);
    if (nextEnv) {
      g.envRT?.dispose?.();
      g.envRT = nextEnv;
      g.scene.environment = nextEnv.texture;
    }

    g.skyShaderMat.uniforms.uZenith.value.set(st.zenith);
    g.skyShaderMat.uniforms.uMid.value.set(st.mid);
    g.skyShaderMat.uniforms.uHorizon.value.set(st.horizon);
    g.skyShaderMat.uniforms.uFog.value.set(st.fog);
    g.skyShaderMat.uniforms.uBeam.value.set(st.primary);
    g.skyShaderMat.uniforms.uWarm.value.set(st.warm);
    g.skyShaderMat.uniforms.uSunset.value.set(st.sunset);
    g.skyShaderMat.uniforms.uDarkMode.value = st.dark ? 1.0 : 0.0;
    g.ambient.intensity = st.dark ? 0.52 : 0.95;
    if (g.hemiLight) g.hemiLight.intensity = st.dark ? 0.42 : 0.78;
    if (g.renderer) g.renderer.toneMappingExposure = st.dark ? 1.15 : 1.08;
    if (g.maquetteSpot) g.maquetteSpot.intensity = st.dark ? 46 : 18;
    g.rayMat.uniforms.uColor.value.set(st.violet);
    g.rayMat.uniforms.uWarm.value.set(st.warm);

    g.sunLight.color.set(st.warm);
    g.rimLight.color.set(st.cyan);
    g.terrainGradientMat.uniforms.uFog.value.set(st.fog);
    g.terrainGradientMat.uniforms.uMid.value.set(st.mid);
    g.terrainGradientMat.uniforms.uPrimary.value.set(st.primary);
    g.terrainGradientMat.uniforms.uCyan.value.set(st.cyan);
    g.terrainGradientMat.uniforms.uWarm.value.set(st.warm);
    g.terrainGradientMat.uniforms.uViolet.value.set(st.violet);
    g.terrainGradientMat.uniforms.uFoliage.value.set(st.foliage);

    g.ctxUniforms.uBase.value.set(st.fog);
    g.ctxUniforms.uTop.value.set(st.violet);
    g.ctxUniforms.uCyan.value.set(st.cyan);
    g.ctxUniforms.uWarm.value.set(st.warm);
    g.ctxUniforms.uSunset.value.set(st.sunset);
    g.ctxUniforms.uFog.value.set(st.fog);

    g.distLightsMat.color.set(st.warm);
    g.outerRoadShader.uniforms.uRoad.value.set(st.primary);
    g.outerRoadShader.uniforms.uWarm.value.set(st.warm);
    g.outerTrafficMat.color.set(st.warm);

    g.basinWaterMat.uniforms.uDeep.value.set(st.fog);
    g.basinWaterMat.uniforms.uRim.value.set(st.water);
    g.basinWaterMat.uniforms.uSpec.value.set(st.cyan);
    g.basinWaterMat.uniforms.uViolet.value.set(st.violet);
    g.basinWaterMat.uniforms.uWarm.value.set(st.warm);

    g.plinthDiscMat.uniforms.uCenter.value.set(st.mid);
    g.plinthDiscMat.uniforms.uEdge.value.set(st.primary);
    g.compassRingMat.color.set(st.primary);
    g.tickMat.color.set(st.warm);
    g.waterDiscRimMat.color.set(st.water);
    g.riverShaderMat.uniforms.uCyan.value.set(st.water);
    g.riverShaderMat.uniforms.uDeep.value.set(st.mid);
    g.riverShaderMat.uniforms.uViolet.value.set(st.violet);
    g.riverShaderMat.uniforms.uAccent.value.set(st.accent);
    g.riverShaderMat.uniforms.uWarm.value.set(st.warm);
    g.bermMat.color.set(st.foliage);
    g.canopyRingMat.color.set(st.foliage);
    g.roadDiscMat.color.set(st.tower);
    g.roadPulseShader.uniforms.uRoad.value.set(st.road);
    g.roadPulseShader.uniforms.uAccent.value.set(st.cyan);
    if (g.roadDeckShaderMat?.uniforms) {
      g.roadDeckShaderMat.uniforms.uRoad.value.set(st.road);
      g.roadDeckShaderMat.uniforms.uWarm.value.set(st.warm);
      g.roadDeckShaderMat.uniforms.uCyan.value.set(st.cyan);
      g.roadDeckShaderMat.uniforms.uDarkMode.value = st.dark ? 1.0 : 0.0;
    }
    g.roadNoiseShader.uniforms.uWarm.value.set(st.warm);
    g.roadNoiseShader.uniforms.uNoise.value.set(st.sunset);
    g.trafficMat.color.set(st.warm);
    if (g.streetLampMat) g.streetLampMat.opacity = st.dark ? 1.0 : 0.68;
    if (g.streetPoolMat) g.streetPoolMat.opacity = st.dark ? 0.28 : 0.12;
    if (g.headLightMat?.uniforms?.uFade) g.headLightMat.uniforms.uFade.value = st.dark ? 1.0 : 0.65;

    g.bridgeDeckMat.color.set(st.tower);
    g.pylonMat.color.set(st.cyan);
    g.pylonMat.emissive.set(st.primary);
    if (g.bridgeCableMat?.uniforms) {
      g.bridgeCableMat.uniforms.uCyan.value.set(st.cyan);
      g.bridgeCableMat.uniforms.uViolet.value.set(st.violet);
      g.bridgeCableMat.uniforms.uSunset.value.set(st.sunset);
      g.bridgeCableMat.uniforms.uWarm.value.set(st.warm);
    }

    g.bldgUniforms.uBase.value.set(st.fog);
    g.bldgUniforms.uBody.value.set(st.tower);
    g.bldgUniforms.uGlow.value.set(st.cyan);
    g.bldgUniforms.uWarm.value.set(st.warm);
    g.bldgUniforms.uSunset.value.set(st.sunset);
    g.bldgUniforms.uViolet.value.set(st.violet);
    g.bldgUniforms.uAccent.value.set(st.accent);
    g.bldgUniforms.uPrimary.value.set(st.primary);
    g.bldgUniforms.uHorizon.value.set(st.horizon);
    g.bldgUniforms.uDarkMode.value = st.dark ? 1.0 : 0.0;
    if (g.vnFlagLedMat) g.vnFlagLedMat.uniforms.uDarkMode.value = st.dark ? 1.0 : 0.0;
    g.bndRingMat.color.set(st.accent);
    g.guideMat.color.set(st.cyan);

    if (g.alleyDeckMat?.uniforms) {
      g.alleyDeckMat.uniforms.uRoad.value.set(st.road);
      g.alleyDeckMat.uniforms.uWarm.value.set(st.warm);
      g.alleyDeckMat.uniforms.uDarkMode.value = st.dark ? 1.0 : 0.0;
    }
    if (g.alleyLampMat) g.alleyLampMat.opacity = st.dark ? 0.88 : 0.45;
    if (g.resHouseMat?.uniforms) {
      g.resHouseMat.uniforms.uBody.value.set(st.tower);
      g.resHouseMat.uniforms.uPrimary.value.set(st.primary);
      g.resHouseMat.uniforms.uWarm.value.set(st.warm);
    }
    g.windShaderMat.uniforms.uWind.value.set(st.cyan);
    g.windShaderMat.uniforms.uCrest.value.set(st.accent);
    if (g.windHeroMat?.uniforms) g.windHeroMat.uniforms.uWind.value.set(st.cyan);
    if (g.windArrowMat) g.windArrowMat.color.set(st.cyan);
    g.tracerMat.color.set(st.accent);
    if (g.sunTrackMat?.uniforms) {
      g.sunTrackMat.uniforms.uWarm.value.set(st.warm);
      g.sunTrackMat.uniforms.uSunset.value.set(st.sunset);
      g.sunTrackMat.uniforms.uCyan.value.set(st.cyan);
    }
    g.sunSpriteMat.color.set(st.warm);
    g.lidarMat.color.set(st.accent);
    if (g.santaTrailMat) g.santaTrailMat.color.set(st.warm);
    g.boatMat.color.set(st.warm);
    g.promMat.color.set(st.warm);
    g.spMat.color.set(st.cyan);

    if (g.finishPass) g.finishPass.uniforms.uDarkMode.value = st.dark ? 1.0 : 0.0;
    if (g.bloom) g.bloom.strength = st.bloom;
    const stage = this.hostEl?.querySelector('#fi-stage');
    if (stage) stage.classList.toggle('fi-dark', Boolean(st.dark));
  }

  _updateFooterMeta() {
    const foot = this.hostEl?.querySelector('#fi-active-style-foot');
    if (foot) foot.textContent = `${this._curStyle().vi} · ${this._curSite().coord}`;
  }

  _spawnWaterRipple(x, y, str = 0.75) {
    const w = Math.max(1, this.viewW || 1440);
    const h = Math.max(1, this.viewH || 960);
    const slot = this.waterRipples[this._rippleIdx % this.waterRipples.length];
    this._rippleIdx = (this._rippleIdx + 1) % this.waterRipples.length;
    slot.x = x / w;
    slot.y = 1.0 - y / h;
    slot.age = 0.0;
    slot.str = Math.min(1.6, Math.max(0.25, str));
    this._lastRippleX = x;
    this._lastRippleY = y;
  }

  _wire() {
    const stage = this.hostEl.querySelector('#fi-stage');
    stage.addEventListener('pointerdown', (e) => {
      const r = stage.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;
      this.clickRipples.push({ x: px, y: py, age: 0 });
      if (this.clickRipples.length > 8) this.clickRipples.shift();
      this._spawnWaterRipple(px, py, 1.42);
      if (e.target?.closest?.('.fi-hoverable, input, button, .fi-launch-card, .fi-menu-drawer')) return;
      this.isDragging = true;
      this.dragStartX = e.clientX;
    });
    window.addEventListener('pointerup', () => { this.isDragging = false; });

    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      const prevX = this.mx, prevY = this.my;
      this.mx = e.clientX - r.left;
      this.my = e.clientY - r.top;
      const moveStep = Math.hypot(this.mx - prevX, this.my - prevY);
      this.curVelX = (this.mx - prevX) / Math.max(1, r.width);
      this.curVelY = -(this.my - prevY) / Math.max(1, r.height);
      const distLast = Math.hypot(this.mx - this._lastRippleX, this.my - this._lastRippleY);
      if (distLast >= 11) {
        this._spawnWaterRipple(this.mx, this.my, Math.min(1.05, 0.38 + moveStep * 0.022));
      }
      this.nx = (this.mx / Math.max(1, r.width)) * 2 - 1;
      this.ny = (this.my / Math.max(1, r.height)) * 2 - 1;
      if (this.isDragging) {
        const dx = e.clientX - this.dragStartX;
        this.dragStartX = e.clientX;
        this.dragYawTarget += dx * 0.0065;
      }
      const hoverEl = e.target?.closest?.('.fi-hoverable');
      if (hoverEl?.classList?.contains('fi-style-pill')) {
        const hr = hoverEl.getBoundingClientRect();
        hoverEl.style.setProperty('--sx', `${Math.round(((e.clientX - hr.left) / Math.max(1, hr.width)) * 100)}%`);
        hoverEl.style.setProperty('--sy', `${Math.round(((e.clientY - hr.top) / Math.max(1, hr.height)) * 100)}%`);
      }
      this.isHoveringControl = Boolean(hoverEl);
      this.ringCollapseTarget = hoverEl ? 0.42 : 1.0;
    }, { passive: true });

    stage.addEventListener('wheel', (e) => {
      if (!this.active || this.menuOpen) return;
      e.preventDefault();
      // Luxurious long multi-scroll journey: ~15-18 mouse wheel notches per Phase across 8 Phases!
      const stepDelta = Math.sign(e.deltaY) * Math.min(0.088, Math.max(0.024, Math.abs(e.deltaY) * 0.00068));
      this.scrollTarget = Math.max(0, Math.min(7, this.scrollTarget + stepDelta));
      const nearest = Math.round(this.scrollTarget);
      if (nearest !== this.step) this.setStep(nearest);
    }, { passive: false });

    this._onKey = (e) => {
      if (!this.active || document.activeElement?.tagName === 'INPUT') return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') this.setStep(this.step + 1);
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') this.setStep(this.step - 1);
    };
    window.addEventListener('keydown', this._onKey);

    this.hostEl.querySelectorAll('.fi-dot').forEach((b) => {
      b.onclick = () => this.setStep(Number(b.dataset.step));
    });

    this.hostEl.querySelectorAll('[data-next-step]').forEach((b) => {
      b.onclick = () => this.setStep(Number(b.dataset.nextStep));
    });

    const drawer = this.hostEl.querySelector('#fi-menu-drawer');
    const setMenu = (open) => {
      this.menuOpen = Boolean(open);
      drawer?.classList.toggle('open', this.menuOpen);
      this.hostEl.querySelector('#fi-menu-toggle')?.classList.toggle('open', this.menuOpen);
    };
    this.hostEl.querySelector('#fi-menu-toggle').onclick = () => setMenu(!this.menuOpen);
    this.hostEl.querySelector('#fi-drawer-close').onclick = () => setMenu(false);

    const musicBtn = this.hostEl.querySelector('#fi-music-btn');
    const syncMusicBtn = (en) => {
      if (musicBtn) musicBtn.innerHTML = en ? '<span>🔔 Nhạc Noel</span>' : '<span style="opacity:.65">🔇 Tắt Nhạc</span>';
    };
    syncMusicBtn(xmasMusic.enabled);
    xmasMusic.onChange(syncMusicBtn);
    xmasMusic.armAutoplay();
    if (musicBtn) musicBtn.onclick = () => { xmasMusic.toggle(); };

    const enter = (opts = {}) => {
      setMenu(false);
      const q = opts.siteQuery ?? this.hostEl.querySelector('#fi-site-input')?.value?.trim();
      this.hide();
      this.onEnterWorkspace?.({ styleId: null, siteQuery: q, tab: opts.tab || null });
    };

    this.hostEl.querySelectorAll('[data-jump-step]').forEach((b) => {
      b.onclick = () => {
        setMenu(false);
        this.setStep(Number(b.dataset.jumpStep));
      };
    });
    this.hostEl.querySelectorAll('[data-open-tab]').forEach((b) => {
      b.onclick = () => enter({ tab: b.dataset.openTab });
    });

    this.hostEl.querySelector('#fi-enter-fast').onclick = () => enter();
    this.hostEl.querySelector('#fi-launch-btn').onclick = () => enter();
    this.hostEl.querySelector('#fi-site-input').onkeydown = (e) => { if (e.key === 'Enter') enter(); };

    this.hostEl.querySelectorAll('.fi-style-pill').forEach((b) => {
      b.onclick = () => {
        this.selectedStyleId = b.dataset.stid;
        this.hostEl.querySelectorAll('.fi-style-pill').forEach((x) => x.classList.toggle('active', x.dataset.stid === this.selectedStyleId));
        this._applyThemeToThree();
        this._updateFooterMeta();
      };
    });

    this.hostEl.querySelectorAll('.fi-city-tile').forEach((b) => {
      b.onclick = () => {
        this.selectedSiteId = b.dataset.qsite;
        const found = this._curSite();
        const inp = this.hostEl.querySelector('#fi-site-input');
        if (found && inp) inp.value = found.vi;
        this.hostEl.querySelectorAll('.fi-city-tile').forEach((x) => x.classList.toggle('active', x.dataset.qsite === this.selectedSiteId));
        this._updateFooterMeta();
      };
    });

    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    if (!this.hostEl || !this.active) return;
    const r = this.hostEl.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) return;
    const w = Math.round(r.width), h = Math.round(r.height);
    this.viewW = w; this.viewH = h;

    if (this.gl.renderer && this.gl.camera) {
      this.gl.camera.aspect = w / h;
      this.gl.camera.updateProjectionMatrix();
      this.gl.renderer.setSize(w, h, false);
      this.gl.composer?.setSize(w, h);
    }

    const cv = this.hostEl.querySelector('#fi-cursor-canvas');
    if (cv) {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    if (!this.mx && !this.my) {
      this.mx = w * 0.56; this.my = h * 0.48;
      this.curX = this.mx; this.curY = this.my;
      this.ringX = this.mx; this.ringY = this.my;
      this.trail.forEach((p) => { p.x = this.mx; p.y = this.my; });
    }
  }

  _loop() {
    if (!this.active) return;
    const t = performance.now() * 0.001;
    const dt = Math.min(0.05, Math.max(0.001, this.lastTime ? t - this.lastTime : 0.016));
    this.lastTime = t;

    this.scrollPos += (this.scrollTarget - this.scrollPos) * 0.055;
    this.curNx += (this.nx - this.curNx) * 0.065;
    this.curNy += (this.ny - this.curNy) * 0.065;
    this.dragYaw += (this.dragYawTarget - this.dragYaw) * 0.08;
    this.autoYaw += 0.030 * dt;

    this.curX += (this.mx - this.curX) * 0.45;
    this.curY += (this.my - this.curY) * 0.45;
    const ax = (this.mx - this.ringX) * 0.16;
    const ay = (this.my - this.ringY) * 0.16;
    this.ringVx = (this.ringVx + ax) * 0.72;
    this.ringVy = (this.ringVy + ay) * 0.72;
    this.ringX += this.ringVx;
    this.ringY += this.ringVy;
    this.ringCollapse += (this.ringCollapseTarget - this.ringCollapse) * 0.18;

    this.trail[0].x = this.curX; this.trail[0].y = this.curY;
    for (let i = 1; i < this.trail.length; i++) {
      this.trail[i].x += (this.trail[i - 1].x - this.trail[i].x) * 0.42;
      this.trail[i].y += (this.trail[i - 1].y - this.trail[i].y) * 0.42;
    }

    this.curVelX *= 0.86;
    this.curVelY *= 0.86;
    for (let i = 0; i < this.waterRipples.length; i++) {
      if (this.waterRipples[i].age < 4.0) this.waterRipples[i].age += dt;
    }

    this._renderThree(t, dt);
    this._drawElasticCursor(t);
    this._raf = requestAnimationFrame(() => this._loop());
  }

  _stepAndRenderTraffic(t, dt) {
    const g = this.gl;
    const cars = g.simCars;
    const rc = g.roadCurves?.length || 0;
    if (!cars || !rc || !g.vehiclesInst) return;

    const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    const hArr = g.headLightGeo.attributes.position.array;
    const hAmp = g.headLightGeo.attributes.aHead.array;
    const bArr = g.brakeGeo.attributes.position.array;
    const bAmp = g.brakeGeo.attributes.aBrake.array;
    if (!this._carDummy) this._carDummy = new THREE.Object3D();
    const carDummy = this._carDummy;

    // Real 2-Phase Alternating Traffic Light Cycle (9.0s loop: North-South Bridge/Spokes GO -> All-Red -> East-West Boulevards GO -> All-Red!)
    const sigCycle = ((t % 9.0) + 9.0) % 9.0 / 9.0;
    const nsGreen = sigCycle < 0.42;
    const ewGreen = sigCycle >= 0.49 && sigCycle < 0.91;
    if (g.signalNodes) {
      for (const sn of g.signalNodes) {
        sn.nsMat.color.setHex(nsGreen ? 0x22c55e : 0xef4444);
        sn.ewMat.color.setHex(ewGreen ? 0x22c55e : 0xef4444);
      }
    }

    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      const roadLen = g.roadLengths[car.roadIdx] || 5.0;
      let targetSpeed = car.maxSpeed;

      const isBoulevard = car.roadIdx === 0 || car.roadIdx === 1;
      const isBridgeCorridor = car.roadIdx === rc - 1;
      if (isBoulevard) {
        // Boulevards stop BEFORE the bridge intersection when East-West signal is RED; release on GREEN wave!
        const gateU = car.dir > 0 ? 0.40 : 0.56;
        const distGate = car.dir > 0 ? (gateU - car.u) : (car.u - gateU);
        if (!ewGreen && distGate > 0.0 && distGate * roadLen < 0.28) targetSpeed = 0.0;
        else if (!ewGreen && distGate > 0.0 && distGate * roadLen < 0.72) targetSpeed = Math.min(targetSpeed, car.maxSpeed * 0.38);
      } else if (isBridgeCorridor) {
        // Bridge corridor stops BEFORE entering bank crossings when North-South signal is RED; releases on GREEN!
        const gateU = car.dir > 0 ? 0.36 : 0.64;
        const distGate = car.dir > 0 ? (gateU - car.u) : (car.u - gateU);
        if (!nsGreen && distGate > 0.0 && distGate * roadLen < 0.28) targetSpeed = 0.0;
        else if (!nsGreen && distGate > 0.0 && distGate * roadLen < 0.72) targetSpeed = Math.min(targetSpeed, car.maxSpeed * 0.38);
      } else {
        // Side spokes stop before boulevard crossing during EW green
        const gateU = car.dir > 0 ? 0.46 : 0.54;
        const distGate = car.dir > 0 ? (gateU - car.u) : (car.u - gateU);
        if (!nsGreen && distGate > 0.0 && distGate * roadLen < 0.24) targetSpeed = 0.0;
      }

      // Intelligent car-following headway along same road & lane direction
      let closestGapMeters = 99.0;
      const myBodyPad = car.isBus ? 0.028 : 0.0;
      for (let j = 0; j < cars.length; j++) {
        if (i === j) continue;
        const other = cars[j];
        if (other.roadIdx !== car.roadIdx || other.dir !== car.dir) continue;
        let du = car.dir > 0 ? (other.u - car.u) : (car.u - other.u);
        if (du < 0) du += 0.94; // match [0.03 .. 0.97] wrap span
        const gapM = du * roadLen - myBodyPad - (other.isBus ? 0.028 : 0.0);
        if (gapM > 0.002 && gapM < closestGapMeters) closestGapMeters = gapM;
      }

      const stopDist = 0.114;
      const followDist = 0.38;
      if (closestGapMeters < stopDist) {
        targetSpeed = 0.0;
      } else if (closestGapMeters < followDist) {
        const ratio = (closestGapMeters - stopDist) / (followDist - stopDist);
        targetSpeed = Math.min(targetSpeed, car.maxSpeed * Math.pow(ratio, 0.85));
      }

      // Smooth braking / acceleration response
      const isBraking = targetSpeed < car.speed - 0.015 || targetSpeed < 0.05 || closestGapMeters < 0.15;
      if (targetSpeed < car.speed) {
        car.speed += (targetSpeed - car.speed) * Math.min(1, safeDt * 7.0);
      } else {
        car.speed += (targetSpeed - car.speed) * Math.min(1, safeDt * 2.4);
      }
      car.braking += ((isBraking ? 1.0 : 0.0) - car.braking) * Math.min(1, safeDt * 8.0);

      car.u += (car.dir * car.speed / roadLen) * safeDt;
      if (car.u > 0.97) car.u = 0.03 + (car.u - 0.97);
      else if (car.u < 0.03) car.u = 0.97 - (0.03 - car.u);

      const road = g.roadCurves[car.roadIdx];
      const pt = road.getPointAt(car.u);
      const tan = road.getTangentAt(car.u);
      const fx = tan.x * car.dir;
      const fy = tan.y * car.dir;
      const fz = tan.z * car.dir;
      const lenXZ = Math.hypot(fx, fz) || 1;
      const dfx = fx / lenXZ;
      const dfz = fz / lenXZ;
      // Right-hand lane lateral normal relative to travel direction
      const rx = -dfz;
      const rz = dfx;

      const cx = pt.x + rx * 0.032;
      const cy = pt.y + 0.008;
      const cz = pt.z + rz * 0.032;

      carDummy.position.set(cx, cy, cz);
      carDummy.rotation.set(0, Math.atan2(dfx, dfz), 0);
      // Apply pitch along bridge slope
      carDummy.rotateX(-Math.asin(Math.max(-0.45, Math.min(0.45, fy))));
      carDummy.scale.set(car.scaleX, car.scaleY, car.scaleZ);
      carDummy.updateMatrix();
      g.vehiclesInst.setMatrixAt(i, carDummy.matrix);

      // Traffic Light Contrast: Jammed/stopped section shows bright RED brake lights; free-flowing section shows bright WHITE headlights!
      const jamFrac = Math.max(0.0, Math.min(1.0, (car.braking - 0.35) / 0.55));
      const freeFrac = 1.0 - jamFrac;
      const nose = 0.033 * car.scaleZ;
      const tail = -0.033 * car.scaleZ;
      const halfW = 0.0088 * car.scaleX;
      const lightY = cy + 0.011;
      for (const wSide of [-1, 1]) {
        const idx = i * 2 + (wSide > 0 ? 1 : 0);
        hArr[idx * 3] = cx + dfx * nose + rx * halfW * wSide;
        hArr[idx * 3 + 1] = lightY;
        hArr[idx * 3 + 2] = cz + dfz * nose + rz * halfW * wSide;
        hAmp[idx] = freeFrac;

        bArr[idx * 3] = cx + dfx * tail + rx * halfW * wSide;
        bArr[idx * 3 + 1] = lightY + 0.002;
        bArr[idx * 3 + 2] = cz + dfz * tail + rz * halfW * wSide;
        bAmp[idx] = jamFrac;
      }
    }
    g.vehiclesInst.instanceMatrix.needsUpdate = true;
    g.headLightGeo.attributes.position.needsUpdate = true;
    g.headLightGeo.attributes.aHead.needsUpdate = true;
    g.brakeGeo.attributes.position.needsUpdate = true;
    g.brakeGeo.attributes.aBrake.needsUpdate = true;

    const rArr = g.trafficGeo.attributes.position.array;
    const tCnt = rArr.length / 3;
    for (let i = 0; i < tCnt; i++) {
      const road = g.roadCurves[i % rc];
      const dir = i % 2 === 0 ? 1 : -1;
      const u = ((dir * t * (0.030 + (i % 4) * 0.008) + i * 0.091) % 1.0 + 1.0) % 1.0;
      const pt = road.getPointAt(u);
      rArr[i * 3] = pt.x;
      rArr[i * 3 + 1] = pt.y + 0.025;
      rArr[i * 3 + 2] = pt.z;
    }
    g.trafficGeo.attributes.position.needsUpdate = true;
  }

  _renderThree(t, dt = 0.016) {
    const g = this.gl;
    if (!g.renderer || !g.scene || !g.camera) return;

    const sp = Math.max(0, Math.min(7, this.scrollPos));
    const tNorm = sp / 7;

    g.camPosSpline.getPoint(tNorm, g.camTmpPos);
    g.camLookSpline.getPoint(tNorm, g.camTmpLook);

    g.camera.position.set(
      g.camTmpPos.x + this.curNx * 1.15,
      g.camTmpPos.y - this.curNy * 0.55,
      g.camTmpPos.z
    );
    g.camera.lookAt(
      g.camTmpLook.x + this.curNx * 0.22,
      g.camTmpLook.y - this.curNy * 0.14,
      g.camTmpLook.z
    );

    g.skyShaderMat.uniforms.uTime.value = t;
    g.terrainGradientMat.uniforms.uTime.value = t;
    g.outerRoadShader.uniforms.uTime.value = t;
    g.basinWaterMat.uniforms.uTime.value = t;
    g.riverShaderMat.uniforms.uTime.value = t;
    g.roadPulseShader.uniforms.uTime.value = t;
    g.roadNoiseShader.uniforms.uTime.value = t;
    g.bldgUniforms.uTime.value = t;
    if (g.resHouseMat?.uniforms) g.resHouseMat.uniforms.uTime.value = t;
    if (g.sunTrackMat?.uniforms) g.sunTrackMat.uniforms.uTime.value = t;
    if (g.bridgeCableMat?.uniforms) g.bridgeCableMat.uniforms.uTime.value = t;
    if (g.vnFlagLedMat) g.vnFlagLedMat.uniforms.uTime.value = t;
    g.windShaderMat.uniforms.uTime.value = t;
    if (g.windHeroMat?.uniforms) g.windHeroMat.uniforms.uTime.value = t;

    // Full smooth 360-degree scroll orbit around the entire metropolis & architecture + pointer parallax + drag!
    const scrollOrbit = tNorm * Math.PI * 2;
    if (g.worldPivot) g.worldPivot.rotation.y = scrollOrbit + this.autoYaw + this.curNx * 0.16 + this.dragYaw;

    const explode = clamp01(sampleSpline1D(CAM_EXPLODES, tNorm));
    const offsets = [4.45, 3.15, 2.35, 1.55, 0.80, 0.0];
    for (let li = 0; li < g.layerGroups.length; li++) {
      const floatBreath = explode > 0.08 ? Math.sin(t * 1.4 + li * 0.65) * 0.04 * explode : 0;
      g.layerGroups[li].position.y = offsets[li] * explode + floatBreath;
    }
    g.bldgUniforms.uExplode.value = g.layerGroups[1].position.y;
    if (g.resHouseMat?.uniforms?.uExplode) g.resHouseMat.uniforms.uExplode.value = g.layerGroups[1].position.y;
    const maxGuideY = offsets[0] * explode + 0.12;
    const gPos = g.guideGeo.attributes.position.array;
    for (let k = 0; k < 8; k++) gPos[k * 6 + 4] = maxGuideY;
    g.guideGeo.attributes.position.needsUpdate = true;
    g.guideMat.opacity = clamp01(explode * 1.1) * 0.48;

    const lblEls = this.hostEl?.querySelectorAll('#fi-3d-labels .fi-3d-lbl');
    if (lblEls && this.viewW && this.viewH) {
      const lblOp = this.step === 2 ? clamp01((explode - 0.38) / 0.45) : 0;
      this._camRight.set(1, 0, 0).applyQuaternion(g.camera.quaternion).multiplyScalar(3.92);
      const px = (g.worldPivot?.position.x ?? 2.25) + this._camRight.x;
      const pyBase = g.worldPivot?.position.y ?? -0.32;
      const pz = (g.worldPivot?.position.z ?? 0.2) + this._camRight.z;
      for (let li = 0; li < lblEls.length; li++) {
        const el = lblEls[li];
        if (lblOp <= 0.02) {
          el.style.opacity = '0';
          continue;
        }
        this._projVec.set(px, pyBase + g.layerGroups[li].position.y + 0.1, pz);
        this._projVec.project(g.camera);
        const sx = (this._projVec.x * 0.5 + 0.5) * this.viewW;
        const sy = (-this._projVec.y * 0.5 + 0.5) * this.viewH;
        el.style.opacity = String(lblOp.toFixed(2));
        el.style.transform = `translate3d(${Math.min(this.viewW - 190, Math.round(sx))}px, ${Math.round(sy - 10)}px, 0)`;
      }
    }

    const comicEls = this.hostEl?.querySelectorAll('#fi-comic-layer .fi-comic-pop');
    if (comicEls && this.viewW && this.viewH && g.worldPivot) {
      g.worldPivot.updateMatrixWorld(true);
      g.camera.updateMatrixWorld();
      let activeComicIdx = -1;
      if (!this.menuOpen && sp >= COMIC_NOTES[0].range[0] && sp < COMIC_NOTES[COMIC_NOTES.length - 1].range[1]) {
        activeComicIdx = COMIC_NOTES.findIndex((c) => sp >= c.range[0] && sp < c.range[1]);
      }
      for (let ci = 0; ci < comicEls.length; ci++) {
        const cel = comicEls[ci];
        const isActive = ci === activeComicIdx;
        if (cel.classList.contains('active') !== isActive) {
          cel.classList.toggle('active', isActive);
        }
        if (!isActive) continue;
        const note = COMIC_NOTES[ci];
        if (note.followSanta && g.santaGroup) {
          this._projVec.copy(g.santaGroup.position);
          this._projVec.y += 0.22;
          this._projVec.applyMatrix4(g.dioramaRoot.matrixWorld);
        } else {
          const ly = g.layerGroups?.[note.layerIdx]?.position.y ?? 0;
          this._projVec.set(note.anchor[0], note.anchor[1] + ly, note.anchor[2]).applyMatrix4(g.worldPivot.matrixWorld);
        }
        this._projVec.project(g.camera);
        const ax = (this._projVec.x * 0.5 + 0.5) * this.viewW;
        const ay = (-this._projVec.y * 0.5 + 0.5) * this.viewH;
        const safeMinX = Math.max(36, Math.round(this.viewW * 0.43));
        const safeMaxX = Math.max(safeMinX + 40, this.viewW - (this.step === 2 ? 430 : 352));
        const safeMinY = 86;
        const safeMaxY = Math.max(120, Math.round(this.viewH * 0.39));
        const bx = Math.max(safeMinX, Math.min(safeMaxX, Math.round(ax - 122)));
        const by = Math.max(safeMinY, Math.min(safeMaxY, Math.round(ay - 142)));
        cel.style.transform = `translate3d(${bx}px, ${by}px, 0)`;

        const tailTip = Math.round(Math.max(46, Math.min(206, 128 + (ax - (bx + 124)) * 0.34)));
        const tailBaseL = Math.max(26, Math.min(180, tailTip - 16));
        const tailBaseR = Math.min(224, tailBaseL + 30);
        const polyPts = `10,9 240,3 245,86 ${tailBaseR},90 ${tailTip},116 ${tailBaseL},90 5,86`;
        const innerPts = `14,13 236,7 240,82 ${tailBaseR - 3},86 ${tailTip},109 ${tailBaseL + 3},86 9,82`;
        const polys = cel.querySelectorAll('.fi-comic-poly polygon');
        if (polys.length === 3) {
          polys[0].setAttribute('points', polyPts);
          polys[1].setAttribute('points', polyPts);
          polys[2].setAttribute('points', innerPts);
        }
      }
    }

    const brandComicEl = this.hostEl?.querySelector('#fi-brand-comic');
    if (brandComicEl) {
      const showBrandComic = !this.menuOpen && sp >= 0.02;
      if (brandComicEl.classList.contains('active') !== showBrandComic) {
        brandComicEl.classList.toggle('active', showBrandComic);
      }
      if (showBrandComic) {
        const qIdx = Math.min(BRAND_QUOTES.length - 1, Math.floor(((sp - 0.02) / 6.98) * BRAND_QUOTES.length));
        if (this._lastBrandQuoteIdx !== qIdx) {
          this._lastBrandQuoteIdx = qIdx;
          const txtEl = brandComicEl.querySelector('#fi-brand-comic-text');
          if (txtEl) txtEl.textContent = BRAND_QUOTES[qIdx];
          brandComicEl.classList.remove('pop');
          void brandComicEl.offsetWidth;
          brandComicEl.classList.add('pop');
        }
      }
    }

    this._stepAndRenderTraffic(t, dt);

    const oArr = g.outerTrafficGeo.attributes.position.array;
    const oc = g.outerRoadCurves.length;
    if (oc > 0) {
      for (let i = 0; i < 160; i++) {
        const road = g.outerRoadCurves[i % oc];
        const dir = i % 2 === 0 ? 1 : -1;
        const u = ((dir * t * (0.014 + (i % 3) * 0.004) + i * 0.063) % 1.0 + 1.0) % 1.0;
        const pt = road.getPointAt(u);
        oArr[i * 3] = pt.x;
        oArr[i * 3 + 1] = pt.y + 0.035;
        oArr[i * 3 + 2] = pt.z;
      }
      g.outerTrafficGeo.attributes.position.needsUpdate = true;
    }

    const windBoost = clamp01(sampleSpline1D(CAM_WINDS, tNorm));
    const sunBoost = clamp01(sampleSpline1D(CAM_SUNS, tNorm));
    g.windShaderMat.uniforms.uBoost.value = windBoost;
    if (g.windHeroMat?.uniforms) g.windHeroMat.uniforms.uBoost.value = windBoost;
    if (g.windArrowMat) g.windArrowMat.opacity = clamp01(0.32 + windBoost * 0.65);
    if (g.windArrowInst && g.heroWindCurveIndices) {
      if (!this._windDummy) this._windDummy = new THREE.Object3D();
      const wd = this._windDummy;
      for (let ai = 0; ai < 12; ai++) {
        const wc = g.windCurves[g.heroWindCurveIndices[ai % g.heroWindCurveIndices.length]];
        const u = ((t * 0.24 + (Math.floor(ai / 4) * 0.31) + (ai % 4) * 0.14) % 0.84) + 0.08;
        const p = wc.getPointAt(u);
        const tan = wc.getTangentAt(u);
        wd.position.copy(p);
        wd.lookAt(p.x + tan.x, p.y + tan.y, p.z + tan.z);
        const sc = 0.85 + Math.sin(u * Math.PI) * 0.45;
        wd.scale.set(sc, sc, sc);
        wd.updateMatrix();
        g.windArrowInst.setMatrixAt(ai, wd.matrix);
      }
      g.windArrowInst.instanceMatrix.needsUpdate = true;
    }
    g.tracerMat.opacity = clamp01(windBoost * 0.85);

    const tArr = g.tracerGeo.attributes.position.array;
    const nc = g.windCurves.length;
    for (let i = 0; i < 180; i++) {
      const curve = g.windCurves[i % nc];
      const u = (t * (0.28 + (i % 5) * 0.04) + i * 0.083) % 1.0;
      const pt = curve.getPointAt(u);
      tArr[i * 3] = pt.x;
      tArr[i * 3 + 1] = pt.y + Math.sin(u * Math.PI * 4 + t * 2) * 0.025;
      tArr[i * 3 + 2] = pt.z;
    }
    g.tracerGeo.attributes.position.needsUpdate = true;

    // Slowly precess & seasonally tilt the entire solar path arc (not just the sun orb!)
    if (g.sunArcGroup) {
      g.sunArcGroup.rotation.y = 0.35 + t * 0.085;
      g.sunArcGroup.rotation.x = 0.24 + Math.sin(t * 0.22) * 0.20;
    }
    const sunAngle = lerp(0.20 * Math.PI, 0.80 * Math.PI, Math.sin(t * 0.36) * 0.5 + 0.5);
    const sx = Math.cos(sunAngle) * 4.85, sy = Math.sin(sunAngle) * 4.85;
    g.sunOrb.position.set(sx, sy, 0);
    if (g.sunCoreMesh) g.sunCoreMesh.position.set(sx, sy, 0);
    const flareSc = (1.55 + sunBoost * 0.85) + Math.sin(t * 2.8) * 0.08;
    g.sunOrb.scale.set(flareSc, flareSc, 1.0);
    g.sunSpriteMat.opacity = clamp01(0.78 + sunBoost * 0.22);
    if (g.sunTrackMat?.uniforms) {
      g.sunTrackMat.uniforms.uSunU.value = clamp01((sunAngle - Math.PI * 0.11) / (Math.PI * 0.78));
      g.sunTrackMat.uniforms.uOpacity.value = clamp01(0.70 + sunBoost * 0.30);
    }

    const yawNow = g.worldPivot ? g.worldPivot.rotation.y : 0;
    if (!this._tmpSunVec) { this._tmpSunVec = new THREE.Vector3(); this._tmpUpAxis = new THREE.Vector3(0, 1, 0); }
    this._tmpSunVec.set(sx, sy, 0);
    if (g.sunArcGroup) this._tmpSunVec.applyQuaternion(g.sunArcGroup.quaternion);
    this._tmpSunVec.applyAxisAngle(this._tmpUpAxis, yawNow);
    const pivPos = g.worldPivot ? g.worldPivot.position : g.dioramaRoot.position;
    g.sunLight.position.set(pivPos.x + this._tmpSunVec.x * 1.4, Math.max(3.8, this._tmpSunVec.y * 1.6), pivPos.z + this._tmpSunVec.z * 1.4);
    g.bldgUniforms.uSunDir.value.copy(g.sunLight.position).sub(pivPos).normalize();
    if (g.resHouseMat?.uniforms?.uSunDir) g.resHouseMat.uniforms.uSunDir.value.copy(g.bldgUniforms.uSunDir.value);

    g.dioramaRoot.updateMatrixWorld(true);

    // Animate Skyline Helicopter + Sweeping Searchlight across the high-rise towers
    if (g.heliGroup) {
      const hAng = t * 0.32;
      const hx = Math.cos(hAng) * 2.65;
      const hz = Math.sin(hAng) * 2.45;
      const hy = 3.15 + Math.sin(t * 1.1) * 0.16;
      const nhx = Math.cos(hAng + 0.05) * 2.65;
      const nhz = Math.sin(hAng + 0.05) * 2.45;
      g.heliGroup.position.set(hx, hy, hz);
      if (!this._hWPos) { this._hWPos = new THREE.Vector3(); this._hWAim = new THREE.Vector3(); this._hLook = new THREE.Vector3(); }
      this._hLook.set(nhx, hy - 0.06, nhz);
      g.dioramaRoot.localToWorld(this._hLook);
      g.heliGroup.lookAt(this._hLook);
      if (g.heliMainRotor) g.heliMainRotor.rotation.y = t * 30.0;
      if (g.heliTailRotor) g.heliTailRotor.rotation.x = t * 38.0;
      if (g.heliStrobeMat) g.heliStrobeMat.color.setHex(Math.sin(t * 9.0) > 0.35 ? 0xff2233 : 0x33080c);

      // Sweeping searchlight aims cleanly in diorama space across Twin Towers, Twisted Helix & VN Flag Tower
      const sw = Math.sin(t * 0.58) * 0.5 + 0.5;
      const aimX = lerp(-0.95, 1.85, sw);
      const aimY = 1.45 + Math.sin(t * 1.05) * 0.55;
      const aimZ = lerp(0.95, -1.95, sw);
      if (g.heliBeamPivot) {
        this._hLook.set(aimX, aimY, aimZ);
        g.dioramaRoot.localToWorld(this._hLook);
        g.heliBeamPivot.lookAt(this._hLook);
      }

      g.heliGroup.updateMatrixWorld(true);
      g.heliSpotMarker.getWorldPosition(this._hWPos);
      g.heliAimTarget.getWorldPosition(this._hWAim);
      g.bldgUniforms.uHeliPos.value.copy(this._hWPos);
      g.bldgUniforms.uHeliDir.value.copy(this._hWAim).sub(this._hWPos).normalize();
    }

    // Doraemon & Nobita drifting together on bamboo-copters
    if (g.doraGroup && g.nobiGroup) {
      const dA = t * 0.2 + 4.1;
      const bx = Math.cos(dA) * 1.45, bz = Math.sin(dA) * 1.3;
      const by = 1.35 + Math.sin(t * 1.1) * 0.12;
      g.doraGroup.position.set(bx, by, bz);
      g.nobiGroup.position.set(bx + Math.cos(dA + 1.57) * 0.34, by - 0.05 + Math.sin(t * 1.1 + 1.2) * 0.1, bz + Math.sin(dA + 1.57) * 0.34);
      const faceYaw = -dA + Math.PI * 0.5 + Math.PI;
      g.doraGroup.rotation.set(Math.sin(t * 1.4) * 0.1, faceYaw, Math.sin(t * 1.2) * 0.12);
      g.nobiGroup.rotation.set(Math.sin(t * 1.4 + 1) * 0.1, faceYaw, Math.sin(t * 1.2 + 1) * 0.12);
      g.doraCopter.rotation.y = t * 32;
      g.nobiCopter.rotation.y = t * 32 + 1.3;
    }

    // Animate flying Iron Man on a swooping figure-eight patrol
    if (g.ironGroup) {
      const iAng = t * 0.34 + 2.4;
      const ix = Math.cos(iAng) * 1.75;
      const iz = Math.sin(iAng * 2.0) * 1.1 + Math.sin(iAng) * 0.5;
      const iy = 1.95 + Math.sin(t * 0.9) * 0.34;
      const nAng = iAng + 0.05;
      g.ironGroup.position.set(ix, iy, iz);
      if (!this._iLook) this._iLook = new THREE.Vector3();
      this._iLook.set(Math.cos(nAng) * 1.75, 1.95 + Math.sin((t + 0.15) * 0.9) * 0.34, Math.sin(nAng * 2.0) * 1.1 + Math.sin(nAng) * 0.5);
      g.dioramaRoot.localToWorld(this._iLook);
      g.ironGroup.lookAt(this._iLook);
      g.ironGroup.rotateZ(Math.sin(t * 1.3) * 0.28);
      for (let fi = 0; fi < g.ironFlames.length; fi++) {
        const fk = 0.82 + Math.sin(t * 38 + fi * 1.7) * 0.18;
        g.ironFlames[fi].fl.scale.set(1, fk * 1.15, 1);
        g.ironFlames[fi].core.scale.set(1, fk, 1);
      }
    }

    // Animate Flying Santa Sleigh, 4 Reindeer, Golden Trail & Gift Drops
    if (g.santaGroup) {
      const sAng = t * 0.22 + 0.55;
      const sx = Math.cos(sAng) * 2.05;
      const sz = Math.sin(sAng * 1.0) * 1.85 + Math.sin(sAng * 2.0) * 0.35;
      const sy = 2.52 + Math.sin(t * 1.35) * 0.16;
      const nAng = sAng + 0.04;
      const nsx = Math.cos(nAng) * 2.05;
      const nsz = Math.sin(nAng * 1.0) * 1.85 + Math.sin(nAng * 2.0) * 0.35;
      const nsy = 2.52 + Math.sin((t + 0.18) * 1.35) * 0.16;
      g.santaGroup.position.set(sx, sy, sz);
      if (!this._sLook) this._sLook = new THREE.Vector3();
      this._sLook.set(nsx, nsy, nsz);
      g.dioramaRoot.localToWorld(this._sLook);
      g.santaGroup.lookAt(this._sLook);

      if (g.santaReindeers) {
        for (const rd of g.santaReindeers) {
          const stride = Math.sin(t * 11.5 + rd.phase);
          rd.group.position.y = rd.baseY + Math.abs(stride) * 0.014;
          rd.group.rotation.x = Math.cos(t * 11.5 + rd.phase) * 0.12;
          rd.legs[0].rotation.x = stride * 0.65;
          rd.legs[1].rotation.x = -stride * 0.65;
          rd.legs[2].rotation.x = -stride * 0.65;
          rd.legs[3].rotation.x = stride * 0.65;
        }
      }

      if (g.santaTrailHistory && g.santaTrailGeo) {
        for (let hi = g.santaTrailHistory.length - 1; hi > 0; hi--) {
          g.santaTrailHistory[hi].lerp(g.santaTrailHistory[hi - 1], 0.55);
        }
        g.santaTrailHistory[0].set(sx, sy + 0.02, sz);
        const stArr = g.santaTrailGeo.attributes.position.array;
        for (let hi = 0; hi < g.santaTrailHistory.length; hi++) {
          const p = g.santaTrailHistory[hi];
          stArr[hi * 3] = p.x;
          stArr[hi * 3 + 1] = p.y - hi * 0.004;
          stArr[hi * 3 + 2] = p.z;
        }
        g.santaTrailGeo.attributes.position.needsUpdate = true;
      }

      if (g.santaGifts) {
        if (!this._nextGiftTimer) this._nextGiftTimer = 0;
        this._nextGiftTimer -= dt;
        if (this._nextGiftTimer <= 0) {
          this._nextGiftTimer = 0.72;
          const slot = g.santaGifts.find((gf) => !gf.active);
          if (slot) {
            slot.active = true;
            slot.age = 0;
            slot.start.set(sx, sy - 0.03, sz);
            slot.vx = (Math.random() - 0.5) * 0.14;
            slot.vz = (Math.random() - 0.5) * 0.14;
            slot.groundY = 0.24 + Math.random() * 0.45;
          }
        }
        for (const gf of g.santaGifts) {
          if (!gf.active) continue;
          gf.age += dt;
          const fallT = gf.age;
          const gy = Math.max(gf.groundY, gf.start.y - fallT * 0.85 - 0.28 * fallT * fallT);
          const gx = gf.start.x + gf.vx * fallT + Math.sin(fallT * 3.0) * 0.04;
          const gz = gf.start.z + gf.vz * fallT + Math.cos(fallT * 2.5) * 0.04;
          gf.mesh.position.set(gx, gy, gz);
          gf.mesh.rotation.y += dt * 2.6;
          gf.mesh.rotation.z = Math.sin(fallT * 4.2) * 0.22;
          const fadeOut = fallT > 2.9 ? Math.max(0, 1 - (fallT - 2.9) / 0.6) : Math.min(1, fallT * 4);
          gf.mesh.scale.setScalar(Math.max(0.01, fadeOut * 1.15));
          gf.mesh.visible = fadeOut > 0.02;
          if (fallT > 3.5) {
            gf.active = false;
            gf.mesh.visible = false;
          }
        }
      }
    }

    const lidar = clamp01(sampleSpline1D(CAM_LIDARS, tNorm));
    g.lidarGroup.visible = lidar > 0.02;
    g.lidarMat.opacity = lidar * 0.65;
    g.lidarGroup.position.y = (Math.sin(t * 1.8) * 0.5 + 0.5) * 1.45;

    const bArr = g.boatGeo.attributes.position.array;
    for (let bi = 0; bi < 8; bi++) {
      const dir = bi % 2 === 0 ? 1 : -1;
      const frac = ((dir * t * (0.020 + (bi % 3) * 0.004) + bi * 0.125) % 1.0 + 1.0) % 1.0;
      const bx = -3.15 + frac * 6.30;
      const bz = Math.sin(bx * 0.48) * 0.85 - 0.35 + dir * 0.19;
      const dzdx = Math.cos(bx * 0.48) * 0.85 * 0.48;
      bArr[bi * 3] = bx;
      bArr[bi * 3 + 1] = 0.088;
      bArr[bi * 3 + 2] = bz;
      const boatMesh = g.riverBoats?.[bi];
      if (boatMesh) {
        boatMesh.position.set(bx, 0, bz);
        boatMesh.rotation.y = -Math.atan2(dzdx, 1) + (dir < 0 ? Math.PI : 0);
      }
    }
    g.boatGeo.attributes.position.needsUpdate = true;

    g.godRay.rotation.z = -0.18 + Math.sin(t * 0.35) * 0.08;
    g.godRay2.rotation.z = 0.22 - Math.cos(t * 0.28) * 0.08;
    g.spores.rotation.y = t * 0.015 + this.curNx * 0.04;

    if (g.finishPass && this.viewW && this.viewH) {
      const fu = g.finishPass.uniforms;
      fu.uTime.value = t;
      fu.uAspect.value = this.viewW / this.viewH;
      fu.uCursorUV.value.set(this.curX / this.viewW, 1.0 - this.curY / this.viewH);
      fu.uCursorVel.value.set(this.curVelX, this.curVelY);
      for (let i = 0; i < 14; i++) {
        const rp = this.waterRipples[i];
        fu.uRipples.value[i].set(rp.x, rp.y, rp.age, rp.str);
      }
    }

    if (g.composer) g.composer.render();
    else g.renderer.render(g.scene, g.camera);
  }

  _drawElasticCursor(t) {
    const cv = this.hostEl?.querySelector('#fi-cursor-canvas');
    if (!cv || cv.width < 20 || cv.height < 20) return;
    const ctx = cv.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.clearRect(0, 0, cv.width, cv.height);

    const st = this._curStyle();
    const rx = this.ringX * dpr, ry = this.ringY * dpr;
    const cx = this.curX * dpr, cy = this.curY * dpr;
    const speed = Math.hypot(this.mx - this.ringX, this.my - this.ringY);
    const angle = Math.atan2(this.my - this.ringY, this.mx - this.ringX);
    const stretch = Math.min(1.52, 1 + speed * 0.005);

    // Fluid velocity wake ribbon & micro-droplets
    if (speed > 1.8) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(this.trail[0].x * dpr, this.trail[0].y * dpr);
      for (let i = 1; i < this.trail.length; i++) ctx.lineTo(this.trail[i].x * dpr, this.trail[i].y * dpr);
      ctx.strokeStyle = st.dark ? 'rgba(103,232,249,0.28)' : 'rgba(2,132,199,0.24)';
      ctx.lineWidth = 1.4 * dpr;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    const freeBlend = clamp01((this.ringCollapse - 0.42) / 0.58);
    if (freeBlend > 0.05) {
      // Organic Liquid Water Meniscus Contour (oscillating surface tension wave)
      const baseR = (15 + 11 * freeBlend + Math.min(6, speed * 0.06)) * dpr;
      const wobbleAmp = (0.045 + Math.min(0.11, speed * 0.0018)) * baseR;
      ctx.save();
      ctx.globalAlpha = freeBlend;
      ctx.translate(rx, ry);
      ctx.rotate(angle);
      ctx.scale(stretch, 1 / Math.sqrt(stretch));

      // Soft translucent water dome gradient fill
      const waterGrad = ctx.createRadialGradient(-baseR * 0.28, -baseR * 0.28, baseR * 0.1, 0, 0, baseR * 1.15);
      waterGrad.addColorStop(0, st.dark ? 'rgba(186,230,253,0.16)' : 'rgba(255,255,255,0.22)');
      waterGrad.addColorStop(0.65, st.dark ? 'rgba(56,189,248,0.06)' : 'rgba(14,165,233,0.06)');
      waterGrad.addColorStop(1, 'rgba(34,211,238,0)');

      ctx.beginPath();
      const segs = 36;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const rad = baseR + wobbleAmp * (Math.sin(a * 3 + t * 5.2) * 0.6 + Math.cos(a * 5 - t * 3.9) * 0.4);
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = waterGrad;
      ctx.fill();
      ctx.strokeStyle = st.dark ? 'rgba(103,232,249,0.52)' : 'rgba(14,116,144,0.44)';
      ctx.lineWidth = 1.05 * dpr;
      ctx.stroke();

      // Secondary inner meniscus shimmer arc
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.68, -0.8 + t * 0.7, 0.7 + t * 0.7);
      ctx.strokeStyle = st.dark ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.68)';
      ctx.lineWidth = 0.85 * dpr;
      ctx.stroke();
      ctx.restore();
    } else {
      const bracketAlpha = 1 - freeBlend;
      const bSize = 9 * dpr, leg = 3.5 * dpr;
      ctx.save();
      ctx.globalAlpha = bracketAlpha * 0.92;
      ctx.translate(cx, cy);
      ctx.strokeStyle = st.accent;
      ctx.lineWidth = 1.35 * dpr;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        ctx.beginPath();
        ctx.moveTo(sx * bSize, sy * (bSize - leg));
        ctx.lineTo(sx * bSize, sy * bSize);
        ctx.lineTo(sx * (bSize - leg), sy * bSize);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Crisp luminous water droplet core at exact pointer
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, (this.isHoveringControl ? 3.2 : 2.5) * dpr, 0, Math.PI * 2);
    ctx.fillStyle = st.cyan;
    ctx.shadowColor = st.cyan;
    ctx.shadowBlur = (this.isHoveringControl ? 13 : 9) * dpr;
    ctx.fill();
    ctx.restore();

    // Expanding surface-tension ripple rings from click + active GPU ripples
    for (let i = this.clickRipples.length - 1; i >= 0; i--) {
      const rp = this.clickRipples[i];
      rp.age += 0.032;
      if (rp.age >= 1) {
        this.clickRipples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.beginPath();
      ctx.arc(rp.x * dpr, rp.y * dpr, (10 + rp.age * 54) * dpr, 0, Math.PI * 2);
      ctx.strokeStyle = st.cyan;
      ctx.globalAlpha = (1 - rp.age) * 0.68;
      ctx.lineWidth = (1.5 - rp.age * 0.8) * dpr;
      ctx.stroke();
      ctx.restore();
    }
  }
}

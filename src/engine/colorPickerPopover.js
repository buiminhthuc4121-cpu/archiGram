// Universal In-App Architectural Color Picker Popover — FormAtlas
// Replaces unreliable OS native <input type="color"> popups inside embedded Chromium / desktop webviews
// Works automatically for EVERY input[type="color"].swatch-input across Workspace, Layer Panel & Phân Lớp!

const QUICK_PALETTE = [
  '#e11d48', '#dc2626', '#ea580c', '#d97706', '#eab308', '#16a34a',
  '#0d9488', '#0284c7', '#2563eb', '#4f46e5', '#7c3aed', '#db2777',
  '#18181b', '#475569', '#66615b', '#94a3b8', '#d4d4d8', '#ffffff',
  '#f5f5f4', '#ebe7df', '#a95d4c', '#587987', '#75996b', '#d9e8f5',
];

function hsvToHex(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToHsv(hex) {
  const clean = String(hex || '#e11d48').replace('#', '');
  const full = clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean.slice(0, 6);
  const r = (parseInt(full.slice(0, 2), 16) || 0) / 255;
  const g = (parseInt(full.slice(2, 4), 16) || 0) / 255;
  const b = (parseInt(full.slice(4, 6), 16) || 0) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 1e-5) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
    if (h < 0) h += 360;
  }
  const s = max <= 1e-5 ? 0 : d / max;
  return { h, s, v: max };
}

class UniversalColorPicker {
  constructor() {
    this.popEl = null;
    this.targetInput = null;
    this.hsv = { h: 345, s: 0.9, v: 0.88 };
    this._mounted = false;
  }

  mount() {
    if (this._mounted) return;
    this._mounted = true;

    const pop = document.createElement('div');
    pop.id = 'fa-color-popover';
    pop.style.cssText = [
      'position:fixed', 'z-index:99999', 'width:224px', 'padding:10px', 'border-radius:12px',
      'background:var(--cad-card-solid, #ffffff)', 'border:1px solid var(--cad-line-strong, #d4d4d4)',
      'box-shadow:0 16px 40px rgba(15,23,42,0.22)', 'display:none', 'flex-direction:column', 'gap:8px',
      'font-family:var(--font-sans, sans-serif)', 'user-select:none',
    ].join(';');
    pop.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
        <span style="font-size:10.5px;font-weight:700;letter-spacing:.04em;color:var(--cad-ink, #131313)">CHỌN MÀU</span>
        <button type="button" id="fcp-close" style="border:none;background:transparent;cursor:pointer;font-size:13px;line-height:1;color:var(--cad-muted,#6e6e6e);padding:2px 4px">✕</button>
      </div>
      <div style="position:relative;width:100%;height:112px;border-radius:7px;overflow:hidden;border:1px solid rgba(0,0,0,.14);cursor:crosshair" id="fcp-sv-box">
        <canvas id="fcp-sv-cv" width="202" height="112" style="width:100%;height:100%;display:block"></canvas>
        <div id="fcp-sv-dot" style="position:absolute;width:11px;height:11px;border-radius:99px;border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.5);transform:translate(-50%,-50%);pointer-events:none"></div>
      </div>
      <input type="range" id="fcp-hue" min="0" max="359" value="345" style="width:100%;height:10px;border-radius:99px;appearance:none;-webkit-appearance:none;background:linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00);cursor:pointer;outline:none"/>
      <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:5px" id="fcp-swatches">
        ${QUICK_PALETTE.map((c) => `<button type="button" data-hex="${c}" title="${c}" style="height:18px;border-radius:4px;border:1px solid rgba(0,0,0,.18);background:${c};cursor:pointer;padding:0"></button>`).join('')}
      </div>
      <div style="display:flex;align-items:center;gap:6px">
        <span id="fcp-preview" style="width:24px;height:24px;border-radius:6px;border:1px solid rgba(0,0,0,.2);flex-shrink:0"></span>
        <input type="text" id="fcp-hex" maxlength="7" spellcheck="false" style="flex:1;height:24px;padding:0 7px;border-radius:6px;border:1px solid var(--cad-line-strong,#d4d4d4);font-family:var(--font-mono,monospace);font-size:11px;color:var(--cad-ink,#131313);background:var(--cad-elevated,#f5f5f5)"/>
      </div>`;
    document.body.appendChild(pop);
    this.popEl = pop;

    const svCanvas = pop.querySelector('#fcp-sv-cv');
    const svBox = pop.querySelector('#fcp-sv-box');
    const svDot = pop.querySelector('#fcp-sv-dot');
    const hueRng = pop.querySelector('#fcp-hue');
    const hexInp = pop.querySelector('#fcp-hex');
    const preview = pop.querySelector('#fcp-preview');

    const drawSvGradient = () => {
      const ctx = svCanvas.getContext('2d');
      const w = svCanvas.width, h = svCanvas.height;
      ctx.fillStyle = `hsl(${Math.round(this.hsv.h)}, 100%, 50%)`;
      ctx.fillRect(0, 0, w, h);
      const wg = ctx.createLinearGradient(0, 0, w, 0);
      wg.addColorStop(0, '#ffffff');
      wg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = wg;
      ctx.fillRect(0, 0, w, h);
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, 'rgba(0,0,0,0)');
      bg.addColorStop(1, '#000000');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    };

    const syncUiOnly = (hex) => {
      preview.style.background = hex;
      hexInp.value = hex.toUpperCase();
      hueRng.value = Math.round(this.hsv.h);
      svDot.style.left = `${(this.hsv.s * 100).toFixed(1)}%`;
      svDot.style.top = `${((1 - this.hsv.v) * 100).toFixed(1)}%`;
    };

    const applyColor = (hex, finalize = false) => {
      const norm = /^#[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : hsvToHex(this.hsv.h, this.hsv.s, this.hsv.v);
      syncUiOnly(norm);
      if (!this.targetInput) return;
      this.targetInput.value = norm;
      this.targetInput.dispatchEvent(new Event('input', { bubbles: true }));
      if (finalize) this.targetInput.dispatchEvent(new Event('change', { bubbles: true }));
    };

    this._redrawPopover = () => {
      drawSvGradient();
      syncUiOnly(hsvToHex(this.hsv.h, this.hsv.s, this.hsv.v));
    };

    let draggingSv = false;
    const pickSv = (ev, finalize = false) => {
      const r = svBox.getBoundingClientRect();
      this.hsv.s = Math.max(0, Math.min(1, (ev.clientX - r.left) / Math.max(1, r.width)));
      this.hsv.v = Math.max(0, Math.min(1, 1 - (ev.clientY - r.top) / Math.max(1, r.height)));
      applyColor(hsvToHex(this.hsv.h, this.hsv.s, this.hsv.v), finalize);
    };
    svBox.addEventListener('pointerdown', (e) => { draggingSv = true; svBox.setPointerCapture?.(e.pointerId); pickSv(e, false); });
    svBox.addEventListener('pointermove', (e) => { if (draggingSv) pickSv(e, false); });
    svBox.addEventListener('pointerup', (e) => { if (draggingSv) { draggingSv = false; pickSv(e, true); } });

    hueRng.addEventListener('input', (e) => {
      this.hsv.h = Number(e.target.value);
      drawSvGradient();
      applyColor(hsvToHex(this.hsv.h, this.hsv.s, this.hsv.v), false);
    });
    hueRng.addEventListener('change', () => applyColor(hsvToHex(this.hsv.h, this.hsv.s, this.hsv.v), true));

    pop.querySelectorAll('#fcp-swatches button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hex = btn.dataset.hex;
        this.hsv = hexToHsv(hex);
        drawSvGradient();
        applyColor(hex, true);
      });
    });

    hexInp.addEventListener('input', () => {
      const v = hexInp.value.trim();
      const cand = v.startsWith('#') ? v : `#${v}`;
      if (/^#[0-9a-f]{6}$/i.test(cand)) {
        this.hsv = hexToHsv(cand);
        drawSvGradient();
        applyColor(cand, true);
      }
    });

    pop.querySelector('#fcp-close').onclick = () => this.close();

    // Intercept clicks on ALL <input type="color"> elements cleanly across the app
    document.addEventListener('click', (e) => {
      const inp = e.target?.closest?.('input[type="color"]');
      if (inp) {
        e.preventDefault();
        e.stopPropagation();
        if (this.popEl.style.display === 'flex' && this.targetInput === inp) {
          this.close();
        } else {
          this.openFor(inp);
        }
        return;
      }
      if (this.popEl.style.display === 'flex' && !this.popEl.contains(e.target)) {
        this.close();
      }
    }, true);
  }

  openFor(inputEl) {
    if (!this.popEl) this.mount();
    this.targetInput = inputEl;
    this.hsv = hexToHsv(inputEl.value || '#e11d48');
    this.popEl.style.display = 'flex';
    this._redrawPopover();

    const r = inputEl.getBoundingClientRect();
    const pw = 224, ph = 256;
    let left = r.right + 8;
    if (left + pw > window.innerWidth - 10) left = Math.max(10, r.left - pw - 8);
    let top = r.top - 24;
    if (top + ph > window.innerHeight - 10) top = Math.max(10, window.innerHeight - ph - 10);
    if (top < 10) top = 10;
    this.popEl.style.left = `${Math.round(left)}px`;
    this.popEl.style.top = `${Math.round(top)}px`;
  }

  close() {
    if (this.popEl) this.popEl.style.display = 'none';
    this.targetInput = null;
  }
}

export const universalColorPicker = new UniversalColorPicker();

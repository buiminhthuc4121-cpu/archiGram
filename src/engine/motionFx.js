// Smooth 60fps Cursor-Reactive Specular Lighting, Ambient Kinetic Particles,
// Wheel-Driven 5-Phase Architectural Story & Zen Focus Mode (Non-Blocking Instant Studio)

export const STORY_PHASES = [
  { id: 'phase-01', code: '01', vi: 'Bối Cảnh', en: 'Context', diag: 'composite', view: '2d' },
  { id: 'phase-02', code: '02', vi: 'Đặc – Rỗng', en: 'Figure-Ground', diag: 'figure', view: '2d' },
  { id: 'phase-03', code: '03', vi: 'Cao Độ 3D', en: 'Height 3D', diag: 'height', view: '3d', pitch: 56, bearing: -24 },
  { id: 'phase-04', code: '04', vi: 'Trường Gió', en: 'Wind Flow', diag: 'flow-2d', view: '2d' },
  { id: 'phase-05', code: '05', vi: 'Nắng & Bóng', en: 'Sun & Shadow', diag: 'shadow-2d', view: '3d', pitch: 48, bearing: 32 },
];

export class MotionFxController {
  constructor({ stageEl, canvasEl, state, viewport, onSelectPhase }) {
    this.stageEl = stageEl;
    this.canvasEl = canvasEl;
    this.state = state;
    this.viewport = viewport;
    this.onSelectPhase = onSelectPhase;
    this.enabled = true;
    this.zenMode = false;
    this.phaseIdx = 0;

    // Smoothed pointer state in normalized [-1, 1] and px
    this.targetNx = 0;
    this.targetNy = 0;
    this.curNx = 0;
    this.curNy = 0;
    this.targetPx = 0.5;
    this.targetPy = 0.5;
    this.curPx = 0.5;
    this.curPy = 0.5;
    this.pointerSpeed = 0;
    this.lastRawX = 0;
    this.lastRawY = 0;
    this.lastUserInteractAt = 0;
    this.wheelCooldown = 0;
    this.ripples = [];
    this.particles = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      r: 0.9 + (i % 3) * 0.6,
      depth: 0.35 + (i % 5) * 0.22,
      vx: ((i % 2 === 0 ? 1 : -1) * (0.00018 + (i % 4) * 0.00008)),
      vy: -0.00015 - (i % 3) * 0.00007,
      a: 0.14 + (i % 4) * 0.08,
    }));

    this._raf = null;
    this._ro = null;
    this._boundMove = (e) => this._onPointerMove(e);
    this._boundWheel = (e) => this._onStageWheel(e);
    this._boundDown = () => { this.lastUserInteractAt = performance.now(); };
    this._boundResize = () => this._resizeCanvas();
  }

  init() {
    if (!this.stageEl) return;
    window.addEventListener('pointermove', this._boundMove, { passive: true });
    this.stageEl.addEventListener('wheel', this._boundWheel, { passive: false });
    this.stageEl.addEventListener('pointerdown', this._boundDown, { passive: true });
    window.addEventListener('resize', this._boundResize);
    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this._resizeCanvas());
      this._ro.observe(this.stageEl);
    }
    this._resizeCanvas();
    this._wireCardTiltDelegation();
    this._tick();
  }

  destroy() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._ro?.disconnect();
    window.removeEventListener('pointermove', this._boundMove);
    this.stageEl?.removeEventListener('wheel', this._boundWheel);
    this.stageEl?.removeEventListener('pointerdown', this._boundDown);
    window.removeEventListener('resize', this._boundResize);
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    document.body.classList.toggle('fx-motion-off', !this.enabled);
    if (!this.enabled && this.canvasEl) {
      const ctx = this.canvasEl.getContext('2d');
      ctx?.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    } else if (this.enabled) {
      this._wake();
    }
  }

  _wake() {
    if (!this._raf && this.enabled) {
      this._raf = requestAnimationFrame(() => this._tick());
    }
  }

  setZenMode(flag) {
    this.zenMode = Boolean(flag);
    document.body.classList.toggle('fa-zen-mode', this.zenMode);
    if (this.zenMode) {
      document.body.classList.add('ga-left-collapsed');
      document.body.classList.remove('ga-studio-open');
    } else {
      document.body.classList.remove('ga-left-collapsed');
      document.body.classList.add('ga-studio-open');
    }
    const studioBtn = document.getElementById('btn-studio-toggle');
    if (studioBtn) studioBtn.classList.toggle('studio-on', !this.zenMode);
    const leftEdge = document.getElementById('btn-collapse-left');
    if (leftEdge) leftEdge.textContent = this.zenMode ? '›' : '‹';
    setTimeout(() => {
      this.viewport?.ctrl?.map?.resize();
      this._resizeCanvas();
    }, 360);
    this.spawnRipple(0.5, 0.5);
  }

  spawnRipple(nx = 0.5, ny = 0.5) {
    if (!this.enabled) return;
    this.ripples.push({ nx, ny, r: 12, maxR: 320, alpha: 0.42 });
    this._wake();
  }

  setPhase(idx, triggerCallback = true) {
    const clamped = ((idx % STORY_PHASES.length) + STORY_PHASES.length) % STORY_PHASES.length;
    this.phaseIdx = clamped;
    document.querySelectorAll('.fx-phase-dot').forEach((el, i) => {
      el.classList.toggle('active', i === clamped);
    });
    const phase = STORY_PHASES[clamped];
    const lbl = document.getElementById('fx-phase-label');
    if (lbl && phase) {
      const title = this.state.lang === 'en' ? phase.en : phase.vi;
      lbl.textContent = `${phase.code} · ${title}`;
    }
    this.spawnRipple(this.curPx, this.curPy);
    if (triggerCallback && phase) this.onSelectPhase?.(phase, clamped);
  }

  syncPhaseFromDiagram(diagId) {
    const idx = STORY_PHASES.findIndex((p) => p.diag === diagId);
    if (idx >= 0) {
      this.phaseIdx = idx;
      document.querySelectorAll('.fx-phase-dot').forEach((el, i) => el.classList.toggle('active', i === idx));
      const lbl = document.getElementById('fx-phase-label');
      if (lbl) lbl.textContent = `${STORY_PHASES[idx].code} · ${this.state.lang === 'en' ? STORY_PHASES[idx].en : STORY_PHASES[idx].vi}`;
    }
  }

  _resizeCanvas() {
    if (!this.canvasEl || !this.stageEl) return;
    const rect = this.stageEl.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    if (this.canvasEl.width !== w) this.canvasEl.width = w;
    if (this.canvasEl.height !== h) this.canvasEl.height = h;
  }

  _onPointerMove(e) {
    if (!this.enabled) return;
    const now = performance.now();
    this._lastActiveAt = now;
    const w = window.innerWidth || 1440;
    const h = window.innerHeight || 900;
    const dist = Math.hypot(e.clientX - this.lastRawX, e.clientY - this.lastRawY);
    this.pointerSpeed = Math.min(1, this.pointerSpeed * 0.7 + dist * 0.012);
    this.lastRawX = e.clientX;
    this.lastRawY = e.clientY;

    const rect = this.stageEl?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;
      this.targetPx = Math.max(0, Math.min(1, rx));
      this.targetPy = Math.max(0, Math.min(1, ry));
      this.targetNx = Math.max(-1, Math.min(1, rx * 2 - 1));
      this.targetNy = Math.max(-1, Math.min(1, ry * 2 - 1));
    } else {
      this.targetNx = (e.clientX / w) * 2 - 1;
      this.targetNy = (e.clientY / h) * 2 - 1;
    }
    this._wake();
  }

  _onStageWheel(e) {
    // Allow normal MapLibre zoom on the map unless user holds Alt (or scrolls directly over the 5-phase pill)
    const onPhasePill = Boolean(e.target?.closest?.('#fx-phase-pill'));
    if (!onPhasePill && !e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    const now = performance.now();
    if (now - this.wheelCooldown < 380) return;
    this.wheelCooldown = now;
    const dir = e.deltaY > 0 ? 1 : -1;
    this.setPhase(this.phaseIdx + dir, true);
  }

  _wireCardTiltDelegation() {
    document.addEventListener('pointermove', (e) => {
      if (!this.enabled) return;
      const card = e.target?.closest?.('.style-card, .ga-legend-card, .ga-sundial-hud, .fx-glass-deck');
      if (!card) return;
      const r = card.getBoundingClientRect();
      if (r.width < 20 || r.height < 20) return;
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const rx = (0.5 - py) * 4.0;
      const ry = (px - 0.5) * 4.5;
      card.style.setProperty('--tilt-x', `${rx.toFixed(2)}deg`);
      card.style.setProperty('--tilt-y', `${ry.toFixed(2)}deg`);
      card.style.setProperty('--card-mx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--card-my', `${(py * 100).toFixed(1)}%`);
    }, { passive: true });

    document.addEventListener('pointerout', (e) => {
      const card = e.target?.closest?.('.style-card, .ga-legend-card, .ga-sundial-hud, .fx-glass-deck');
      if (card && !card.contains(e.relatedTarget)) {
        card.style.removeProperty('--tilt-x');
        card.style.removeProperty('--tilt-y');
      }
    }, { passive: true });
  }

  _tick() {
    this._raf = null;
    if (!this.enabled || !document.body.classList.contains('fa-workspace-ready')) return;

    this.curNx += (this.targetNx - this.curNx) * 0.14;
    this.curNy += (this.targetNy - this.curNy) * 0.14;
    this.curPx += (this.targetPx - this.curPx) * 0.16;
    this.curPy += (this.targetPy - this.curPy) * 0.16;
    this.pointerSpeed *= 0.88;

    this._drawAmbientCanvas();

    const settled = Math.abs(this.targetPx - this.curPx) < 0.001 && Math.abs(this.targetPy - this.curPy) < 0.001 && this.pointerSpeed < 0.01 && !this.ripples.length;
    if (!settled) {
      this._raf = requestAnimationFrame(() => this._tick());
    }
  }

  _drawAmbientCanvas() {
    const cv = this.canvasEl;
    if (!cv || !this.stageEl) return;
    const rect = this.stageEl.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (cv.width !== targetW) cv.width = targetW;
    if (cv.height !== targetH) cv.height = targetH;

    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const W = cv.width;
    const H = cv.height;
    ctx.clearRect(0, 0, W, H);

    const isDark = document.documentElement.dataset.workspaceTheme === 'dark' || this.state.activeStyle?.dark;
    const accentRgb = isDark ? '148, 226, 255' : '30, 41, 59';
    const glowRgb = isDark ? '184, 255, 0' : '16, 185, 129';

    // 1. Subtle atmospheric radial spotlight tracking cursor
    const mx = this.curPx * W;
    const my = this.curPy * H;
    const grad = ctx.createRadialGradient(mx, my, 0, mx, my, Math.max(W, H) * 0.28);
    grad.addColorStop(0, `rgba(${glowRgb}, ${isDark ? 0.08 : 0.04})`);
    grad.addColorStop(0.55, `rgba(${accentRgb}, ${isDark ? 0.025 : 0.015})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 2. Hatom-inspired orbital cursor reticle + sweep arc trailing the mouse smoothly
    const retR = (13 + this.pointerSpeed * 6) * dpr;
    const sweep = (performance.now() * 0.0011) % (Math.PI * 2);
    ctx.save();
    ctx.beginPath();
    ctx.arc(mx, my, retR, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${accentRgb}, ${isDark ? 0.26 : 0.16})`;
    ctx.lineWidth = 1.0 * dpr;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(mx, my, retR, sweep, sweep + Math.PI * 0.65);
    ctx.strokeStyle = `rgba(${glowRgb}, ${isDark ? 0.72 : 0.55})`;
    ctx.lineWidth = 1.5 * dpr;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(mx, my, 1.6 * dpr, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${glowRgb}, ${isDark ? 0.85 : 0.65})`;
    ctx.fill();
    ctx.restore();

    // 3. Parallax drifting architectural motes (crisp, never blurring CAD lines)
    for (const p of this.particles) {
      p.x = (p.x + p.vx + 1) % 1;
      p.y = (p.y + p.vy + 1) % 1;
      const sx = p.x * W - this.curNx * 22 * p.depth;
      const sy = p.y * H - this.curNy * 18 * p.depth;
      const dCursor = Math.hypot(sx - mx, sy - my);
      const boost = dCursor < 180 * dpr ? (1 - dCursor / (180 * dpr)) * 0.35 : 0;
      ctx.beginPath();
      ctx.arc(sx, sy, p.r * dpr * (1 + boost * 0.6), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${accentRgb}, ${(p.a + boost * 0.25).toFixed(3)})`;
      ctx.fill();
    }

    // 4. Tactile transition ripples when switching phase / style / Zen mode
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += 11 * dpr;
      rp.alpha *= 0.94;
      if (rp.alpha < 0.015 || rp.r > rp.maxR * dpr) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(rp.nx * W, rp.ny * H, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${glowRgb}, ${rp.alpha.toFixed(3)})`;
      ctx.lineWidth = 1.4 * dpr;
      ctx.stroke();
    }
  }
}

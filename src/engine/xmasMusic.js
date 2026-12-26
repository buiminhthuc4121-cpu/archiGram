// Expressive Polyphonic Christmas Medley Synthesizer — FormAtlas
// Celesta bell melody + warm alto harmony + felt piano/harp chord arpeggios + stereo hall reverb delay (~2.5 min medley!)

const F = {
  G3: 196.00, A3: 220.00, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Gs4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, Ds5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00,
};

const CHORDS = {
  C: [F.C4 * 0.5, F.G4 * 0.5, F.C4, F.E4],
  F: [F.F4 * 0.5, F.C4, F.F4 * 0.5, F.A4 * 0.5],
  G: [F.G3 * 0.5, F.D4 * 0.5, F.G3, F.B3],
  G7: [F.G3 * 0.5, F.D4 * 0.5, F.F4 * 0.5, F.B3],
  Am: [F.A3 * 0.5, F.E4 * 0.5, F.A3, F.C4],
  Dm: [F.D4 * 0.5, F.A3 * 0.5, F.D4, F.F4],
  Em: [F.E4 * 0.5, F.B3 * 0.5, F.E4 * 0.5, F.G4 * 0.5],
  D7: [F.D4 * 0.5, F.A3 * 0.5, F.C4, F.Fs4],
};

// [melodyHz, harmonyHz, beats, chordKey | null]
const MEDLEY = [
  // === 1. Jingle Bells (Warm Winter Music-Box Arrangement) ===
  [F.E5, F.C5, 1.0, 'C'], [F.E5, F.C5, 1.0, null], [F.E5, F.C5, 2.0, 'C'],
  [F.E5, F.C5, 1.0, 'C'], [F.E5, F.C5, 1.0, null], [F.E5, F.C5, 2.0, 'Am'],
  [F.E5, F.G4, 1.0, 'C'], [F.G5, F.E5, 1.0, null], [F.C5, F.E4, 1.5, 'C'], [F.D5, F.F4, 0.5, null], [F.E5, F.G4, 3.5, 'C'],
  [F.F5, F.A4, 1.0, 'F'], [F.F5, F.A4, 1.0, null], [F.F5, F.A4, 1.5, 'F'], [F.F5, F.A4, 0.5, null],
  [F.F5, F.C5, 1.0, 'Dm'], [F.E5, F.G4, 1.0, 'C'], [F.E5, F.G4, 1.2, null], [F.E5, F.G4, 0.4, null], [F.E5, F.G4, 0.4, null],
  [F.E5, F.B4, 1.0, 'G7'], [F.D5, F.G4, 1.0, null], [F.D5, F.F4, 1.0, 'Dm'], [F.E5, F.G4, 1.0, 'G'], [F.D5, F.B4, 2.0, 'G7'], [F.G5, F.D5, 2.0, null],
  // Second chorus phrase
  [F.E5, F.C5, 1.0, 'C'], [F.E5, F.C5, 1.0, null], [F.E5, F.C5, 2.0, 'C'],
  [F.E5, F.C5, 1.0, 'C'], [F.E5, F.C5, 1.0, null], [F.E5, F.C5, 2.0, 'Am'],
  [F.E5, F.G4, 1.0, 'C'], [F.G5, F.E5, 1.0, null], [F.C5, F.E4, 1.5, 'C'], [F.D5, F.F4, 0.5, null], [F.E5, F.G4, 3.5, 'C'],
  [F.F5, F.A4, 1.0, 'F'], [F.F5, F.A4, 1.0, null], [F.F5, F.A4, 1.5, 'F'], [F.F5, F.A4, 0.5, null],
  [F.F5, F.A4, 1.0, 'F'], [F.E5, F.G4, 1.0, 'C'], [F.E5, F.G4, 1.2, null], [F.E5, F.G4, 0.8, null],
  [F.G5, F.B4, 1.0, 'G'], [F.G5, F.B4, 1.0, null], [F.F5, F.A4, 1.0, 'G7'], [F.D5, F.F4, 1.0, null], [F.C5, F.E4, 3.8, 'C'],
  [0, 0, 1.2, null],

  // === 2. Silent Night (Full 3/4 Lush Harp Waltz) ===
  [F.G4, F.E4, 1.5, 'C'], [F.A4, F.F4, 0.5, null], [F.G4, F.E4, 1.0, null], [F.E4, F.C4, 3.0, 'C'],
  [F.G4, F.E4, 1.5, 'C'], [F.A4, F.F4, 0.5, null], [F.G4, F.E4, 1.0, null], [F.E4, F.C4, 3.0, 'Am'],
  [F.D5, F.B4, 2.0, 'G7'], [F.D5, F.B4, 1.0, null], [F.B4, F.G4, 3.0, 'G'],
  [F.C5, F.G4, 2.0, 'C'], [F.C5, F.G4, 1.0, null], [F.G4, F.E4, 3.0, 'C'],
  [F.A4, F.F4, 2.0, 'F'], [F.A4, F.F4, 1.0, null], [F.C5, F.A4, 1.5, 'F'], [F.B4, F.G4, 0.5, null], [F.A4, F.F4, 1.0, null],
  [F.G4, F.E4, 1.5, 'C'], [F.A4, F.F4, 0.5, null], [F.G4, F.E4, 1.0, null], [F.E4, F.C4, 3.0, 'C'],
  [F.A4, F.F4, 2.0, 'F'], [F.A4, F.F4, 1.0, null], [F.C5, F.A4, 1.5, 'F'], [F.B4, F.G4, 0.5, null], [F.A4, F.F4, 1.0, null],
  [F.G4, F.E4, 1.5, 'C'], [F.A4, F.F4, 0.5, null], [F.G4, F.E4, 1.0, null], [F.E4, F.C4, 3.0, 'Am'],
  [F.D5, F.B4, 2.0, 'G7'], [F.D5, F.B4, 1.0, null], [F.F5, F.D5, 1.5, 'G7'], [F.D5, F.B4, 0.5, null], [F.B4, F.G4, 1.0, null],
  [F.C5, F.G4, 3.0, 'C'], [F.E5, F.C5, 3.0, 'C'],
  [F.C5, F.E4, 1.5, 'G'], [F.G4, F.D4, 0.5, null], [F.E4, F.C4, 1.0, null],
  [F.G4, F.D4, 1.5, 'G7'], [F.F4, F.B3, 0.5, null], [F.D4, F.B3, 1.0, null], [F.C4, F.E4, 4.0, 'C'],
  [0, 0, 1.2, null],

  // === 3. We Wish You a Merry Christmas (Celesta & Choir Pad) ===
  [F.D4, 0, 1.0, 'G'],
  [F.G4, F.B3, 1.0, 'G'], [F.G4, F.B3, 0.5, null], [F.A4, F.C4, 0.5, null], [F.G4, F.B3, 0.5, null], [F.Fs4, F.A3, 0.5, null], [F.E4, F.C4, 1.0, 'C'], [F.E4, F.C4, 1.0, null],
  [F.E4, F.C4, 1.0, 'Am'], [F.A4, F.C4, 1.0, 'D7'], [F.A4, F.C4, 0.5, null], [F.B4, F.D4, 0.5, null], [F.A4, F.C4, 0.5, null], [F.G4, F.B3, 0.5, null], [F.Fs4, F.A3, 1.0, 'D7'], [F.D4, F.A3, 1.0, null],
  [F.D4, F.A3, 1.0, 'G'], [F.B4, F.D4, 1.0, 'G7'], [F.B4, F.D4, 0.5, null], [F.C5, F.E4, 0.5, null], [F.B4, F.D4, 0.5, null], [F.A4, F.C4, 0.5, null], [F.G4, F.B3, 1.0, 'Em'], [F.E4, F.G3, 1.0, null],
  [F.D4, F.B3, 0.5, 'C'], [F.D4, F.B3, 0.5, null], [F.E4, F.C4, 1.0, null], [F.A4, F.C4, 1.0, 'D7'], [F.Fs4, F.C4, 1.0, null], [F.G4, F.B3, 2.8, 'G'],
  // Glad tidings verse
  [F.D4, F.B3, 1.0, 'G'], [F.G4, F.B3, 1.0, 'G'], [F.G4, F.B3, 1.0, null], [F.G4, F.B3, 1.0, null], [F.Fs4, F.A3, 2.0, 'D7'],
  [F.Fs4, F.A3, 1.0, 'D7'], [F.G4, F.B3, 1.0, 'Em'], [F.Fs4, F.A3, 1.0, null], [F.E4, F.G3, 1.0, null], [F.D4, F.A3, 2.0, 'D7'],
  [F.A4, F.D4, 1.0, 'G'], [F.B4, F.D4, 1.0, null], [F.A4, F.C4, 1.0, 'C'], [F.G4, F.B3, 1.0, null], [F.D5, F.G4, 1.0, 'G'], [F.D4, F.B3, 1.0, null],
  [F.D4, F.B3, 0.5, 'C'], [F.D4, F.B3, 0.5, null], [F.E4, F.C4, 1.0, null], [F.A4, F.C4, 1.0, 'D7'], [F.Fs4, F.C4, 1.0, null], [F.G4, F.B3, 3.2, 'G'],
  [0, 0, 1.2, null],

  // === 4. O Christmas Tree (Classical Snow Globe Waltz) ===
  [F.C4, 0, 1.0, 'C'],
  [F.F4, F.A3, 1.0, 'F'], [F.F4, F.A3, 0.6, null], [F.F4, F.A3, 0.4, null], [F.G4, F.C4, 1.0, 'C'], [F.A4, F.F4, 1.0, 'F'],
  [F.A4, F.F4, 0.6, null], [F.A4, F.F4, 0.4, null], [F.A4, F.C4, 1.5, 'F'], [F.G4, F.B3, 0.5, 'C'], [F.A4, F.C4, 1.0, 'F'],
  [F.Bb4, F.D4, 1.0, 'Dm'], [F.E4, F.C4, 1.0, 'C'], [F.G4, F.C4, 1.0, 'G7'], [F.F4, F.A3, 2.5, 'F'],
  [0, 0, 0.8, null],

  // === 5. Joy to the World (Gentle Peaceful Finale) ===
  [F.C5, F.E4, 1.5, 'C'], [F.B4, F.D4, 0.75, 'G'], [F.A4, F.C4, 0.25, null], [F.G4, F.E4, 1.5, 'C'],
  [F.F4, F.A3, 0.5, 'F'], [F.E4, F.G3, 1.0, 'C'], [F.D4, F.B3, 1.0, 'G7'], [F.C4, F.E4, 2.2, 'C'],
  [F.G4, F.E4, 0.5, 'G'], [F.A4, F.C4, 1.5, 'F'], [F.A4, F.C4, 0.5, null], [F.B4, F.D4, 1.5, 'G'],
  [F.B4, F.D4, 0.5, null], [F.C5, F.E4, 3.6, 'C'],
  [0, 0, 2.2, null],
];

class XmasMusicEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.delay = null;
    this.enabled = true;
    this.playing = false;
    this.stepIdx = 0;
    this.timer = null;
    this.listeners = new Set();
    this._gestureBound = false;
  }

  onChange(cb) {
    if (typeof cb === 'function') this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  _emit() {
    this.listeners.forEach((cb) => {
      try { cb(this.enabled, this.playing); } catch {}
    });
  }

  _ensureCtx() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();

    // Warm high-cut filter + cozy hall delay tail
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 3100;
    filter.Q.value = 0.5;

    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.34;
    const delayFb = ctx.createGain();
    delayFb.gain.value = 0.24;
    const delayTone = ctx.createBiquadFilter();
    delayTone.type = 'lowpass';
    delayTone.frequency.value = 1500;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.26;

    delay.connect(delayTone);
    delayTone.connect(delayFb);
    delayFb.connect(delay);
    delayTone.connect(wetGain);

    const master = ctx.createGain();
    master.gain.value = 0.0001;

    filter.connect(master);
    filter.connect(delay);
    wetGain.connect(master);
    master.connect(ctx.destination);

    this.ctx = ctx;
    this.filter = filter;
    this.delay = delay;
    this.master = master;
    return ctx;
  }

  _playVoice(freq, durSec, peakGain = 0.42, harmonicMix = 0.16, attack = 0.015) {
    if (!this.ctx || !this.filter || !this.enabled || !freq || freq <= 0) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const g2 = this.ctx.createGain();
    g2.gain.value = harmonicMix;
    osc2.connect(g2);
    osc1.connect(env);
    g2.connect(env);
    env.connect(this.filter);

    const tail = Math.min(2.6, Math.max(0.65, durSec * 1.25));
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0008, now + tail);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + tail + 0.05);
    osc2.stop(now + tail + 0.05);
  }

  _playChordArp(chordKey) {
    const notes = CHORDS[chordKey];
    if (!notes || !this.ctx || !this.enabled) return;
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        if (!this.enabled || !this.playing) return;
        this._playVoice(freq, 1.45, idx === 0 ? 0.24 : 0.13, 0.05, 0.04);
      }, idx * 72);
    });
  }

  _scheduleNext() {
    if (!this.enabled || !this.playing) return;
    const beatMs = 560; // Expressive flowing celesta waltz tempo
    const [mel, harm, beats, chord] = MEDLEY[this.stepIdx % MEDLEY.length];
    const durSec = (beats * beatMs) / 1000;
    if (mel > 0) this._playVoice(mel, durSec, 0.46, 0.18, 0.015);
    if (harm > 0) this._playVoice(harm, durSec * 1.05, 0.21, 0.08, 0.025);
    if (chord) this._playChordArp(chord);
    this.stepIdx = (this.stepIdx + 1) % MEDLEY.length;
    this.timer = setTimeout(() => this._scheduleNext(), beats * beatMs);
  }

  start() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => {
        if (this.enabled && !this.playing) this._beginLoop();
      }).catch(() => {});
      return;
    }
    if (this.enabled && !this.playing) this._beginLoop();
  }

  _beginLoop() {
    if (!this.ctx || this.playing || !this.enabled) return;
    this.playing = true;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
    this.master.gain.linearRampToValueAtTime(0.0045, now + 1.8);
    this._scheduleNext();
    this._emit();
  }

  stop() {
    this.playing = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0.0001, now, 0.14);
    }
    this._emit();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) this.start();
    else this.stop();
    this._emit();
    return this.enabled;
  }

  armAutoplay() {
    this.start();
    if (this._gestureBound) return;
    this._gestureBound = true;
    const unlock = () => {
      if (this.enabled && !this.playing) this.start();
      if (this.playing) {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('wheel', unlock);
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('wheel', unlock, { passive: true });
  }
}

export const xmasMusic = new XmasMusicEngine();

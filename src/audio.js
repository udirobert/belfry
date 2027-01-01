// Belfry sound: modal-synth bells + convolution spaces that widen as the water climbs.

function makeIR(ctx, sec, curve, lpCoef) {
  const sr = ctx.sampleRate, n = Math.floor(sr * sec);
  const buf = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      lp += ((Math.random() * 2 - 1) - lp) * lpCoef;
      d[i] = lp * Math.pow(1 - t, curve);
    }
  }
  return buf;
}

function makeBell(ctx, f0, dur, { bright = 1, peak = 0.85 } = {}) {
  const sr = ctx.sampleRate, n = Math.ceil(sr * dur);
  const buf = ctx.createBuffer(2, n, sr);
  const partials = [
    [0.5, 0.4, 1.25], [1.0, 1.0, 1.0], [1.19, 0.5, 0.92], [1.5, 0.26, 0.78],
    [2.0, 0.52, 0.68], [2.51, 0.22 * bright, 0.52], [2.99, 0.18 * bright, 0.44],
    [4.07, 0.12 * bright, 0.3], [5.4, 0.08 * bright, 0.22], [6.8, 0.05 * bright, 0.16],
  ];
  const tauP = dur / 6.6;
  let max = 0;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (const [ratio, amp, tout] of partials) {
      const f = f0 * ratio * (1 + (ch ? 0.0006 : -0.0006));
      const tau = tauP * tout / Math.sqrt(Math.max(1, ratio));
      const w = 2 * Math.PI * f / sr;
      for (let i = 0; i < n; i++) {
        const e = Math.exp(-i / (tau * sr));
        if (e < 0.0005) break;
        d[i] += amp * e * Math.sin(w * i);
      }
    }
    const tn = Math.floor(0.02 * sr);
    for (let i = 0; i < tn; i++) d[i] += (Math.random() * 2 - 1) * 0.45 * Math.exp(-i / (0.003 * sr));
    for (let i = 0; i < n; i++) { const a = Math.abs(d[i]); if (a > max) max = a; }
  }
  const k = peak / (max || 1);
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < n; i++) d[i] *= k; }
  return buf;
}

const FILES = {
  music: 'bw-belltime-a.m4a', lap: 'bw-water-lap.m4a', wind: 'bw-wind-soft.m4a',
  dawn: 'bw-harbor-dawn.m4a', skim: 'bw-water-skim.m4a', creak: 'bw-rope-creak.m4a',
  splash: 'bw-splash.m4a', toll: 'bw-bell-toll.m4a', sting: 'bw-resolve-sting.m4a',
  glass: 'bw-bell-glass.m4a', shimmer: 'bw-gate-shimmer.m4a', knock: 'bw-wood-knock.m4a',
};

export class AudioEngine {
  constructor() { this.ok = false; this.bufs = {}; this.tier = 0; this.level = 0; }

  async start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.82;
    this.analyser = analyser; this._td = new Uint8Array(analyser.fftSize);
    this.master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);

    this.music = ctx.createGain(); this.music.gain.value = 0; this.music.connect(this.master);
    this.amb = ctx.createGain(); this.amb.gain.value = 0; this.amb.connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);

    // four spaces: the water climbs and the tower grows around you
    this.verbs = [];
    const specs = [[1.1, 3.4, 0.32], [2.1, 3.2, 0.22], [3.3, 3.0, 0.15], [5.0, 2.8, 0.1]];
    for (const [sec, curve, lp] of specs) {
      const conv = ctx.createConvolver(); conv.buffer = makeIR(ctx, sec, curve, lp);
      const g = ctx.createGain(); g.gain.value = 0;
      this.sfx.connect(conv); conv.connect(g); g.connect(this.master);
      this.verbs.push(g);
    }
    this.verbs[0].gain.value = 0.2;

    this.bells = {
      maud: makeBell(ctx, 392, 3.4, { bright: 1.35 }),
      gate: makeBell(ctx, 196, 6.0, { bright: 1.0 }),
    };
    // The 15-second great bell is only needed at dawn; build it off the launch path.
    setTimeout(() => this._ensureGreat(), 0);

    const loadClip = async ([k, f]) => {
      try {
        const r = await fetch('./assets/audio/' + f);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        this.bufs[k] = await ctx.decodeAudioData(await r.arrayBuffer());
      } catch (e) { /* missing clip just stays silent */ }
    };
    // Ring/toll/wake sounds are synthesized immediately; load the small SFX and
    // the two ambience loops first so the game is audible fast. The long music
    // and dawn tracks load after the scene is already running.
    const EARLY = ['lap', 'wind', 'toll', 'splash', 'creak', 'knock', 'glass', 'shimmer', 'skim', 'sting'];
    const LATE = ['music', 'dawn'];
    await Promise.all(EARLY.map(k => loadClip([k, FILES[k]])));
    this.ok = true;
    this.beginScene();
    Promise.all(LATE.map(k => loadClip([k, FILES[k]]))).then(() => {
      this._startMusic();
      if (this._wantsDawn) this._startDawnTrack();
    });
  }

  _ensureGreat() {
    if (this.bells && !this.bells.great && this.ctx) {
      this.bells.great = makeBell(this.ctx, 98, 15, { bright: 0.9, peak: 0.95 });
    }
  }

  _startMusic() {
    const ctx = this.ctx, b = this.bufs.music;
    if (!ctx || !b || this.musicSrc) return;
    const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
    src.connect(this.music); src.start(ctx.currentTime);
    this.musicSrc = src;
  }

  _startDawnTrack() {
    const ctx = this.ctx;
    if (!ctx || !this.bufs.dawn || this.dawnSrc) return;
    this._wantsDawn = false;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.bufs.dawn; src.loop = true;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.55, t + 3.5);
    src.connect(g); g.connect(this.amb); src.start(t);
    this.dawnSrc = { src, g };
  }

  beginScene() {
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime;
    this.music.gain.cancelScheduledValues(t);
    this.music.gain.setTargetAtTime(0.17, t, 1.2);
    this.amb.gain.setTargetAtTime(0.5, t, 0.8);
    const loop = (name, gain, rate = 1, lp = 0) => {
      const b = this.bufs[name];
      if (!b) return null;
      const src = ctx.createBufferSource(); src.buffer = b; src.loop = true; src.playbackRate.value = rate;
      const g = ctx.createGain(); g.gain.value = gain;
      if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; src.connect(f); f.connect(g); }
      else src.connect(g);
      g.connect(this.amb);
      src.start(t);
      return { src, g };
    };
    this._startMusic();
    this.loopLap = loop('lap', 0.3, 1, 950);
    this.loopWind = loop('wind', 0.16, 1, 700);
    // procedural rain + flood rush beds (no files; follows the water climb)
    const n = Math.floor(ctx.sampleRate * 2);
    const nb = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = nb.getChannelData(ch);
      let lastV = 0;
      for (let i = 0; i < n; i++) {
        const white = Math.random() * 2 - 1;
        lastV = lastV * 0.72 + white * 0.28;
        d[i] = lastV;
      }
    }
    const mkNoise = (gain, type, freq, q) => {
      const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = gain;
      src.connect(f); f.connect(g); g.connect(this.amb); src.start(t);
      return { src, g, f };
    };
    this.rainBed = mkNoise(0.035, 'highpass', 1100, 0.4);
    this.rushBed = mkNoise(0.045, 'bandpass', 320, 0.7);
  }

  getLevel() {
    if (!this.analyser) return 0;
    this.analyser.getByteTimeDomainData(this._td);
    let sum = 0;
    for (let i = 0; i < this._td.length; i++) { const v = (this._td[i] - 128) / 128; sum += v * v; }
    this.level += (Math.sqrt(sum / this._td.length) - this.level) * 0.25;
    return this.level;
  }

  setTier(i) {
    this.tier = i;
    if (!this.ctx) return;
    const wet = [0.2, 0.34, 0.46, 0.6];
    const t = this.ctx.currentTime;
    this.verbs.forEach((g, k) => {
      const target = k === i ? wet[i] : 0;
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(target, t, 1.1);
    });
    if (this.rainBed) this.rainBed.g.gain.setTargetAtTime(0.03 + i * 0.018, t, 1.4);
    if (this.rushBed) this.rushBed.g.gain.setTargetAtTime(0.035 + i * 0.03, t, 1.4);
  }

  play(buf, gain = 1, rate = 1, pan = 0) {
    if (!this.ctx || !buf) return;
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(g);
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p); p.connect(this.sfx);
    } else g.connect(this.sfx);
    src.start();
  }

  ringMaud() {
    const r = 0.985 + Math.random() * 0.03;
    this.play(this.bells?.maud, 0.5, r);
    this.play(this.bufs.glass, 0.16, r);
  }
  wake() {
    if (!this.ctx) return;
    this.play(this.bells?.gate, 0.26, 1.5);
    this.play(this.bufs.shimmer, 0.28, 1);
  }
  toll(k) {
    const r = [1, 0.92, 0.84][k] || 1;
    this.play(this.bells?.gate, 0.85, r);
    this.play(this.bufs.toll, 0.4, r);
  }
  knock() { this.play(this.bufs.knock, 0.7, 1.1); }
  surge() {
    if (!this.ctx) return;
    this.play(this.bufs.creak, 0.55, 0.85);
    this.play(this.bufs.splash, 0.32, 1.15);
  }
  splash() { this.play(this.bufs.splash, 0.3, 0.9); }

  rise() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.riseNodes = [];
    const mk = (buf, gain, rate) => {
      if (!buf) return;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = rate;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.6);
      g.gain.setValueAtTime(gain, t + 4.2); g.gain.linearRampToValueAtTime(0, t + 5.4);
      src.connect(g); g.connect(this.amb); src.start(t); src.stop(t + 5.6);
      this.riseNodes.push(src);
    };
    mk(this.bufs.skim, 0.42, 0.55);
    mk(this.bufs.creak, 0.3, 0.5);
    const a = ctx.currentTime;
    this.amb.gain.setTargetAtTime(0.75, a, 0.8);
    this.amb.gain.setTargetAtTime(0.5, a + 4.6, 1.2);
    this.play(this.bufs.sting, 0.3, 0.7);
  }

  great() {
    this._ensureGreat();
    this.play(this.bells?.great, 1.0, 1);
    this.play(this.bufs.toll, 0.7, 0.8);
  }

  dawn() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    if (this.bufs.dawn) this._startDawnTrack();
    else this._wantsDawn = true;
    if (this.loopWind) this.loopWind.g.gain.setTargetAtTime(0.05, t, 2);
    this.music.gain.setTargetAtTime(0.06, t, 2.5);
    this.setTier(3);
  }
}

// Deterministic Bellwake run traces: record quantized inputs at the fixed
// physics step, replay them through the same skiff simulation, and score the
// result. Pure ES module (no DOM / THREE) so the browser verifier and Node CLI
// share one scorer.

import { CFG } from './config.js';
import { createSim, stepSim } from './skiff.js';

export const TRACE_VERSION = 1;
export const TRACE_GAME = 'belfry-ch0';
export const TRACE_STEP = 1 / 120;
const MAX_STEPS = 120 * 60 * 15; // 15 minutes at 120 Hz
const SAMPLE_EVERY = 6;          // 20 Hz path samples for the viewer

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function quantizeInput(input) {
  const steer = Math.round(clamp(+((input && input.steer) || 0), -1, 1) * 8) / 8;
  return { steer, haul: !!(input && input.haul) };
}

function packInput(input) {
  return ((Math.round(input.steer * 8) + 8) & 31) | (input.haul ? 32 : 0);
}

function unpackInput(byte) {
  return { steer: ((byte & 31) - 8) / 8, haul: !!(byte & 32) };
}

function b64urlEncode(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function b64urlDecode(str) {
  const clean = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4 ? '='.repeat(4 - (clean.length % 4)) : '';
  const s = atob(clean + pad);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// ---- synchronous SHA-256 (identical in browser and Node) ----
const SHA_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256Hex(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const len = bytes.length;
  const total = ((len + 9 + 63) >> 6) << 6;
  const msg = new Uint8Array(total);
  msg.set(bytes);
  msg[len] = 0x80;
  const dv = new DataView(msg.buffer);
  const bits = len * 8;
  dv.setUint32(total - 8, Math.floor(bits / 4294967296));
  dv.setUint32(total - 4, bits >>> 0);
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map(n => n.toString(16).padStart(8, '0')).join('');
}

// ---- recording (live game) ----
export function createRecorder() {
  let steps = [];
  let rings = [];
  let active = false;
  let done = false;
  return {
    start() { steps = []; rings = []; active = true; done = false; },
    get active() { return active; },
    get stepCount() { return steps.length; },
    step(steer, haul) {
      if (!active || done) return;
      steps.push(packInput(quantizeInput({ steer, haul })));
    },
    ring(stepIndex) {
      if (!active || done) return;
      rings.push(stepIndex);
    },
    finish() {
      if (done) return null;
      done = true; active = false;
      return createTrace(steps, rings);
    },
    reset() { steps = []; rings = []; active = false; done = false; },
  };
}

export function createTrace(steps, ringSteps) {
  const bytes = Uint8Array.from(steps);
  return {
    v: TRACE_VERSION,
    game: TRACE_GAME,
    dt: TRACE_STEP,
    n: bytes.length,
    rings: [...ringSteps].sort((a, b) => a - b),
    input: b64urlEncode(bytes),
  };
}

function canonical(trace) {
  return `belfry-trace|v=${trace.v}|game=${trace.game}|dt=${trace.dt}|n=${trace.n}|rings=${trace.rings.join(',')}|input=${trace.input}`;
}

export function traceHash(trace) {
  return sha256Hex(canonical(trace));
}

export function encodeTraceParam(trace) {
  return b64urlEncode(new TextEncoder().encode(JSON.stringify(trace)));
}

export function decodeTraceParam(param) {
  const s = String(param || '').trim();
  if (!s) return null;
  if (s.startsWith('{')) return JSON.parse(s);
  const bytes = b64urlDecode(s);
  return JSON.parse(new TextDecoder().decode(bytes));
}

// ---- deterministic replay / scorer ----
function gateCenter(k) {
  const g = CFG.gates[k];
  return { x: g.axis === 'z' ? 0 : g.at, y: CFG.tiers[k] + CFG.gateBeamUp, z: g.axis === 'z' ? g.at : 0 };
}

function validateTrace(trace) {
  if (!trace || typeof trace !== 'object') return 'missing trace object';
  if (trace.v !== TRACE_VERSION) return `unsupported trace version ${trace.v}`;
  if (trace.game !== TRACE_GAME) return `wrong game ${trace.game}`;
  if (Math.abs((+trace.dt || 0) - TRACE_STEP) > 1e-9) return 'wrong trace step';
  if (!Number.isInteger(trace.n) || trace.n < 1 || trace.n > MAX_STEPS) return 'bad step count';
  if (!Array.isArray(trace.rings) || trace.rings.length > 500) return 'bad rings list';
  for (let i = 0; i < trace.rings.length; i++) {
    const r = trace.rings[i];
    if (!Number.isInteger(r) || r < 0 || r > trace.n) return 'ring outside run';
    if (i && r < trace.rings[i - 1]) return 'rings not sorted';
  }
  if (typeof trace.input !== 'string' || !trace.input) return 'missing input stream';
  let bytes;
  try { bytes = b64urlDecode(trace.input); } catch { return 'input is not valid base64url'; }
  if (bytes.length !== trace.n) return `input length ${bytes.length} != ${trace.n}`;
  return null;
}

export function simulateTrace(trace, { samples = false } = {}) {
  const err = validateTrace(trace);
  if (err) return { ok: false, reason: err };
  const bytes = b64urlDecode(trace.input);
  const n = trace.n;
  const rings = trace.rings;
  let ringIdx = 0;

  const sim = createSim();
  const gates = CFG.gates.map((g, k) => ({ woken: false, done: false, c: gateCenter(k), crossedAt: null }));
  let activeGate = 0, tierIdx = 0;
  let waterY = 0, rising = false, riseFrom = 0, riseTo = 0, riseT = 0;
  let streak = 0, bestStreak = 0;
  let lastRing = -Infinity;
  let dawnStarted = false;
  let finishTime = null;
  const pulses = [];
  const path = samples ? [] : null;
  const events = samples ? [] : null;

  const pushSample = (t) => {
    if (!path) return;
    path.push({
      t: +t.toFixed(3),
      x: +sim.x.toFixed(3), z: +sim.z.toFixed(3), h: +sim.h.toFixed(4),
      bx: +sim.bx.toFixed(3), bz: +sim.bz.toFixed(3),
      tier: tierIdx, gate: activeGate,
    });
  };
  if (path) pushSample(0);

  for (let i = 0; i <= n; i++) {
    // Rings recorded at this step boundary fire before the step's input.
    while (ringIdx < rings.length && rings[ringIdx] === i) {
      ringIdx++;
      const now = i * TRACE_STEP;
      if (now - lastRing < CFG.pulse.cooldown) continue;
      lastRing = now;
      if (tierIdx === CFG.gates.length && !rising && !dawnStarted) {
        dawnStarted = true;
        finishTime = now;
        if (events) events.push({ t: +now.toFixed(3), kind: 'great' });
        break;
      }
      pulses.push({
        x: sim.bx, y: waterY + 0.65, z: sim.bz,
        r: 0.01, speed: CFG.pulse.speed, maxR: CFG.pulse.maxR, kind: 'cool',
      });
      if (events) events.push({ t: +now.toFixed(3), kind: 'ring' });
    }
    if (dawnStarted) break;
    if (i === n) break;

    const input = unpackInput(bytes[i]);
    const ev = {};
    stepSim(sim, input, TRACE_STEP, ev);

    // Gate crossing / miss (same rule as the live loop).
    if (!rising && activeGate < CFG.gates.length && gates[activeGate].woken) {
      const g = CFG.gates[activeGate];
      let crossLat = null;
      if (g.axis === 'z') {
        const a = sim.pbz - g.at, b = sim.bz - g.at;
        if (!(a === b || a * b > 0)) {
          const t = a / (a - b);
          crossLat = sim.pbx + (sim.bx - sim.pbx) * t;
        }
      } else {
        const a = sim.pbx - g.at, b = sim.bx - g.at;
        if (!(a === b || a * b > 0)) {
          const t = a / (a - b);
          crossLat = sim.pbz + (sim.bz - sim.pbz) * t;
        }
      }
      if (crossLat !== null) {
        if (Math.abs(crossLat) < CFG.gateAperture) {
          const lat = crossLat;
          streak += Math.abs(lat) < 0.7 ? 2 : 1;
          bestStreak = Math.max(bestStreak, streak);
          const gt = gates[activeGate];
          gt.done = true;
          gt.crossedAt = i * TRACE_STEP;
          if (events) events.push({ t: +(i * TRACE_STEP).toFixed(3), kind: 'gate', gate: activeGate, lat: +lat.toFixed(3), streak });
          rising = true; riseFrom = waterY; riseTo = CFG.tiers[activeGate + 1]; riseT = 0;
          activeGate++;
        } else {
          streak = 0;
          if (events) events.push({ t: +(i * TRACE_STEP).toFixed(3), kind: 'miss', gate: activeGate, lat: +crossLat.toFixed(3) });
        }
      }
    }

    if (rising) {
      riseT += TRACE_STEP;
      const k = Math.min(1, riseT / CFG.riseDur);
      const e = k * k * (3 - 2 * k);
      waterY = riseFrom + (riseTo - riseFrom) * e;
      if (k >= 1) {
        rising = false;
        tierIdx = activeGate;
        waterY = riseTo;
      }
    }

    // Pulses expand on the fixed clock; a cool pulse wakes the first gate it touches.
    for (let j = pulses.length - 1; j >= 0; j--) {
      const p = pulses[j];
      p.r += p.speed * TRACE_STEP;
      if (p.r >= p.maxR) pulses.splice(j, 1);
    }
    for (let k = 0; k < gates.length; k++) {
      if (gates[k].woken) continue;
      for (const p of pulses) {
        if (p.kind !== 'cool') continue;
        const d = Math.hypot(gates[k].c.x - p.x, gates[k].c.y - p.y, gates[k].c.z - p.z);
        if (p.r >= d) {
          gates[k].woken = true;
          if (events) events.push({ t: +((i + 1) * TRACE_STEP).toFixed(3), kind: 'wake', gate: k });
          break;
        }
      }
    }

    if (path && (i + 1) % SAMPLE_EVERY === 0) pushSample((i + 1) * TRACE_STEP);
  }
  if (path && finishTime !== null) {
    const lastSample = path[path.length - 1];
    if (!lastSample || lastSample.t < finishTime - 1e-6) pushSample(finishTime);
  }

  const hash = traceHash(trace);
  const completed = dawnStarted && finishTime !== null;
  const result = {
    ok: completed,
    reason: completed ? null : 'trace did not reach the great bell',
    time: finishTime,
    gates: gates.filter(g => g.done).length,
    gatesTotal: CFG.gates.length,
    bestStreak,
    hash,
    hashShort: hash.slice(0, 12),
    steps: n,
    rings: rings.length,
    finished: completed,
  };
  if (samples) {
    result.samples = path;
    result.events = events;
    result.gateTimes = gates.map(g => g.crossedAt);
    result.woken = gates.map(g => g.woken);
  }

  if (trace.claim && typeof trace.claim === 'object') {
    const c = trace.claim;
    if (c.hash !== hash) return { ...result, ok: false, reason: 'claim hash does not match trace hash' };
    if (!completed) return result;
    if (Math.abs((+c.time) - finishTime) > 0.003) return { ...result, ok: false, reason: 'claimed time does not match replay' };
    if (c.gates !== result.gates) return { ...result, ok: false, reason: 'claimed gates do not match replay' };
    if (c.bestStreak !== result.bestStreak) return { ...result, ok: false, reason: 'claimed streak does not match replay' };
  }
  return result;
}

export function verifyTrace(trace, opts = {}) {
  try {
    return simulateTrace(trace, opts);
  } catch (e) {
    return { ok: false, reason: 'could not replay trace: ' + (e && e.message ? e.message : 'parse error') };
  }
}

export function attachClaim(trace, result) {
  if (!trace || !result || !result.ok) return trace ? { ...trace } : null;
  return {
    ...trace,
    claim: {
      time: +result.time.toFixed(3),
      gates: result.gates,
      bestStreak: result.bestStreak,
      hash: result.hash,
    },
  };
}

// ---- run card sharing ----
export function formatTraceTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const cs = Math.floor((seconds * 100) % 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function runCardText({ time, gates, gatesTotal, bestStreak, hash, verifyUrl = '' }) {
  return [
    'BELLWAKE — CHAPTER ZERO: THE FLOODED BELFRY',
    'RUN CARD',
    `TIME ${formatTraceTime(time)}`,
    `GATES ${gates}/${gatesTotal}`,
    `BEST STREAK ×${bestStreak}`,
    `REPLAY HASH ${String(hash || '').slice(0, 12)}`,
    verifyUrl ? `VERIFY ${verifyUrl}` : '',
  ].filter(Boolean).join('\n');
}

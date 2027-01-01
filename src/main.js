import * as THREE from 'three';
import { CFG } from './config.js';
import { createSim, stepSim, gateCross } from './skiff.js';
import { buildTower, setGreatBellModel, updateTower, makeBellGeo, COOL } from './tower.js';
import { Pulses } from './pulses.js';
import { createWater } from './water.js';
import { AudioEngine } from './audio.js';
import { loadModel, TWEAKS } from './assets.js';

const $ = id => document.getElementById(id);
const canvas = $('stage');
const ui = {
  title: $('title'), launch: $('launch'), hud: $('hud'),
  pips: [...document.querySelectorAll('.pip')], hint: $('hint'), clock: $('clock'),
  toast: $('toast'), end: $('end'), endline: $('endline'), again: $('again'),
};

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(CFG.fog.color);
scene.fog = new THREE.FogExp2(CFG.fog.color, CFG.fog.density);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 220);

const hemi = new THREE.HemisphereLight(0x8fb2cc, 0x0a0e12, 0.5);
scene.add(hemi);
const moon = new THREE.DirectionalLight(0x9fc3e8, 0.42);
moon.position.set(6, 30, 9);
scene.add(moon);
const lantern = new THREE.PointLight(0xffc27a, 26, 20, 1.7);
scene.add(lantern);
const spot = new THREE.SpotLight(0xffd9a0, 55, 36, 0.52, 0.65, 1.3);
scene.add(spot); scene.add(spot.target);
const bellLight = new THREE.PointLight(0x8fe0f2, 0, 16, 1.6);
scene.add(bellLight);

const water = createWater();
scene.add(water.mesh);

const tower = buildTower();
scene.add(tower.group);

const pulses = new Pulses(scene);

const skiffG = new THREE.Group();
scene.add(skiffG);
const maudG = new THREE.Group();
scene.add(maudG);
const audio = new AudioEngine();

// ---- fallbacks, replaced when GLBs arrive ----
const skiffFallback = new THREE.Group();
{
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 0.85 });
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10), hullMat);
  hull.scale.set(0.5, 0.34, 1.25); hull.position.y = 0.14; skiffFallback.add(hull);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.24), hullMat);
  bench.position.set(0, 0.3, -0.1); skiffFallback.add(bench);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.6, 8), hullMat);
  post.position.set(0, 0.5, 0.95); skiffFallback.add(post);
}
skiffG.add(skiffFallback);

const maudFallback = new THREE.Mesh(makeBellGeo(CFG.bell.height, 0.62), new THREE.MeshStandardMaterial({
  color: 0x8a6a35, metalness: 0.55, roughness: 0.5, emissive: 0x66d0e8, emissiveIntensity: 0.06,
}));
maudFallback.position.y = 1.05 - CFG.bell.height * 0.525;
maudG.add(maudFallback);

function tweak(m, name) {
  const tw = TWEAKS[name];
  const inner = m.userData.inner;
  if (tw && inner) { inner.rotation.y += tw.yaw || 0; inner.rotation.x += tw.pitch || 0; inner.rotation.z += tw.roll || 0; }
}

loadModel('harbor-skiff', { maxDim: 2.9 }).then(m => {
  if (!m) return;
  tweak(m, 'harbor-skiff');
  skiffG.add(m);
  skiffFallback.visible = false;
});
loadModel('harbor-bell-hero', { height: CFG.bell.height }).then(m => {
  if (!m) return;
  tweak(m, 'harbor-bell-hero');
  m.position.y = 1.05 - CFG.bell.height;
  maudG.add(m);
  maudFallback.visible = false;
});
loadModel('harbor-bell-hero', { height: CFG.great.height }).then(m => {
  if (!m) return;
  tweak(m, 'harbor-bell-hero');
  m.position.y = -CFG.great.height * 0.5;
  setGreatBellModel(tower, m);
});

function litProp(pivot) {
  pivot.updateMatrixWorld(true);
  pivot.traverse(o => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.emissive = new THREE.Color(COOL);
    o.material.emissiveIntensity = 0;
    const p = new THREE.Vector3();
    o.getWorldPosition(p);
    tower.reg.push({ mesh: o, kind: 'timber', heard: 0, lastI: -1, p });
  });
}

const winchPivot = new THREE.Group();
winchPivot.position.set(2.6, 16.9, -(CFG.wallInner - 1.5));
scene.add(winchPivot);
loadModel('tower-winch', { maxDim: 2.3 }).then(m => {
  if (!m) return;
  tweak(m, 'tower-winch');
  m.position.y = -1.1;
  winchPivot.add(m);
  litProp(winchPivot);
});
const pulleyPivot = new THREE.Group();
pulleyPivot.position.set(3.5, 20.45, 0);
scene.add(pulleyPivot);
loadModel('tower-pulley', { maxDim: 1.5 }).then(m => {
  if (!m) return;
  tweak(m, 'tower-pulley');
  m.position.y = -0.75;
  pulleyPivot.add(m);
  litProp(pulleyPivot);
});

// ---- rope ----
const ROPE_N = 14;
const ropeGeo = new THREE.BufferGeometry();
ropeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ROPE_N * 3), 3));
const rope = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: 0xc8a86a, transparent: true, opacity: 0.8 }));
rope.frustumCulled = false;
scene.add(rope);

// ---- state ----
const STEP = 1 / 120;
const sim = createSim();
let phase = 'title';
let waterY = 0, tierIdx = 0, rising = false, riseFrom = 0, riseTo = 0, riseT = 0;
let activeGate = 0;
let elapsed = 0, clockT = 0, lastRing = -10, ringFlash = 0;
let streak = 0, bestStreak = 0, lastMissAt = -10;
let dawnStarted = false, dawnT = 0, dawnTimer = 0, endShown = false;
let finale = 0;
const FINAL_POS = new THREE.Vector3(5.2, 17.5, 6.6);
let titleT = 0, lastAutoPulse = -10;
let acc = 0;
const keys = new Set();
const camPos = new THREE.Vector3(0, 6.4, 9.6);
const camLook = new THREE.Vector3(0, 4.2, -2.0);
const _v = new THREE.Vector3();
const FOG_NIGHT = new THREE.Color(CFG.fog.color);
const FOG_DAWN = new THREE.Color(0xe6a05a);
const HEMI_SKY_N = new THREE.Color(0x8fb2cc), HEMI_SKY_D = new THREE.Color(0xffd9a8);
const HEMI_GND_N = new THREE.Color(0x0a0e12), HEMI_GND_D = new THREE.Color(0x4a2f1c);
const HINT = { text: '' };

// Capture modes (added 2027-01-01 turbo pass): ?auto=1 autopilot sails the run
// (for film capture), ?poster=1 / ?film=1 hide HUD chrome for clean frames.
const PARAMS = new URLSearchParams(location.search);
const AUTO = PARAMS.has('auto') || PARAMS.has('film');
const CLEAN = PARAMS.has('poster') || PARAMS.has('film');
if (CLEAN) document.body.classList.add('clean');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CAM_H = 3.35, CAM_SIDE = 1.5;
function pushOutOfPillars(v, r) {
  for (const p of CFG.pillars) {
    const dx = v.x - p.x, dz = v.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < r) {
      if (d < 1e-4) { v.x = p.x + r; }
      else { const k = (r - d) / d; v.x += dx * k; v.z += dz * k; }
    }
  }
}
const CAM_LIM = CFG.wallInner - 0.7;
function clampCam(v) { v.x = clamp(v.x, -CAM_LIM, CAM_LIM); v.z = clamp(v.z, -CAM_LIM, CAM_LIM); }
function clearSight(cam, tx, tz) {
  const need = 1.55;
  for (let it = 0; it < 3; it++) {
    let moved = false;
    for (const p of CFG.pillars) {
      const dx = tx - cam.x, dz = tz - cam.z;
      const L = Math.hypot(dx, dz) || 1e-6;
      const u = clamp(((p.x - cam.x) * dx + (p.z - cam.z) * dz) / (L * L), 0, 1);
      if (u < 0.02 || u > 0.96) continue;
      const ex = p.x - (cam.x + dx * u), ez = p.z - (cam.z + dz * u);
      const d = Math.hypot(ex, ez);
      if (d >= need) continue;
      const px = -dz / L, pz = dx / L;
      const s = ex * px + ez * pz;
      const dir = s >= 0 ? -1 : 1;
      const k = need - d + 0.04;
      cam.x += px * dir * k; cam.z += pz * dir * k;
      moved = true;
    }
    if (!moved) break;
  }
}
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

let toastTimer = 0;
function toast(text, sub = '') {
  ui.toast.innerHTML = text + (sub ? `<small>${sub}</small>` : '');
  ui.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 2800);
}

function updatePips() {
  const done = rising ? activeGate : tierIdx;
  ui.pips.forEach((p, i) => {
    p.classList.toggle('on', i < done);
    p.classList.toggle('active', phase === 'sail' && i === activeGate && activeGate < CFG.gates.length);
  });
}

function wakeGate(gt) {
  gt.woken = true;
  pulses.emit({ x: gt.center.x, y: gt.center.y, z: gt.center.z, speed: CFG.wake.speed, maxR: CFG.wake.maxR, strength: 0.6, kind: 'gold' });
  gt.swingV = 1.3;
  audio.wake();
}

function crossGate(k, lat = 0) {
  streak += Math.abs(lat) < 0.7 ? 2 : 1; // centre crossings count double
  bestStreak = Math.max(bestStreak, streak);
  const gt = tower.gates[k];
  gt.done = true;
  audio.toll(k);
  pulses.emit({ x: gt.center.x, y: gt.center.y, z: gt.center.z, speed: 20, maxR: 26, strength: 0.8, kind: 'gold' });
  gt.swingV = 2.6;
  rising = true; riseFrom = waterY; riseTo = CFG.tiers[k + 1]; riseT = 0;
  activeGate = k + 1;
  audio.rise();
  ringFlash = Math.max(ringFlash, 0.55);
  toast(gt.def.name.charAt(0) + gt.def.name.slice(1).toLowerCase() + ' answers.', 'THE WATER CLIMBS');
  updatePips();
}

function tryRing() {
  if (phase !== 'sail') return;
  if (elapsed - lastRing < CFG.pulse.cooldown) return;
  lastRing = elapsed;
  audio.ringMaud();
  ringFlash = 1;
  if (tierIdx === 3 && !rising && !dawnStarted) { greatAnswer(); return; }
  pulses.emit({ x: sim.bx, y: waterY + 0.65, z: sim.bz, speed: CFG.pulse.speed, maxR: CFG.pulse.maxR, strength: 1, kind: 'cool' });
}

function greatAnswer() {
  dawnStarted = true;
  phase = 'dawn';
  dawnTimer = 0;
  audio.great();
  audio.dawn();
  pulses.emit({ x: 0, y: CFG.great.y, z: 0, speed: 16, maxR: 44, strength: 1.05, kind: 'gold' });
  tower.greatBoost = 0.5;
  tower.greatSwayV = 0.34;
  ringFlash = 1.0;
  toast('The great bell answers.', 'CHAPTER ZERO COMPLETE');
  updatePips();
}

function launch() {
  if (phase !== 'title') return;
  phase = 'sail';
  clockT = 0; elapsed = 0; acc = 0;
  Object.assign(sim, createSim());
  waterY = 0; tierIdx = 0; rising = false; activeGate = 0;
  dawnStarted = false; dawnT = 0; dawnTimer = 0; endShown = false; finale = 0;
  streak = 0; bestStreak = 0; lastMissAt = -10;
  lastRing = -10;
  for (const gt of tower.gates) { gt.woken = false; gt.done = false; }
  pulses.clear();
  ui.title.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  ui.launch.blur();
  const fx = Math.sin(sim.h), fz = Math.cos(sim.h);
  const rx = Math.cos(sim.h), rz = -Math.sin(sim.h);
  camPos.set(sim.x - fx * 6.8 + rx * CAM_SIDE, waterY + CAM_H, sim.z - fz * 6.8 + rz * CAM_SIDE);
  pushOutOfPillars(camPos, 0.95);
  clampCam(camPos);
  camLook.set(sim.x + fx * 2.4, waterY + 1.35, sim.z + fz * 2.4);
  updatePips();
  audio.start().then(() => { audio.setTier(0); audio.splash(); }).catch(() => {});
}

function resetRun() {
  if (phase !== 'sail' && phase !== 'dawn') return;
  phase = 'title';
  ui.end.classList.add('hidden');
  keys.clear();
  launch();
}

const BEST_KEY = 'belfry.best';
try {
  const b = parseFloat(localStorage.getItem(BEST_KEY));
  if (b > 0) document.getElementById('bestline').textContent = `BEST CROSSING ${fmt(b)}`;
} catch {}

ui.launch.addEventListener('click', launch);
ui.again.addEventListener('click', () => location.reload());

window.addEventListener('keydown', e => {
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === 'Space' && !e.repeat) tryRing();
  if (e.code === 'Enter') {
    if (phase === 'title') launch();
    else if (phase === 'dawn' && endShown) location.reload();
  }
  if (e.code === 'KeyR' && !e.repeat) resetRun();
});
window.addEventListener('keyup', e => keys.delete(e.code));

// touch pads (coarse pointers): hold-to-steer/haul mirror the keyboard set
for (const btn of document.querySelectorAll('#touch button')) {
  const code = btn.dataset.k;
  if (code) {
    btn.addEventListener('pointerdown', e => { e.preventDefault(); keys.add(code); btn.setPointerCapture?.(e.pointerId); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, () => keys.delete(code));
  } else if (btn.dataset.ring) {
    btn.addEventListener('pointerdown', e => { e.preventDefault(); tryRing(); });
  }
}
window.addEventListener('blur', () => keys.clear());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (typeof paintRT !== 'undefined') {
    renderer.getDrawingBufferSize(_dbs);
    paintRT.setSize(_dbs.x, _dbs.y);
    paintMat.uniforms.uRes.value.set(_dbs.x, _dbs.y);
  }
});

function readInput() {
  const steer = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const haul = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyS') || keys.has('ArrowDown');
  return { steer, haul };
}

function autoInput() {
  // Autopilot for ?auto / ?film capture: aim the *bell* at the active gate centre,
  // haul through hard turns so Maud tucks in, ring on cooldown to wake gates.
  if (elapsed - lastRing > CFG.pulse.cooldown + 0.25) tryRing();
  const gt = CFG.gates[activeGate];
  if (!gt || rising || tierIdx === 3) return { steer: 0, haul: false };
  let tx, tz;
  if (gt.axis === 'z') { tx = 0; tz = gt.at + (sim.z > gt.at ? -3 : 3); }
  else { tx = gt.at + (sim.x > gt.at ? -3 : 3); tz = 0; }
  // aim from Maud's position so the bell, not the boat, takes the line
  let dx = tx - sim.bx, dz = tz - sim.bz;
  // pillar avoidance: repel the aim point from nearby pillars (both hull and bell)
  for (const p of CFG.pillars) {
    for (const [px, pz] of [[sim.x, sim.z], [sim.bx, sim.bz]]) {
      const ox = px - p.x, oz = pz - p.z, od = Math.hypot(ox, oz);
      if (od < 2.4 && od > 1e-4) { const w = (2.4 - od) * 6; dx += (ox / od) * w; dz += (oz / od) * w; }
    }
  }
  const want = Math.atan2(dx, dz);
  let diff = want - sim.h;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = clamp(diff * 2.2, -1, 1);
  const haul = Math.abs(diff) > 0.85 || Math.abs(sim.sway) > 0.55;
  return { steer, haul };
}

function hintFor() {
  if (phase === 'dawn') return '';
  if (rising) return 'The water climbs.';
  if (elapsed - lastMissAt < 2.5) return 'Maud missed the gate — ring, and line her up again.';
  if (tierIdx === 3) return 'Ring for the great bell — SPACE.';
  const gt = tower.gates[activeGate];
  const suf = streak > 1 ? ` · streak ×${streak}` : '';
  if (!gt.woken) return (activeGate === 0 ? 'Press SPACE — ring Maud, and her note finds the walls.' : 'Ring with SPACE — let her note find the next gate.') + suf;
  if (activeGate === 0 && elapsed < 14) return 'Tow Maud through the glowing gate — A / D steer · SHIFT hauls, release surges.' + suf;
  return 'Tow Maud through ' + gt.def.name.toLowerCase() + '.' + suf;
}

function setHint(text) {
  if (HINT.text === text) return;
  HINT.text = text;
  if (text) ui.hint.textContent = text;
  ui.hint.classList.toggle('show', !!text);
}

function updateRope(fx, fz) {
  const arr = ropeGeo.attributes.position.array;
  const sx = sim.x - fx * 0.95, sz = sim.z - fz * 0.95, sy = waterY + 0.36;
  const ex = sim.bx, ez = sim.bz, ey = waterY + 1.02;
  const sag = 0.34 - (sim.hauling ? 0.2 : 0);
  const cx = (sx + ex) / 2, cz = (sz + ez) / 2, cy = Math.min(sy, ey) - sag;
  for (let i = 0; i < ROPE_N; i++) {
    const t = i / (ROPE_N - 1), u = 1 - t;
    arr[i * 3] = u * u * sx + 2 * u * t * cx + t * t * ex;
    arr[i * 3 + 1] = u * u * sy + 2 * u * t * cy + t * t * ey;
    arr[i * 3 + 2] = u * u * sz + 2 * u * t * cz + t * t * ez;
  }
  ropeGeo.attributes.position.needsUpdate = true;
}

function tick(dt, t) {
  titleT += dt;
  const fx = Math.sin(sim.h), fz = Math.cos(sim.h);
  const rx = Math.cos(sim.h), rz = -Math.sin(sim.h);

  if (phase === 'title') {
    if (AUTO && titleT > 0.8) launch();
    // attract mode: the skiff sails itself behind the title card (reuses the
    // capture autopilot; gate crossings don't count until Launch resets the run)
    if (!AUTO) {
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard++ < 12) { acc -= STEP; stepSim(sim, autoInput(), STEP, {}); }
    }
    if (titleT - lastAutoPulse > 2.4) {
      lastAutoPulse = titleT;
      pulses.emit({ x: sim.bx, y: waterY + 0.8, z: sim.bz, speed: 23, maxR: 48, strength: 0.85, kind: 'cool' });
    }
    // title framing: follow the attract skiff offset to the side and below the
    // card (boat in the lower-third, not centre-frame behind the cartouche)
    _v.set(sim.x - fx * 6.5 - rx * 3.4, waterY + 5.4, sim.z - fz * 6.5 - rz * 3.4);
    pushOutOfPillars(_v, 0.95);
    clampCam(_v);
    camPos.lerp(_v, 1 - Math.exp(-dt * 1.4));
    _v.set(sim.x + fx * 3.5 + rx * 1.2, waterY + 3.4, sim.z + fz * 3.5 + rz * 1.2);
    camLook.lerp(_v, 1 - Math.exp(-dt * 1.4));
  } else {
    const input = phase === 'sail' ? (AUTO ? autoInput() : readInput()) : { steer: 0, haul: true };
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard++ < 12) {
      acc -= STEP;
      const ev = {};
      stepSim(sim, input, STEP, ev);
      if (ev.surge) { audio.surge(); ringFlash = Math.max(ringFlash, 0.35); }
      if (ev.knock) audio.knock();
      if (phase === 'sail' && !rising && activeGate < CFG.gates.length && tower.gates[activeGate].woken) {
        const g = CFG.gates[activeGate];
        const crossLat = (() => {
          if (g.axis === 'z') {
            const a = sim.pbz - g.at, b = sim.bz - g.at;
            if (a === b || a * b > 0) return null;
            const t = a / (a - b);
            return sim.pbx + (sim.bx - sim.pbx) * t;
          }
          const a = sim.pbx - g.at, b = sim.bx - g.at;
          if (a === b || a * b > 0) return null;
          const t = a / (a - b);
          return sim.pbz + (sim.bz - sim.pbz) * t;
        })();
        if (crossLat !== null) {
          if (Math.abs(crossLat) < CFG.gateAperture) crossGate(activeGate, crossLat);
          else { streak = 0; lastMissAt = elapsed; audio.knock(); }
        }
      }
    }
    if (phase === 'sail') { clockT += dt; elapsed += dt; }
    if (rising) {
      riseT += dt;
      const k = Math.min(1, riseT / CFG.riseDur);
      const e = k * k * (3 - 2 * k);
      waterY = riseFrom + (riseTo - riseFrom) * e;
      if (k >= 1) {
        rising = false;
        tierIdx = activeGate;
        waterY = riseTo;
        audio.setTier(tierIdx);
        updatePips();
      }
    }
    if (phase === 'dawn') {
      dawnTimer += dt;
      dawnT = Math.min(1, dawnT + dt / 5.5);
      if (dawnTimer > 4.2 && !endShown) {
        endShown = true;
        let best = clockT;
        try {
          const prev = parseFloat(localStorage.getItem(BEST_KEY));
          if (!prev || clockT < prev) localStorage.setItem(BEST_KEY, String(clockT));
          else best = prev;
        } catch {}
        ui.endline.textContent = `Maud rang three gates awake, and the tower answered in ${fmt(clockT)}. Best crossing ${fmt(best)} · longest streak ×${bestStreak}.`;
        ui.end.classList.remove('hidden');
        ui.hud.classList.add('hidden');
      }
    }
    // camera
    const wantFinale = (tierIdx >= 3 || (rising && activeGate === 3)) ? 1 : 0;
    finale += (wantFinale - finale) * (1 - Math.exp(-dt * (phase === 'dawn' ? 0.7 : 1.15)));
    if (phase === 'dawn') {
      const d = dawnT * (3 - 2 * dawnT);
      _v.set(FINAL_POS.x - d * 1.0, FINAL_POS.y + d * 0.8, FINAL_POS.z - d * 1.2);
      pushOutOfPillars(_v, 0.95);
      clampCam(_v);
      camPos.lerp(_v, 1 - Math.exp(-dt * 1.6));
      _v.set(0, CFG.great.y + 0.1, 0);
      camLook.lerp(_v, 1 - Math.exp(-dt * 2.2));
    } else {
      _v.set(sim.x - fx * 6.8 + rx * CAM_SIDE, Math.min(waterY + CAM_H, CFG.top - 0.9), sim.z - fz * 6.8 + rz * CAM_SIDE);
      pushOutOfPillars(_v, 0.95);
      clampCam(_v);
      camPos.lerp(_v, 1 - Math.exp(-dt * 3.0));
      _v.set(sim.x + fx * 2.4, waterY + 1.35, sim.z + fz * 2.4);
      camLook.lerp(_v, 1 - Math.exp(-dt * 5));
      if (finale > 0.002) {
        camPos.lerp(FINAL_POS, finale);
        _v.set(0, CFG.great.y + 0.1, 0);
        camLook.lerp(_v, finale);
      }
    }
    pushOutOfPillars(camPos, 0.9);
    clampCam(camPos);
    if (phase === 'sail') clearSight(camPos, sim.x, sim.z);
  }

  pulses.update(dt);

  // sound reaching a gate wakes it
  for (const gt of tower.gates) {
    if (gt.woken) continue;
    for (const p of pulses.live) {
      if (p.kind !== 'cool') continue;
      const d = Math.hypot(gt.center.x - p.x, gt.center.y - p.y, gt.center.z - p.z);
      if (p.r >= d) { wakeGate(gt); break; }
    }
  }

  updateTower(tower, pulses.live, dt);

  // water + lights
  water.mesh.position.y = waterY;
  const wu = water.uniforms;
  wu.uTime.value = t;
  wu.uLantern.value.set(sim.x + fx * 0.5, sim.z + fz * 0.5);
  wu.uLanternI.value = phase === 'title' ? 0.25 : 1 + 0.07 * Math.sin(t * 9.3);
  wu.uBoatPos.value.set(sim.x, sim.z);
  wu.uBoat.value = phase === 'title' ? 0 : 0.2 + 0.6 * Math.min(1, (sim.v + sim.surge) / CFG.boat.cruise);
  let coolI = 0, wakeSet = false;
  for (let i = pulses.live.length - 1; i >= 0; i--) {
    const p = pulses.live[i];
    if (p.kind === 'cool' && coolI < 4) {
      const k = 1 - p.r / p.maxR;
      wu.uPulses.value[coolI++].set(p.x, p.z, p.r, p.strength * k * k);
    } else if (p.kind === 'gold' && !wakeSet) {
      const k = 1 - p.r / p.maxR;
      wu.uWake.value.set(p.x, p.z, p.r, p.strength * k * (0.55 + 0.45 * k));
      wakeSet = true;
    }
  }
  for (let i = coolI; i < 4; i++) wu.uPulses.value[i].set(0, 0, 0, 0);
  if (!wakeSet) wu.uWake.value.set(0, 0, 0, 0);
  wu.uDawn.value = dawnT;

  scene.fog.color.copy(FOG_NIGHT).lerp(FOG_DAWN, dawnT);
  scene.background.copy(scene.fog.color);
  scene.fog.density = CFG.fog.density * (1 - dawnT * 0.55);
  wu.uFogColor.value.copy(scene.fog.color);
  wu.uFogDensity.value = scene.fog.density;
  hemi.color.copy(HEMI_SKY_N).lerp(HEMI_SKY_D, dawnT);
  hemi.groundColor.copy(HEMI_GND_N).lerp(HEMI_GND_D, dawnT);
  hemi.intensity = 0.66 + dawnT * 0.85;
  renderer.toneMappingExposure = 1.12 + dawnT * 0.16;

  lantern.position.set(sim.x + fx * 0.75, waterY + 0.85, sim.z + fz * 0.75);
  lantern.intensity = phase === 'title' ? 10 : 26 + dawnT * 10;
  spot.position.set(sim.x + fx * 0.3, waterY + 1.25, sim.z + fz * 0.3);
  spot.target.position.set(sim.x + fx * 9, waterY + 0.5, sim.z + fz * 9);
  spot.intensity = phase === 'title' ? 0 : 55;
  ringFlash = Math.max(0, ringFlash - dt * 2.3);
  bellLight.position.set(sim.bx, waterY + 1.25, sim.bz);
  bellLight.intensity = phase === 'title' ? 0 : ringFlash * 6;

  // skiff + Maud
  const bob = phase === 'title' ? 0 : Math.sin(t * 2.05) * 0.035;
  skiffG.position.set(sim.x, waterY + bob, sim.z);
  skiffG.rotation.set(Math.sin(t * 1.7) * 0.012, sim.h + Math.PI, -sim.sway * 0.14);
  maudG.position.set(sim.bx, waterY - bob * 0.7, sim.bz);
  maudG.rotation.set(Math.cos(t * 1.4) * 0.03, sim.h, Math.sin(t * 1.9) * 0.05 - sim.sway * 0.25);
  maudFallback.material.emissiveIntensity = 0.05 + ringFlash * 0.8;
  rope.visible = true;
  updateRope(fx, fz);

  if (phase === 'sail') {
    ui.clock.textContent = fmt(clockT);
    setHint(hintFor());
  } else {
    setHint('');
  }

  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

// ---- painterly post pass (2027-01-01 turbo): soft paint taps + ink edges +
// teal-shadow/warm-highlight grade + paper grain. ?flat=1 bypasses it.
const FLAT = PARAMS.has('flat');
const _dbs = new THREE.Vector2();
renderer.getDrawingBufferSize(_dbs);
const paintRT = new THREE.WebGLRenderTarget(_dbs.x, _dbs.y, { samples: 4 });
const paintMat = new THREE.ShaderMaterial({
  uniforms: {
    tDiffuse: { value: paintRT.texture },
    uRes: { value: new THREE.Vector2(_dbs.x, _dbs.y) },
    uTime: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime;
    varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
    void main(){
      vec2 px = 1.0 / uRes;
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec3 s = c * 0.2;
      s += texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb * 0.2;
      s += texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb * 0.2;
      s += texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb * 0.2;
      s += texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb * 0.2;
      vec3 col = mix(c, s, 0.6);
      float e = 0.0;
      e += abs(lum(texture2D(tDiffuse, vUv + vec2(px.x, px.y)).rgb) - lum(texture2D(tDiffuse, vUv - vec2(px.x, px.y)).rgb));
      e += abs(lum(texture2D(tDiffuse, vUv + vec2(-px.x, px.y)).rgb) - lum(texture2D(tDiffuse, vUv - vec2(-px.x, px.y)).rgb));
      e += abs(lum(texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb) - lum(texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb));
      e += abs(lum(texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb) - lum(texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb));
      float ink = smoothstep(0.18, 0.7, e) * 0.62;
      float l = lum(col);
      col = mix(col * vec3(0.82, 1.02, 1.12), col * vec3(1.10, 1.0, 0.86), smoothstep(0.05, 0.75, l));
      col = mix(vec3(lum(col)), col, 1.18); // saturation lift for the painted look
      col = mix(col, vec3(0.015, 0.03, 0.045), ink);
      float g = fract(sin(dot(vUv * uRes + fract(uTime) * 17.0, vec2(12.9898, 78.233))) * 43758.5453);
      col += (g - 0.5) * 0.045;
      gl_FragColor = vec4(col, 1.0);
    }`,
  depthTest: false, depthWrite: false,
});
const paintScene = new THREE.Scene();
const paintCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
paintScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), paintMat));

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tick(dt, now / 1000);
  if (FLAT) {
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  } else {
    paintMat.uniforms.uTime.value = now / 1000;
    renderer.setRenderTarget(paintRT);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(paintScene, paintCam);
  }
  if (!window.__belfry) window.__belfry = {
    state: () => ({ phase, tier: tierIdx, water: waterY, rising, gate: activeGate, dawn: dawnT, elapsed, streak, bestStreak }),
    sim, tower, pulses, audio,
  };
}
requestAnimationFrame(frame);

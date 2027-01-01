import * as THREE from 'three';
import { CFG } from './config.js';
import { createSim, stepSim, gateCross } from './skiff.js';
import { buildTower, setGreatBellModel, updateTower, makeBellGeo, COOL } from './tower.js';
import { Pulses } from './pulses.js';
import { createWater } from './water.js';
import { AudioEngine } from './audio.js';
import { loadModel, TWEAKS } from './assets.js';
import { createPost } from './post.js';
import { makeEnvironment, createSky, patchMaterial, updateSonar, contactShadow, SONAR } from './look.js';
import { createRecorder, quantizeInput, verifyTrace, attachClaim, encodeTraceParam, formatTraceTime, runCardText } from './trace.js';
import { downloadRunCard } from './runcard.js';

const $ = id => document.getElementById(id);
const canvas = $('stage');
const ui = {
  title: $('title'), launch: $('launch'), hud: $('hud'),
  pips: [...document.querySelectorAll('.pip')], hint: $('hint'), clock: $('clock'),
  toast: $('toast'), end: $('end'), endline: $('endline'), again: $('again'),
  quality: $('quality'), savepic: $('savepic'), stats: $('stats'),
  ringcue: $('ringcue'), ringBtn: document.querySelector('#touch [data-ring]'),
  runCard: $('runCard'), rcTime: $('rcTime'), rcGates: $('rcGates'), rcStreak: $('rcStreak'),
  rcHash: $('rcHash'), copyCard: $('copyCard'), saveCard: $('saveCard'), copyChallenge: $('copyChallenge'), openVerify: $('openVerify'),
};

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(CFG.fog.color);
scene.fog = new THREE.FogExp2(CFG.fog.color, CFG.fog.density);
scene.environment = makeEnvironment(renderer);
scene.environmentIntensity = 0.65;
const sky = createSky();
scene.add(sky.mesh);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 220);

const hemi = new THREE.HemisphereLight(0x91a8b8, 0x100c09, 0.55);
scene.add(hemi);
const moon = new THREE.DirectionalLight(0xbdd2e4, 1.1);
moon.position.set(6, 30, 9);
moon.castShadow = true;
moon.shadow.mapSize.set(1024, 1024);
moon.shadow.camera.left = -13; moon.shadow.camera.right = 13;
moon.shadow.camera.top = 15; moon.shadow.camera.bottom = -9;
moon.shadow.camera.near = 1; moon.shadow.camera.far = 70;
moon.shadow.bias = -0.0005;
moon.shadow.normalBias = 0.06;
moon.shadow.radius = 2;
moon.target.position.set(0, 9, 0);
scene.add(moon, moon.target);
const lantern = new THREE.PointLight(0xffcf9a, 28, 26, 1.45);
scene.add(lantern);
const spot = new THREE.SpotLight(0xffe0b8, 58, 42, 0.56, 0.65, 1.2);
scene.add(spot); scene.add(spot.target);
const dawnSun = new THREE.DirectionalLight(0xffb06a, 0);
dawnSun.position.set(-14, 19, -9);
dawnSun.target.position.set(0, CFG.great.y, 0);
scene.add(dawnSun, dawnSun.target);
const bellLight = new THREE.PointLight(0x8fe0f2, 0, 18, 1.5);
scene.add(bellLight);
const maudWarm = new THREE.PointLight(0xffc27a, 9, 10, 1.45);
scene.add(maudWarm);
const boatFill = new THREE.PointLight(0xffb472, 20, 30, 1.4);
scene.add(boatFill);
const chamberFill = new THREE.PointLight(0xffc89a, 14, 28, 1.35);
scene.add(chamberFill);
// cold top-chamber fill + warm dawn key on the great bell
const topLight = new THREE.PointLight(0x9fd2e0, 66, 25, 1.35);
topLight.position.set(0.6, 18.4, 4.0);
scene.add(topLight);
const greatWarm = new THREE.PointLight(0xffc88a, 0, 20, 1.35);
greatWarm.position.set(1.5, CFG.great.y - 0.4, 5.2);
scene.add(greatWarm);
// riso-only cool fill from the viewer's side: stone facing the camera has to hold
// mid-tone or it prints as solid key and the architecture disappears.
const inkFill = new THREE.DirectionalLight(0x86b4dc, 0);
inkFill.position.set(-4, 10, 16);
inkFill.target.position.set(0, 6, 0);
scene.add(inkFill, inkFill.target);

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

const maudFallbackMat = patchMaterial(new THREE.MeshStandardMaterial({
  color: 0x9a7438, metalness: 0.82, roughness: 0.36, envMapIntensity: 1.9,
  emissive: 0x66d0e8, emissiveIntensity: 0.04,
}), { sonar: true, glint: true });
const maudFallback = new THREE.Mesh(makeBellGeo(CFG.bell.height, 0.62), maudFallbackMat);
maudFallback.position.y = 1.05 - CFG.bell.height * 0.525;
maudFallback.castShadow = true;
maudG.add(maudFallback);

const contactBoat = contactShadow(2.9, 1.7);
const contactBell = contactShadow(1.5, 1.3);
scene.add(contactBoat, contactBell);

// Woken-gate target beacon: makes "the gate answered" a visible place to sail to.
const beacon = new THREE.Group();
const beaconMat = new THREE.MeshBasicMaterial({
  color: 0xaeefff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending,
  depthWrite: false, side: THREE.DoubleSide, fog: false,
});
const beaconBeamMat = new THREE.MeshBasicMaterial({
  color: 0x8fdcf0, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending,
  depthWrite: false, side: THREE.DoubleSide, fog: false,
});
const beaconOuter = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.026, 8, 48), beaconMat);
const beaconInner = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.016, 8, 36), beaconMat);
const beaconBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.28, 4.8, 14, 1, true), beaconBeamMat);
beaconBeam.position.y = -1.3;
beacon.add(beaconOuter, beaconInner, beaconBeam);
beacon.visible = false;
scene.add(beacon);

function tweak(m, name) {
  const tw = TWEAKS[name];
  const inner = m.userData.inner;
  if (tw && inner) { inner.rotation.y += tw.yaw || 0; inner.rotation.x += tw.pitch || 0; inner.rotation.z += tw.roll || 0; }
}

function dressModel(m, kind) {
  m.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) {
      if (!mat || !mat.isMeshStandardMaterial) continue;
      const metal = kind === 'bell';
      if (metal) {
        mat.metalness = Math.max(0.55, Math.min(0.86, mat.metalness || 0.55));
        mat.roughness *= 0.68;
        mat.envMapIntensity = 1.9;
      } else {
        mat.envMapIntensity = kind === 'prop' ? 1.3 : 0.8;
      }
      patchMaterial(mat, { sonar: kind !== 'wood', wet: kind === 'prop', glint: metal });
      mat.needsUpdate = true;
    }
  });
}

loadModel('harbor-skiff', { maxDim: 2.9 }).then(m => {
  if (!m) return;
  tweak(m, 'harbor-skiff');
  dressModel(m, 'wood');
  skiffG.add(m);
  skiffFallback.visible = false;
});
loadModel('harbor-bell-hero', { height: CFG.bell.height }).then(m => {
  if (!m) return;
  tweak(m, 'harbor-bell-hero');
  m.position.y = 1.05 - CFG.bell.height;
  dressModel(m, 'bell');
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
    o.castShadow = true; o.receiveShadow = true;
    o.material = o.material.clone();
    patchMaterial(o.material, { sonar: true, wet: true, glint: true });
  });
}

const winchPivot = new THREE.Group();
winchPivot.position.set(2.6, 16.9, -(CFG.wallInner - 1.5));
scene.add(winchPivot);
const pulleyPivot = new THREE.Group();
pulleyPivot.position.set(3.5, 20.45, 0);
scene.add(pulleyPivot);
// Top-chamber props are not visible from the title screen; fetch them after
// first paint so the skiff and Maud win the cold-start bandwidth race.
function loadLateProps() {
  loadModel('tower-winch', { maxDim: 2.3 }).then(m => {
    if (!m) return;
    tweak(m, 'tower-winch');
    m.position.y = -1.1;
    winchPivot.add(m);
    litProp(winchPivot);
  });
  loadModel('tower-pulley', { maxDim: 1.5 }).then(m => {
    if (!m) return;
    tweak(m, 'tower-pulley');
    m.position.y = -0.75;
    pulleyPivot.add(m);
    litProp(pulleyPivot);
  });
}
if ('requestIdleCallback' in window) requestIdleCallback(loadLateProps, { timeout: 2200 });
else setTimeout(loadLateProps, 1200);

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
const recorder = createRecorder();
let runSteps = 0;
let runTrace = null, runResult = null, runShareUrl = '';
let beaconPop = 0;
let phase = 'title';
// Title tableau: place Maud and the skiff just short of the inner gate so the
// landing screen shows the bell, the boat, the gate and the sonar ring together.
// launch() resets the sim to the real start line, so play is unaffected.
Object.assign(sim, { x: 0.8, z: -0.5, bx: -0.2, bz: 2.2, h: Math.PI, rope: 3.4, sway: 0 });
let waterY = 0, tierIdx = 0, rising = false, riseFrom = 0, riseTo = 0, riseT = 0;
let activeGate = 0;
let elapsed = 0, clockT = 0, lastRing = -10, ringFlash = 0;
let shake = 0;
let streak = 0, bestStreak = 0, lastMissAt = -10;
let dawnStarted = false, dawnT = 0, dawnTimer = 0, endShown = false;
let topArrivedAt = -100;
let finale = 0;
const FINAL_POS = new THREE.Vector3(5.8, 17.5, 5.8);
let titleT = 0, lastAutoPulse = -10;
let acc = 0;
const keys = new Set();
const camPos = new THREE.Vector3(0, 6.4, 9.6);
const camLook = new THREE.Vector3(0, 4.2, -2.0);
const _v = new THREE.Vector3();
const FOG_NIGHT = new THREE.Color(CFG.fog.color);
const FOG_DAWN = new THREE.Color(0xc98660);
const HEMI_SKY_N = new THREE.Color(0x91a8b8), HEMI_SKY_D = new THREE.Color(0xffcf9c);
const HEMI_GND_N = new THREE.Color(0x100c09), HEMI_GND_D = new THREE.Color(0x2a1a12);
const HINT = { text: '' };
const GATE_SUB = ['THE WATER CLIMBS', 'THE TOWER OPENS TO THE FLOOD', 'IT IS NOT FLOODING. IT IS LIFTING YOU.'];

// Capture modes (added 2027-01-01 turbo pass): ?auto=1 autopilot sails the run
// (for film capture), ?poster=1 / ?film=1 hide HUD chrome for clean frames.
const PARAMS = new URLSearchParams(location.search);
const COARSE = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
const AUTO = PARAMS.has('auto') || PARAMS.has('film');
const CLEAN = PARAMS.has('poster') || PARAMS.has('film');
if (CLEAN) document.body.classList.add('clean');
// Optional still/film camera override: ?cam=x,y,z&lookat=x,y,z.
// Used only by the poster/clip capture scripts; normal play keeps the chase camera.
const CAM_OVERRIDE = (PARAMS.get('cam') || '').split(',').map(Number);
const LOOK_OVERRIDE = (PARAMS.get('lookat') || '').split(',').map(Number);
const HAS_CAM = CAM_OVERRIDE.length === 3 && CAM_OVERRIDE.every(Number.isFinite);
const HAS_LOOK = LOOK_OVERRIDE.length === 3 && LOOK_OVERRIDE.every(Number.isFinite);
const captureCam = {
  pos: HAS_CAM ? CAM_OVERRIDE : null,
  look: HAS_LOOK ? LOOK_OVERRIDE : null,
};

// Riso is a print medium, not a dimmer film: the night's near-black shadows print
// as solid key ink and swallow the architecture. The riso rig relights the night
// so stone sits in mid-tones (petrol-blue plate) while warm stays local (ochre).
const RISO = (PARAMS.get('look') || '').toLowerCase() === 'riso';
const FOG_NIGHT_RISO = new THREE.Color(0x21415a);
const HEMI_SKY_N_RISO = new THREE.Color(0x86b4dc);
const HEMI_GND_N_RISO = new THREE.Color(0x1d3648);
if (RISO) {
  lantern.decay = 1.95; lantern.distance = 22;   // tighter, hotter warm pools
  chamberFill.color.set(0x7fb2da);                // cool chamber fill -> blue plate
  SONAR.riso.value = 1;
  water.uniforms.uCool.value.set(0xffa23c);       // sonar crest -> ochre on water
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CAM_H = 2.75, CAM_SIDE = 2.4;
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
// stay well inside the gallery ledges so the camera never clips through a slab
const CAM_LIM = Math.min(CFG.wallInner - CFG.ledgeW - 2.2, 7.0);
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
  if (gt.k === activeGate) beaconPop = 1;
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
  shake = Math.max(shake, 0.09);
  rising = true; riseFrom = waterY; riseTo = CFG.tiers[k + 1]; riseT = 0;
  activeGate = k + 1;
  audio.rise();
  ringFlash = Math.max(ringFlash, 0.55);
  toast(gt.def.name.charAt(0) + gt.def.name.slice(1).toLowerCase() + ' answers.', GATE_SUB[k] || GATE_SUB[0]);
  updatePips();
}

function tryRing() {
  if (phase !== 'sail') return;
  if (elapsed - lastRing < CFG.pulse.cooldown) return;
  lastRing = elapsed;
  recorder.ring(runSteps);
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
  tower.greatBoost = 0.32;
  tower.greatSwayV = 0.34;
  shake = 0.22;
  ringFlash = 1.0;
  toast('The great bell answers.', 'CHAPTER ZERO COMPLETE');
  updatePips();
  finishTrace();
}

function finishTrace() {
  runTrace = recorder.finish();
  runResult = runTrace ? verifyTrace(runTrace, { samples: true }) : null;
  if (runResult && !runResult.ok) console.warn('[trace] replay check:', runResult.reason);
}

function updateRunCard() {
  if (!ui.runCard) return;
  if (!runTrace || !runResult || !runResult.ok) {
    ui.runCard.classList.add('hidden');
    return;
  }
  ui.runCard.classList.remove('hidden');
  ui.rcTime.textContent = formatTraceTime(runResult.time);
  ui.rcGates.textContent = `${runResult.gates}/${runResult.gatesTotal}`;
  ui.rcStreak.textContent = '×' + runResult.bestStreak;
  ui.rcHash.textContent = runResult.hashShort;
  ui.rcHash.title = runResult.hash;
  if (ui.saveCard) { ui.saveCard.disabled = false; ui.saveCard.textContent = 'SAVE RUN CARD PNG'; }
  const claimed = attachClaim(runTrace, runResult);
  runShareUrl = new URL('./verify.html#run=' + encodeTraceParam(claimed), location.href).href;
  ui.openVerify.href = runShareUrl;
}

function launch() {
  if (phase !== 'title') return;
  phase = 'sail';
  clockT = 0; elapsed = 0; acc = 0;
  runSteps = 0; runTrace = null; runResult = null; runShareUrl = '';
  recorder.start();
  beaconPop = 0;
  ui.toast.classList.remove('show');
  if (ui.copyCard) ui.copyCard.textContent = 'COPY RUN CARD';
  if (ui.copyChallenge) ui.copyChallenge.textContent = 'BEAT THIS CROSSING';
  if (ui.saveCard) { ui.saveCard.disabled = false; ui.saveCard.textContent = 'SAVE RUN CARD PNG'; }
  Object.assign(sim, createSim());
  waterY = 0; tierIdx = 0; rising = false; activeGate = 0;
  dawnStarted = false; dawnT = 0; dawnTimer = 0; endShown = false; finale = 0;
  topArrivedAt = -100;
  shake = 0;
  streak = 0; bestStreak = 0; lastMissAt = -10;
  lastRing = -10;
  for (const gt of tower.gates) { gt.woken = false; gt.done = false; }
  pulses.clear();
  ui.title.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  document.body.classList.add('playing');
  ui.launch.blur();
  const fx = Math.sin(sim.h), fz = Math.cos(sim.h);
  const rx = Math.cos(sim.h), rz = -Math.sin(sim.h);
  camPos.set(sim.x - fx * 6.8 + rx * CAM_SIDE, waterY + CAM_H, sim.z - fz * 6.8 + rz * CAM_SIDE);
  pushOutOfPillars(camPos, 1.45);
  clampCam(camPos);
  camLook.set(sim.x + fx * 2.4, waterY + 1.15, sim.z + fz * 2.4);
  updatePips();
  // Let the first sailing frame paint before WebAudio builds its spaces/bells.
  setTimeout(() => { audio.start().then(() => { audio.setTier(0); audio.splash(); }).catch(() => {}); }, 0);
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
ui.again.addEventListener('click', resetRun);
if (ui.saveCard) {
  ui.saveCard.addEventListener('click', async () => {
    if (!runTrace || !runResult || !runResult.ok) return;
    ui.saveCard.disabled = true;
    ui.saveCard.textContent = 'SAVING…';
    try {
      await downloadRunCard(runResult, { verifyUrl: runShareUrl });
      ui.saveCard.textContent = 'SAVED PNG';
    } catch {
      ui.saveCard.textContent = 'COULD NOT SAVE';
    }
    ui.saveCard.disabled = false;
    setTimeout(() => { if (ui.saveCard) ui.saveCard.textContent = 'SAVE RUN CARD PNG'; }, 1800);
  });
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch {}
    ta.remove();
    return ok;
  }
}

if (ui.copyCard) {
  ui.copyCard.addEventListener('click', async () => {
    if (!runTrace || !runResult || !runResult.ok) return;
    const text = runCardText({ ...runResult, verifyUrl: runShareUrl });
    if (await copyText(text)) ui.copyCard.textContent = 'COPIED';
    setTimeout(() => { if (ui.copyCard) ui.copyCard.textContent = 'COPY RUN CARD'; }, 1600);
  });
}

if (ui.copyChallenge) {
  ui.copyChallenge.addEventListener('click', async () => {
    if (!runTrace || !runResult || !runResult.ok) return;
    const text = `Beat my ${formatTraceTime(runResult.time)} crossing in Bellwake — The Flooded Belfry ` +
      `(${runResult.gates}/${runResult.gatesTotal} gates, best streak ×${runResult.bestStreak}). ` +
      `Verified replay: ${runShareUrl}`;
    if (await copyText(text)) ui.copyChallenge.textContent = 'CHALLENGE COPIED';
    setTimeout(() => { if (ui.copyChallenge) ui.copyChallenge.textContent = 'BEAT THIS CROSSING'; }, 1800);
  });
}

window.addEventListener('keydown', e => {
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === 'Space' && !e.repeat) tryRing();
  if (e.code === 'Enter') {
    if (phase === 'title') launch();
    else if (phase === 'dawn' && endShown) resetRun();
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

window.addEventListener('resize', () => applyViewport());

function readInput() {
  const steer = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const haul = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyS') || keys.has('ArrowDown');
  return { steer, haul };
}

function autoInput() {
  // Autopilot for ?auto / ?film capture: aim the *bell* at the active gate centre,
  // haul through hard turns so Maud tucks in, ring on cooldown to wake gates.
  if (elapsed - lastRing > CFG.pulse.cooldown + 0.25 && !(tierIdx === 3 && clockT - topArrivedAt < 3.2)) tryRing();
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
  if (tierIdx === 3) return clockT - topArrivedAt < 3.0 ? '' : (COARSE ? 'Tap RING for the great bell.' : 'Ring for the great bell — SPACE.');
  const gt = tower.gates[activeGate];
  const suf = streak > 1 ? ` · streak ×${streak}` : '';
  if (!gt.woken) return (activeGate === 0 ? (COARSE ? 'Tap RING — let her note find the walls.' : 'Press SPACE — ring Maud, and her note finds the walls.') : (COARSE ? 'Tap RING — let her note find the next gate.' : 'Ring with SPACE — let her note find the next gate.')) + suf;
  if (activeGate === 0 && elapsed < 14) return (COARSE ? 'Tow Maud through the glowing gate — ◀ ▶ steer · hold HAUL to tuck her in.' : 'Tow Maud through the glowing gate — A / D steer · SHIFT hauls, release surges.') + suf;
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
    if (titleT - lastAutoPulse > 2.4) {
      lastAutoPulse = titleT;
      pulses.emit({ x: sim.bx, y: waterY + 0.8, z: sim.bz, speed: 23, maxR: 48, strength: 0.85, kind: 'cool' });
    }
    // title framing: Maud in the foreground, skiff and inner gate behind,
    // held right of the card with a slow drift.
    _v.set(-1.8 + Math.sin(titleT * 0.09) * 0.22, 2.2 + Math.sin(titleT * 0.13) * 0.08, 6.9);
    pushOutOfPillars(_v, 1.45);
    clampCam(_v);
    camPos.lerp(_v, 1 - Math.exp(-dt * 1.2));
    _v.set(1.0, 2.7, -1.8);
    camLook.lerp(_v, 1 - Math.exp(-dt * 1.2));
  } else {
    const rawInput = phase === 'sail' ? (AUTO ? autoInput() : readInput()) : { steer: 0, haul: true };
    const input = phase === 'sail' ? quantizeInput(rawInput) : rawInput;
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard++ < 12) {
      if (phase !== 'sail') { acc = 0; break; }
      acc -= STEP;
      const ev = {};
      stepSim(sim, input, STEP, ev);
      recorder.step(input.steer, input.haul);
      runSteps++;
      elapsed = clockT = runSteps * STEP;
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
        if (tierIdx === 3) { topArrivedAt = clockT; toast('A cold lantern. A slack rope. No keeper.', 'THE TOP CHAMBER'); }
      }
    }
    if (phase === 'dawn') {
      dawnTimer += dt;
      dawnT = Math.min(1, dawnT + dt / 3.6);
      if (dawnTimer > 4.2 && !endShown) {
        endShown = true;
        const res = runResult && runResult.ok ? runResult : null;
        const finalTime = res ? res.time : clockT;
        const finalStreak = res ? res.bestStreak : bestStreak;
        let best = finalTime;
        try {
          const prev = parseFloat(localStorage.getItem(BEST_KEY));
          if (!prev || finalTime < prev) localStorage.setItem(BEST_KEY, String(finalTime));
          else best = prev;
        } catch {}
        updateRunCard();
        ui.endline.textContent = `The flood lifted you to the bell, and the town above the waterline heard it. The keeper never came down — in ${formatTraceTime(finalTime)}, Maud found someone to ring for him. Best crossing ${formatTraceTime(best)} · longest streak ×${finalStreak}.`;
        ui.end.classList.remove('hidden');
        ui.hud.classList.add('hidden');
        document.body.classList.remove('playing');
      }
    }
    // camera
    const wantFinale = (tierIdx >= 3 || (rising && activeGate === 3)) ? 1 : 0;
    finale += (wantFinale - finale) * (1 - Math.exp(-dt * (phase === 'dawn' ? 0.7 : 1.15)));
    if (phase === 'dawn') {
      const d = dawnT * (3 - 2 * dawnT);
      _v.set(FINAL_POS.x + d * 0.65, FINAL_POS.y + d * 0.7, FINAL_POS.z + d * 0.65);
      pushOutOfPillars(_v, 0.95);
      clampCam(_v);
      camPos.lerp(_v, 1 - Math.exp(-dt * 1.6));
      _v.set(0, CFG.great.y + 0.1, 0);
      camLook.lerp(_v, 1 - Math.exp(-dt * 2.2));
    } else {
      _v.set(sim.x - fx * 6.8 + rx * CAM_SIDE, Math.min(waterY + CAM_H, CFG.top - 0.9), sim.z - fz * 6.8 + rz * CAM_SIDE);
      pushOutOfPillars(_v, 1.45);
      clampCam(_v);
      camPos.lerp(_v, 1 - Math.exp(-dt * 3.0));
      _v.set(sim.x + fx * 2.4, waterY + 1.15, sim.z + fz * 2.4);
      camLook.lerp(_v, 1 - Math.exp(-dt * 5));
      if (finale > 0.002) {
        camPos.lerp(FINAL_POS, finale);
        _v.set(0, CFG.great.y + 0.1, 0);
        camLook.lerp(_v, finale);
      }
    }
    pushOutOfPillars(camPos, 1.45);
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
  updateSonar(pulses.live, waterY, dawnT);

  // persistent ring around the woken active gate, popping when the pulse wakes it
  const activeGt = activeGate < tower.gates.length ? tower.gates[activeGate] : null;
  const showBeacon = phase === 'sail' && !rising && activeGt && activeGt.woken;
  if (showBeacon) {
    const c = activeGt.center;
    beacon.visible = true;
    beacon.position.set(c.x, c.y - 0.95, c.z);
    beacon.rotation.y = activeGt.def.axis === 'z' ? 0 : Math.PI / 2;
    beaconPop = Math.max(0, beaconPop - dt * 2.2);
    const pop = 1 + beaconPop * 0.55;
    beaconOuter.scale.setScalar(pop * (1 + 0.05 * Math.sin(t * 3.1)));
    beaconOuter.rotation.z = t * 0.4;
    beaconInner.scale.setScalar(pop * (1.1 - 0.06 * Math.sin(t * 4.2)));
    beaconMat.opacity = 0.26 + 0.08 * Math.sin(t * 2.7) + beaconPop * 0.25;
    beaconBeamMat.opacity = 0.055 + 0.015 * Math.sin(t * 2.2) + beaconPop * 0.08;
  } else {
    beacon.visible = false;
    beaconPop = 0;
  }

  // water + lights
  water.mesh.position.y = waterY;
  const wu = water.uniforms;
  wu.uTime.value = t;
  wu.uLantern.value.set(sim.x + fx * 0.5, sim.z + fz * 0.5);
  wu.uLanternI.value = (phase === 'title' ? 0.9 : 1 + 0.07 * Math.sin(t * 9.3)) * (RISO ? 0.46 : 1);
  wu.uBoatPos.value.set(sim.x, sim.z);
  wu.uBoatDir.value.set(fx, fz);
  wu.uBoat.value = phase === 'title' ? 0.28 : 0.24 + 0.7 * Math.min(1, (sim.v + sim.surge) / CFG.boat.cruise);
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

  scene.fog.color.copy(RISO ? FOG_NIGHT_RISO : FOG_NIGHT).lerp(FOG_DAWN, dawnT);
  scene.background.copy(scene.fog.color);
  sky.uniforms.uDawn.value = dawnT;
  sky.uniforms.uTime.value = t;
  scene.fog.density = CFG.fog.density * (1 - dawnT * 0.38);
  wu.uFogColor.value.copy(scene.fog.color);
  wu.uFogDensity.value = scene.fog.density;
  wu.uDawn.value = dawnT;
  wu.uDawnCol.value.set(0xd98a62).lerp(new THREE.Color(0xffc07a), dawnT);
  hemi.color.copy((RISO ? HEMI_SKY_N_RISO : HEMI_SKY_N).lerp(HEMI_SKY_D, dawnT));
  hemi.groundColor.copy((RISO ? HEMI_GND_N_RISO : HEMI_GND_N)).lerp(HEMI_GND_D, dawnT);
  inkFill.intensity = RISO ? 0.55 : 0;
  hemi.intensity = (RISO ? 1.6 : 0.78) + dawnT * 0.42;
  scene.environmentIntensity = (RISO ? 1.0 : 0.70) + dawnT * 0.30;
  renderer.toneMappingExposure = 1.26 + dawnT * 0.12;

  const audioLevel = audio.getLevel ? audio.getLevel() : 0;
  lantern.position.set(sim.x + fx * 0.75, waterY + 0.85, sim.z + fz * 0.75);
  lantern.intensity = (phase === 'title' ? 26 : 32 + dawnT * 6) + Math.sin(t * 9.3) * 1.1 + audioLevel * 8;
  spot.position.set(sim.x + fx * 0.3, waterY + 1.25, sim.z + fz * 0.3);
  spot.target.position.set(sim.x + fx * 9, waterY + 0.5, sim.z + fz * 9);
  spot.intensity = phase === 'title' ? 42 : (RISO ? 24 : 46);
  greatWarm.intensity = dawnT * 95;
  dawnSun.intensity = dawnT * 2.6;
  topLight.intensity = 105 + dawnT * 22;
  ringFlash = Math.max(0, ringFlash - dt * 2.3);
  bellLight.position.set(sim.bx, waterY + 1.25, sim.bz);
  bellLight.intensity = phase === 'title' ? 0 : ringFlash * 7.5;
  maudWarm.position.set(sim.bx, waterY + 1.5, sim.bz);
  maudWarm.intensity = 11 + ringFlash * 3;
  boatFill.position.set(sim.x, waterY + 3.1, sim.z);
  boatFill.intensity = (phase === 'title' ? 28 : 22) + dawnT * 12;
  chamberFill.position.set(0, waterY + 5.2, 2.5);
  chamberFill.intensity = (phase === 'title' ? 62 : (RISO ? 28 : 18)) + dawnT * 12;

  // skiff + Maud
  const bob = Math.sin(t * 2.05) * 0.035;
  skiffG.position.set(sim.x, waterY + bob, sim.z);
  skiffG.rotation.set(Math.sin(t * 1.7) * 0.012, sim.h + Math.PI, -sim.sway * 0.14);
  maudG.position.set(sim.bx, waterY - bob * 0.7, sim.bz);
  maudG.rotation.set(Math.cos(t * 1.4) * 0.03, sim.h, Math.sin(t * 1.9) * 0.05 - sim.sway * 0.25);
  maudFallback.material.emissiveIntensity = 0.04 + ringFlash * 0.65;
  contactBoat.position.set(sim.x, waterY + 0.02, sim.z);
  contactBoat.material.opacity = 0.5 - dawnT * 0.16;
  contactBell.position.set(sim.bx, waterY + 0.022, sim.bz);
  contactBell.material.opacity = 0.48 - dawnT * 0.14;
  rope.visible = true;
  updateRope(fx, fz);

  if (phase === 'sail') {
    ui.clock.textContent = fmt(clockT);
    setHint(hintFor());
  } else {
    setHint('');
  }
  const needRing = phase === 'sail' && !rising && (
    (activeGate < CFG.gates.length && !tower.gates[activeGate].woken) ||
    (tierIdx === 3 && !dawnStarted)
  );
  if (ui.ringcue) ui.ringcue.classList.toggle('show', needRing);
  if (ui.ringBtn) ui.ringBtn.classList.toggle('pulse', needRing);

  camera.position.copy(camPos);
  if (shake > 0.002) {
    camera.position.x += Math.sin(t * 73.0) * shake;
    camera.position.y += Math.sin(t * 59.0 + 1.3) * shake * 0.65;
    camera.position.z += Math.cos(t * 67.0) * shake;
    shake *= Math.exp(-dt * 9.0);
  }
  camera.lookAt(camLook);
  if (captureCam.pos) camera.position.set(captureCam.pos[0], captureCam.pos[1], captureCam.pos[2]);
  if (captureCam.look) camera.lookAt(captureCam.look[0], captureCam.look[1], captureCam.look[2]);
}

// ---- film post chain: bloom + ink edge + split-tone grade + grain. ?flat=1 bypasses it.
const FLAT = PARAMS.has('flat');
const _dbs = new THREE.Vector2();
renderer.getDrawingBufferSize(_dbs);
const post = createPost(renderer, scene, camera);
post.setSize(_dbs.x, _dbs.y);

// planar reflection target (mirrored scene rendered at the quality's scale)
const reflectionRT = new THREE.WebGLRenderTarget(Math.max(1, (_dbs.x * 0.5) | 0), Math.max(1, (_dbs.y * 0.5) | 0), {
  minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false,
});
water.uniforms.tReflect.value = reflectionRT.texture;
water.uniforms.uRes.value.set(_dbs.x, _dbs.y);

const QUALITIES = {
  high:   { dprCap: 2.0, pixels: 1.45e6, reflect: 0.50, post: true,  shadows: true,  label: 'HIGH' },
  medium: { dprCap: 1.5, pixels: 0.95e6, reflect: 0.35, post: true,  shadows: false, label: 'MEDIUM' },
  low:    { dprCap: 1.0, pixels: 0.62e6, reflect: 0,    post: false, shadows: false, label: 'LOW' },
};
const QUALITY_KEY = 'belfry.quality';
let quality = PARAMS.get('quality') || 'high';
try { if (!PARAMS.has('quality')) quality = localStorage.getItem(QUALITY_KEY) || quality; } catch {}
if (!QUALITIES[quality]) quality = 'high';
let wantStill = false;
let frameNo = 0;
let fpsShown = 0, fpsT = performance.now(), fpsFrames = 0;

function applyViewport() {
  const q = QUALITIES[quality];
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  let dpr = Math.min(window.devicePixelRatio || 1, q.dprCap);
  if (w * h * dpr * dpr > q.pixels) dpr = Math.sqrt(q.pixels / (w * h));
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h);
  renderer.getDrawingBufferSize(_dbs);
  post.setSize(_dbs.x, _dbs.y);
  if (q.reflect > 0) reflectionRT.setSize(Math.max(1, (_dbs.x * q.reflect) | 0), Math.max(1, (_dbs.y * q.reflect) | 0));
  water.uniforms.uRes.value.set(_dbs.x, _dbs.y);
  water.uniforms.uReflect.value = q.reflect > 0 && !RISO ? 1 : 0;
  renderer.shadowMap.enabled = q.shadows;
  moon.castShadow = q.shadows;
  if (q.shadows) renderer.shadowMap.needsUpdate = true;
  if (ui.quality) ui.quality.textContent = 'QUALITY · ' + q.label;
}

function setQuality(next) {
  quality = QUALITIES[next] ? next : 'high';
  try { localStorage.setItem(QUALITY_KEY, quality); } catch {}
  applyViewport();
  toast('Quality: ' + QUALITIES[quality].label, 'RENDER SETTINGS');
}

if (ui.quality) {
  ui.quality.addEventListener('click', () => {
    const order = ['high', 'medium', 'low'];
    setQuality(order[(order.indexOf(quality) + 1) % order.length]);
  });
}
if (ui.savepic) {
  ui.savepic.addEventListener('click', () => { wantStill = true; });
}
if (ui.stats) {
  if (PARAMS.has('stats')) ui.stats.classList.add('show');
}
applyViewport();

function renderReflection() {
  water.mesh.visible = false;
  scene.position.y = 2 * waterY;
  scene.scale.y = -1;
  renderer.setRenderTarget(reflectionRT);
  renderer.render(scene, camera);
  scene.scale.y = 1;
  scene.position.y = 0;
  water.mesh.visible = true;
}

function saveStill() {
  canvas.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a');
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`;
    a.href = URL.createObjectURL(blob);
    a.download = `belfry-${QUALITIES[quality].label.toLowerCase()}-${stamp}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  const q = QUALITIES[quality];
  tick(dt, t);
  renderer.getDrawingBufferSize(_dbs);
  water.uniforms.uRes.value.set(_dbs.x, _dbs.y);
  // riso prints the flood as plate, not mirror: the dithered grade hides the
  // mirrored scene, so skip the extra scene render there
  if (!FLAT && q.reflect > 0 && !RISO) renderReflection();
  if (q.shadows && frameNo % 4 === 0) renderer.shadowMap.needsUpdate = true;
  if (FLAT || !q.post) {
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  } else {
    post.render(scene, camera, t, dawnT);
  }
  if (wantStill) { wantStill = false; saveStill(); }

  fpsFrames++;
  if (now - fpsT > 500) {
    fpsShown = Math.round(fpsFrames * 1000 / (now - fpsT));
    fpsFrames = 0; fpsT = now;
    if (ui.stats && ui.stats.classList.contains('show')) {
      ui.stats.textContent = `${fpsShown} FPS · ${_dbs.x}×${_dbs.y} · ${q.label}${q.reflect > 0 && !RISO ? ' · REFLECT' : ''}${q.shadows ? ' · SHADOW' : ''}`;
    }
  }
  if (!window.__belfry) window.__belfry = {
    state: () => ({ phase, tier: tierIdx, water: waterY, rising, gate: activeGate, dawn: dawnT, elapsed, streak, bestStreak, quality, fps: fpsShown, steps: runSteps, traceOk: !!(runResult && runResult.ok) }),
    getTrace: () => (runTrace && runResult && runResult.ok ? attachClaim(runTrace, runResult) : null),
    getResult: () => runResult,
    verify: (t) => verifyTrace(t, { samples: true }),
    sim, tower, pulses, audio, camera, scene, beacon,
    setCamera: (pos, look) => { captureCam.pos = pos || null; captureCam.look = look || null; },
  };
  frameNo++;
}
requestAnimationFrame(frame);

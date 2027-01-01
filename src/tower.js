import * as THREE from 'three';
import { CFG } from './config.js';

export const COOL = 0x66d0e8;
export const GOLD = 0xffab3d;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeBellGeo(h, r, seg = 22) {
  const pts = [
    [r * 1.04, 0], [r * 1.0, h * 0.05], [r * 0.88, h * 0.2], [r * 0.7, h * 0.44],
    [r * 0.54, h * 0.7], [r * 0.42, h * 0.88], [r * 0.24, h * 0.97], [r * 0.07, h],
    [0.0, h * 1.05],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, seg);
  g.translate(0, -h * 0.525, 0);
  return g;
}

const TEX = {};
function texFor(kind) {
  if (TEX[kind]) return TEX[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const rnd = mulberry32(kind === 'timber' ? 91 : kind === 'pillar' ? 57 : 23);
  if (kind === 'timber') {
    g.fillStyle = '#d6cbbb'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 300; i++) {
      const y = rnd() * 256, x = rnd() * 256, len = 30 + rnd() * 130;
      const v = 110 + (rnd() * 90 | 0);
      g.strokeStyle = `rgba(${v},${v - 16},${v - 34},${0.06 + rnd() * 0.14})`;
      g.lineWidth = 0.6 + rnd() * 1.8;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (rnd() - 0.5) * 4); g.stroke();
    }
  } else {
    g.fillStyle = '#dedede'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const x = rnd() * 256, y = rnd() * 256, r = 1 + rnd() * 9;
      const v = 150 + (rnd() * 105 | 0);
      g.fillStyle = `rgba(${v},${v},${v},${0.05 + rnd() * 0.1})`;
      g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
    }
    if (kind === 'stone') {
      const edge = (x0, y0, x1, y1) => {
        const gr = g.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, 'rgba(0,0,0,0.55)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      };
      edge(0, 0, 0, 34); edge(0, 256, 0, 222); edge(0, 0, 34, 0); edge(256, 0, 222, 0);
      const hl = g.createLinearGradient(0, 0, 0, 10);
      hl.addColorStop(0, 'rgba(255,255,255,0.3)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = hl; g.fillRect(0, 0, 256, 10);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  TEX[kind] = t;
  return t;
}

function glowMat(hex, kind) {
  const m = new THREE.MeshStandardMaterial({
    color: hex, roughness: kind === 'timber' ? 0.95 : 0.86,
    metalness: kind === 'bronze' ? 0.55 : 0.04,
    emissive: COOL, emissiveIntensity: 0,
  });
  if (kind !== 'bronze') m.map = texFor(kind);
  return m;
}

export function buildTower() {
  const rng = mulberry32(20261231);
  const group = new THREE.Group();
  const reg = [];
  const unit = new THREE.BoxGeometry(1, 1, 1);

  const add = (mesh, kind, parent = group) => {
    parent.add(mesh);
    const b = { mesh, kind, heard: 0, lastI: -1, p: new THREE.Vector3() };
    reg.push(b);
    return b;
  };

  // ---- walls: 4 curtains of hewn blocks with slit windows ----
  const w = CFG.wallInner + CFG.wallT / 2;
  const ext = CFG.wallInner + CFG.wallT;
  const cols = 4, rows = 8;
  const bw = (2 * ext) / cols, bh = CFG.top / rows;
  const walls = [
    { id: 'N', fixed: -w, along: 'x', winCol: 1 },
    { id: 'S', fixed: w, along: 'x', winCol: 2 },
    { id: 'E', fixed: w, along: 'z', winCol: 1 },
    { id: 'W', fixed: -w, along: 'z', winCol: 2 },
  ];
  for (const wall of walls) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (c === wall.winCol && r >= 2 && r <= 4) continue;
        if (wall.id === 'E' && c === 3 && r >= 5) continue;
        if (wall.id === 'W' && c === 0 && r >= 5) continue;
        const len = bw - 0.06 + (rng() - 0.5) * 0.08;
        const hgt = bh - 0.06 + (rng() - 0.5) * 0.06;
        const along = -ext + bw * (c + 0.5) + (rng() - 0.5) * 0.05;
        const y = bh * (r + 0.5) + (rng() - 0.5) * 0.04;
        const m = new THREE.Mesh(unit, glowMat(
          new THREE.Color().setHSL(0.58, 0.1 + rng() * 0.08, 0.25 + rng() * 0.13).getHex(), 'stone'));
        if (wall.along === 'x') {
          m.scale.set(len, hgt, CFG.wallT);
          m.position.set(along, y, wall.fixed + (rng() - 0.5) * 0.06);
        } else {
          m.scale.set(CFG.wallT, hgt, len);
          m.position.set(wall.fixed + (rng() - 0.5) * 0.06, y, along);
        }
        add(m, 'stone');
      }
    }
  }

  // ---- gallery ledges at each tide mark ----
  for (let t = 1; t < CFG.tiers.length; t++) {
    const y = CFG.tiers[t] - 0.3;
    const L = CFG.ledgeW, len = 2 * CFG.wallInner;
    const n = 5;
    const seg = (len - (n - 1) * 0.07) / n;
    for (let i = 0; i < n; i++) {
      const off = -len / 2 + seg * (i + 0.5) + i * 0.07;
      for (const s of [-1, 1]) {
        const a = new THREE.Mesh(unit, glowMat(
          new THREE.Color().setHSL(0.58, 0.12, 0.21 + rng() * 0.09).getHex(), 'stone'));
        a.scale.set(seg, 0.6, L);
        a.position.set(off, y, s * (CFG.wallInner - L / 2));
        add(a, 'stone');
        const b = new THREE.Mesh(unit, glowMat(
          new THREE.Color().setHSL(0.58, 0.12, 0.21 + rng() * 0.09).getHex(), 'stone'));
        b.scale.set(L, 0.6, seg);
        b.position.set(s * (CFG.wallInner - L / 2), y, off);
        add(b, 'stone');
      }
    }
  }

  // ---- crown beams ----
  const beamY = CFG.top - 0.55;
  for (const rot of [0, 1]) {
    const m = new THREE.Mesh(unit, glowMat(0x4a3a2c, 'timber'));
    if (rot === 0) m.scale.set(2 * CFG.wallInner, 0.5, 0.52);
    else m.scale.set(0.52, 0.5, 2 * CFG.wallInner);
    m.position.set(0, beamY, 0);
    add(m, 'timber');
  }

  // ---- gates ----
  const gates = [];
  for (let k = 0; k < CFG.gates.length; k++) {
    const g = CFG.gates[k];
    const wl = CFG.tiers[k];
    const base = -0.6, topY = wl + 5.2 + 0.55;
    const ph = topY - base;
    const gm = glowMat(0x3c4f5e, 'pillar');
    const pillarGeo = new THREE.CylinderGeometry(CFG.gatePillarR, CFG.gatePillarR * 1.12, ph, 14);
    const gateBlocks = [];
    for (const s of [-1, 1]) {
      const pm = new THREE.Mesh(pillarGeo, gm.clone());
      if (g.axis === 'z') pm.position.set(s * g.lat, base + ph / 2, g.at);
      else pm.position.set(g.at, base + ph / 2, s * g.lat);
      gateBlocks.push(add(pm, 'stone'));
    }
    const beamY = wl + CFG.gateBeamUp;
    const bm = new THREE.Mesh(unit, glowMat(0x44352a, 'timber'));
    if (g.axis === 'z') { bm.scale.set(2 * g.lat + 1.5, 0.5, 0.62); bm.position.set(0, beamY, g.at); }
    else { bm.scale.set(0.62, 0.5, 2 * g.lat + 1.5); bm.position.set(g.at, beamY, 0); }
    gateBlocks.push(add(bm, 'timber'));

    const cx = g.axis === 'z' ? 0 : g.at, cz = g.axis === 'z' ? g.at : 0;
    const pivot = new THREE.Group();
    pivot.position.set(cx, beamY - 0.25, cz);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 6), glowMat(0x2c2418, 'timber'));
    rod.position.y = -0.17;
    pivot.add(rod); add(rod, 'timber', pivot);
    const bellMat = glowMat(0x8a6a35, 'bronze');
    const bellGeo = makeBellGeo(0.9, 0.5, 16);
    const bell = new THREE.Mesh(bellGeo, bellMat);
    bell.position.y = -0.34 - 0.45;
    pivot.add(bell); add(bell, 'bronze', pivot);
    group.add(pivot);
    gates.push({
      k, def: g, blocks: gateBlocks, pivot, bellMesh: bell,
      swingAxis: g.axis === 'z' ? 'z' : 'x',
      center: new THREE.Vector3(cx, beamY, cz),
      woken: false, done: false, swing: 0, swingV: 0,
    });
  }

  // ---- the great bell ----
  const greatGroup = new THREE.Group();
  greatGroup.position.set(0, CFG.great.y, 0);
  const hangRod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.4, 8), glowMat(0x2c2418, 'timber'));
  hangRod.position.y = CFG.great.height * 0.5 + 0.55;
  greatGroup.add(hangRod);
  const greatFallbackMat = glowMat(0x6e5a36, 'bronze');
  const greatFallback = new THREE.Mesh(makeBellGeo(CFG.great.height, 1.75, 28), greatFallbackMat);
  greatGroup.add(greatFallback);
  group.add(greatGroup);

  const tower = {
    group, reg, gates, greatGroup, greatFallback,
    greatBlocks: [], greatBoost: 0, greatSway: 0, greatSwayV: 0,
    add,
  };

  group.updateMatrixWorld(true);
  for (const b of reg) b.mesh.getWorldPosition(b.p);
  tower.greatBlocks = reg.filter(b => {
    let o = b.mesh;
    while (o) { if (o === greatGroup) return true; o = o.parent; }
    return false;
  });
  return tower;
}

// Swap the fallback lathe for a real GLB scene (already normalised to origin/height).
export function setGreatBellModel(tower, obj) {
  for (const c of [...tower.greatGroup.children]) {
    if (c === tower.greatFallback) continue;
    tower.greatGroup.remove(c);
  }
  if (tower.greatFallback) tower.greatGroup.remove(tower.greatFallback);
  tower.greatFallback = null;
  tower.greatBlocks = tower.greatBlocks.filter(b => b.mesh !== tower.greatFallback);
  const reg = tower.reg;
  if (obj) {
    obj.traverse(o => {
      if (o.isMesh) {
        o.material = o.material.clone();
        o.material.emissive = new THREE.Color(COOL);
        o.material.emissiveIntensity = 0;
        const b = { mesh: o, kind: 'bronze', great: true, heard: 0, lastI: -1, p: new THREE.Vector3() };
        reg.push(b);
        tower.greatBlocks.push(b);
      }
    });
    tower.greatGroup.add(obj);
  }
  tower.greatGroup.updateMatrixWorld(true);
  for (const b of tower.greatBlocks) b.mesh.getWorldPosition(b.p);
}

const _gold = new THREE.Color(GOLD);
const _cool = new THREE.Color(COOL);

// pulses: [{ x, y, z, r, strength, kind: 'cool' | 'gold' }]
export function updateTower(tower, pulses, dt) {
  const band = CFG.pulse.band;
  for (const b of tower.reg) {
    let cool = 0, gold = 0;
    for (let i = 0; i < pulses.length; i++) {
      const pu = pulses[i];
      if (pu.r <= 0 || pu.counted === b) continue;
      const dx = b.p.x - pu.x, dy = b.p.y - (pu.y ?? 0), dz = b.p.z - pu.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const k = (d - pu.r) / (pu.kind === 'gold' ? band * 1.25 : band);
      if (k > -4 && k < 4) {
        const wv = Math.exp(-k * k) * pu.strength;
        if (pu.kind === 'gold') gold += wv; else cool += wv;
        if (wv > 0.3 && b.heard < CFG.pulse.heard) b.heard = CFG.pulse.heard;
      }
    }
    // sonar memory: what Maud's note has found stays lit a while, then fades
    b.heard *= Math.exp(-dt * (CFG.pulse.heardDecay ?? 0.06));
    let I = b.heard + Math.min(0.5, cool * CFG.pulse.flash) + Math.min(0.35, gold * CFG.pulse.flash);
    if (b.great && tower.greatBoost > 0) I += tower.greatBoost;
    if (Math.abs(I - b.lastI) > 0.002) {
      b.mesh.material.emissiveIntensity = I;
      if (gold > cool || b.great) b.mesh.material.emissive.copy(_gold);
      else b.mesh.material.emissive.copy(_cool);
      b.lastI = I;
    }
  }
  // gate bell pendulums
  for (const gt of tower.gates) {
    if (gt.swing !== 0 || gt.swingV !== 0) {
      gt.swingV += (-14 * gt.swing - 2.2 * gt.swingV) * dt;
      gt.swing += gt.swingV * dt;
      if (Math.abs(gt.swing) < 0.0015 && Math.abs(gt.swingV) < 0.01) { gt.swing = 0; gt.swingV = 0; }
      gt.pivot.rotation[gt.swingAxis] = gt.swing;
    }
  }
  if (tower.greatSway !== 0 || tower.greatSwayV !== 0) {
    tower.greatSwayV += (-6 * tower.greatSway - 0.9 * tower.greatSwayV) * dt;
    tower.greatSway += tower.greatSwayV * dt;
    tower.greatGroup.rotation.z = tower.greatSway;
  }
  if (tower.greatBoost > 0) tower.greatBoost = Math.max(0, tower.greatBoost - dt * 0.45);
}

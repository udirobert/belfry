import * as THREE from 'three';
import { CFG } from './config.js';
import { patchMaterial } from './look.js';

export const COOL = 0x5eaec4;
export const GOLD = 0xdf9d55;

const STONE_SHADES = [0x45433e, 0x4f4c45, 0x3b3a36, 0x57534b, 0x494640];
const LEDGE_SHADES = [0x3d3b37, 0x47443e, 0x353431];
const MATS = new Map();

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
  } else if (kind === 'stone') {
    // coursed wet masonry: uneven blocks, dark mortar, salt streaks
    g.fillStyle = '#c7c4bc'; g.fillRect(0, 0, 256, 256);
    const rows = 6, bh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 40 + (rnd() - 0.5) * 10;
      for (let x = -64; x < 256; x += 72) {
        const bx = x + off + (rnd() - 0.5) * 5;
        const bw = 68 + (rnd() - 0.5) * 8;
        const v = 128 + (rnd() * 74 | 0);
        g.fillStyle = `rgb(${v},${v - 2},${v - 9})`;
        g.fillRect(bx + 1.5, r * bh + 1.5, bw - 3, bh - 3);
        g.fillStyle = 'rgba(12,17,20,0.72)';
        g.fillRect(bx, r * bh, bw, 2.2);
        g.fillRect(bx, r * bh, 2.2, bh);
        g.fillStyle = 'rgba(255,255,255,0.10)';
        g.fillRect(bx + 3, r * bh + 3, bw - 6, 2);
      }
    }
    for (let i = 0; i < 1800; i++) {
      const x = rnd() * 256, y = rnd() * 256, r = 0.5 + rnd() * 3.2;
      const v = 90 + (rnd() * 120 | 0);
      g.fillStyle = rnd() < 0.5 ? `rgba(${v},${v},${v},${0.04 + rnd() * 0.08})` : `rgba(8,14,18,${0.03 + rnd() * 0.07})`;
      g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
    }
    // damp vertical streaks near the top and bottom edges
    for (let i = 0; i < 44; i++) {
      const x = rnd() * 256, y0 = rnd() * 200, len = 30 + rnd() * 90;
      const gr = g.createLinearGradient(0, y0, 0, y0 + len);
      gr.addColorStop(0, 'rgba(8,20,22,0.24)');
      gr.addColorStop(1, 'rgba(8,20,22,0)');
      g.fillStyle = gr; g.fillRect(x, y0, 1 + rnd() * 3, len);
    }
    const edge = (x0, y0, x1, y1) => {
      const gr = g.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, 'rgba(0,0,0,0.5)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    };
    edge(0, 0, 0, 26); edge(0, 256, 0, 230); edge(0, 0, 26, 0); edge(256, 0, 230, 0);
  } else {
    g.fillStyle = '#dedede'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const x = rnd() * 256, y = rnd() * 256, r = 1 + rnd() * 9;
      const v = 150 + (rnd() * 105 | 0);
      g.fillStyle = `rgba(${v},${v},${v},${0.05 + rnd() * 0.1})`;
      g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  TEX[kind] = t;
  return t;
}

function glowMat(hex, kind) {
  const key = kind + ':' + hex;
  if (MATS.has(key)) return MATS.get(key);
  const bronze = kind === 'bronze';
  const m = new THREE.MeshStandardMaterial({
    color: hex,
    roughness: bronze ? 0.42 : kind === 'timber' ? 0.88 : kind === 'stone' ? 0.72 : 0.78,
    metalness: bronze ? 0.78 : kind === 'stone' || kind === 'pillar' ? 0.04 : 0.02,
    envMapIntensity: bronze ? 1.85 : 0.5,
  });
  if (!bronze) {
    m.map = texFor(kind === 'pillar' ? 'stone' : kind);
    m.bumpMap = m.map;
    m.bumpScale = kind === 'stone' ? 0.07 : kind === 'pillar' ? 0.06 : 0.03;
  }
  patchMaterial(m, { sonar: true, wet: kind === 'stone' || kind === 'pillar' || kind === 'timber', glint: bronze });
  MATS.set(key, m);
  return m;
}

function mistPlane(w, h) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0x8fb6cc) }, uOpacity: { value: 0.13 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec2 p = vUv * vec2(4.0, 2.2);
        float n = noise(p + vec2(uTime*0.035, -uTime*0.02));
        n = n * 0.65 + noise(p*2.0 - vec2(uTime*0.05, uTime*0.03)) * 0.35;
        float edge = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x))
                   * smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y));
        float a = smoothstep(0.38, 0.82, n) * edge * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

function shaftPlane(w, l) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0x86bad4) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5453); }
      void main(){
        float fadeY = pow(1.0 - vUv.y, 1.7);
        float fadeX = smoothstep(0.0, 0.28, vUv.x) * (1.0 - smoothstep(0.72, 1.0, vUv.x));
        float streaks = 0.72 + 0.28 * sin(vUv.x * 34.0 + uTime * 0.25) * (0.6 + 0.4 * hash(vec2(floor(vUv.x * 20.0), 3.0)));
        float a = fadeY * fadeX * streaks * 0.10;
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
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
        const m = new THREE.Mesh(unit, glowMat(STONE_SHADES[(rng() * STONE_SHADES.length) | 0], 'stone'));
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
        const a = new THREE.Mesh(unit, glowMat(LEDGE_SHADES[(rng() * LEDGE_SHADES.length) | 0], 'stone'));
        a.scale.set(seg, 0.6, L);
        a.position.set(off, y, s * (CFG.wallInner - L / 2));
        add(a, 'stone');
        const b = new THREE.Mesh(unit, glowMat(LEDGE_SHADES[(rng() * LEDGE_SHADES.length) | 0], 'stone'));
        b.scale.set(L, 0.6, seg);
        b.position.set(s * (CFG.wallInner - L / 2), y, off);
        add(b, 'stone');
      }
    }
  }

  // ---- roof slab (keeps the sky/background from showing as a flat ceiling) ----
  {
    const roofMat = glowMat(0x24221f, 'stone');
    const roof = new THREE.Mesh(unit, roofMat);
    roof.scale.set(2 * ext + 0.5, 0.9, 2 * ext + 0.5);
    roof.position.set(0, CFG.top + 0.45, 0);
    roof.castShadow = false;
    roof.userData.noShadow = true;
    add(roof, 'stone');
    const roofRib = new THREE.Mesh(unit, glowMat(0x2e2822, 'timber'));
    roofRib.scale.set(2 * CFG.wallInner, 0.55, 0.5);
    roofRib.position.set(0, CFG.top - 0.15, -CFG.wallInner + 1.0);
    add(roofRib, 'timber');
    const roofRib2 = new THREE.Mesh(unit, glowMat(0x2e2822, 'timber'));
    roofRib2.scale.set(2 * CFG.wallInner, 0.55, 0.5);
    roofRib2.position.set(0, CFG.top - 0.15, CFG.wallInner - 1.0);
    add(roofRib2, 'timber');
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

  // ---- window frames, bars and moon shafts ----
  const shafts = [];
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2b2d2c, metalness: 0.62, roughness: 0.48, envMapIntensity: 1.5 });
  patchMaterial(ironMat, { sonar: true, wet: true, glint: true });
  for (const wall of walls) {
    const along = -ext + bw * (wall.winCol + 0.5);
    const y0 = bh * 2, y1 = bh * 5, cy = (y0 + y1) / 2, hgt = y1 - y0;
    for (const d of [-0.34, 0, 0.34]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.055, hgt, 0.055), ironMat);
      if (wall.along === 'x') bar.position.set(along + d * bw, cy, wall.fixed * 0.985);
      else bar.position.set(wall.fixed * 0.985, cy, along + d * bw);
      group.add(bar);
    }
    for (const yy of [y0 + 0.08, cy, y1 - 0.08]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.82, 0.07, 0.07), ironMat);
      if (wall.along === 'x') bar.position.set(along, yy, wall.fixed * 0.985);
      else { bar.rotation.y = Math.PI / 2; bar.position.set(wall.fixed * 0.985, yy, along); }
      group.add(bar);
    }
    const shaft = shaftPlane(bw * 0.8, 11.5);
    const inset = CFG.wallInner - 1.4;
    if (wall.id === 'N') { shaft.position.set(along, cy - 3.6, -inset + 1.4); shaft.rotation.x = -0.72; }
    if (wall.id === 'S') { shaft.position.set(along, cy - 3.6, inset - 1.4); shaft.rotation.x = 0.72; shaft.rotation.y = Math.PI; }
    if (wall.id === 'E') { shaft.position.set(inset - 1.4, cy - 3.6, along); shaft.rotation.y = -Math.PI / 2; shaft.rotation.x = -0.72; }
    if (wall.id === 'W') { shaft.position.set(-inset + 1.4, cy - 3.6, along); shaft.rotation.y = Math.PI / 2; shaft.rotation.x = -0.72; }
    group.add(shaft);
    shafts.push(shaft);
  }

  // ---- winch bracket and pulley rig (so props hang from structure, not air) ----
  {
    const bracket = new THREE.Mesh(unit, glowMat(0x3a2e24, 'timber'));
    bracket.scale.set(2.4, 0.22, 3.4);
    bracket.position.set(2.6, 16.08, -9.0);
    add(bracket, 'timber');
    const brace = new THREE.Mesh(unit, glowMat(0x3a2e24, 'timber'));
    brace.scale.set(0.22, 1.5, 0.22);
    brace.position.set(2.6, 15.4, -7.45);
    group.add(brace);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 6), ironMat);
    chain.position.set(2.6, 17.3, -9.0);
    group.add(chain);
    const pulleyChain = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.05, 6), ironMat);
    pulleyChain.position.set(3.5, 20.86, 0);
    group.add(pulleyChain);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 5, 10, Math.PI * 1.4), ironMat);
    hook.position.set(3.5, 20.3, 0); hook.rotation.z = 0.5;
    group.add(hook);
    // hanging chains from the crown beam near the great bell
    for (const [x, z, len] of [[-3.2, 1.4, 1.25], [4.4, -3.1, 1.8], [-4.0, -4.2, 2.1]]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 5), ironMat);
      c.position.set(x, CFG.top - 0.55 - len / 2, z);
      group.add(c);
    }
  }

  // ---- low drifting mist sheets ----
  const mists = [];
  const mistSpecs = [
    { x: 0, y: 3.1, z: -3.4, ry: 0, w: 20, h: 6.4 },
    { x: 0, y: 8.6, z: 3.8, ry: 0, w: 20, h: 7.2 },
    { x: -3.6, y: 13.2, z: 0, ry: Math.PI / 2, w: 19, h: 7.0 },
    { x: 4.4, y: 17.6, z: 0, ry: Math.PI / 2, w: 17, h: 5.8 },
  ];
  for (const s of mistSpecs) {
    const m = mistPlane(s.w, s.h);
    m.position.set(s.x, s.y, s.z);
    m.rotation.y = s.ry;
    m.renderOrder = 3;
    group.add(m);
    mists.push(m);
  }

  // ---- dust motes in the light ----
  const dustCount = 260;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rng() - 0.5) * 2 * (CFG.wallInner - 0.8);
    dustPos[i * 3 + 1] = rng() * (CFG.top - 1.5);
    dustPos[i * 3 + 2] = (rng() - 0.5) * 2 * (CFG.wallInner - 0.8);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xb6d6e4, size: 0.05, transparent: true, opacity: 0.42,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  group.add(dust);

  // ---- gates ----
  const gates = [];
  for (let k = 0; k < CFG.gates.length; k++) {
    const g = CFG.gates[k];
    const wl = CFG.tiers[k];
    const base = -0.6, topY = wl + CFG.gateBeamUp + 0.55;
    const ph = topY - base;
    const gm = glowMat(0x3c4f5e, 'pillar');
    const pillarGeo = new THREE.CylinderGeometry(CFG.gatePillarR, CFG.gatePillarR * 1.12, ph, 14);
    const gateBlocks = [];
    for (const s of [-1, 1]) {
      const pm = new THREE.Mesh(pillarGeo, gm);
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

  // ---- the keeper's lantern: still hanging in the top chamber, cold ----
  {
    const iron = new THREE.MeshStandardMaterial({ color: 0x3b352c, metalness: 0.68, roughness: 0.44, envMapIntensity: 1.5 });
    patchMaterial(iron, { sonar: true, wet: true, glint: true });
    const glass = new THREE.MeshStandardMaterial({ color: 0x23211b, metalness: 0.1, roughness: 0.18, envMapIntensity: 1.4 });
    patchMaterial(glass, { sonar: true, wet: true });
    const lx = -3.2, lz = 1.4, lb = CFG.top - 0.55;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.86, 5), iron);
    chain.position.set(lx, lb - 0.43, lz);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 8), iron);
    cap.position.set(lx, lb - 0.94, lz);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.24, 8), glass);
    lens.position.set(lx, lb - 1.15, lz);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.08, 8), iron);
    foot.position.set(lx, lb - 1.31, lz);
    group.add(chain, cap, lens, foot);
    for (let s = 0; s < 4; s++) {
      const a = s * Math.PI / 2 + Math.PI / 4;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.03), iron);
      bar.position.set(lx + Math.cos(a) * 0.15, lb - 1.15, lz + Math.sin(a) * 0.15);
      group.add(bar);
    }
  }

  const tower = {
    group, reg, gates, greatGroup, greatFallback,
    greatBlocks: [], greatBoost: 0, greatSway: 0, greatSwayV: 0,
    mists, dust, shafts, mistT: 0,
    add,
  };

  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (!o.isMesh || o.userData.noShadow) return;
    if (o.material && (o.material.transparent || o.material.isShaderMaterial)) return;
    o.castShadow = true;
    o.receiveShadow = true;
  });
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
        o.castShadow = true; o.receiveShadow = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.isMeshStandardMaterial) {
            m.metalness = Math.max(0.55, Math.min(0.85, m.metalness || 0.55));
            m.roughness *= 0.72;
            m.envMapIntensity = 1.9;
            patchMaterial(m, { sonar: true, wet: false, glint: true });
            m.needsUpdate = true;
          }
        }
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
  tower.mistT += dt;
  for (const m of tower.mists) m.material.uniforms.uTime.value = tower.mistT;
  for (const s of tower.shafts) s.material.uniforms.uTime.value = tower.mistT;
  if (tower.dust) {
    tower.dust.rotation.y = tower.mistT * 0.012;
    tower.dust.position.y = Math.sin(tower.mistT * 0.18) * 0.12;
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

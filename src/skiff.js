import { CFG } from './config.js';

export function createSim() {
  const s = CFG.start;
  const bx = s.x - Math.sin(s.h) * CFG.rope.l0;
  const bz = s.z - Math.cos(s.h) * CFG.rope.l0;
  return {
    x: s.x, z: s.z, h: s.h, v: 0,
    rope: CFG.rope.l0, hauling: false, surge: 0,
    bx, bz, pbx: bx, pbz: bz,
    sway: 0, time: 0, bump: 0,
  };
}

function clampToPillar(px, pz, r, ox, oz) {
  const dx = px - ox, dz = pz - oz;
  const d = Math.hypot(dx, dz);
  if (d >= r || d < 1e-6) return null;
  return { x: ox + (dx / d) * r, z: oz + (dz / d) * r };
}

// input: { steer: -1..1, haul: boolean }. ev collects one-shot events.
export function stepSim(sim, input, dt, ev = {}) {
  const B = CFG.boat, R = CFG.rope;
  sim.time += dt;

  const steering = Math.max(-1, Math.min(1, input.steer || 0));
  const haul = !!input.haul;

  if (sim.hauling && !haul && sim.rope <= R.lmin + 0.55) {
    sim.surge = B.surge;
    ev.surge = true;
  }
  if (haul && sim.surge > 0) sim.surge = 0;
  sim.hauling = haul;

  const target = haul ? B.haul : B.cruise;
  if (sim.v < target) sim.v = Math.min(target, sim.v + B.accel * dt);
  else sim.v = Math.max(target, sim.v - B.accel * 1.4 * dt);
  if (sim.surge > 0) sim.surge = Math.max(0, sim.surge - (B.surge / B.surgeDecay) * dt);

  const spd = sim.v + sim.surge;
  sim.h += steering * B.turn * dt * (0.5 + 0.5 * Math.min(1, spd / B.cruise));
  sim.x += Math.sin(sim.h) * spd * dt;
  sim.z += Math.cos(sim.h) * spd * dt;

  if (haul) sim.rope = Math.max(R.lmin, sim.rope - R.haulRate * dt);
  else sim.rope = Math.min(R.lmax, sim.rope + R.feedRate * dt);

  // wall bump
  if (Math.abs(sim.x) > CFG.half) { sim.x = Math.sign(sim.x) * CFG.half; sim.v *= 0.97; sim.bump = 1; }
  if (Math.abs(sim.z) > CFG.half) { sim.z = Math.sign(sim.z) * CFG.half; sim.v *= 0.97; sim.bump = 1; }
  if (sim.bump > 0) sim.bump = Math.max(0, sim.bump - dt * 4);

  for (const p of CFG.pillars) {
    const hit = clampToPillar(sim.x, sim.z, CFG.gatePillarR + B.radius, p.x, p.z);
    if (hit) { sim.x = hit.x; sim.z = hit.z; sim.v *= 0.9; sim.bump = 1; }
  }

  // bell trails the rope with a little outward swing in turns
  const swayT = -steering * 0.7 * Math.min(1, spd / B.cruise);
  sim.sway += (swayT - sim.sway) * Math.min(1, dt * 3.2);
  sim.pbx = sim.bx; sim.pbz = sim.bz;
  const sh = Math.sin(sim.h), ch = Math.cos(sim.h);
  let bx = sim.x - sh * sim.rope + ch * sim.sway;
  let bz = sim.z - ch * sim.rope - sh * sim.sway;

  for (const p of CFG.pillars) {
    const hit = clampToPillar(bx, bz, CFG.gatePillarR + CFG.bell.radius, p.x, p.z);
    if (hit) { bx = hit.x; bz = hit.z; ev.knock = true; }
  }
  bx = Math.max(-CFG.half - 0.2, Math.min(CFG.half + 0.2, bx));
  bz = Math.max(-CFG.half - 0.2, Math.min(CFG.half + 0.2, bz));
  sim.bx = bx; sim.bz = bz;
}

export function gateCross(pbx, pbz, bx, bz, g) {
  if (g.axis === 'z') {
    const a = pbz - g.at, b = bz - g.at;
    if (a === b || a * b > 0) return null;
    const t = a / (a - b);
    const lx = pbx + (bx - pbx) * t;
    return Math.abs(lx) < CFG.gateAperture ? { lat: lx } : null;
  }
  const a = pbx - g.at, b = bx - g.at;
  if (a === b || a * b > 0) return null;
  const t = a / (a - b);
  const lz = pbz + (bz - pbz) * t;
  return Math.abs(lz) < CFG.gateAperture ? { lat: lz } : null;
}

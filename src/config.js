// World units are metres. North is -z; the skiff starts facing north.
export const CFG = {
  wallInner: 10.5,
  wallT: 1.7,
  top: 22.0,
  half: 9.0,            // free half-width for the hull (inside the gallery ledges)
  tiers: [0, 5.2, 10.4, 15.6],
  riseDur: 5.0,
  ledgeW: 1.4,

  boat: {
    cruise: 6.7,
    haul: 4.5,
    accel: 7.5,
    turn: 2.3,
    surge: 3.8,
    surgeDecay: 1.15,
    radius: 0.4,
  },
  rope: { l0: 3.4, lmin: 2.3, lmax: 4.4, haulRate: 1.5, feedRate: 2.6 },
  bell: { radius: 0.5, height: 1.5 },

  pulse: { speed: 26, maxR: 62, cooldown: 1.1, band: 2.4, heard: 0.045, heardDecay: 0.09, flash: 0.18 },
  wake: { speed: 24, maxR: 16, flash: 0.4 },

  start: { x: 0, z: 2.2, h: Math.PI },
  pillars: [],          // filled below

  gates: [
    { name: 'THE INNER GATE', axis: 'z', at: -4.0, lat: 3.1, tier: 0 },
    { name: 'THE WEST GATE', axis: 'x', at: -4.6, lat: 3.1, tier: 1 },
    { name: 'THE HIGH GATE', axis: 'z', at: 4.4, lat: 3.1, tier: 2 },
  ],
  gateAperture: 2.35,
  gatePillarR: 0.55,
  gateBeamUp: 6.4,      // beam centre above the tier's water level (clears chase camera)
  gateBellDrop: 0.95,   // gate bell hangs this far below the beam centre
  great: { y: 19.15, height: 4.3, f: 98 },

  fog: { color: 0x0a1721, density: 0.022 },
};

for (const g of CFG.gates) {
  for (const s of [-1, 1]) {
    if (g.axis === 'z') CFG.pillars.push({ x: s * g.lat, z: g.at });
    else CFG.pillars.push({ x: g.at, z: s * g.lat });
  }
}

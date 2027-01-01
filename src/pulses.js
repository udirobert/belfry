import * as THREE from 'three';
import { COOL, GOLD } from './tower.js';

export class Pulses {
  constructor(scene) {
    this.scene = scene;
    this.live = [];
    this.shellGeo = new THREE.SphereGeometry(1, 28, 18);
  }
  emit({ x, y = 0, z, speed = 26, maxR = 60, strength = 1, kind = 'cool', y0 = null }) {
    const colour = kind === 'gold' ? GOLD : COOL;
    const mat = new THREE.MeshBasicMaterial({
      color: colour, transparent: true, opacity: 0.1, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.BackSide, fog: false,
    });
    const mesh = new THREE.Mesh(this.shellGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(0.001);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    const p = { x, y, z, r: 0.01, speed, maxR, strength, kind, mesh, age: 0 };
    this.live.push(p);
    return p;
  }
  clear() {
    for (const p of this.live) { this.scene.remove(p.mesh); p.mesh.material.dispose(); }
    this.live.length = 0;
  }
  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.r += p.speed * dt;
      p.age += dt;
      if (p.r >= p.maxR) { this.scene.remove(p.mesh); p.mesh.material.dispose(); this.live.splice(i, 1); continue; }
      const k = p.r / p.maxR;
      p.mesh.scale.setScalar(p.r);
      p.mesh.material.opacity = (p.kind === 'gold' ? 0.08 : 0.07) * p.strength * (1 - k) * (1 - k);
    }
  }
}

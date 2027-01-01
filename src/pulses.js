import * as THREE from 'three';
import { COOL, GOLD } from './tower.js';

// Rim-lit expanding shells. The water shader draws the matching surface ring;
// the tower's stone traces the pulse where it passes through the walls.
export class Pulses {
  constructor(scene) {
    this.scene = scene;
    this.live = [];
    this.shellGeo = new THREE.SphereGeometry(1, 32, 20);
    this.time = 0;
  }
  emit({ x, y = 0, z, speed = 26, maxR = 60, strength = 1, kind = 'cool' }) {
    const colour = kind === 'gold' ? GOLD : COOL;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide, fog: false,
      uniforms: {
        uColor: { value: new THREE.Color(colour) },
        uOpacity: { value: 0.12 },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorld; varying vec3 vN;
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uOpacity; uniform float uTime;
        varying vec3 vWorld; varying vec3 vN;
        void main(){
          vec3 V = normalize(cameraPosition - vWorld);
          float rim = pow(1.0 - abs(dot(normalize(vN), V)), 4.2);
          float veil = 0.0 + 1.0 * rim;
          float streak = 0.78 + 0.22 * sin(vWorld.y * 2.6 + vWorld.x * 0.9 + uTime * 1.7);
          gl_FragColor = vec4(uColor * (0.75 + rim * 0.65), veil * streak * uOpacity);
        }`,
    });
    const mesh = new THREE.Mesh(this.shellGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(0.001);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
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
    this.time += dt;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.r += p.speed * dt;
      p.age += dt;
      if (p.r >= p.maxR) { this.scene.remove(p.mesh); p.mesh.material.dispose(); this.live.splice(i, 1); continue; }
      const k = p.r / p.maxR;
      p.mesh.scale.setScalar(p.r);
      p.mesh.material.uniforms.uTime.value = this.time;
      p.mesh.material.uniforms.uOpacity.value = (p.kind === 'gold' ? 0.05 : 0.036) * p.strength * (1 - k) * (1 - k);
    }
  }
}

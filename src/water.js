import * as THREE from 'three';
import { CFG } from './config.js';

const vert = /* glsl */`
varying vec3 vW;
varying float vDist;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const frag = /* glsl */`
precision highp float;
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec2 uLantern;
uniform float uLanternI;
uniform float uBoat;
uniform vec2 uBoatPos;
uniform vec4 uPulses[4];
uniform vec4 uWake;
uniform vec3 uCool;
uniform vec3 uGold;
uniform float uDawn;
uniform vec3 uDawnCol;
varying vec3 vW;
varying float vDist;

float wave(vec2 p, float t) {
  return sin(p.x * 0.55 + p.y * 0.3 + t * 0.8) * 0.5
       + sin(p.x * -0.42 + p.y * 0.9 - t * 0.62) * 0.32
       + sin((p.x + p.y) * 1.35 + t * 1.15) * 0.18;
}

void main() {
  vec2 p = vW.xz;
  float w = wave(p, uTime);
  float fine = wave(p * 3.1 + 11.0, uTime * 1.7);
  vec3 col = mix(uDeep, uShallow, 0.30 + 0.22 * w + 0.06 * fine);

  // lantern pool around the skiff
  float dl = distance(p, uLantern);
  float pool = exp(-dl * dl / 16.0) * uLanternI;
  col += vec3(1.0, 0.66, 0.34) * pool * (0.42 + 0.20 * w + 0.10 * fine);
  // wake streaks behind the hull
  float db = distance(p, uBoatPos);
  col += vec3(0.55, 0.68, 0.75) * uBoat * exp(-db * db / 1.5) * (0.35 + 0.3 * fine);

  // sonar rings
  for (int i = 0; i < 4; i++) {
    vec4 pu = uPulses[i];
    if (pu.w > 0.001 && pu.z > 0.0) {
      float d = distance(p, pu.xy);
      float band = exp(-pow((d - pu.z) / 1.9, 2.0));
      float trail = step(d, pu.z) * exp(-(pu.z - d) * 0.28);
      col += uCool * pu.w * (band * 0.5 + trail * 0.12);
    }
  }
  if (uWake.w > 0.001 && uWake.z > 0.0) {
    float d = distance(p, uWake.xy);
    float band = exp(-pow((d - uWake.z) / 2.2, 2.0));
    float trail = step(d, uWake.z) * exp(-(uWake.z - d) * 0.2);
    col += uGold * uWake.w * (band * 0.5 + trail * 0.14);
  }

  // dawn wash
  col = mix(col, uDawnCol * (0.55 + 0.25 * w), uDawn * 0.85);

  float f = 1.0 - exp(-uFogDensity * uFogDensity * vDist * vDist);
  col = mix(col, mix(uFogColor, uDawnCol, uDawn), f);
  gl_FragColor = vec4(col, 1.0);
}`;

export function createWater() {
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(0x02070c) },
    uShallow: { value: new THREE.Color(0x0d2733) },
    uFogColor: { value: new THREE.Color(CFG.fog.color) },
    uFogDensity: { value: CFG.fog.density },
    uLantern: { value: new THREE.Vector2(0, 0) },
    uLanternI: { value: 1 },
    uBoat: { value: 0.2 },
    uBoatPos: { value: new THREE.Vector2(0, 0) },
    uPulses: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
    uWake: { value: new THREE.Vector4() },
    uCool: { value: new THREE.Color(0x4ec6e0) },
    uGold: { value: new THREE.Color(0xffa23c) },
    uDawn: { value: 0 },
    uDawnCol: { value: new THREE.Color(0xe9a35c) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag });
  const geo = new THREE.PlaneGeometry(170, 170, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

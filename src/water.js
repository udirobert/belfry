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
uniform vec2 uBoatDir;
uniform vec2 uRes;
uniform sampler2D tReflect;
uniform float uReflect;
uniform vec4 uPulses[4];
uniform vec4 uWake;
uniform vec3 uCool;
uniform vec3 uGold;
uniform float uDawn;
uniform vec3 uDawnCol;
varying vec3 vW;
varying float vDist;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float wave(vec2 p, float t) {
  return sin(p.x * 0.55 + p.y * 0.3 + t * 0.8) * 0.5
       + sin(p.x * -0.42 + p.y * 0.9 - t * 0.62) * 0.32
       + sin((p.x + p.y) * 1.35 + t * 1.15) * 0.18;
}
vec2 waveGrad(vec2 p, float t) {
  float e = 0.12;
  float hx = wave(p + vec2(e, 0.0), t) - wave(p - vec2(e, 0.0), t);
  float hz = wave(p + vec2(0.0, e), t) - wave(p - vec2(0.0, e), t);
  return vec2(hx, hz) / (2.0 * e);
}
float caustic(vec2 p, float t) {
  vec2 q = p * 1.15 + vec2(sin(p.y * 0.7 + t * 0.5), cos(p.x * 0.6 - t * 0.4)) * 0.5;
  float a = sin(q.x * 2.2 + sin(q.y * 1.7 + t * 0.8) * 1.6);
  float b = sin(q.y * 2.6 + sin(q.x * 1.3 - t * 0.6) * 1.4);
  return pow(max(0.0, 1.0 - abs(a + b) * 0.55), 5.0);
}

void main() {
  vec2 p = vW.xz;
  float w = wave(p, uTime);
  float fine = wave(p * 3.1 + 11.0, uTime * 1.7);
  vec2 g = waveGrad(p, uTime) + waveGrad(p * 3.1 + 11.0, uTime * 1.7) * 0.22;
  float rip = noise(p * 2.4 + vec2(uTime * 0.35, -uTime * 0.22));
  g += (vec2(noise(p * 3.7 + 4.0 + uTime * 0.2), noise(p * 3.7 - 9.0 - uTime * 0.18)) - 0.5) * 0.14;
  vec3 N = normalize(vec3(-g.x * 0.75, 1.0, -g.y * 0.75));

  vec3 viewDir = normalize(cameraPosition - vW);
  float NdotV = max(dot(N, viewDir), 0.0);
  float fres = pow(1.0 - NdotV, 3.2);

  // deep body + shallow lifted colour
  vec3 col = mix(uDeep, uShallow, 0.34 + 0.20 * w + 0.07 * fine);

  // planar reflection (rendered from mirrored scene) with ripple distortion
  vec2 suv = gl_FragCoord.xy / uRes;
  vec2 ruv = suv + N.xz * vec2(0.028, 0.045) * (1.0 + fres);
  vec3 refl = texture2D(tReflect, clamp(ruv, 0.001, 0.999)).rgb;
  float fresMix = clamp(0.10 + fres * 0.88, 0.0, 0.92) * uReflect;
  col = mix(col, refl * vec3(0.82, 0.94, 1.05), fresMix);

  // lantern pool + warm specular glints on the chop
  float dl = distance(p, uLantern);
  float pool = exp(-dl * dl / 18.0) * uLanternI;
  col += vec3(1.0, 0.66, 0.34) * pool * (0.34 + 0.22 * w + 0.10 * fine);
  vec2 ld = normalize(uLantern - p + vec2(1e-4));
  vec3 L = normalize(vec3(ld.x, 1.4, ld.y));
  vec3 H = normalize(L + viewDir);
  float spec = pow(max(dot(N, H), 0.0), 90.0);
  col += vec3(1.0, 0.72, 0.40) * spec * 0.55 * uLanternI * smoothstep(30.0, 2.0, dl);

  // moonlight sheen
  vec3 M = normalize(vec3(0.22, 1.0, -0.4));
  float mspec = pow(max(dot(N, normalize(M + viewDir)), 0.0), 140.0);
  col += vec3(0.62, 0.82, 1.0) * mspec * 0.35;

  // boat bow/wake: churned foam lanes trailing behind the hull
  vec2 rel = p - uBoatPos;
  float along = dot(rel, uBoatDir);
  vec2 perp = vec2(-uBoatDir.y, uBoatDir.x);
  float across = dot(rel, perp);
  float behind = -along;
  if (behind > 0.0) {
    float spread = 0.35 + behind * 0.34;
    float lane = exp(-pow((abs(across) - behind * 0.20) / (0.34 + behind * 0.07), 2.0));
    float churn = exp(-pow(across / (0.55 + behind * 0.16), 2.0));
    float fade = exp(-behind * 0.17);
    float foam = (lane * 0.55 + churn * 0.75) * fade * uBoat;
    foam *= 0.55 + 0.45 * noise(p * 4.0 + uTime * 1.3);
    col = mix(col, mix(vec3(0.45, 0.62, 0.68), uDawnCol, uDawn * 0.5) * 1.1, clamp(foam * 0.8, 0.0, 0.75));
  }
  // bow splash ring
  float bowD = distance(p, uBoatPos + uBoatDir * 0.8);
  col += vec3(0.55, 0.72, 0.80) * uBoat * exp(-bowD * bowD / 0.9) * (0.30 + 0.30 * fine);

  // sonar rings: crisp crest + restrained foam lip + short trailing wake
  for (int i = 0; i < 4; i++) {
    vec4 pu = uPulses[i];
    if (pu.w > 0.001 && pu.z > 0.0) {
      float d = distance(p, pu.xy);
      float ring = exp(-pow((d - pu.z) / 0.85, 2.0));
      float tail = step(d, pu.z) * exp(-(pu.z - d) * 0.55) * smoothstep(0.0, 6.0, pu.z - d);
      float foam = ring * (0.55 + 0.45 * noise(p * 3.5 + uTime * 1.2));
      col += uCool * pu.w * (ring * 0.24 + tail * 0.045);
      col = mix(col, vec3(0.72, 0.90, 0.95), clamp(foam * pu.w * 0.24, 0.0, 0.28));
      col += vec3(0.18, 0.34, 0.42) * pu.w * ring * 0.05;
    }
  }
  if (uWake.w > 0.001 && uWake.z > 0.0) {
    float d = distance(p, uWake.xy);
    float ring = exp(-pow((d - uWake.z) / 1.05, 2.0));
    float tail = step(d, uWake.z) * exp(-(uWake.z - d) * 0.45) * smoothstep(0.0, 7.0, uWake.z - d);
    col += uGold * uWake.w * (ring * 0.26 + tail * 0.05);
    col = mix(col, vec3(1.0, 0.88, 0.62), clamp(ring * uWake.w * 0.22, 0.0, 0.3));
  }

  // caustics shimmer, strongest in the lantern/dawn light and near walls
  float ca = caustic(p, uTime);
  float caMask = smoothstep(0.0, 0.5, uLanternI) * (0.35 + 0.65 * smoothstep(1.0, 8.0, abs(p.x) + abs(p.y)));
  col += vec3(0.25, 0.48, 0.52) * ca * 0.12 * caMask * (1.0 + uDawn);

  // dawn wash across the flood
  col = mix(col, uDawnCol * (0.42 + 0.24 * w) + uGold * 0.05, uDawn * 0.72);

  float f = 1.0 - exp(-uFogDensity * uFogDensity * vDist * vDist);
  col = mix(col, mix(uFogColor, uDawnCol * 0.8, uDawn * 0.6), f);
  gl_FragColor = vec4(col, 1.0);
}`;

export function createWater() {
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(0x021019) },
    uShallow: { value: new THREE.Color(0x103442) },
    uFogColor: { value: new THREE.Color(CFG.fog.color) },
    uFogDensity: { value: CFG.fog.density },
    uLantern: { value: new THREE.Vector2(0, 0) },
    uLanternI: { value: 1 },
    uBoat: { value: 0.2 },
    uBoatPos: { value: new THREE.Vector2(0, 0) },
    uBoatDir: { value: new THREE.Vector2(0, 1) },
    uRes: { value: new THREE.Vector2(1, 1) },
    tReflect: { value: null },
    uReflect: { value: 1 },
    uPulses: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
    uWake: { value: new THREE.Vector4() },
    uCool: { value: new THREE.Color(0x4ec6e0) },
    uGold: { value: new THREE.Color(0xffa23c) },
    uDawn: { value: 0 },
    uDawnCol: { value: new THREE.Color(0xd98a62) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag });
  const geo = new THREE.PlaneGeometry(200, 200, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

import * as THREE from 'three';

// Shared sonar field. Every lit surface samples the same travelling rings that
// the water shader draws, so the wave crosses stone, brass, rope and motes as
// one continuous front instead of lighting whole blocks like a debug overlay.
const SLOTS = 5; // 4 cool rings + 1 gold wake
export const SONAR = {
  a: { value: Array.from({ length: SLOTS }, () => new THREE.Vector4()) },
  b: { value: Array.from({ length: SLOTS }, () => new THREE.Vector4()) },
  waterY: { value: 0 },
  dawn: { value: 0 },
  riso: { value: 0 },
};

export function updateSonar(pulses, waterY, dawn) {
  let cool = 0, gold = -1;
  for (const p of pulses) {
    const k = Math.min(1, p.r / Math.max(1e-4, p.maxR));
    const fade = p.strength * (1 - k) * (1 - k);
    if (fade < 0.01) continue;
    if (p.kind === 'gold') {
      if (gold < 0) gold = SLOTS - 1;
      if (gold < 0) continue;
    }
    const slot = p.kind === 'gold' ? SLOTS - 1 : (cool < 4 ? cool++ : -1);
    if (slot < 0) continue;
    SONAR.a.value[slot].set(p.x, p.y ?? waterY, p.z, p.r);
    SONAR.b.value[slot].set(fade, p.kind === 'gold' ? 1 : 0, p.maxR, 0);
  }
  for (let i = 0; i < SLOTS; i++) {
    if (i < cool || (i === SLOTS - 1 && gold >= 0)) continue;
    SONAR.a.value[i].set(0, 0, 0, 0);
    SONAR.b.value[i].set(0, 0, 0, 0);
  }
  SONAR.waterY.value = waterY;
  SONAR.dawn.value = dawn;
}

// Patch a MeshStandardMaterial with (a) world-space sonar light + wet waterline,
// and/or (b) a satin glint cap so brass reads as metal without white edge rims.
export function patchMaterial(mat, { sonar = true, wet = false, glint = false } = {}) {
  if (!mat || !mat.isMeshStandardMaterial || mat.userData.__belfryPatched) return mat;
  mat.userData.__belfryPatched = true;
  const cacheKey = 'belfry-' + (sonar ? 's' : '') + (wet ? 'w' : '') + (glint ? 'g' : '');
  mat.customProgramCacheKey = () => cacheKey;
  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    if (sonar || wet) {
      shader.uniforms.uSonarA = SONAR.a;
      shader.uniforms.uSonarB = SONAR.b;
      shader.uniforms.uSonarWaterY = SONAR.waterY;
      shader.uniforms.uSonarDawn = SONAR.dawn;
      shader.uniforms.uSonarRiso = SONAR.riso;
    }
    let vs = shader.vertexShader;
    let fs = shader.fragmentShader;
    if (sonar || wet) {
      vs = vs
        .replace('#include <common>', '#include <common>\nvarying vec3 vSonarW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSonarW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      fs = fs.replace('#include <common>', `#include <common>
        uniform vec4 uSonarA[${SLOTS}];
        uniform vec4 uSonarB[${SLOTS}];
        uniform float uSonarWaterY;
        uniform float uSonarDawn;
        uniform float uSonarRiso;
        varying vec3 vSonarW;`);
    }
    if (wet) {
      fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
        float belfryWet = 1.0 - smoothstep(uSonarWaterY - 0.06, uSonarWaterY + 0.85, vSonarW.y);
        diffuseColor.rgb *= mix(1.0, 0.56, belfryWet);`);
    }
    if (sonar) {
      fs = fs.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 belfrySonar = vec3(0.0);
        for (int i = 0; i < ${SLOTS}; i++) {
          vec4 sa = uSonarA[i];
          vec4 sb = uSonarB[i];
          if (sb.x > 0.001 && sa.w > 0.01) {
            float sd = distance(vSonarW, sa.xyz);
            float bandW = mix(1.15, 2.0, step(0.5, sb.y));
            float sk = (sd - sa.w) / bandW;
            float ring = exp(-sk * sk);
            float behind = max(sa.w - sd, 0.0);
            float glow = ring * 0.95 + exp(-behind * 0.55) * smoothstep(0.0, 1.5, behind) * 0.08;
            glow *= (1.0 - smoothstep(sb.z * 0.82, sb.z, sa.w)) * sb.x;
            // cyan pours into the key plate and vanishes in print; riso rings
            // take the ochre plate at a lower gain so they stay below bare paper
            vec3 sc = mix(vec3(0.30, 0.62, 0.74), vec3(1.0, 0.62, 0.28),
                          max(step(0.5, sb.y), step(0.5, uSonarRiso)));
            belfrySonar += sc * glow;
          }
        }
        totalEmissiveRadiance += belfrySonar * mix(0.78, 0.14, uSonarRiso);
        float belfryLine = exp(-pow((vSonarW.y - (uSonarWaterY + 0.04)) / 0.06, 2.0));
        float belfryChop = 0.55 + 0.45 * sin(vSonarW.x * 3.1 + vSonarW.z * 2.3);
        totalEmissiveRadiance += vec3(0.16, 0.23, 0.25) * belfryLine * belfryChop * (0.13 + uSonarDawn * 0.06);`);
    }
    if (glint) {
      fs = fs.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float belfryHs = max(reflectedLight.directSpecular.r, max(reflectedLight.directSpecular.g, reflectedLight.directSpecular.b));
        reflectedLight.directSpecular *= 1.0 / (1.0 + belfryHs / 2.8);
        float belfryNv = smoothstep(0.04, 0.30, abs(dot(geometryNormal, geometryViewDir)));
        reflectedLight.directSpecular *= mix(0.35, 1.0, belfryNv);
        reflectedLight.indirectSpecular *= mix(0.50, 1.0, belfryNv);`);
    }
    shader.vertexShader = vs;
    shader.fragmentShader = fs;
  };
  mat.needsUpdate = true;
  return mat;
}

// Small procedural PMREM environment: cool moonlit sky, warm horizon embers,
// and a bright moon lobe for the brass to actually reflect. No HDRI bytes.
export function makeEnvironment(renderer) {
  const envScene = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(40, 40, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(vec3(0.012, 0.018, 0.024), vec3(0.10, 0.145, 0.175), smoothstep(0.36, 0.68, h));
          col = mix(col, vec3(0.30, 0.20, 0.12), (1.0 - smoothstep(0.47, 0.56, h)) * 0.55);
          vec3 md = normalize(vec3(0.22, 0.86, 0.36));
          float m = max(dot(d, md), 0.0);
          col += vec3(0.50, 0.72, 1.0) * (pow(m, 220.0) * 3.2 + pow(m, 14.0) * 0.26);
          vec3 wd = normalize(vec3(-0.62, 0.10, -0.78));
          float w = max(dot(d, wd), 0.0);
          col += vec3(0.55, 0.30, 0.12) * pow(w, 5.0) * 0.42;
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  envScene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(envScene, 0.035, 0.1, 100);
  pmrem.dispose();
  sky.geometry.dispose();
  sky.material.dispose();
  return target.texture;
}

// Sky dome visible through the tower windows and behind the title card.
export function createSky() {
  const uniforms = {
    uTime: { value: 0 },
    uDawn: { value: 0 },
    uTopNight: { value: new THREE.Color(0x050d16) },
    uHorNight: { value: new THREE.Color(0x12303d) },
    uTopDawn: { value: new THREE.Color(0x5b3a4a) },
    uHorDawn: { value: new THREE.Color(0xe19a60) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform float uDawn;
      uniform vec3 uTopNight; uniform vec3 uHorNight; uniform vec3 uTopDawn; uniform vec3 uHorDawn;
      varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 top = mix(uTopNight, uTopDawn, uDawn);
        vec3 hor = mix(uHorNight, uHorDawn, uDawn);
        vec3 col = mix(hor, top, smoothstep(0.44, 0.92, h));
        // moon glow
        vec3 md = normalize(vec3(0.22, 0.72, 0.36));
        float m = max(dot(d, md), 0.0);
        col += vec3(0.55, 0.74, 0.95) * (pow(m, 180.0) * 2.6 + pow(m, 10.0) * 0.22) * (1.0 - uDawn * 0.55);
        // sparse stars, gone by dawn
        vec2 sp = floor(d.xz * vec2(210.0, 180.0));
        float star = step(0.9965, hash(sp)) * smoothstep(0.50, 0.68, h);
        col += vec3(0.65, 0.78, 0.92) * star * (0.65 + 0.35 * sin(uTime * 1.7 + hash(sp) * 30.0)) * (1.0 - uDawn);
        // dawn ember band low on the horizon
        col = mix(col, vec3(0.95, 0.55, 0.30), uDawn * pow(max(0.0, 1.0 - abs(d.y - 0.05) * 2.6), 2.0) * 0.45);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(170, 32, 18), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

// Soft radial contact shadow for floating rigs on dark water.
export function contactShadow(width = 2.8, depth = 1.9) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(0,0,0,0.72)');
  gr.addColorStop(0.45, 'rgba(0,0,0,0.36)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.55, depthWrite: false, color: 0x000000 })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return mesh;
}

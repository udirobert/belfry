import * as THREE from 'three';

// Film post chain: scene -> threshold/bloom (half res) -> composite with
// gentle Kuwahara brush, ink edges, split-tone grade, vignette and grain.
export function createPost(renderer, scene, camera) {
  const Q = new URLSearchParams(location.search);
  const LOOK = (Q.get('look') || '').toLowerCase();
  const vec4 = (name, d) => {
    const raw = Q.get(name);
    if (!raw) return new THREE.Vector4(d[0], d[1], d[2], d[3]);
    const n = raw.split(',').map(parseFloat);
    return new THREE.Vector4(n[0] ?? d[0], n[1] ?? d[1], n[2] ?? d[2], n[3] ?? d[3]);
  };
  const _size = new THREE.Vector2();
  renderer.getDrawingBufferSize(_size);
  const makeRT = (w, h, opts = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), {
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: opts.depth ?? false, stencilBuffer: false,
  });

  let W = Math.max(1, _size.x | 0), H = Math.max(1, _size.y | 0);
  const sceneRT = makeRT(W, H, { depth: true });
  const bloomA = makeRT(W / 2, H / 2);
  const bloomB = makeRT(W / 2, H / 2);

  const fsVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  const brightMat = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: sceneRT.texture }, uThreshold: { value: 0.58 } },
    vertexShader: fsVert,
    fragmentShader: `
      uniform sampler2D tScene; uniform float uThreshold; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tScene, vUv).rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float w = smoothstep(uThreshold, uThreshold + 0.34, l);
        gl_FragColor = vec4(c * w, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });

  const blurMat = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: null }, uDir: { value: new THREE.Vector2(1, 0) } },
    vertexShader: fsVert,
    fragmentShader: `
      uniform sampler2D tMap; uniform vec2 uDir; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tMap, vUv).rgb * 0.227027;
        c += texture2D(tMap, vUv + uDir * 1.384615).rgb * 0.316216;
        c += texture2D(tMap, vUv - uDir * 1.384615).rgb * 0.316216;
        c += texture2D(tMap, vUv + uDir * 3.230769).rgb * 0.070270;
        c += texture2D(tMap, vUv - uDir * 3.230769).rgb * 0.070270;
        gl_FragColor = vec4(c, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });

  const compositeMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: sceneRT.texture },
      tBloom: { value: bloomA.texture },
      uRes: { value: new THREE.Vector2(W, H) },
      uTime: { value: 0 },
      uBloom: { value: 0.58 },
      uDawn: { value: 0 },
      uRiso: { value: LOOK === 'riso' ? 1 : 0 },
      // A: bands, halftone cell px, registration offset px, dot hardness.
      // B: blue/key/ochre plate gains, paper grain. C: tonal pivot low→high, deckle width.
      // Pivot high sits at 0.35 because the chamber renders dark; lifting it washes the print to paper.
      uRisoA: { value: vec4('ra', [6, 4.6, 1.6, 0.6]) },
      uRisoB: { value: vec4('rb', [1.3, 0.5, 1.6, 0.05]) },
      uRisoC: { value: vec4('rc', [0.01, 0.35, 0.006, 0]) },
    },
    vertexShader: fsVert,
    fragmentShader: `
      precision highp float;
      uniform sampler2D tScene;
      uniform sampler2D tBloom;
      uniform vec2 uRes;
      uniform float uTime;
      uniform float uBloom;
      uniform float uDawn;
      uniform float uRiso;
      uniform vec4 uRisoA; // bands, cell px, registration px, edge strength
      uniform vec4 uRisoB; // blue gain, key gain, ochre gain, paper grain
      uniform vec4 uRisoC; // tonal pivot low, high, deckle width, spare
      varying vec2 vUv;
      float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
      float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec3 sampleAt(vec2 uv){ return texture2D(tScene, clamp(uv, vec2(0.001), vec2(0.999))).rgb; }
      vec3 kuwahara(vec2 uv, vec2 px){
        vec3 c0 = sampleAt(uv);
        vec2 q = px * 1.35;
        vec3 a = (sampleAt(uv + q) + sampleAt(uv + vec2(q.x, 0.0)) + sampleAt(uv + vec2(0.0, q.y)) + c0) * 0.25;
        vec3 b = (sampleAt(uv + vec2(-q.x, q.y)) + sampleAt(uv + vec2(-q.x, 0.0)) + sampleAt(uv + vec2(0.0, q.y)) + c0) * 0.25;
        vec3 c = (sampleAt(uv + vec2(q.x, -q.y)) + sampleAt(uv + vec2(q.x, 0.0)) + sampleAt(uv + vec2(0.0, -q.y)) + c0) * 0.25;
        vec3 d = (sampleAt(uv - q) + sampleAt(uv + vec2(-q.x, 0.0)) + sampleAt(uv + vec2(0.0, -q.y)) + c0) * 0.25;
        float va = (abs(luma(a)-luma(c0)));
        float vb = (abs(luma(b)-luma(c0)));
        float vc = (abs(luma(c)-luma(c0)));
        float vd = (abs(luma(d)-luma(c0)));
        float m = min(min(va, vb), min(vc, vd));
        vec3 outC = a;
        if (vb <= m) { outC = b; m = vb; }
        if (vc <= m) { outC = c; m = vc; }
        if (vd <= m) { outC = d; }
        return mix(c0, outC, 0.55);
      }
      float vnoise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                   mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      // Light areas print as dots, heavy areas print as solid ink with white
      // pinholes, so dense coverage never plugs up.
      float screenDot(vec2 pxx, float cov, float ang){
        float ca = cos(ang), sa = sin(ang);
        vec2 p = mat2(ca, -sa, sa, ca) * (pxx / uRisoA.y);
        vec2 id = floor(p);
        vec2 jit = (vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5) * 0.14;
        float d = length(fract(p + jit) - 0.5);
        float r = sqrt(min(cov, 1.0 - cov)) * 0.7071;
        float blob = 1.0 - smoothstep(r, r + 0.13, d);
        return cov > 0.5 ? 1.0 - blob : blob;
      }
      vec3 riso(vec3 src, vec2 pxx){
        float l = clamp(luma(src), 0.0, 1.0);
        float band = floor(smoothstep(uRisoC.x, uRisoC.y, l) * uRisoA.x + 0.5) / uRisoA.x;
        float warm = clamp((src.r - src.b) * 2.1 + 0.18, 0.0, 1.0);
        float cool = 1.0 - warm;
        float key   = clamp((1.0 - smoothstep(0.05, 0.30, band)) * uRisoB.y, 0.0, 1.0);
        float blue  = clamp(smoothstep(0.04, 0.40, band) * (1.0 - smoothstep(0.30, 0.74, band))
                            * (0.30 + 1.05 * cool) * uRisoB.x * (1.0 - uDawn * 0.30), 0.0, 1.0);
        float ochre = clamp(uRisoB.z * warm * smoothstep(0.16, 0.72, band) * (1.0 + uDawn * 0.35), 0.0, 1.0);
        float blow = smoothstep(0.88, 1.0, band);
        key *= 1.0 - blow; blue *= 1.0 - blow; ochre *= 1.0 - blow * 0.85;
        vec3 paper = vec3(0.905, 0.870, 0.760) * (0.965 + 0.07 * vnoise(pxx / 210.0));
        paper = mix(paper, paper * vec3(1.04, 0.99, 0.92), uDawn * 0.6);
        vec2 offB = vec2(uRisoA.z, uRisoA.z * 0.45);
        vec2 offO = vec2(-uRisoA.z * 0.8, uRisoA.z * 0.6);
        vec3 col = paper;
        col = mix(col, col * vec3(0.031, 0.055, 0.075), screenDot(pxx, key, 0.7854) * 0.97);
        col = mix(col, col * vec3(0.055, 0.290, 0.420), screenDot(pxx + offB, blue, 0.2618) * 0.90);
        col = mix(col, col * vec3(0.900, 0.580, 0.160), screenDot(pxx + offO, ochre, 1.3090) * 0.88);
        col += (hash21(floor(pxx) + 11.3) - 0.5) * uRisoB.w;
        vec2 e = min(vUv, 1.0 - vUv);
        return mix(paper, col, smoothstep(0.0, max(uRisoC.z, 0.0005), min(e.x, e.y)));
      }
      void main(){
        vec2 px = 1.0 / uRes;
        vec3 base = kuwahara(vUv, px);

        // ink edges from luminance gradient (thin, authored, not chrome)
        float lx = luma(sampleAt(vUv + vec2(px.x, 0.0))) - luma(sampleAt(vUv - vec2(px.x, 0.0)));
        float ly = luma(sampleAt(vUv + vec2(0.0, px.y))) - luma(sampleAt(vUv - vec2(0.0, px.y)));
        float edge = smoothstep(0.08, 0.42, length(vec2(lx, ly)));
        base = mix(base, base * 0.74 + vec3(0.005, 0.012, 0.018), edge * 0.42);

        vec3 bloom = texture2D(tBloom, vUv).rgb;
        vec3 col = base + bloom * uBloom;

        if (uRiso > 0.5) {
          gl_FragColor = vec4(clamp(riso(col, vUv * uRes), 0.0, 1.0), 1.0);
          return;
        }

        // split-tone film grade (cool shadows, warm mids/highlights)
        float l = clamp(luma(col), 0.0, 1.0);
        col *= mix(vec3(0.98, 1.0, 1.03), vec3(1.045, 1.0, 0.91), smoothstep(0.12, 0.70, l));
        col = mix(col, col * vec3(0.90, 0.985, 1.10), (1.0 - smoothstep(0.0, 0.38, l)) * 0.65);
        col = max(col - 0.010, vec3(0.0));
        col = col * (1.0 - 0.008) + vec3(0.004, 0.005, 0.007);
        col = mix(col, col * col * (3.0 - 2.0 * col), 0.46);
        col = mix(vec3(luma(col)), col, 1.08);
        // dawn gently lifts the mid/high warmth and lowers contrast
        col = mix(col, col * vec3(1.04, 1.0, 0.94), uDawn * 0.5);

        // vignette
        vec2 d = vUv - 0.5;
        float vig = smoothstep(0.28, 0.78, length(d * vec2(1.0, 1.15)));
        col *= 0.80 + 0.20 * (1.0 - vig);

        // fine animated grain
        float g = fract(sin(dot(vUv * uRes + fract(uTime) * 17.0, vec2(12.9898, 78.233))) * 43758.5453);
        col += (g - 0.5) * 0.028;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), brightMat);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  function setSize(w, h) {
    W = Math.max(1, w | 0); H = Math.max(1, h | 0);
    sceneRT.setSize(W, H);
    bloomA.setSize(Math.max(1, (W / 2) | 0), Math.max(1, (H / 2) | 0));
    bloomB.setSize(Math.max(1, (W / 2) | 0), Math.max(1, (H / 2) | 0));
    compositeMat.uniforms.uRes.value.set(W, H);
  }

  const _dbs = new THREE.Vector2();
  function render(scene, camera, t, dawn = 0) {
    renderer.getDrawingBufferSize(_dbs);
    const w = Math.max(1, _dbs.x | 0), h = Math.max(1, _dbs.y | 0);
    if (w !== W || h !== H) setSize(w, h);

    // 1. scene into HDR-ish target
    renderer.setRenderTarget(sceneRT);
    renderer.render(scene, camera);

    // 2. bright threshold -> half-res bloom, separable blur twice
    quad.material = brightMat;
    renderer.setRenderTarget(bloomA);
    renderer.render(quadScene, quadCam);

    quad.material = blurMat;
    const bw = Math.max(1, (W / 2) | 0), bh = Math.max(1, (H / 2) | 0);
    blurMat.uniforms.tMap.value = bloomA.texture;
    blurMat.uniforms.uDir.value.set(1.0 / bw, 0);
    renderer.setRenderTarget(bloomB);
    renderer.render(quadScene, quadCam);

    blurMat.uniforms.tMap.value = bloomB.texture;
    blurMat.uniforms.uDir.value.set(0, 1.0 / bh);
    renderer.setRenderTarget(bloomA);
    renderer.render(quadScene, quadCam);

    blurMat.uniforms.tMap.value = bloomA.texture;
    blurMat.uniforms.uDir.value.set(2.2 / bw, 0);
    renderer.setRenderTarget(bloomB);
    renderer.render(quadScene, quadCam);

    blurMat.uniforms.tMap.value = bloomB.texture;
    blurMat.uniforms.uDir.value.set(0, 2.2 / bh);
    renderer.setRenderTarget(bloomA);
    renderer.render(quadScene, quadCam);

    // 3. composite to canvas
    quad.material = compositeMat;
    compositeMat.uniforms.uTime.value = t;
    compositeMat.uniforms.uDawn.value = dawn;
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCam);
  }

  function setLook(name) {
    compositeMat.uniforms.uRiso.value = (name || '').toLowerCase() === 'riso' ? 1 : 0;
  }

  return { render, setSize, setLook, get look() { return compositeMat.uniforms.uRiso.value ? 'riso' : 'film'; } };
}

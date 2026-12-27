// Das fertige Bild: Himmel, Umgebungslicht, Sonnenstrahlen – und die „Nachbearbeitung“
// (weiche Schatten in Ecken, Leuchten, Farben), die über jedes gemalte Bild läuft.
import * as THREE from '../vendor/three.js';
const T = THREE;
const SONNE = new T.Vector3(-11, 13, 15).normalize();      // von da scheint die Sonne

const HIMMEL_GLSL = `
  uniform float uZeit; uniform vec3 uSonne; uniform float uDrin;
  float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float a = 0., g = .5; for (int i = 0; i < 5; i++) { a += n2(p) * g; p = mat2(1.6, 1.2, -1.2, 1.6) * p; g *= .5; } return a; }
  vec3 himmel(vec3 d) {
    float h = max(d.y, 0.);
    vec3 c = mix(vec3(.72, .86, .96), vec3(.16, .42, .82), pow(min(1., h * 1.5), .62));
    float s = max(dot(d, uSonne), 0.);
    c += vec3(1., .78, .5) * (pow(s, 6.) * .16 + pow(s, 60.) * .35);
    if (d.y > .015) {
      vec2 p = d.xz / (d.y + .16) * 1.25 + vec2(uZeit * .006, 0.);
      float w = fbm(p), dichte = smoothstep(.47, .74, w), licht = fbm(p + uSonne.xz * .16);
      vec3 wf = mix(vec3(1.12, 1.08, 1.03), vec3(.66, .75, .87), smoothstep(.25, .85, licht));
      c = mix(c, wf, dichte * smoothstep(.015, .2, d.y) * .93);
    }
    c += vec3(1., .93, .8) * smoothstep(.9993, .9997, s) * 9.;
    return c;
  }`;

export function baueHimmel(scene) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { uZeit: { value: 0 }, uSonne: { value: SONNE }, uDrin: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 50., 1.); gl_Position = p.xyww; }',
    fragmentShader: HIMMEL_GLSL + 'varying vec3 vD; void main() { gl_FragColor = vec4(himmel(normalize(vD)), 1.); }' });
  const k = new T.Mesh(new T.SphereGeometry(1, 32, 20), m); k.frustumCulled = false; k.renderOrder = -10; scene.add(k);
  return { netz: k, schritt(zeit) { m.uniforms.uZeit.value = zeit; } };
}

// Umgebungslicht: ein kleines Rundum-Bild von draußen (Himmel + Wiese) und eins von drinnen (warmes Zimmer mit Fenstern)
export function baueUmgebung(renderer) {
  const pm = new T.PMREMGenerator(renderer), mach = frag => {
    const s = new T.Scene(), m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uZeit: { value: 3 }, uSonne: { value: SONNE }, uDrin: { value: 0 } },
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: HIMMEL_GLSL + 'varying vec3 vD; void main() { vec3 d = normalize(vD); vec3 c; ' + frag + ' gl_FragColor = vec4(c, 1.); }' });
    s.add(new T.Mesh(new T.SphereGeometry(5, 48, 32), m)); return pm.fromScene(s, 0.02).texture;
  };
  const draussen = mach('vec3 h = himmel(d); h = min(h, vec3(2.2)); c = mix(vec3(.2, .27, .1), h, smoothstep(-.04, .03, d.y));');
  const drinnen = mach(`c = mix(vec3(.3, .2, .12), vec3(.62, .57, .5), smoothstep(-.35, .1, d.y)); c = mix(c, vec3(.8, .77, .71), smoothstep(.45, .8, d.y));
    float w = atan(d.x, d.z); for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708 + .5; float dw = abs(atan(sin(w - a), cos(w - a)));
      float f = smoothstep(.3, .26, dw) * smoothstep(.03, .07, d.y) * smoothstep(.55, .5, d.y) * smoothstep(.012, .02, dw); c = mix(c, vec3(2.6, 2.7, 2.8) * (i == 0 || i == 3 ? 1.5 : .9), f); }`);
  return { draussen, drinnen, mach };
}

// Sonnenstrahlen, die durch die Fenster fallen (ganz zart), und tanzender Staub darin
export function baueStrahlen(scene, fenster) {
  const pos = [], uv = [], boden = [], v = new T.Vector3(), r = SONNE.clone().negate();
  for (const f of fenster) {
    const aussenN = f.langX ? (f.quer > 1 ? 1 : -1) * SONNE.z : (f.quer > 1 ? 1 : -1) * SONNE.x;
    if (aussenN <= 0.1) continue;
    const L = (f.y1 - f.boden) / -r.y, n = 7;
    // mehrere dünne Scheiben hintereinander im Lichtbalken – sieht aus wie Volumen
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, a = f.a + (f.b - f.a) * t;
      const e = (s, y) => f.langX ? v.set(s, y, f.quer) : v.set(f.quer, y, s);
      const p0 = e(a, f.y0).toArray(), p1 = e(a, f.y1).toArray(), q0 = e(a, f.y0).addScaledVector(r, L).toArray(), q1 = e(a, f.y1).addScaledVector(r, L).toArray();
      pos.push(...p0, ...q0, ...p1, ...q0, ...q1, ...p1); uv.push(0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1); for (let k = 0; k < 6; k++) boden.push(f.boden);
      if (i < 5) { const y = f.y0 + (f.y1 - f.y0) * (i + 0.5) / 5, w = [e(f.a, y).toArray(), e(f.b, y).toArray()], z = w.map(q => new T.Vector3(...q).addScaledVector(r, L).toArray());
        pos.push(...w[0], ...z[0], ...w[1], ...z[0], ...z[1], ...w[1]); uv.push(0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1); for (let k = 0; k < 6; k++) boden.push(f.boden); }
    }
  }
  if (!pos.length) return { schritt() {} };
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aBoden', new T.Float32BufferAttribute(boden, 1));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uZeit: { value: 0 } },
    vertexShader: 'attribute float aBoden; varying vec2 vU; varying float vH; varying vec3 vW; varying vec3 vK; void main() { vU = uv; vW = position; vH = position.y - aBoden; vec4 p = modelViewMatrix * vec4(position, 1.); vK = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float uZeit; varying vec2 vU; varying float vH; varying vec3 vW; varying vec3 vK;
      void main() { if (vH < 0.) discard; float a = smoothstep(0., .18, vU.y) * smoothstep(1., .82, vU.y) * pow(1. - vU.x, .7) * smoothstep(0., .25, vH);
        vec3 n = normalize(cross(dFdx(vK), dFdy(vK))); a *= smoothstep(.05, .45, abs(dot(n, normalize(vK)))) * smoothstep(.15, .9, length(vK));
        a *= .75 + .25 * sin(vW.x * 7. + vW.z * 5. + uZeit * .3); gl_FragColor = vec4(vec3(1., .86, .62) * a * .05, 1.); }` });
  const strahl = new T.Mesh(g, m); strahl.frustumCulled = false; strahl.renderOrder = 5; scene.add(strahl);
  // Staub: kleine Punkte im Umkreis der Kamera (im Haus)
  const N = 260, sp = new Float32Array(N * 3).map(() => Math.random()), sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  const sm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uZeit: m.uniforms.uZeit, uMitte: { value: new T.Vector3() }, uGr: { value: 1 } },
    vertexShader: `uniform float uZeit, uGr; uniform vec3 uMitte; varying float vA; void main() { vec3 g = vec3(5., 2.4, 5.); vec3 p = position * g + vec3(sin(uZeit * .2 + position.y * 30.) * .2, uZeit * -.03, cos(uZeit * .17 + position.x * 30.) * .2);
      p = mod(p - uMitte, g) - g * .5 + uMitte; vec4 k = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * k; float d = -k.z; vA = smoothstep(.3, .8, d) * smoothstep(2.6, 1.6, d) * (.4 + .6 * sin(uZeit * 1.3 + position.z * 60.)); gl_PointSize = uGr * 3.4 / max(d, .3); }`,
    fragmentShader: 'varying float vA; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1., .88, .66) * smoothstep(.5, .1, d) * max(vA, 0.) * .33, 1.); }' });
  const staub = new T.Points(sg, sm); staub.frustumCulled = false; staub.renderOrder = 6; scene.add(staub);
  return { schritt(zeit, kamera, drin, gr) { m.uniforms.uZeit.value = zeit; sm.uniforms.uMitte.value.copy(kamera.position); sm.uniforms.uGr.value = gr; strahl.visible = kamera.position.y > -0.2; staub.visible = drin; } };
}

// ---------- Nachbearbeitung ----------
const VOLL = 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
export class Nachbild {
  constructor(renderer, { proben = 4, ecken = true, leuchten = true } = {}) {
    this.r = renderer; this.ecken = ecken; this.leuchten = leuchten;
    this.szene = new T.Scene(); this.kam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.dreieck = new T.Mesh(g); this.dreieck.frustumCulled = false; this.szene.add(this.dreieck);
    const HF = { type: T.HalfFloatType, depthBuffer: false };
    this.ziel = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: proben });
    this.ziel.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    this.ao = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, { depthBuffer: false }));
    this.gl = [0, 1, 2, 3].map(() => [0, 1].map(() => new T.WebGLRenderTarget(4, 4, HF)));
    const S = (u, f) => new T.ShaderMaterial({ uniforms: u, vertexShader: VOLL, fragmentShader: 'varying vec2 vUv;\n' + f, depthTest: false, depthWrite: false });
    const tiefe = `uniform sampler2D tTiefe; uniform vec4 uP; uniform vec2 uNF;
      float zAus(float d) { return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
      vec3 ort(vec2 uv) { float z = zAus(texture2D(tTiefe, uv).x); return vec3((uv * 2. - 1.) * uP.xy * z, -z); }`;
    const P = { tTiefe: { value: this.ziel.depthTexture }, uP: { value: new T.Vector4() }, uNF: { value: new T.Vector2() } };
    this.P = P;
    // Ecken-Schatten: wo Dinge nah beieinander sind, kommt weniger Licht hin
    this.mAO = S({ ...P, uPix: { value: new T.Vector2() } }, tiefe + `uniform vec2 uPix;
      void main() { vec3 p = ort(vUv); if (p.z < -16.) { gl_FragColor = vec4(1.); return; }
        vec3 l = p - ort(vUv - vec2(uPix.x, 0.)), r = ort(vUv + vec2(uPix.x, 0.)) - p, u = p - ort(vUv - vec2(0., uPix.y)), o = ort(vUv + vec2(0., uPix.y)) - p;
        vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(u.z) < abs(o.z) ? u : o));
        float w = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, summe = 0.;
        float R = mix(.16, .55, smoothstep(.6, 5., -p.z));
        vec2 rs = R / (uP.xy * -p.z) * .5; rs = min(rs, vec2(.16, .3));
        for (int i = 0; i < 12; i++) { float t = (float(i) + .5) / 12.; float a = w + float(i) * 2.39996; vec2 q = vUv + vec2(cos(a), sin(a)) * rs * t;
          vec3 v = ort(q) - p; float d2 = dot(v, v), nd = dot(v, n) - .006 - .004 * -p.z; summe += max(nd, 0.) / (d2 + .0015) * smoothstep(R * R * 1.6, R * R * .3, d2) * R * .5; }
        float a = 1. - summe / 12. * 2.6; gl_FragColor = vec4(mix(clamp(a, 0., 1.), 1., smoothstep(9., 16., -p.z))); }`);
    this.mWisch = S({ ...P, tAO: { value: null }, uPix: { value: new T.Vector2() } }, tiefe + `uniform sampler2D tAO; uniform vec2 uPix;
      void main() { float z = zAus(texture2D(tTiefe, vUv).x), s = 0., g = 0.; for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) { vec2 q = vUv + (vec2(x, y) + .5) * uPix; float zz = zAus(texture2D(tTiefe, q).x); float w = exp(-abs(zz - z) / (z * .025)) + .0001; s += texture2D(tAO, q).x * w; g += w; } gl_FragColor = vec4(s / g); }`);
    this.mHell = S({ tBild: { value: null }, uPix: { value: new T.Vector2() }, uSchwelle: { value: 1 } }, `uniform sampler2D tBild; uniform vec2 uPix; uniform float uSchwelle;
      void main() { vec3 c = vec3(0.); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { vec3 s = min(texture2D(tBild, vUv + (vec2(x, y) * 2. - 1.) * uPix).rgb, vec3(12.)); c += s / (1. + max(s.r, max(s.g, s.b)) * uSchwelle * .3); } c *= .25;
        float h = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(uSchwelle > 0. ? c * smoothstep(.75, 1.7, h) : c, 1.); }`);
    this.mGauss = S({ tBild: { value: null }, uPix: { value: new T.Vector2() } }, `uniform sampler2D tBild; uniform vec2 uPix;
      void main() { vec3 c = texture2D(tBild, vUv).rgb * .227; c += (texture2D(tBild, vUv + uPix * 1.385).rgb + texture2D(tBild, vUv - uPix * 1.385).rgb) * .316; c += (texture2D(tBild, vUv + uPix * 3.231).rgb + texture2D(tBild, vUv - uPix * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }`);
    this.mEnde = S({ tBild: { value: null }, tAO: { value: null }, t0: { value: null }, t1: { value: null }, t2: { value: null }, t3: { value: null }, uAO: { value: 1 }, uGl: { value: 1 }, uSeite: { value: 2 }, uHell: { value: 1 } }, `
      uniform sampler2D tBild, tAO, t0, t1, t2, t3; uniform float uAO, uGl, uSeite, uHell;
      vec3 film(vec3 x) { const float a = 2.51, b = .03, c = 2.43, d = .59, e = .14; return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0., 1.); }
      void main() { vec3 c = texture2D(tBild, vUv).rgb; float ao = uAO > 0. ? texture2D(tAO, vUv).x : 1.;
        float hell = dot(c, vec3(.3, .6, .1)); ao = mix(ao, 1., smoothstep(.55, 2.2, hell) * .6);
        c *= mix(mix(vec3(.2, .13, .12), vec3(1.), ao), vec3(1.), 1. - uAO);
        c += (texture2D(t0, vUv).rgb * .3 + texture2D(t1, vUv).rgb * .26 + texture2D(t2, vUv).rgb * .24 + texture2D(t3, vUv).rgb * .2) * .55 * uGl;
        c *= uHell;
        // Filmkurve: getrennt je Farbe gemischt mit Helligkeit, damit Farben kräftig, aber nicht grell werden
        float l = max(dot(c, vec3(.2126, .7152, .0722)), 1e-4); vec3 a = film(c * .68), b = c / l * film(vec3(l * .68)).x; c = mix(clamp(b, 0., 1.), a, .72);
        float g = dot(c, vec3(.3, .59, .11)); c = mix(vec3(g), c, 1.1);
        c = mix(c * vec3(.97, .985, 1.05), c * vec3(1.025, 1.0, .955), smoothstep(.05, .7, g));
        vec2 v = (vUv - .5) * vec2(min(uSeite, 1.6), 1.); c *= 1. - dot(v, v) * .3;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; }`);
    this.groesse();
  }
  groesse() {
    const s = this.r.getDrawingBufferSize(new T.Vector2()), [w, h] = [Math.max(2, s.x), Math.max(2, s.y)];
    this.w = w; this.h = h; this.ziel.setSize(w, h);
    for (const a of this.ao) a.setSize(w >> 1, h >> 1);
    this.gl.forEach((p, i) => p.forEach(t => t.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2)))));
  }
  pass(m, ziel) { this.dreieck.material = m; this.r.setRenderTarget(ziel); this.r.render(this.szene, this.kam); }
  male(scene, kamera) {
    const r = this.r;
    r.setRenderTarget(this.ziel); r.clear(); r.render(scene, kamera);
    const t = Math.tan(kamera.fov * Math.PI / 360); this.P.uP.value.set(t * kamera.aspect, t, 0, 0); this.P.uNF.value.set(kamera.near, kamera.far);
    if (this.ecken) {
      this.mAO.uniforms.uPix.value.set(1 / this.w, 1 / this.h).multiplyScalar(1.5); this.pass(this.mAO, this.ao[0]);
      this.mWisch.uniforms.tAO.value = this.ao[0].texture; this.mWisch.uniforms.uPix.value.set(2 / this.w, 2 / this.h); this.pass(this.mWisch, this.ao[1]);
    }
    if (this.leuchten) {
      let q = this.ziel.texture, w = this.w, h = this.h;
      this.gl.forEach(([a, b], i) => {
        this.mHell.uniforms.tBild.value = q; this.mHell.uniforms.uSchwelle.value = i ? 0 : 1; this.mHell.uniforms.uPix.value.set(1 / w, 1 / h); this.pass(this.mHell, a);
        w = a.width; h = a.height;
        this.mGauss.uniforms.tBild.value = a.texture; this.mGauss.uniforms.uPix.value.set(1 / w, 0); this.pass(this.mGauss, b);
        this.mGauss.uniforms.tBild.value = b.texture; this.mGauss.uniforms.uPix.value.set(0, 1 / h); this.pass(this.mGauss, a); q = a.texture;
      });
    }
    const u = this.mEnde.uniforms; u.tBild.value = this.ziel.texture; u.tAO.value = this.ao[1].texture; u.uAO.value = this.ecken ? 1 : 0; u.uGl.value = this.leuchten ? 1 : 0; u.uSeite.value = kamera.aspect;
    this.gl.forEach(([a], i) => { u['t' + i].value = a.texture; });
    this.pass(this.mEnde, null);
  }
}
export { SONNE };

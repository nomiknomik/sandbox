// Garten-Grafik: Grashalme im Wind, Blümchen, buschige Bäume und Büsche, schönes Wasser.
import * as THREE from '../vendor/three.js';
import { belag, laub } from './texturen.js';
const T = THREE;
export const gartenZeit = { value: 0 };

// Doppelseitige Blätter sollen von beiden Seiten gleich hell sein
const ohneRueckseite = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };

// ---------- Laub ----------
const laubMats = new Map();
export function laubMat(farbe) {
  if (!laubMats.has(farbe)) {
    const m = new T.MeshStandardMaterial({ map: laub(), color: farbe, alphaTest: 0.45, side: T.DoubleSide, roughness: 0.8, envMapIntensity: 0.7 });
    m.onBeforeCompile = s => {
      ohneRueckseite(s); s.uniforms.uZeit = gartenZeit;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uZeit;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { float w = uZeit * 1.6 + position.x * 1.7 + position.z * 1.3; transformed += vec3(sin(w), sin(w * 1.7) * 0.5, cos(w * 0.8)) * 0.018 * smoothstep(0.1, 2.0, position.y); }`);
      // Sonne scheint ein bisschen durch die Blätter durch
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(0.9, 1.1, 0.35) * 0.1;\n#include <opaque_fragment>');
    };
    laubMats.set(farbe, m);
  }
  return laubMats.get(farbe);
}
// Buschige Kugel aus vielen Blätter-Büscheln
export function laubkugel(r, sy = 1, dichte = 1) {
  const n = Math.round(Math.min(260, Math.max(46, 95 * r * r + 40)) * dichte), gr = 0.34 * Math.pow(r, 0.62) + 0.06, pos = [], nor = [], uv = [];
  const N = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), m = new T.Vector3(), q = new T.Vector3();
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + 0.5) / n, w = i * 2.39996, s = Math.sqrt(1 - y * y); N.set(Math.cos(w) * s, y, Math.sin(w) * s);
    const tief = 0.74 + 0.26 * ((i * 7919 % 101) / 100); m.copy(N).multiplyScalar(r * tief); m.y *= sy;
    a.set(N.z, 0.3, -N.x).addScaledVector(N, (i * 31 % 17 / 17 - 0.5) * 1.3).normalize(); b.crossVectors(N, a).addScaledVector(N, (i * 13 % 11 / 11 - 0.5) * 1.1).normalize();
    const g = gr * (0.8 + (i * 53 % 29) / 60);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      q.copy(m).addScaledVector(a, u * g).addScaledVector(b, v * g); pos.push(q.x, q.y, q.z); uv.push(u * 0.5 + 0.5, v * 0.5 + 0.5);
      q.multiplyScalar(0.6 / r).add(N).normalize(); nor.push(q.x, q.y, q.z);
    }
  }
  const k = new T.BufferGeometry(); k.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); k.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); k.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return k;
}
export const kernMat = new T.MeshStandardMaterial({ color: '#24400F', roughness: 1 });

// ---------- Gras ----------
// Nur rund um die Kamera stehen echte Halme. Läuft die Katze weiter, „wandert“ die Wiese mit.
export class Gras {
  constructor(scene, welt, wiese, verboten, menge = 16000, farben = ['0.075, 0.17, 0.028', '0.24, 0.40, 0.06']) {
    const B = welt.x1 - welt.x0, H = welt.z1 - welt.z0, S = 8;
    const c = document.createElement('canvas'); c.width = B * S; c.height = H * S; const g = c.getContext('2d', { willReadFrequently: true });
    const rechteck = (r, rand = 0) => g.fillRect((r.x0 - rand - welt.x0) * S, (r.z0 - rand - welt.z0) * S, (r.x1 - r.x0 + rand * 2) * S, (r.z1 - r.z0 + rand * 2) * S);
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; for (const r of wiese) rechteck(r);
    g.fillStyle = '#000'; for (const r of verboten) rechteck(r, 0.07);
    const d = g.getImageData(0, 0, c.width, c.height).data, m = new Uint8Array(c.width * c.height); for (let i = 0; i < m.length; i++) m[i] = d[i * 4];
    this.karte = m; this.w = c.width; this.welt = welt; this.S = S;
    const maske = new T.DataTexture(m, c.width, c.height, T.RedFormat); maske.unpackAlignment = 1; maske.needsUpdate = true;
    this.u = { uZeit: gartenZeit, uMitte: { value: new T.Vector3() }, uKatze: { value: new T.Vector3() }, tMaske: { value: maske }, uWelt: { value: new T.Vector4(welt.x0, welt.z0, B, H) }, uRadius: { value: 8 } };
    // ein Büschel = 4 Halme
    const pos = [], hoehe = [], ix = [];
    for (let i = 0; i < 4; i++) {
      const w = i * 1.7 + 0.4, x = Math.cos(w * 2.3) * 0.045, z = Math.sin(w * 3.1) * 0.045, h = 0.075 + (i * 37 % 11) / 11 * 0.065, dx = Math.cos(w), dz = Math.sin(w), b = 0.0052, n = pos.length / 3, kx = -dz * 0.028, kz = dx * 0.028;
      pos.push(x - dx * b, 0, z - dz * b, x + dx * b, 0, z + dz * b, x - dx * b * 0.8 + kx * 0.3, h * 0.55, z - dz * b * 0.8 + kz * 0.3, x + dx * b * 0.8 + kx * 0.3, h * 0.55, z + dz * b * 0.8 + kz * 0.3, x + kx, h, z + kz);
      hoehe.push(0, 0, 0.55, 0.55, 1); ix.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
    }
    const mach = (pos, hoehe, ix, menge, farbe) => {
      const k = new T.InstancedBufferGeometry(); k.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); k.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); k.setAttribute('aH', new T.Float32BufferAttribute(hoehe, 1));
      if (farbe) k.setAttribute('color', new T.Float32BufferAttribute(farbe, 3)); k.setIndex(ix); k.instanceCount = menge;
      const ort = new Float32Array(menge * 4); for (let i = 0; i < ort.length; i++) ort[i] = Math.random(); k.setAttribute('aOrt', new T.InstancedBufferAttribute(ort, 4)); return k;
    };
    const mat = blume => {
      const m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, side: T.DoubleSide, vertexColors: blume, envMapIntensity: 0.6 });
      m.onBeforeCompile = s => {
        ohneRueckseite(s); Object.assign(s.uniforms, this.u);
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          attribute float aH; attribute vec4 aOrt; uniform float uZeit, uRadius; uniform vec3 uMitte, uKatze; uniform vec4 uWelt; uniform sampler2D tMaske; varying vec3 vG; varying float vH;`)
          .replace('#include <begin_vertex>', `
          float d2 = uRadius * 2.0; vec2 o = mod(aOrt.xy * d2 - uMitte.xz, d2) - uRadius + uMitte.xz;
          vec2 mu = (o - uWelt.xy) / uWelt.zw; float da = texture2D(tMaske, mu).r * step(0.0, mu.x) * step(mu.x, 1.0) * step(0.0, mu.y) * step(mu.y, 1.0);
          float fern = length(o - uMitte.xz) / uRadius; float gr = step(0.5, da) * smoothstep(1.0, 0.7, fern) * (0.65 + aOrt.z * 0.75);
          float cw = cos(aOrt.w * 6.283), sw = sin(aOrt.w * 6.283); vec3 transformed = position; transformed.xz = mat2(cw, sw, -sw, cw) * transformed.xz * ${blume ? '1.0' : '(1.0 + fern * 1.3)'};
          transformed *= gr; float fl = sin(o.x * 0.7 + sin(o.y * 0.5) * 2.0) * 0.5 + 0.5; transformed.y *= 0.8 + fl * 0.45;
          float wi = sin(uZeit * 1.9 + o.x * 1.1 + o.y * 0.7) + 0.5 * sin(uZeit * 3.7 + o.x * 2.7); transformed.xz += vec2(0.8, 0.5) * wi * 0.011 * aH * aH;
          vec2 kv = o - uKatze.xz; float kd = length(kv); float weg = smoothstep(0.24, 0.06, kd) * step(abs(uKatze.y), 0.25); transformed.xz += normalize(kv + 0.001) * weg * 0.07 * aH; transformed.y *= 1.0 - weg * 0.65;
          transformed.xz += o; vH = aH;
          vG = mix(vec3(${farben[0]}), vec3(${farben[1]}), aH * (0.65 + 0.35 * aOrt.z)); vG = mix(vG, vG * vec3(1.45, 1.12, 0.6), fl * 0.35 * aH);`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG; varying float vH;')
          .replace('#include <color_fragment>', blume ? '#include <color_fragment>' : 'diffuseColor.rgb = vG;')
          .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * reflectedLight.directDiffuse * vec3(0.5, 0.6, 0.15) * vH;\n#include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => 'gras' + blume + farben; return m;
    };
    this.halme = new T.Mesh(mach(pos, hoehe, ix, menge), mat(false));
    // Gänseblümchen und kleine gelbe Blumen
    const bp = [], bh = [], bi = [], bf = [], V = (x, y, z, h, f) => { bp.push(x, y, z); bh.push(h); bf.push(...f); return bp.length / 3 - 1; };
    { const gr = [0.12, 0.26, 0.04], ws = [0.95, 0.93, 0.9], ge = [0.95, 0.55, 0.03], y = 0.13, s = [V(-0.002, 0, 0, 0, gr), V(0.002, 0, 0, 0, gr), V(0, y, 0, 1, gr)]; bi.push(...s);
      for (let i = 0; i < 9; i++) { const w = i / 9 * 6.283, b = 0.2, r = 0.021; bi.push(V(Math.cos(w) * 0.004, y, Math.sin(w) * 0.004, 1, ws), V(Math.cos(w - b) * r, y + 0.004, Math.sin(w - b) * r, 1, ws), V(Math.cos(w + b) * r, y + 0.004, Math.sin(w + b) * r, 1, ws)); }
      const m = V(0, y + 0.007, 0, 1, ge); for (let i = 0; i < 7; i++) { const w = i / 7 * 6.283, u = (i + 1) / 7 * 6.283; bi.push(m, V(Math.cos(w) * 0.0075, y + 0.003, Math.sin(w) * 0.0075, 1, ge), V(Math.cos(u) * 0.0075, y + 0.003, Math.sin(u) * 0.0075, 1, ge)); } }
    this.blumen = new T.Mesh(mach(bp, bh, bi, 420, bf), mat(true));
    for (const o of [this.halme, this.blumen]) { o.frustumCulled = false; o.receiveShadow = true; o.castShadow = false; scene.add(o); }
  }
  schritt(kamera, katze) {
    const k = this.u.uMitte.value, r = this.u.uRadius.value; kamera.getWorldDirection(k); k.y = 0; k.normalize().multiplyScalar(r * 0.62).add(kamera.position);
    this.u.uKatze.value.copy(katze);
    this.halme.visible = this.blumen.visible = kamera.position.y > -0.3 && kamera.position.y < 9;
  }
}

// ---------- Wasser ----------
const LICHT = `
  float kaustik(vec2 p, float t) { mat2 m = mat2(-.67, -.74, .74, -.67); float a = 1.; for (int i = 0; i < 3; i++) { p = m * p * (1. + float(i) * .22); vec2 q = p + vec2(sin(p.y * 1.7 + t), cos(p.x * 1.5 - t * 1.1)); a = min(a, length(fract(q * .8 + t * .1) - .5)); } return pow(a * 2.1, 5.) ; }`;
let wasserM = null, beckenM = null;
export function wasserMat() {
  if (wasserM) return wasserM;
  wasserM = new T.MeshStandardMaterial({ color: '#1E9AC4', transparent: true, opacity: 0.5, roughness: 0.04, metalness: 0, depthWrite: false, side: T.DoubleSide, envMapIntensity: 1.5 });
  wasserM.onBeforeCompile = s => {
    s.uniforms.uZeit = gartenZeit;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform float uZeit;
      float wl(vec2 p) { float h = 0., a = 1., w = 0.; for (int i = 0; i < 6; i++) { vec2 d = vec2(cos(w), sin(w)); float x = dot(p, d) * 3.2 / a + uZeit * (1. + float(i) * .22); h += exp(sin(x) - 1.) * a; p -= d * cos(x) * .02; a *= .74; w += 2.4; } return h; }`)
      .replace('#include <normal_fragment_maps>', `{ float e = .02, h0 = wl(vW.xz), hx = wl(vW.xz + vec2(e, 0.)), hz = wl(vW.xz + vec2(0., e));
        vec3 wn = normalize(vec3(-(hx - h0) / e * .03, 1., -(hz - h0) / e * .03)); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz) * faceDirection; }`)
      .replace('#include <opaque_fragment>', `{ float fr = pow(1. - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 4.); diffuseColor.a = mix(.34, .93, fr); }\n#include <opaque_fragment>`);
  };
  return wasserM;
}
// Pool-Mosaik mit Lichtnetzen, die über den Boden tanzen
export function beckenMat() {
  if (beckenM) return beckenM;
  beckenM = belag('mosaik');
  beckenM.onBeforeCompile = s => {
    s.uniforms.uZeit = gartenZeit;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uZeit;' + LICHT)
      .replace('#include <opaque_fragment>', `{ float k = kaustik(vW.xz * 1.5 + vW.y * .7, uZeit * .8); float nass = smoothstep(-.1, -.3, vW.y) + step(2., vW.y); outgoingLight *= mix(vec3(1.), vec3(.62, .92, 1.02), clamp(nass, 0., 1.)); outgoingLight += diffuseColor.rgb * vec3(.7, 1., .95) * k * .55 * clamp(nass, 0., 1.); }\n#include <opaque_fragment>`);
  };
  return beckenM;
}

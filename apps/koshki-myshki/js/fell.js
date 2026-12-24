// Flauschiges Fell: über die Haut kommen viele hauchdünne Schichten übereinander.
// Auf jeder Schicht sind nur kleine Punkte zu sehen – zusammen sehen sie aus wie einzelne Haare.
import * as THREE from '../vendor/three.js';
import { knete, abstand } from './formen.js';
const T = THREE;

export const fellZeit = { value: 0 };
let SCHICHTEN = 14;
export function setzeSchichten(n) { SCHICHTEN = n; }

// Aus einer Haut (mit Attributen: aLang = Haarlänge, aStrich = Haarrichtung, aMuster = Farbanteile) das Fell machen
function schichtGeo(geo, n) {
  const g = new T.InstancedBufferGeometry();
  g.index = geo.index; for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]);
  g.instanceCount = n;
  g.setAttribute('aSchicht', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => (i + 1) / n)), 1));
  return g;
}
function fellShader(mat, farben, { schichten, dichte, lang }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uF: { value: farben[0] }, uH: { value: farben[1] }, uD: { value: farben[2] }, uZeit: fellZeit, uDichte: { value: dichte }, uLang: { value: lang } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aLang; attribute vec3 aStrich; attribute vec3 aMuster; ${schichten ? 'attribute float aSchicht;' : ''}
      uniform float uLang, uZeit; varying vec3 vHaar; varying vec3 vMuster; varying float vS;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vHaar = position / uLang; vMuster = aMuster; vS = ${schichten ? 'aSchicht' : '0.0'};
      { float l = aLang * uLang; vec3 st = aStrich + vec3(sin(uZeit * 1.7 + position.z / uLang * 9.0), 0.0, cos(uZeit * 1.3 + position.y / uLang * 8.0)) * 0.05;
        transformed += normalize(normal + st * (0.25 + vS * 0.95)) * l * vS; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uF, uH, uD; uniform float uDichte; varying vec3 vHaar; varying vec3 vMuster; varying float vS;
      float h13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <color_fragment>', `
      vec3 hp = vHaar * uDichte; vec3 hz = floor(hp); float hr = h13(hz);
      vec3 hf = fract(hp) - 0.5 - (vec3(h13(hz + 7.1), h13(hz + 3.7), h13(hz + 1.3)) - 0.5) * 0.35;
      vec3 fc = uF * vMuster.x + uH * vMuster.y + uD * vMuster.z;
      float gr = h13(floor(vHaar * uDichte * 0.28));
      fc *= mix(0.82, 1.13, hr) * mix(0.92, 1.06, gr);
      fc *= mix(0.5, 1.16, pow(vS, 0.7));                 // unten zwischen den Haaren ist es dunkler
      diffuseColor.rgb = fc;
      ${schichten ? `float radius = 0.62 * (1.0 - vS * mix(0.55, 0.95, hr)); float hd = length(hf);
      float aa = max(fwidth(hd), 0.04); float al = smoothstep(radius + aa, radius - aa, hd);
      float weit = smoothstep(0.35, 1.2, fwidth(hp.x) + fwidth(hp.y) + fwidth(hp.z));
      al = mix(al, 1.0 - vS * 0.9, weit * 0.75);
      diffuseColor.a = al; if (al < 0.12) discard;` : ''}`)
      .replace('#include <opaque_fragment>', `
      { float rl = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.5);
        outgoingLight += fc * rl * (0.25 + 0.9 * reflectedLight.directDiffuse + 0.5 * reflectedLight.indirectDiffuse) * ${schichten ? 'vS' : '0.4'}; }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'fell' + schichten;
  return mat;
}
// haut + Fell als zwei bewegliche Netze am selben Skelett
export function fellNetze(geo, skelett, farben, { dichte = 330, lang = 1, n = SCHICHTEN } = {}) {
  const basis = new T.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.6 });
  const haut = new T.SkinnedMesh(geo, fellShader(basis, farben, { schichten: false, dichte, lang }));
  haut.castShadow = haut.receiveShadow = true; haut.frustumCulled = false;
  const m = new T.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.6, alphaToCoverage: true });
  const fell = new T.SkinnedMesh(schichtGeo(geo, n), fellShader(m, farben, { schichten: true, dichte, lang }));
  fell.receiveShadow = true; fell.frustumCulled = false;
  if (skelett) { haut.bind(skelett, new T.Matrix4()); fell.bind(skelett, new T.Matrix4()); }
  return [haut, fell];
}

// ---------- Die Katze ----------
const spiegel = t => [t, { ...t, a: [-t.a[0], t.a[1], t.a[2]], ...(t.b ? { b: [-t.b[0], t.b[1], t.b[2]] } : {}), k: t.kr ?? t.k }];
const weich = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
// Knochen: 0 Körper, 1 Kopf, 2–5 Beine oben (vl, vr, hl, hr), 6–9 Beine unten, 10–16 Schwanz
const GELENK = [[0, 0, 0], [0, 0.31, 0.2],
  [0.044, 0.18, 0.112], [-0.044, 0.18, 0.112], [0.046, 0.185, -0.12], [-0.046, 0.185, -0.12],
  [0.044, 0.095, 0.112], [-0.044, 0.095, 0.112], [0.052, 0.098, -0.09], [-0.052, 0.098, -0.09]];
const SW = [0, 0.235, -0.185], SL = 0.05;
for (let i = 0; i < 7; i++) GELENK.push([SW[0], SW[1] + i * SL, SW[2]]);

const KOERPER = [
  { a: [0, 0.2, 0.075], r: [0.064, 0.072, 0.09], k: 0, weich: 0.05 },
  { a: [0, 0.2, -0.02], r: [0.063, 0.064, 0.12], k: 0, weich: 0.05 },
  { a: [0, 0.207, -0.115], r: [0.06, 0.066, 0.072], k: 0, weich: 0.05 },
  { a: [0, 0.225, 0.105], b: [0, 0.285, 0.17], r: 0.058, r2: 0.048, k: 0, weich: 0.045 },
  ...spiegel({ a: [0.034, 0.195, 0.1], r: [0.03, 0.052, 0.04], k: 2, kr: 3, weich: 0.035 }),
  ...spiegel({ a: [0.044, 0.165, 0.11], b: [0.044, 0.095, 0.112], r: 0.026, r2: 0.0195, k: 2, kr: 3, weich: 0.02 }),
  ...spiegel({ a: [0.044, 0.095, 0.112], b: [0.044, 0.03, 0.114], r: 0.0195, r2: 0.0165, k: 6, kr: 7, weich: 0.012 }),
  ...spiegel({ a: [0.044, 0.018, 0.124], r: [0.022, 0.0175, 0.028], k: 6, kr: 7, weich: 0.012 }),
  ...spiegel({ a: [0.042, 0.178, -0.118], r: [0.036, 0.058, 0.056], k: 4, kr: 5, weich: 0.035 }),
  ...spiegel({ a: [0.047, 0.155, -0.108], b: [0.052, 0.1, -0.092], r: 0.036, r2: 0.0215, k: 4, kr: 5, weich: 0.02 }),
  ...spiegel({ a: [0.052, 0.1, -0.092], b: [0.05, 0.062, -0.142], r: 0.021, r2: 0.0165, k: 8, kr: 9, weich: 0.012 }),
  ...spiegel({ a: [0.05, 0.062, -0.142], b: [0.05, 0.022, -0.128], r: 0.0165, r2: 0.0155, k: 8, kr: 9, weich: 0.012 }),
  ...spiegel({ a: [0.05, 0.017, -0.11], r: [0.021, 0.0165, 0.031], k: 8, kr: 9, weich: 0.012 }),
];
const KOPF = [
  { a: [0, 0.317, 0.196], r: [0.083, 0.07, 0.074], k: 1, weich: 0.03 },
  ...spiegel({ a: [0.04, 0.294, 0.214], r: [0.044, 0.037, 0.046], k: 1, weich: 0.03 }),
  ...spiegel({ a: [0.0155, 0.2835, 0.266], r: [0.0215, 0.0155, 0.0205], k: 1, weich: 0.016 }),
  { a: [0, 0.333, 0.25], b: [0, 0.3, 0.278], r: 0.018, r2: 0.0115, k: 1, weich: 0.022 },
  { a: [0, 0.267, 0.256], r: [0.0175, 0.012, 0.016], k: 1, weich: 0.014 },
  // Ohren: flache Tüten, vorne ausgehöhlt
  ...spiegel({ a: [0.05, 0.362, 0.184], b: [0.069, 0.427, 0.18], r: 0.036, r2: 0.005, flach: [1, 1, 2.1], k: 1, weich: 0.018 }),
  ...spiegel({ a: [0.051, 0.372, 0.204], b: [0.068, 0.415, 0.194], r: 0.022, r2: 0.003, flach: [1, 1, 1.5], k: 1, weich: 0.006, weg: true }),
  // Augenhöhlen
  ...spiegel({ a: [0.036, 0.326, 0.274], r: 0.0185, k: 1, weich: 0.014, weg: true }),
];
const SCHWANZ = Array.from({ length: 6 }, (_, i) => ({ a: [0, SW[1] + i * SL, SW[2]], b: [0, SW[1] + (i + 1) * SL, SW[2]], r: 0.0165 - i * 0.0004, r2: 0.0165 - (i + 1) * 0.0004, k: 10 + i, weich: 0.01 }));

const OHR_LOCH = { a: [0.051, 0.372, 0.204], b: [0.068, 0.415, 0.194], r: 0.022, r2: 0.003, flach: [1, 1, 1.5] };
function hautBauen(teile, zelle) {
  const g = knete(teile, zelle), p = g.attributes.position, nn = g.attributes.normal, n = p.count;
  const lang = new Float32Array(n), strich = new Float32Array(n * 3), mus = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const fest = teile.filter(t => !t.weg);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(x), N = [nn.getX(i), nn.getY(i), nn.getZ(i)];
    // Knochen: je näher ein Teil, desto mehr bestimmt sein Knochen
    const naeh = new Map(); let best = null, bd = 1e9;
    for (const t of fest) { const d = abstand(t, x, y, z); if (d < bd) { bd = d; best = t; } if (!naeh.has(t.k) || naeh.get(t.k) > d) naeh.set(t.k, d); }
    const liste = [...naeh].map(([k, d]) => [k, Math.exp(-(d - bd) / 0.009)]).sort((a, b) => b[1] - a[1]).slice(0, 4), su = liste.reduce((s, e) => s + e[1], 0);
    liste.forEach(([k, w], j) => { si[i * 4 + j] = k; sw[i * 4 + j] = w / su; });
    const k = best.k, bein = k >= 2 && k <= 9 && y < 0.17, schw = k >= 10;
    // Fellmuster: H = helle Stellen, D = dunkle Streifen
    let H = 0, D = 0, L = 0.013, S = [0, -0.35, -1];
    if (k === 1) {
      const vorn = weich(0.235, 0.255, z), ohr = weich(0.362, 0.378, y);
      H = Math.max(vorn * weich(0.306, 0.297, y) * weich(0.043, 0.032, ax), weich(0.28, 0.262, y) * weich(0.16, 0.2, z));
      H = Math.max(H, weich(0.012, 0.005, ax) * weich(0.23, 0.245, z) * weich(0.35, 0.32, y) * 0.85);
      H = Math.max(H, 0.8 * vorn * weich(0.007, 0.002, Math.abs(Math.hypot((ax - 0.036) / 1.2, (y - 0.326) / 0.95) - 0.0215)));
      const stirn = weich(0.338, 0.348, y) * weich(0.374, 0.36, y) * weich(0.17, 0.215, z);
      D = stirn * weich(0.1, 0.5, Math.sin(ax * 250 + 1.6 + (y - 0.35) * 40));
      D = Math.max(D, weich(0.055, 0.066, ax) * weich(0.23, 0.2, z) * weich(0.35, 0.33, y) * weich(0.35, 0.7, Math.sin(y * 260 + z * 60)));
      if (ohr > 0) { const innen = abstand(OHR_LOCH, ax, y, z) < 0.0018; H = Math.max(H * (1 - ohr), innen ? 0.8 * ohr : 0); D = Math.max(D * (1 - ohr), ohr * (innen ? 0 : 0.35 + 0.65 * weich(0.4, 0.425, y))); }
      const backe = weich(0.045, 0.075, ax) * weich(0.325, 0.29, y) * weich(0.26, 0.21, z);
      L = 0.0065 + backe * 0.013 + weich(0.2, 0.15, z) * 0.005 - weich(0.245, 0.27, z) * 0.0035; if (ohr > 0.4) L = 0.0035;
      L *= 1 - 0.7 * weich(0.028, 0.018, Math.hypot(ax - 0.038, y - 0.328)) * vorn;
      const dx = x, dy = y - 0.3, dz = z - 0.285, l = Math.hypot(dx, dy, dz) || 1; S = [dx / l * 1.1, dy / l * 0.6 - 0.25, dz / l * 1.1];
    } else if (schw) {
      const t = (y - SW[1]) / 0.3; L = 0.017 + 0.007 * Math.sin(Math.min(1, t) * Math.PI); S = [0, 1.1, 0];
      D = Math.max(weich(0.1, 0.5, Math.sin(t * 33 - 0.9)), weich(0.8, 0.88, t)); H = weich(0.3, 0.8, N[2]) * (1 - D) * 0.35;
    } else {
      const bauch = weich(0.158, 0.138, y) * weich(-0.4, -0.75, N[1]), brust = weich(0.125, 0.155, z) * weich(0.05, 0.032, ax) * weich(0.285, 0.26, y) * weich(-0.2, 0.25, N[2]);
      H = Math.max(bauch, brust); L = 0.0135 + brust * 0.011 + bauch * 0.006 + weich(-0.1, -0.16, z) * 0.004;
      const welle = Math.sin(z * 118 + Math.sin(y * 42 + z * 12) * 1.15 + (0.24 - y) * 9);
      D = weich(0.12, 0.62, welle) * weich(0.148, 0.18, y) * weich(0.135, 0.1, z);
      D = Math.max(D, weich(0.012, 0.007, ax) * weich(0.25, 0.262, y) * weich(0.1, 0.07, z));
      if (bein) {
        S = [0, -1.1, -0.1]; L = 0.0045 + weich(0.05, 0.16, y) * 0.0075; const pfote = weich(k % 4 < 2 && z < 0 ? 0.052 : 0.058, 0.046, y);
        D = weich(0.35, 0.75, Math.sin(y * 210 + 1)) * weich(0.055, 0.075, y) * 0.85 * (N[2] > -0.4 || z < 0 ? 1 : 0.4); H = pfote; L = L * (1 - pfote) + 0.0042 * pfote;
      }
    }
    D *= 1 - H; H = Math.min(1, H);
    lang[i] = L; mus.set([1 - H - D, H, D], i * 3);
    const q = S[0] * N[0] + S[1] * N[1] + S[2] * N[2]; strich.set([S[0] - N[0] * q, S[1] - N[1] * q, S[2] - N[2] * q], i * 3);
  }
  g.setAttribute('aLang', new T.BufferAttribute(lang, 1)); g.setAttribute('aStrich', new T.BufferAttribute(strich, 3)); g.setAttribute('aMuster', new T.BufferAttribute(mus, 3));
  g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
  return g;
}

// Katzenauge: bunte Iris mit Schlitz-Pupille (selbst gemalt)
function augenTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const r = g.createRadialGradient(128, 128, 14, 128, 128, 122);
  r.addColorStop(0, '#E9F28A'); r.addColorStop(0.45, '#A6CF4A'); r.addColorStop(0.8, '#5E9A34'); r.addColorStop(0.92, '#27491C'); r.addColorStop(1, '#120C08');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283; g.strokeStyle = `rgba(${i % 2 ? '255,255,190' : '40,80,20'},.22)`; g.lineWidth = 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34); g.lineTo(128 + Math.cos(a) * (84 + i % 5 * 5), 128 + Math.sin(a) * (84 + i % 5 * 5)); g.stroke(); }
  g.fillStyle = '#060505'; g.beginPath(); g.ellipse(128, 128, 36, 84, 0, 0, 6.283); g.fill();
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(92, 82, 19, 0, 6.283); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(160, 166, 9, 0, 6.283); g.fill();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function baueFellkatze() {
  const std = (color, roughness = 0.5) => new T.MeshStandardMaterial({ color, roughness });
  // Farben, die man in der Garderobe umfärben kann (garderobe.js setzt .color)
  const stoff = { fell: std('#E8913A'), hell: std('#FBE3C4'), dunkel: std('#B8641F') };
  const wurzel = new T.Group();
  const kn = GELENK.map(() => new T.Bone()), [koerper, kopf] = kn;
  const ELTERN = [-1, 0, 0, 0, 0, 0, 2, 3, 4, 5, 0, 10, 11, 12, 13, 14, 15];
  kn.forEach((b, i) => { const e = ELTERN[i], g = GELENK[i], q = e < 0 ? [0, 0, 0] : GELENK[e]; b.position.set(g[0] - q[0], g[1] - q[1], g[2] - q[2]); (e < 0 ? wurzel : kn[e]).add(b); });
  wurzel.updateMatrixWorld(true);
  const skelett = new T.Skeleton(kn);
  const geo = T.mergeGeometries([hautBauen(KOERPER, 0.0084), hautBauen(KOPF, 0.0058), hautBauen(SCHWANZ, 0.0078)]);
  for (const m of fellNetze(geo, skelett, [stoff.fell.color, stoff.hell.color, stoff.dunkel.color])) wurzel.add(m);
  // Augen, Nase, Mund, Schnurrhaare (hängen am Kopf)
  const glanz = new T.MeshPhysicalMaterial({ map: augenTex(), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 });
  const augen = [-1, 1].map(s => {
    const g = new T.Group(); g.position.set(s * 0.036, 0.0155, 0.0515); g.rotation.set(-0.06, s * 0.3, 0); kopf.add(g);
    const lid = new T.Mesh(new T.SphereGeometry(0.0204, 24, 18), std('#2A1710', 0.6)); lid.scale.set(1.07, 0.96, 0.93); lid.rotation.z = s * 0.25; g.add(lid);
    const a = new T.Mesh(new T.SphereGeometry(0.0197, 28, 20), glanz); const uv = a.geometry.attributes.uv, p = a.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 0.0394 * 1.04, 0.5 + p.getY(i) / 0.0394 * 1.04);
    a.geometry.translate(0, 0, 0.0014); g.add(a); return a;
  });
  const rosa = new T.MeshPhysicalMaterial({ color: '#E8808E', roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const nase = new T.Mesh(new T.SphereGeometry(0.0088, 18, 12), rosa); nase.scale.set(1.15, 0.78, 0.7);
  { const p = nase.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 0.0088; p.setX(i, p.getX(i) * (0.72 + 0.34 * t)); } nase.geometry.computeVertexNormals(); }
  nase.position.set(0, -0.0125, 0.0905); kopf.add(nase);
  const maul = new T.Group(); maul.position.set(0, -0.0262, 0.0855); kopf.add(maul);
  const mundM = std('#6B2B2B', 0.7);
  for (const s of [-1, 1]) { const b = new T.Mesh(new T.TorusGeometry(0.0085, 0.0011, 6, 12, Math.PI * 0.8), mundM); b.position.set(s * 0.0083, 0.0035, 0.0015); b.rotation.set(-0.1, s * 0.35, Math.PI * 1.1); maul.add(b); }
  const haar = new T.MeshBasicMaterial({ color: '#F4EFE6' });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const k = new T.QuadraticBezierCurve3(new T.Vector3(s * 0.022, -0.021 - i * 0.0035, 0.072), new T.Vector3(s * 0.07, -0.008 - i * 0.012, 0.07), new T.Vector3(s * 0.112, -0.016 - i * 0.017, 0.044));
    const b = new T.Mesh(new T.TubeGeometry(k, 8, 0.0006, 4), haar); kopf.add(b);
  }
  kopf.traverse(m => { if (m.isMesh) m.receiveShadow = true; });
  return { wurzel, koerper, kopf, beine: kn.slice(2, 6), unten: kn.slice(6, 10), schwanz: kn.slice(10, 17), augen, maul, stoff };
}

// ---------- Der Hund ----------
// Das fertige 3D-Modell ist eckig: erst die Kanten glätten, dann bekommt auch er ein Fell.
export function hundeFell(modell, groesse) {
  const netze = []; modell.traverse(o => { if (o.isSkinnedMesh) netze.push(o); });
  const ecken = new Map(), v = new T.Vector3(), w = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
  const punkt = (g, i) => v.fromBufferAttribute(g.attributes.position, i), key = p => [p.x, p.y, p.z].map(q => Math.round(q * 3000)).join();
  let lo = Infinity, hi = -Infinity, alt = netze.map(o => o.geometry);
  for (const g of alt) {
    const ix = g.index, n = ix ? ix.count : g.attributes.position.count;
    for (let i = 0; i < n; i += 3) {
      const e = [0, 1, 2].map(k => punkt(g, ix ? ix.getX(i + k) : i + k).clone()); a.subVectors(e[1], e[0]); b.subVectors(e[2], e[0]); a.cross(b);
      for (const p of e) { const k = key(p); if (!ecken.has(k)) ecken.set(k, new T.Vector3()); ecken.get(k).add(a); for (const q of [p.x, p.y, p.z]) { lo = Math.min(lo, q); hi = Math.max(hi, q); } }
    }
  }
  modell.updateWorldMatrix(true, true);
  const box = new T.Box3().setFromObject(modell), s = box.getSize(new T.Vector3()), meter = (hi - lo) / Math.max(s.x, s.y, s.z);     // Modell-Einheiten pro Meter
  for (const o of netze) {
    const g = o.geometry, p = g.attributes.position, n = p.count, nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { w.copy(ecken.get(key(punkt(g, i))) || w.set(0, 1, 0)).normalize(); nor.set([w.x, w.y, w.z], i * 3); }
    g.setAttribute('normal', new T.BufferAttribute(nor, 3));
    o.material.metalness = 0; o.material.roughness = 0.8; o.receiveShadow = true;
    if (/Eyes|Black/.test(o.material.name)) { o.material.roughness = 0.2; continue; }
    const pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) punkt(g, i).toArray(pos, i * 3);
    const f = new T.BufferGeometry(); f.setIndex(g.index); f.setAttribute('position', new T.BufferAttribute(pos, 3)); f.setAttribute('normal', g.attributes.normal); f.setAttribute('skinIndex', g.attributes.skinIndex); f.setAttribute('skinWeight', g.attributes.skinWeight);
    f.setAttribute('aLang', new T.BufferAttribute(new Float32Array(n).fill(0.011), 1)); f.setAttribute('aStrich', new T.BufferAttribute(new Float32Array(n * 3), 3)); f.setAttribute('aMuster', new T.BufferAttribute(new Float32Array(n * 3).map((_, i) => i % 3 ? 0 : 1), 3));
    const c = o.material.color.clone().multiplyScalar(1.5);
    const [, fell] = fellNetze(f, null, [c, c, c], { lang: meter, dichte: 260, n: Math.min(10, SCHICHTEN) });
    fell.bind(o.skeleton, o.bindMatrix); fell.position.copy(o.position); fell.quaternion.copy(o.quaternion); fell.scale.copy(o.scale); o.material.color.multiplyScalar(0.8); o.parent.add(fell);
  }
}

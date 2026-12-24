// Menschen, aus weichen Formen geknetet: Oma, Opa, das Kind und die Leute auf der Straße.
import * as THREE from '../vendor/three.js';
import { knetfigur, meterUV } from './formen.js';
import { bilder } from './texturen.js';
import { mat } from './modelle.js';
const T = THREE;

let hautM, stoffM;
const mHaut = () => hautM || (hautM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }));
const mStoff = () => stoffM || (stoffM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, ...bilder('stoff') }));
const doppelt = l => l.flatMap(t => [t, { ...t, a: [-t.a[0], t.a[1], t.a[2]], ...(t.b ? { b: [-t.b[0], t.b[1], t.b[2]] } : {}) }]);
const cache = new Map();
let GROB = 1.12;                                              // größer = weniger Dreiecke (für Leute, die man nur von weitem sieht)
export function setzeGrob(v) { GROB = v; }
function netz(key, teile, zelle, stoff, maler) {
  key += GROB; zelle *= GROB;
  if (!cache.has(key)) { let g = knetfigur(teile(), zelle, Math.min(0.0045, zelle * 0.35), maler); if (stoff) { const n = g.attributes.normal; g = meterUV(g.toNonIndexed(), 1); } cache.set(key, g); }
  const m = new T.Mesh(cache.get(key), stoff ? mStoff() : mHaut()); m.castShadow = m.receiveShadow = true; return m;
}
const schnitt = y => ({ weg: true, weich: 0.012, a: [0, 0, 0], fn: (_, h) => y - 0 > -9 ? h - y : 1 });      // unten gerade abschneiden

const FRISUR = {
  dutt: h => [{ a: [0, 0.05, -0.03], r: [0.129, 0.115, 0.118], f: h, weich: 0.015 }, ...doppelt([{ a: [0.094, 0.055, 0.035], r: [0.042, 0.052, 0.05], f: h, weich: 0.02 }]), { a: [0, 0.165, -0.055], r: [0.06, 0.052, 0.06], f: h, weich: 0.014 }],
  kranz: h => [...doppelt([{ a: [0.108, 0.006, -0.028], r: [0.028, 0.045, 0.058], f: h, weich: 0.02 }]), { a: [0, -0.005, -0.095], r: [0.092, 0.052, 0.045], f: h, weich: 0.03 }],
  kurz: h => [{ a: [0, 0.06, -0.026], r: [0.126, 0.106, 0.114], f: h, weich: 0.012 }, { a: [0.03, 0.128, 0.052], r: [0.075, 0.036, 0.05], f: h, weich: 0.03 }, ...doppelt([{ a: [0.112, 0.03, -0.005], r: [0.018, 0.045, 0.035], f: h, weich: 0.02 }])],
  lang: h => [{ a: [0, 0.055, -0.03], r: [0.13, 0.112, 0.118], f: h, weich: 0.012 }, ...doppelt([{ a: [0.108, 0.03, 0.01], b: [0.112, -0.14, -0.025], r: 0.036, r2: 0.03, f: h, weich: 0.03 }, { a: [0.05, 0.115, 0.06], r: [0.06, 0.035, 0.045], f: h, weich: 0.02 }]), { a: [0, -0.06, -0.085], r: [0.1, 0.125, 0.045], f: h, weich: 0.04 }],
  wuschel: h => [{ a: [0, 0.055, -0.025], r: [0.128, 0.105, 0.115], f: h, weich: 0.012 }, ...[[0.06, 0.12, 0.05], [-0.05, 0.128, 0.055], [0, 0.15, 0.0], [0.085, 0.1, -0.02], [-0.085, 0.1, -0.02], [-0.095, 0.05, 0.03], [0.098, 0.05, 0.03], [0, 0.1, 0.078]].map(a => ({ a, r: 0.04, f: h, weich: 0.018 }))],
  keine: () => [],
};
let augeT;
function auge() {
  if (augeT) return augeT; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const k = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  g.fillStyle = '#FBF9F4'; g.fillRect(0, 0, 128, 128); k(64, 64, 38, '#3B2A1C'); k(64, 64, 34, '#6E4A2B'); k(64, 72, 22, '#95683E'); k(64, 64, 19, '#0E0A08'); k(52, 50, 10, '#fff'); k(76, 78, 4, '#ffffffaa');
  augeT = new T.CanvasTexture(c); augeT.colorSpace = T.SRGBColorSpace; return augeT;
}
const augM = {};
// Kopf: Mitte bei 0,0,0, ungefähr 27 cm hoch
export function kopf(o) {
  const g = new T.Group(), h = o.haut, rot = '#' + new T.Color(h).lerp(new T.Color('#E8604C'), 0.33).getHexString();
  const lippe = '#' + new T.Color(h).lerp(new T.Color('#B03A3A'), 0.55).getHexString(), haar = o.haar || '#7A4A24';
  g.add(netz('kopf' + JSON.stringify([h, haar, o.frisur, o.bart, o.kind]), () => [
    { a: [0, 0.022, -0.006], r: [0.114, 0.128, 0.12], f: h }, { a: [0, -0.058, 0.02], r: o.kind ? [0.094, 0.066, 0.088] : [0.084, 0.076, 0.086], f: h, weich: 0.05 },
    ...doppelt([{ a: [0.056, -0.034, 0.072], r: 0.038, f: rot, weich: 0.03, vor: -0.004 }, { a: [0.118, -0.006, -0.008], r: [0.014, 0.031, 0.021], f: h, weich: 0.012 }]),
    { a: [0, 0.02, 0.112], b: [0, -0.014, 0.13], r: 0.011, r2: o.kind ? 0.016 : 0.023, f: h, weich: 0.018 }, { a: [0, -0.108, 0.058], r: 0.026, f: h, weich: 0.03 },
    { a: [0, -0.1, -0.012], b: [0, -0.2, -0.018], r: 0.052, r2: 0.056, f: h, weich: 0.03 },
    ...doppelt([{ a: [0.043, 0.02, 0.142], r: 0.026, weg: true, weich: 0.02 }]),
    ...FRISUR[o.frisur || 'kurz'](haar),
    ...(o.bart ? doppelt([{ a: [0.008, -0.043, 0.128], b: [0.05, -0.058, 0.106], r: 0.017, r2: 0.008, f: o.bart, weich: 0.008 }]) : []),
  ], o.fein || 0.0085, false, (x, y, z, c) => {                         // feine Haarsträhnen
    c.multiplyScalar(1); const hc = new T.Color(haar); if (Math.abs(c.r - hc.r) + Math.abs(c.g - hc.g) + Math.abs(c.b - hc.b) < 0.03 && o.frisur !== 'keine') c.multiplyScalar(0.86 + 0.2 * Math.sin(Math.atan2(x, z + 0.02) * 26 + Math.sin(y * 40)));
  }));
  const am = augM.m || (augM.m = new T.MeshPhysicalMaterial({ map: auge(), roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04 }));
  const R = o.kind ? 0.028 : 0.0235;
  for (const s of [-1, 1]) {
    const a = new T.Mesh(augM.g || (augM.g = (() => { const k = new T.SphereGeometry(1, 22, 16), p = k.attributes.position, uv = k.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 2, 0.5 + p.getY(i) / 2); return k; })()), am);
    a.scale.set(R, R * 1.12, R * 0.8); a.position.set(s * 0.043, 0.02, 0.1); a.rotation.y = s * 0.12; g.add(a);
    const lid = new T.Mesh(augM.l || (augM.l = new T.SphereGeometry(1, 22, 8, 0, 6.2832, 0, 1.05)), mat(h, { r: 0.62 })); lid.scale.set(R * 1.12, R * 1.2, R * 0.95); lid.position.copy(a.position); lid.rotation.set(o.grummel ? 0.75 : -0.08, 0, s * (o.grummel ? 0.35 : -0.04)); g.add(lid);
    const br = new T.Mesh(augM.b || (augM.b = new T.CapsuleGeometry(0.0062, 0.034, 4, 8).rotateZ(Math.PI / 2)), mat(o.braue || haar, { r: 0.95 })); br.position.set(s * 0.045, o.grummel ? 0.054 : 0.068, 0.11); br.rotation.set(0, s * 0.35, s * (o.grummel ? 0.5 : -0.03)); br.scale.setScalar(o.alt ? 1.15 : 1); g.add(br);
  }
  const mund = new T.Mesh(new T.TorusGeometry(0.031, 0.005, 8, 20, Math.PI * 0.8), mat(lippe, { r: 0.45 })); mund.position.set(0, o.grummel ? -0.088 : -0.04, o.kind ? 0.107 : 0.1085); mund.scale.z = 1.6; mund.rotation.set(o.grummel ? 0.25 : 0.12, 0, (o.grummel ? 0 : Math.PI) + 0.314); g.add(mund);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}
// Arm: Schulter bei 0,0,0, Hand hängt unten (y ≈ −0.52·gr)
export function arm(haut, aermel, gr = 1, kurz = false) {
  const e = kurz ? 0.2 : 0.42;
  const g = new T.Group(); g.add(netz('aermel' + aermel + gr + kurz, () => [{ a: [0, 0, 0], b: [0, -e * gr, 0.012], r: 0.062 * gr, r2: 0.05 * gr, f: aermel }, { a: [0, -e * gr, 0.012], r: [0.055 * gr, 0.02 * gr, 0.055 * gr], f: aermel, weich: 0.01 }], 0.013, true));
  g.add(netz('hand' + haut + gr + kurz, () => [{ a: [0, -e * gr + 0.03, 0.01], b: [0, -0.48 * gr, 0.02], r: 0.036 * gr, r2: 0.029 * gr, f: haut }, { a: [0, -0.52 * gr, 0.024], r: [0.024 * gr, 0.042 * gr, 0.038 * gr], f: haut, weich: 0.02 },
    ...[-1.2, -0.4, 0.4, 1.2].map(i => ({ a: [0, -0.545 * gr, 0.024 + i * 0.018 * gr], b: [0.006, -0.59 * gr, 0.028 + i * 0.019 * gr], r: 0.0105 * gr, r2: 0.0085 * gr, f: haut, weich: 0.006 })), { a: [0, -0.5 * gr, 0.05 * gr], b: [0, -0.54 * gr, 0.082 * gr], r: 0.012 * gr, r2: 0.009 * gr, f: haut, weich: 0.012 }], 0.0085, false));
  return g;
}
// Bein: Hüfte bei 0,0,0, Fußsohle bei y = −lang
export function bein(hose, schuh, lang, r = 0.075, haut = null) {
  const g = new T.Group(), k = [hose, schuh, lang, r, haut].join();
  g.add(netz('bein' + k, () => [{ a: [0, 0, 0], b: [0, -lang * 0.5, 0.008], r, r2: r * 0.86, f: hose }, { a: [0, -lang * 0.5, 0.008], b: [0, -lang + 0.09, 0], r: r * 0.86, r2: r * 0.8, f: hose, weich: 0.02 }], 0.0145, !haut));
  g.add(netz('schuh' + k, () => [{ a: [0, -lang + 0.045, 0.045], r: [0.052, 0.045, 0.092], f: schuh }, { a: [0, -lang + 0.06, -0.01], r: [0.047, 0.05, 0.05], f: schuh, weich: 0.02 }, { a: [0, -lang + 0.012, 0.035], r: [0.056, 0.016, 0.112], f: '#EFE8DA', weich: 0.006 }, schnitt(-lang)], 0.0095, false));
  return g;
}
// Rumpf mit gemalter Kleidung: maler(x, y, z, farbe) malt auf ein Bild, das rund um den Körper gewickelt wird
export function rumpf(key, teile, maler, zelle = 0.016, bild = null) {
  if (!bild) return netz('rumpf' + key, teile, zelle, true, maler);
  const k = 'bild' + key;
  if (!cache.has(k)) {
    const [y0, y1] = bild, g = knetfigur(teile(), zelle).toNonIndexed(), p = g.attributes.position, uv = new Float32Array(p.count * 2), W = 768, H = 384, d = new Uint8Array(W * H * 4), c = new T.Color(), st = {};
    for (let i = 0; i < p.count; i += 3) { const u = [0, 1, 2].map(j => Math.atan2(p.getX(i + j), p.getZ(i + j)) / 6.28319 + 0.5); if (Math.max(...u) - Math.min(...u) > 0.5) u.forEach((q, j) => { if (q < 0.5) u[j] = q + 1; }); u.forEach((q, j) => { uv[(i + j) * 2] = q; uv[(i + j) * 2 + 1] = (p.getY(i + j) - y0) / (y1 - y0); }); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const w = ((x + 0.5) / W - 0.5) * 6.28319; c.set(0xffffff); maler(Math.sin(w) * 0.19, y0 + (y + 0.5) / H * (y1 - y0), Math.cos(w) * 0.19, c); c.getRGB(st, T.SRGBColorSpace); const f = 0.94 + 0.06 * ((x + y) % 2), i = (y * W + x) * 4; d[i] = st.r * 255 * f; d[i + 1] = st.g * 255 * f; d[i + 2] = st.b * 255 * f; d[i + 3] = 255; }
    const t = new T.DataTexture(d, W, H, T.RGBAFormat); t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.deleteAttribute('color'); cache.set(k, [g, new T.MeshStandardMaterial({ map: t, roughness: 0.95 })]);
  }
  const m = new T.Mesh(...cache.get(k)); m.castShadow = m.receiveShadow = true; return m;
}
export { doppelt, schnitt };
// Die Bewegung kennt nur „Füße vor/zurück“ – daraus machen wir ein schwingendes Bein
export function fussGelenk(b, lang) { return { position: { set z(v) { b.rotation.x = -v / lang * 1.5; }, get z() { return 0; } } }; }

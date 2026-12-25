// Schlange in 3D: malt den Garten, die Schlangen und das Obst.
// Die Spielregeln stehen alle in index.html – hier wird nur gemalt.
// Koordinaten: Kästchen x -> X, Kästchen y -> Z, Höhe -> Y. 1 Kästchen = 1.
import * as THREE from './vendor/three.js';

const PI = Math.PI, V3 = THREE.Vector3;
const ring = (v, n) => ((v % n) + n) % n;
const abst = (d, n) => ring(d + n / 2, n) - n / 2;      // kürzester Weg über den Rand der Welt
const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
const weich = (a, b, v) => { v = klemm((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const F = h => new THREE.Color(h);
function wuerfler(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }   // Zufall, der immer gleich ist

// ---------- Formen-Werkzeuge ----------
// Jede Form bekommt Farben an ihren Ecken; dann kann man viele Formen zu einer verkleben.
function faerbe(geo, farbe) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, c = new Float32Array(p.count * 3);
  const fest = typeof farbe === 'function' ? null : F(farbe);
  for (let i = 0; i < p.count; i++) { const f = fest || farbe(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = f.r; c[i * 3 + 1] = f.g; c[i * 3 + 2] = f.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(n)) g.deleteAttribute(n);
  return g;
}
const klebe = teile => THREE.mergeGeometries(teile);
const kugel = (r, x, y, z, farbe, fein = 16) => faerbe(new THREE.SphereGeometry(r, fein, Math.ceil(fein * 0.7)).translate(x, y, z), farbe);
const stiel = (punkte, r, farbe) => faerbe(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte.map(p => new V3(...p))), 8, r, 6), farbe);
const mische = (a, b) => { const A = F(a), B = F(b); return t => A.clone().lerp(B, klemm(t, 0, 1)); };
function drehform(profil, farbe, seiten = 32) { return faerbe(new THREE.LatheGeometry(profil.map(p => new THREE.Vector2(Math.max(0, p[0]), p[1])), seiten), farbe); }
// Gewölbtes Blatt, wächst in Richtung +X
function blatt(lang, breit, bogen, hell = '#6FD23F', dunkel = '#2F8F2B') {
  const g = new THREE.PlaneGeometry(1, 1, lang < 0.2 ? 4 : 7, 2), p = g.attributes.position, m = mische(dunkel, hell);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, v = p.getY(i) * 2;
    p.setXYZ(i, u * lang, Math.sin(u * PI * 0.8) * bogen - Math.abs(v) * -0.12 * breit - u * u * bogen * 0.7, v * breit * 0.5 * Math.pow(Math.sin(PI * klemm(u * 0.96 + 0.02, 0, 1)), 0.75));
  }
  g.computeVertexNormals();
  const vorn = faerbe(g, (x, y, z) => m(Math.abs(z) / breit * 2.4));
  const rueck = vorn.clone(); // Rückseite, damit man das Blatt von beiden Seiten sieht
  const P = rueck.attributes.position, N = rueck.attributes.normal;
  for (let i = 0; i < P.count; i += 3) { const a = [P.getX(i), P.getY(i), P.getZ(i)]; P.setXYZ(i, P.getX(i + 1), P.getY(i + 1), P.getZ(i + 1)); P.setXYZ(i + 1, ...a); }
  for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
  return klebe([vorn, rueck]);
}

// ---------- Obst ----------
const OBSTFORM = {
  '🍎'() {
    const prof = []; for (let i = 0; i <= 28; i++) { const a = PI - i / 28 * PI, r = 1 - 0.34 * Math.exp(-((a / 0.42) ** 2)) - 0.16 * Math.exp(-(((PI - a) / 0.4) ** 2)); prof.push([r * Math.sin(a) * (0.45 - 0.05 * (1 - Math.cos(a)) / 2), r * Math.cos(a) * 0.42]); }
    const rot = mische('#E3161B', '#FFB52E');
    return klebe([drehform(prof, (x, y, z) => { const w = Math.atan2(z, x); return rot(weich(0.16, 0.36, y) * (0.55 + 0.3 * Math.sin(w * 9) * Math.sin(w * 4)) + (Math.sin(w * 23) > 0.75 ? 0.1 : 0)); }, 48),
      stiel([[0, 0.22, 0], [0.02, 0.38, 0], [0.08, 0.52, 0.02]], 0.028, '#6B4020'), blatt(0.34, 0.2, 0.1).rotateY(-0.5).translate(0.03, 0.4, 0)]);
  },
  '🍒'() {
    const rot = mische('#FF3148', '#A80A26');
    const k = (x, z) => faerbe(new THREE.SphereGeometry(0.25, 24, 18).translate(x, -0.13, z), (a, b) => rot(0.5 - (b + 0.1) * 2));
    return klebe([k(-0.24, 0.08), k(0.24, 0.02), stiel([[-0.24, 0.08, 0.08], [-0.16, 0.34, 0.02], [0.06, 0.52, -0.1]], 0.022, '#5E8F2A'), stiel([[0.24, 0.08, 0.02], [0.2, 0.32, 0], [0.06, 0.52, -0.1]], 0.022, '#5E8F2A'),
      blatt(0.36, 0.22, 0.08).rotateY(0.4).translate(0.05, 0.5, -0.1)]);
  },
  '🍓'() {
    const prof = [], r = t => 0.4 * Math.pow(Math.sin(PI * Math.pow(t, 0.62)), 0.72);
    for (let i = 0; i <= 26; i++) prof.push([r(i / 26), -0.45 + i / 26 * 0.8]);
    const f = mische('#F01832', '#FF6A4A'), teile = [drehform(prof, (x, y) => f(weich(0.15, 0.36, y)), 36)];
    for (let reihe = 0; reihe < 6; reihe++) { const t = 0.2 + reihe * 0.12, n = Math.max(5, Math.round(r(t) * 28)); for (let i = 0; i < n; i++) { const w = (i + reihe % 2 / 2) / n * PI * 2; teile.push(faerbe(new THREE.SphereGeometry(0.024, 6, 5).scale(0.8, 1.35, 0.8).translate(Math.cos(w) * r(t) * 1.0, -0.45 + t * 0.8, Math.sin(w) * r(t) * 1.0), '#FFDC6B')); } }
    for (let i = 0; i < 7; i++) teile.push(blatt(0.32, 0.17, 0.07).rotateY(i / 7 * PI * 2).translate(0, 0.33, 0));
    teile.push(stiel([[0, 0.33, 0], [0.02, 0.44, 0], [0.07, 0.52, 0]], 0.026, '#4C9A2E'));
    return klebe(teile).rotateX(0.35);
  },
  '🍌'() {
    const eine = () => {
      const pos = [], nor = [], n = 24, s = 12;
      const mitte = t => { const w = -1.15 + t * 2.3; return [Math.sin(w) * 0.52, -Math.cos(w) * 0.52 + 0.4]; };
      const rad = t => 0.15 * Math.pow(Math.sin(PI * klemm(0.06 + t * 0.9, 0, 1)), 0.55) * (t > 0.93 ? 0.5 : 1);
      const p = (i, j) => { const t = i / n, w = -1.15 + t * 2.3, a = j / s * PI * 2, k = rad(t) * (1 + 0.05 * Math.cos(a * 5)), [x, y] = mitte(t); return [x - Math.sin(w) * Math.cos(a) * -k, y - Math.cos(w) * Math.cos(a) * k, Math.sin(a) * k]; };
      for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) pos.push(...p(i, j), ...p(i + 1, j), ...p(i, j + 1), ...p(i + 1, j), ...p(i + 1, j + 1), ...p(i, j + 1));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      for (let k = 0; k < pos.length; k += 3) { const w = klemm(Math.atan2(pos[k], 0.4 - pos[k + 1]), -1.15, 1.15), dx = pos[k] - Math.sin(w) * 0.52, dy = pos[k + 1] - (0.4 - Math.cos(w) * 0.52), l = Math.hypot(dx, dy, pos[k + 2]) || 1; nor.push(dx / l, dy / l, pos[k + 2] / l); }
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      const gelb = mische('#FFD21F', '#A9C23A');
      return faerbe(g, (x, y) => { const w = Math.atan2(x, 0.4 - y); return Math.abs(w) > 1.08 ? F('#5B3A1B') : gelb(weich(0.75, 1.1, w)); });
    };
    // Zwei Bananen nebeneinander, liegend
    return klebe([eine().rotateX(-1.15).translate(0, 0.0, 0.16), eine().scale(0.94, 0.94, 0.94).rotateX(-0.75).translate(0.03, -0.02, -0.12)]).rotateY(0.35);
  },
  '🍉'() {
    const halb = (a, i) => { const s = new THREE.Shape(); s.absarc(0, 0, a, PI, 2 * PI, false); if (i) s.absarc(0, 0, i, 2 * PI, PI, true); s.closePath(); return s; };
    const dick = (s, t, f) => faerbe(new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 28 }).translate(0, 0, -t / 2), f);
    const teile = [dick(halb(0.43), 0.24, (x, y) => mische('#FF3B4E', '#FF7A78')(weich(0.32, 0.43, Math.hypot(x, y)))), dick(halb(0.485, 0.435), 0.24, '#F3FBD0'),
      dick(halb(0.56, 0.49), 0.25, (x, y) => F(Math.sin(Math.atan2(y, x) * 18) > 0.1 ? '#1F7A32' : '#58B947'))];
    for (const [x, y] of [[-0.24, -0.12], [0, -0.1], [0.24, -0.12], [-0.13, -0.26], [0.13, -0.26]]) for (const s of [-1, 1]) teile.push(faerbe(new THREE.SphereGeometry(0.032, 8, 6).scale(0.75, 1.4, 0.5).translate(x, y, s * 0.138), '#2A1512'));
    return klebe(teile).translate(0, 0.27, 0).rotateX(-0.75);
  },
  '🍇'() {
    const teile = [], z = wuerfler(5), m = mische('#6A2BC9', '#B062FF');
    const reihen = [[4, 0.23, 0.16], [5, 0.25, 0], [4, 0.19, -0.16], [3, 0.12, -0.3], [1, 0, -0.42]];
    for (const [n, r, y] of reihen) { if (n > 3) teile.push(kugel(0.14, 0, y, 0, '#6A2BC9')); for (let i = 0; i < n; i++) { const w = i / n * PI * 2 + y * 9; teile.push(kugel(0.145, Math.cos(w) * r, y, Math.sin(w) * r, m(z()), 14)); } }
    teile.push(stiel([[0, 0.2, 0], [0, 0.38, 0], [0.07, 0.5, 0]], 0.03, '#6B8E2A'), blatt(0.4, 0.34, 0.08).rotateY(-0.4).translate(0, 0.32, 0), blatt(0.3, 0.26, 0.06).rotateY(2.6).translate(0, 0.32, 0));
    return klebe(teile).rotateX(0.75);
  },
  '🍊'() {
    const g = new THREE.SphereGeometry(0.4, 48, 34), p = g.attributes.position, m = mische('#FF8A0F', '#FFB13A');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - 0.1 * Math.exp(-((Math.acos(klemm(y / 0.4, -1, 1)) / 0.3) ** 2)) + 0.006 * Math.sin(x * 71) * Math.sin(y * 67) * Math.sin(z * 73); p.setXYZ(i, x * k, y * k * 0.94, z * k); }
    g.computeVertexNormals();
    return klebe([faerbe(g, (x, y) => m(weich(0.1, 0.4, y))), faerbe(new THREE.CylinderGeometry(0.045, 0.06, 0.05, 8).translate(0, 0.35, 0), '#5E8F2A'), blatt(0.36, 0.2, 0.09).rotateY(-0.6).translate(0.02, 0.36, 0), blatt(0.26, 0.15, 0.07).rotateY(1.9).translate(0, 0.36, 0)]);
  },
  '🥕'() {
    const prof = [[0, -0.5]]; for (let i = 1; i <= 26; i++) { const t = i / 26; prof.push([0.215 * Math.pow(t, 0.6) * (t > 0.92 ? 1 - (t - 0.92) * 4 : 1) + (i % 4 === 0 ? -0.012 : 0), -0.5 + t * 0.78]); } prof.push([0, 0.27]);
    const m = mische('#FF7A12', '#FF9A33'), teile = [drehform(prof, (x, y) => m(Math.sin(y * 24) * 0.5 + 0.5), 24)];
    for (let i = 0; i < 7; i++) { const w = i / 7 * PI * 2, r = i ? 0.2 : 0.02; teile.push(stiel([[0, 0.24, 0], [Math.cos(w) * r * 0.5, 0.42, Math.sin(w) * r * 0.5], [Math.cos(w) * r, 0.6, Math.sin(w) * r]], 0.03, i % 2 ? '#3FA535' : '#66C944'), kugel(0.055, Math.cos(w) * r, 0.61, Math.sin(w) * r, '#66C944', 8)); }
    return klebe(teile).rotateX(-0.95).rotateY(0.6);
  },
  '🌟'() {
    const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const w = PI / 2 + i * PI / 5, r = i % 2 ? 0.25 : 0.47; s[i ? 'lineTo' : 'moveTo'](Math.cos(w) * r, Math.sin(w) * r); } s.closePath();
    return faerbe(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.1, bevelSegments: 5 }).translate(0, 0, -0.04), '#FFC21A');
  },
  '💎'() {
    const g = new THREE.LatheGeometry([[0, -0.46], [0.46, 0.08], [0.3, 0.3], [0, 0.3]].map(p => new THREE.Vector2(...p)), 8).toNonIndexed(); g.computeVertexNormals();
    const f = ['#2FA8F0', '#8FEBFF', '#4CC4FF', '#D8FAFF', '#1F8FE0', '#6FDCFF'], c = faerbe(g, '#fff'), a = c.attributes.color;
    for (let i = 0; i < a.count; i++) { const q = F(f[Math.floor(i / 6) * 5 % 6 ]).lerp(F('#FFFFFF'), i % 6 > 2 ? 0.18 : 0); a.setXYZ(i, q.r, q.g, q.b); }
    return c;
  },
};

// ---------- Kleine Deko (niedrig, damit niemand denkt, es wäre ein Hindernis) ----------
function blume(bluete, mitte, n, lang, breit, hoch) {
  const t = [stiel([[0, 0, 0], [0.02, hoch * 0.5, 0], [0, hoch, 0]], 0.018, '#3F9A35'), kugel(breit * 0.62, 0, hoch + 0.015, 0, mitte, 10)];
  for (let i = 0; i < n; i++) t.push(blatt(lang, breit, 0.05, bluete, bluete).rotateY(i / n * PI * 2).translate(0, hoch, 0));
  t.push(blatt(0.17, 0.08, 0.05).rotateY(0.6), blatt(0.15, 0.08, 0.05).rotateY(3.4));
  return klebe(t);
}
const DEKO = [
  [90, () => blume('#FFFFFF', '#FFC928', 9, 0.17, 0.085, 0.3)],
  [60, () => blume('#FFE14A', '#F2A414', 5, 0.13, 0.12, 0.26)],
  [60, () => blume('#8E8BFF', '#FFF2A8', 6, 0.13, 0.09, 0.24)],
  [45, () => blume('#FFA3D4', '#FFF0C0', 6, 0.15, 0.11, 0.3)],
  [60, () => klebe([0, 1, 2, 3, 4].map(i => blatt(0.3, 0.13, 0.13, '#8ADB4C', '#3F9A35').rotateY(i * 1.26 + 0.3)))],
  [50, () => { const z = wuerfler(9), t = []; for (const [r, x, zz] of [[0.14, 0, 0], [0.09, 0.19, 0.06], [0.06, 0.1, 0.17]]) { const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 0.6); g.computeVertexNormals(); t.push(faerbe(g.translate(x, r * 0.4, zz), z() > 0.5 ? '#B9BDC0' : '#CFCBC0')); } return klebe(t); }],
  [26, () => { const pilz = (x, z, s) => { const p = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * PI / 2; p.push([Math.cos(a) * 0.15 * s, (0.17 + Math.sin(a) * 0.12) * s]); } return klebe([drehform([[0, 0.17 * s], ...p], '#C98B4E', 16), drehform([[0.05 * s, 0], [0.04 * s, 0.18 * s]], '#F6E9CF', 10)]).translate(x, 0, z); }; return klebe([pilz(0, 0, 1), pilz(0.17, 0.1, 0.65)]); }],
];

// ---------- Haut der Schlange: jede Schuppe wird einzeln angemalt ----------
const HB = 256, HH = 512, HAUTLANG = 3;       // Bild: rundherum × 3 Kästchen lang
const MUSTER = {                              // q: 0 = Rücken, 1 = Bauch; v: 0…1 längs. 1 = dunkel, 2 = heller Rand
  gruen: (q, v) => { const d = q / 0.5 + Math.abs(ring(v * 3, 1) - 0.5) / 0.46; return d < 0.72 ? 1 : d < 1 ? 2 : 0; },
  blau: (q, v) => { const d = Math.abs(ring(v * 4, 1) - 0.5); return q > 0.72 ? 0 : d < 0.17 ? 1 : d < 0.26 ? 2 : 0; },
  lila: (q, v) => { const d = Math.abs(q - 0.08 - Math.abs(ring(v * 3, 1) - 0.5) * 0.75); return d < 0.1 ? 1 : d < 0.17 ? 2 : 0; },
  gold: (q, v) => { const f = (a, w) => Math.hypot(q - a, (ring(v * 3 + w, 1) - 0.5) * 0.9); const d = Math.min(f(0, 0) * 0.8, f(0.5, 0.5)); return d < 0.17 ? 1 : d < 0.24 ? 2 : 0; },
  rot: (q, v) => { const d = Math.abs(ring(v * 3 + q * 0.35, 1) - 0.5); return q > 0.8 ? 0 : d < 0.13 ? 1 : d < 0.2 ? 2 : 0; },
};
function schuppe(x, y) {                       // welche Schuppe liegt hier, und wie hoch ist sie? (0 = Rille)
  const g = 16; let best = 9, bx = 0, by = 0;
  for (let r = Math.floor(y / g) - 1; r <= Math.floor(y / g) + 1; r++) {
    const vers = (r & 1) * g / 2, cx = Math.round((x - vers) / g) * g + vers, cy = r * g + g / 2, d = Math.hypot((x - cx) / (g * 0.56), (y - cy) / (g * 0.72));
    if (d < best) { best = d; bx = cx; by = cy; }
  }
  return [bx, by, 1 - klemm(best, 0, 1) ** 2.4];
}
let hautNormal = null;
const haeute = {};
function textur(daten, farbig) {
  const t = new THREE.DataTexture(daten, HB, HH, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  if (farbig) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
function haut(name, farben) {
  if (haeute[name]) return haeute[name];
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const [hell, mittel, dunkel] = farben.map(rgb), bauch = [255, 244, 205], rand = hell.map(v => v + (255 - v) * 0.6), d = new Uint8Array(HB * HH * 4);
  for (let y = 0; y < HH; y++) for (let x = 0; x < HB; x++) {
    const [cx, cy, h] = schuppe(x, y), q = Math.abs(cx / HB - 0.5) * 2, m = MUSTER[name](q, ring(cy / HH, 1));
    let f = m === 1 ? dunkel : m === 2 ? rand : hell.map((v, i) => v + (mittel[i] - v) * weich(0.1, 0.65, q));
    const b = weich(0.7, 0.82, q); const l = 0.62 + 0.42 * Math.sqrt(h) + (ring(cx * 7 + cy * 13, 17) / 17 - 0.5) * 0.09;
    for (let i = 0; i < 3; i++) d[(y * HB + x) * 4 + i] = klemm((f[i] + (bauch[i] - f[i]) * b) * l, 0, 255);
    d[(y * HB + x) * 4 + 3] = 255;
  }
  if (!hautNormal) {
    const n = new Uint8Array(HB * HH * 4), hh = (x, y) => schuppe(ring(x, HB), ring(y, HH))[2];
    for (let y = 0; y < HH; y++) for (let x = 0; x < HB; x++) { const a = (hh(x - 1, y) - hh(x + 1, y)) * 1.5, b = (hh(x, y - 1) - hh(x, y + 1)) * 1.5, l = Math.hypot(a, b, 1), o = (y * HB + x) * 4; n[o] = 127 + a / l * 127; n[o + 1] = 127 + b / l * 127; n[o + 2] = 127 + 127 / l; n[o + 3] = 255; }
    hautNormal = textur(n, false);
  }
  return haeute[name] = new THREE.MeshPhysicalMaterial({ map: textur(d, true), normalMap: hautNormal, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22 });
}

// ---------- Boden und Gras (läuft auf der Grafikkarte) ----------
const GLSL = `
uniform sampler2D spur; uniform float zeit; uniform vec2 welt;
float zf(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float rau(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(zf(i),zf(i+vec2(1,0)),f.x),mix(zf(i+vec2(0,1)),zf(i+vec2(1,1)),f.x),f.y); }
float wolken(vec2 p){ vec2 q=p*.075+vec2(zeit*.022,zeit*.012); return 1.-.3*smoothstep(.5,.78,rau(q)*.65+rau(q*2.3)*.35); }
vec3 rasen(vec2 p){
  float k=mod(floor(p.x)+floor(p.y),2.);
  vec3 c=mix(vec3(.105,.325,.035),vec3(.175,.44,.055),k);
  c=mix(c,vec3(.33,.47,.05),rau(p*.23)*.42);
  return mix(c,vec3(.03,.27,.09),rau(p*.17+40.)*.4)*(.9+.2*rau(p*1.7));
}`;

export function starte(canvas, WB, WH, FARBEN) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const szene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(38, 1, 1, 160);
  szene.background = F('#8CCB62'); szene.fog = new THREE.Fog('#A9DC7C', 40, 90);

  // Himmel nur für die Spiegelungen: macht Augen, Schuppen und Obst glänzend
  {
    const s = new THREE.Scene(), geo = new THREE.SphereGeometry(50, 32, 24);
    s.add(new THREE.Mesh(faerbe(geo, (x, y) => y > 0 ? mische('#EAF6FF', '#5FAEF2')(y / 40) : mische('#D7E8B0', '#4E8F35')(-y / 20)), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const lampe = (x, y, z, g, h) => { const m = new THREE.Mesh(new THREE.SphereGeometry(g, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(h, h * 0.95, h * 0.85) })); m.position.set(x, y, z); s.add(m); };
    lampe(-22, 32, -14, 8, 14); lampe(24, 26, 18, 6, 4);
    const pm = new THREE.PMREMGenerator(renderer); szene.environment = pm.fromScene(s, 0.02).texture; szene.environmentIntensity = 0.62; pm.dispose();
  }
  const sonne = new THREE.DirectionalLight('#FFF0CF', 3.1), SR = 25;
  sonne.castShadow = true; sonne.shadow.mapSize.set(2048, 2048); sonne.shadow.radius = 2.2; sonne.shadow.bias = -0.0004; sonne.shadow.normalBias = 0.03;
  Object.assign(sonne.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 1, far: 90 });
  szene.add(sonne, sonne.target, new THREE.HemisphereLight('#CDE8FF', '#6FA548', 0.75));

  // Spur: Wo eine Schlange war, liegt das Gras platt und richtet sich langsam wieder auf
  const spur = new Float32Array(WB * WH), spurBytes = new Uint8Array(WB * WH), spurT = new THREE.DataTexture(spurBytes, WB, WH, THREE.RedFormat);
  spurT.wrapS = spurT.wrapT = THREE.RepeatWrapping; spurT.magFilter = spurT.minFilter = THREE.LinearFilter; spurT.unpackAlignment = 1;
  const uni = { spur: { value: spurT }, zeit: { value: 0 }, welt: { value: new THREE.Vector2(WB, WH) }, mitte: { value: new THREE.Vector2() } };

  const bodenM = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.5 });
  bodenM.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;' + GLSL)
      .replace('#include <color_fragment>', 'float sp=texture2D(spur,vW/welt).r; diffuseColor.rgb=mix(rasen(vW)*.72,vec3(.2,.27,.07),sp*.55)*wolken(vW)*(1.-.18*sp);');
  };
  const boden = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-PI / 2), bodenM); boden.receiveShadow = true; szene.add(boden);

  const GZ = 42, DICHT = 24, HALME = 44 * GZ * 17, feld = new THREE.Vector2(44, GZ); uni.feld = { value: feld };           // so viele Grashalme!
  {
    const g = new THREE.InstancedBufferGeometry(), z = wuerfler(77);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.38, 0.5, 0, 0.38, 0.5, 0, 0, 1, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    const o = new Float32Array(HALME * 2), q = new Float32Array(HALME * 4);
    for (let i = 0; i < HALME; i++) { o[i * 2] = z(); o[i * 2 + 1] = z(); q[i * 4] = z() * PI; q[i * 4 + 1] = 0.13 + z() * z() * 0.2; q[i * 4 + 2] = (z() - 0.5) * 0.22; q[i * 4 + 3] = z(); }
    g.setAttribute('ort', new THREE.InstancedBufferAttribute(o, 2)); g.setAttribute('zuf', new THREE.InstancedBufferAttribute(q, 4)); g.instanceCount = HALME;
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 ort; attribute vec4 zuf; uniform vec2 mitte; uniform vec2 feld; varying vec3 vF;' + GLSL)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(sin(zuf.w*40.)*.35,1.,cos(zuf.w*40.)*.35));')
        .replace('#include <begin_vertex>', `
          vec2 w=mod(ort*feld-mitte+feld*.5,feld)-feld*.5+mitte;
          float sp=texture2D(spur,w/welt).r, h=zuf.y*(1.-.86*sp), y=position.y;
          float wind=sin(zeit*1.7+w.x*.55+w.y*.35)*.5+sin(zeit*2.9+w.x*1.3)*.2;
          vec3 transformed=vec3(w.x+cos(zuf.x)*position.x*.075,y*h,w.y+sin(zuf.x)*position.x*.075);
          transformed.xz+=vec2(sin(zuf.x),-cos(zuf.x))*zuf.z*y*y+vec2(.07,.03)*wind*y*y*(1.-sp);
          vF=rasen(w)*mix(.62,1.5,y)*(.86+.3*zuf.w)*wolken(w); vF=mix(vF,vF*vec3(1.25,1.12,.7),step(.86,zuf.w)*y);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;').replace('#include <color_fragment>', 'diffuseColor.rgb=vF;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');       // beide Seiten gleich hell
    };
    var gras = new THREE.Mesh(g, m); gras.frustumCulled = false; gras.receiveShadow = true; szene.add(gras);
  }

  // ---------- Vorräte: viele gleiche Dinge auf einmal malen ----------
  const lack = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.18 });
  const matt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const gold = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.45, emissive: '#FF9A00', emissiveIntensity: 0.42, envMapIntensity: 1.8 });
  const edel = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.04, metalness: 0.25, emissive: '#1478C8', emissiveIntensity: 0.16, clearcoat: 1, flatShading: true, envMapIntensity: 1.9 });
  function vorrat(geo, mat, n, schatten = true) { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = schatten; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; szene.add(m); return m; }
  const obst = {}; for (const e of Object.keys(OBSTFORM)) obst[e] = vorrat(OBSTFORM[e](), e === '🌟' ? gold : e === '💎' ? edel : lack, 80);
  const zd = wuerfler(4242), deko = DEKO.map(([n, form]) => ({ m: vorrat(form(), matt, n), orte: Array.from({ length: n }, () => [zd() * WB, zd() * WH, zd() * 6.28, 0.8 + zd() * 0.5]) }));

  // Leuchten unter Bonus-Sachen
  const strahl = document.createElement('canvas'); strahl.width = strahl.height = 256;
  { const c = strahl.getContext('2d'); c.translate(128, 128); for (let i = 0; i < 12; i++) { c.rotate(PI / 6); const g = c.createRadialGradient(0, 0, 10, 0, 0, 126); g.addColorStop(0, '#fffc'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(126, -15); c.lineTo(126, 15); c.fill(); } const g = c.createRadialGradient(0, 0, 0, 0, 0, 90); g.addColorStop(0, '#ffff'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(-128, -128, 256, 256); }
  const strahlen = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(strahl), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, color: '#FFD25A' }), 12);
  strahlen.frustumCulled = false; strahlen.count = 0; szene.add(strahlen);

  // Schmetterlinge
  const fluegel = f => { const s = new THREE.Shape(); s.moveTo(0, -0.05); s.bezierCurveTo(0.1, -0.4, 0.5, -0.38, 0.42, -0.08); s.bezierCurveTo(0.4, 0, 0.3, 0.02, 0.25, 0.03); s.bezierCurveTo(0.42, 0.1, 0.32, 0.36, 0.15, 0.28); s.bezierCurveTo(0.05, 0.22, 0.02, 0.1, 0, 0.05); const m = mische(f, '#FFFFFF'); return faerbe(new THREE.ShapeGeometry(s, 10).rotateX(PI / 2), (x, y, z) => Math.hypot(x, z) > 0.37 ? F('#33241C') : m(1 - Math.hypot(x - 0.22, z + 0.12) * 5)); };
  const falterM = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 });
  const falter = ['#FF9A2E', '#4FB4FF', '#FFE04A', '#FF7FBF', '#FFFFFF'].map((f, i) => { const g = new THREE.Group(), geo = fluegel(f), a = new THREE.Mesh(geo, falterM), b = new THREE.Mesh(geo, falterM); b.scale.x = -1; a.castShadow = b.castShadow = true; g.add(a, b, new THREE.Mesh(faerbe(new THREE.CapsuleGeometry(0.03, 0.3, 4, 8).rotateX(PI / 2), '#33241C'), falterM)); g.userData = { a, b, i }; szene.add(g); return g; });

  // Konfetti
  const KONF = 320, konf = vorrat(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.5 }), KONF); konf.setColorAt(0, F('#fff')); let teilchen = [];
  function spritzer(x, y, farbe, n) {
    for (let i = 0; i < n; i++) { const w = Math.random() * PI * 2, v = 1 + Math.random() * 3.6; teilchen.push({ x: x + 0.5, y: y + 0.5, h: 0.5, vx: Math.cos(w) * v, vy: Math.sin(w) * v, vh: 3 + Math.random() * 5, leben: 1, g: 0.08 + Math.random() * 0.12, f: F(i % 4 ? farbe : '#FFF6D8'), d: Math.random() * 9 }); }
    if (teilchen.length > KONF) teilchen.splice(0, teilchen.length - KONF);
  }

  // ---------- Schlangenkopf ----------
  const farbMat = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2, ...o });
  const weiss = farbMat({ color: '#FFFFFF', roughness: 0.12, clearcoat: 1 }), schwarz = farbMat({ color: '#0C0C10', roughness: 0.08, clearcoat: 1 }), rosa = farbMat({ color: '#E8344A' }), rachen = farbMat({ color: '#8E1230', clearcoat: 0.2 });
  const backe = new THREE.MeshStandardMaterial({ color: '#FF6F8E', transparent: true, opacity: 0.6, roughness: 0.6 }), glanz = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  const K1 = new THREE.SphereGeometry(1, 20, 14);
  const kopfGeos = {};
  function kopfForm(name) {
    if (kopfGeos[name]) return kopfGeos[name];
    const [hell, mittel, dunkel] = FARBEN[name].map(F), creme = F('#FFF1C8');
    const ob = new THREE.SphereGeometry(1, 72, 52).rotateZ(-PI / 2), p = ob.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const v = Math.max(0, x);
      z *= (1 - 0.3 * v * v) * (1 + 0.1 * Math.exp(-((x + 0.25) ** 2) * 6)); y *= y > 0 ? 1 - 0.42 * v : 0.36;
      p.setXYZ(i, x * 0.66, y * 0.42, z * 0.53);
    }
    ob.computeVertexNormals();
    const oben = faerbe(ob, (x, y, z) => { const a = Math.abs(z), c = hell.clone().lerp(mittel, weich(0.1, 0.5, a)); if (y < 0.03) c.lerp(creme, weich(0.05, -0.06, y)); if (y > 0.1 && x < 0.32) { const k = Math.abs(a - (0.34 - x) * 0.34); c.lerp(dunkel, weich(0.1, 0.015, k)); } return c; });
    const un = new THREE.SphereGeometry(1, 32, 20), q = un.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i); q.setXYZ(i, x * 0.56 + 0.42, y * (y > 0 ? 0.05 : 0.17), q.getZ(i) * 0.44 * (1 - 0.25 * Math.max(0, x))); }
    un.computeVertexNormals();
    return kopfGeos[name] = [oben, faerbe(un, '#FFEBB8')];
  }
  const kopfLack = farbMat({ vertexColors: true });
  const zungeG = klebe([stiel([[0, 0, 0], [0.18, 0.02, 0], [0.36, 0, 0]], 0.028, '#fff'), stiel([[0.35, 0, 0], [0.44, 0.01, 0.03], [0.5, 0.03, 0.09]], 0.02, '#fff'), stiel([[0.35, 0, 0], [0.44, 0.01, -0.03], [0.5, 0.03, -0.09]], 0.02, '#fff')]);
  const deckelG = new THREE.SphereGeometry(1, 20, 10, 0, PI * 2, 0, PI / 2);

  function baueKopf(s) {
    const g = new THREE.Group(), o = new THREE.Group(), [form, kiefer] = kopfForm(s.farbe); g.add(o);
    const neu = (geo, mat, eltern, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); eltern.add(m); return m; };
    const obenM = neu(form, kopfLack, o); const unten = neu(kiefer, kopfLack, g, -0.36, -0.12, 0);
    neu(K1, rachen, g, 0.04, -0.1, 0, 0.5, 0.07, 0.4);
    const zunge = neu(zungeG, rosa, g, 0.5, -0.1, 0);
    const lid = farbMat({ color: FARBEN[s.farbe][1] }), augen = [];
    for (const z of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(0.1, 0.27, z * 0.27); o.add(a);
      neu(K1, weiss, a, 0, 0, 0, 0.185);
      const blick = new THREE.Group(); a.add(blick);
      const pup = neu(K1, schwarz, blick, 0.085, 0.085, z * 0.035, 0.108); neu(K1, glanz, blick, 0.12, 0.19, z * 0.035 - 0.05, 0.03);
      const d = neu(deckelG, lid, a, 0, 0, 0, 0.202);
      const x = new THREE.Group(); a.add(x); x.position.y = 0.17; for (const w of [-1, 1]) { const b = neu(new THREE.CapsuleGeometry(0.03, 0.2, 3, 8).rotateX(PI / 2), schwarz, x); b.rotation.y = w * PI / 4; }
      augen.push({ blick, d, x, z, pup });
      neu(K1, schwarz, o, 0.56, 0.08, z * 0.1, 0.025);
      if (!s.bot) neu(K1, backe, o, 0.16, 0.05, z * 0.44, 0.12, 0.075, 0.07);
    }
    for (const m of [obenM, unten]) { m.castShadow = true; m.receiveShadow = true; }
    szene.add(g);
    return { g, o, unten, zunge, augen, lid };
  }

  // ---------- Schlangenkörper: ein weicher Schlauch entlang des Weges ----------
  const S = 14, SCHRITT = 0.25, zustaende = new Map();
  function neuerZustand(s) { return { kopf: baueKopf(s), geo: null, platz: 0, kopien: [], weg: 0, letzter: null, maul: 0 }; }
  function puffer(z, ringe) {
    if (z.geo && z.platz >= ringe) return;
    if (z.geo) z.geo.dispose();
    z.platz = Math.ceil(ringe * 1.5) + 8; const n = z.platz * (S + 1), idx = [];
    z.pos = new Float32Array(n * 3); z.nor = new Float32Array(n * 3); z.uv = new Float32Array(n * 2);
    for (let i = 0; i < z.platz - 1; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    z.geo = new THREE.BufferGeometry(); z.geo.setIndex(idx);
    for (const [k, a, d] of [['position', z.pos, 3], ['normal', z.nor, 3], ['uv', z.uv, 2]]) z.geo.setAttribute(k, new THREE.BufferAttribute(a, d).setUsage(THREE.DynamicDrawUsage));
    for (const m of z.kopien) m.geometry = z.geo;
  }

  function maleSchlange(s, t, jetzt, essen) {
    let z = zustaende.get(s); if (!z) zustaende.set(s, z = neuerZustand(s));
    z.frisch = true;
    // Weg der Schlange: Kästchen für Kästchen vom Kopf nach hinten
    const k = s.koerper, v = s.vorher, steht = v[0].x === k[0].x && v[0].y === k[0].y, vers = steht ? 0 : 1 - t, n = k.length;
    if (z.letzter !== k[0]) { z.letzter = k[0]; z.weg++; }
    const P = [[0, 0]], ende = v[v.length - 1];
    P[0] = [kam.x + abst(k[0].x + 0.5 - kam.x, WB), kam.y + abst(k[0].y + 0.5 - kam.y, WH)];
    for (let i = 1; i <= n; i++) { const q = i < n ? k[i] : ende, a = i < n ? k[i - 1] : k[n - 1], l = P[i - 1]; P.push([l[0] + abst(q.x - a.x, WB), l[1] + abst(q.y - a.y, WH)]); }
    const gleich = P[n][0] === P[n - 1][0] && P[n][1] === P[n - 1][1], lang = Math.max(0.3, gleich ? n - 1 - vers : n - 1);
    const roh = q => { q = klemm(q + vers, 0, n); const i = Math.min(n - 1, Math.floor(q)), f = q - i; return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; };
    // Ecken rund machen: Mittelwert über ein kleines Stück Weg; dazu ein leichtes Schlängeln
    const zeitweg = z.weg - vers;
    const bei = q => { const w = Math.min(1, 2 * Math.max(0, q)); let x = 0, y = 0; for (const o of [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42]) { const p = roh(q + o * w); x += p[0]; y += p[1]; } return [x / 6, y / 6]; };
    const dick = 0.37 * (1 + Math.min(n, 40) / 150);
    s.beulen = (s.beulen || []).filter(b => (jetzt - b) / 110 < n + 2);
    const ringe = Math.ceil(lang / SCHRITT) + 1; puffer(z, ringe + 1);
    const { pos, nor, uv } = z; let xa = 1e9, xb = -1e9, ya = 1e9, yb = -1e9;
    const schwanz = Math.min(4.5, Math.max(1.2, n * 0.45));
    for (let i = 0; i < ringe; i++) {
      const q = Math.min(lang, i * SCHRITT); let [x, y] = bei(q); const a = bei(Math.max(0, q - 0.12)), b = bei(q + 0.12);
      let tx = a[0] - b[0], ty = a[1] - b[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const wel = 0.085 * Math.sin((zeitweg - q) * 1.55) * weich(0.2, 2, q); x += -ty * wel; y += tx * wel;
      let r = dick * (0.86 + 0.14 * weich(0.3, 2, q)) * Math.pow(klemm((lang - q) / schwanz, 0.004, 1), 0.62);
      for (const bz of s.beulen) r += 0.13 * Math.exp(-(((q - (jetzt - bz) / 110) / 0.55) ** 2)) * klemm((lang - q) / 2, 0, 1);
      for (let j = 0; j <= S; j++) {
        const w = j / S * PI * 2, sn = Math.sin(w), cs = -Math.cos(w), o = (i * (S + 1) + j), h = cs * (cs < 0 ? 0.72 : 0.9);
        pos[o * 3] = x - ty * sn * r; pos[o * 3 + 1] = 0.02 + r * (0.72 + h); pos[o * 3 + 2] = y + tx * sn * r;
        nor[o * 3] = -ty * sn; nor[o * 3 + 1] = cs; nor[o * 3 + 2] = tx * sn; uv[o * 2] = j / S; uv[o * 2 + 1] = q / HAUTLANG;
      }
      xa = Math.min(xa, x); xb = Math.max(xb, x); ya = Math.min(ya, y); yb = Math.max(yb, y);
    }
    z.geo.setDrawRange(0, (ringe - 1) * S * 6);
    for (const a of Object.values(z.geo.attributes)) { a.clearUpdateRanges(); a.addUpdateRange(0, ringe * (S + 1) * a.itemSize); a.needsUpdate = true; }
    // Die Welt hat keinen Rand: Reicht der Körper hinüber, wird er auf der anderen Seite nochmal gemalt
    let c = 0; const RX = sicht + 1, RY = 26;
    for (let i = Math.ceil((kam.x - RX - xb) / WB); i <= Math.floor((kam.x + RX - xa) / WB); i++) for (let j = Math.ceil((kam.y - RY - yb) / WH); j <= Math.floor((kam.y + RY - ya) / WH); j++) {
      let m = z.kopien[c]; if (!m) { m = new THREE.Mesh(z.geo, haut(s.farbe, FARBEN[s.farbe])); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; szene.add(m); z.kopien.push(m); }
      m.visible = true; m.position.set(i * WB, 0, j * WH); c++;
    }
    for (; c < z.kopien.length; c++) z.kopien[c].visible = false;

    // Kopf
    const kf = z.kopf, h = bei(0), hi = roh(0.55), gr = dick / 0.37 * 1.02, sec = jetzt / 1000;
    if (h[0] !== hi[0] || h[1] !== hi[1]) kf.g.rotation.y = -Math.atan2(h[1] - hi[1], h[0] - hi[0]);
    kf.g.position.set(h[0], dick * 1.02 + 0.03, h[1]); kf.g.scale.setScalar(gr);
    let nah = 9, zx = 0, zy = 0;                                   // Obst in der Nähe? Hinschauen und Maul auf!
    for (const e of essen.values()) { const dx = abst(e.x + 0.5 - h[0], WB), dy = abst(e.y + 0.5 - h[1], WH), d = Math.hypot(dx, dy); if (d < nah && dx * s.richtung.x + dy * s.richtung.y > -0.3) { nah = d; zx = dx; zy = dy; } }
    const auf = s.lebt && nah < 2.3 && Math.abs(zx * s.richtung.y - zy * s.richtung.x) < 0.7 ? weich(2.3, 1, nah) : 0;
    z.maul += (auf - z.maul) * 0.3; kf.unten.rotation.z = -0.06 - z.maul * 0.62; kf.o.rotation.z = z.maul * 0.38;
    const zu = ring(sec * 0.9 + s.geboren * 0.001, 2.4); kf.zunge.visible = s.lebt && z.maul < 0.3 && zu < 0.7;
    kf.zunge.scale.x = 0.2 + Math.abs(Math.sin(zu / 0.7 * PI)) * 0.95; kf.zunge.rotation.z = Math.sin(sec * 26) * 0.16;
    const ry = kf.g.rotation.y, lx = zx * Math.cos(ry) - zy * Math.sin(ry), lz = zx * Math.sin(ry) + zy * Math.cos(ry), guck = nah < 6 ? klemm(-Math.atan2(lz, Math.max(lx, 0.1)), -0.5, 0.5) : 0;
    const blinz = ring(sec + s.geboren * 0.0017, 3.7) < 0.13;
    for (const a of kf.augen) {
      a.blick.rotation.y += (guck - a.blick.rotation.y) * 0.15; a.blick.visible = s.lebt; a.x.visible = !s.lebt;
      a.d.visible = s.lebt && (blinz || s.bot);
      if (blinz) a.d.rotation.set(0, 0, -0.35); else a.d.rotation.set(a.z * -0.62, 0, 0.62);        // Gegner gucken grimmig
    }
  }

  // ---------- Kamera ----------
  const kam = { x: WB / 2, y: WH / 2 }; let sicht = 23, naeh = 0, W = 1, H = 1, weit = 22, letzte = 0, dpr = 2, langsam = 0, zoom = 0;
  function groesse(w, h, d) { W = w; H = h; dpr = d; renderer.setPixelRatio(d); renderer.setSize(w, h, false); kamera.aspect = w / h; kamera.updateProjectionMatrix(); weit = Math.max(12.5 / (0.688 * kamera.aspect), 23); sicht = Math.min(23, weit * 0.344 * kamera.aspect * 1.75 + 2.5); feld.x = Math.min(46, sicht * 2); gras.geometry.instanceCount = Math.min(HALME, Math.round(feld.x * GZ * DICHT)); }
  const v = new V3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), SK = new V3();
  const setze = (m, i, x, h, y, rx, ry, rz, s, sy = s) => { m.setMatrixAt(i, M.compose(v.set(x, h, y), Q.setFromEuler(E.set(rx, ry, rz)), SK.set(s, sy, s))); };
  const fertig = m => { m.instanceMatrix.needsUpdate = true; };
  function ort(x, y, h = 0) { v.set(kam.x + abst(x - kam.x, WB), h, kam.y + abst(y - kam.y, WH)).project(kamera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }

  function male({ jetzt, t, schlangen, ich, essen, kopf, wackeln }) {
    const dt = klemm((jetzt - letzte) / 1000, 0.001, 0.05), roh = jetzt - letzte; letzte = jetzt; const sec = jetzt / 1000;
    // Zu langsam? Dann etwas gröber malen, damit es flüssig bleibt
    if (ich && roh < 200) { langsam = langsam * 0.98 + roh * 0.02; if (langsam > 23 && dpr > 1.1) { dpr = Math.max(1.1, dpr - 0.3); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); gras.geometry.instanceCount = Math.max(HALME / 2, gras.geometry.instanceCount - HALME / 6); langsam = 12; } }
    if (kopf) { const dx = abst(kopf.x - kam.x, WB), dy = abst(kopf.y - kam.y, WH), f = Math.hypot(dx, dy) > 6 ? 1 : 1 - Math.exp(-dt * 11); kam.x += dx * f; kam.y += dy * f; } else { kam.x += dt * 0.5; kam.y -= dt * 0.22; }
    naeh += ((ich ? 1 : 0) - naeh) * (1 - Math.exp(-dt * 2.6)); zoom += ((ich ? Math.min(ich.koerper.length, 80) / 80 * 0.22 : 0) - zoom) * 0.02;
    const hoch = 0.78 + naeh * 0.21, d = weit * (0.62 + naeh * 0.38 + zoom), wx = (Math.random() - 0.5) * wackeln * 0.03, wy = (Math.random() - 0.5) * wackeln * 0.03;
    kamera.position.set(kam.x + wx, Math.sin(hoch) * d, kam.y + Math.cos(hoch) * d + wy); kamera.lookAt(kam.x + wx, 0, kam.y + wy); kamera.updateMatrixWorld();
    szene.fog.near = d * 1.05; szene.fog.far = d * 2.6;
    boden.position.set(kam.x, 0, kam.y); uni.mitte.value.set(kam.x, kam.y - 5); uni.zeit.value = sec;
    // Schatten-Raster festhalten, sonst flimmern die Ränder
    const T = 2 * SR / 2048 * 8, gx = Math.round(kam.x / T) * T, gy = Math.round((kam.y - 3) / T) * T; sonne.target.position.set(gx, 0, gy); sonne.position.set(gx - 17, 30, gy - 13);

    // Platt getretenes Gras
    const ab = Math.exp(-dt / 1.5); for (let i = 0; i < spur.length; i++) spur[i] *= ab;
    for (const s of schlangen) if (s.lebt || s === ich) s.koerper.forEach((q, i) => { if (i || t > 0.35) { const o = q.y * WB + q.x; spur[o] += (1 - spur[o]) * Math.min(1, dt * 14); } });

    // Obst
    const zahl = {}; let st = 0;
    for (const e of essen.values()) {
      const x = kam.x + abst(e.x + 0.5 - kam.x, WB), y = kam.y + abst(e.y + 0.5 - kam.y, WH), o = e.y * WB + e.x; spur[o] = Math.max(spur[o], 0.6);
      if (Math.abs(x - kam.x) > sicht || Math.abs(y - kam.y) > 26) continue;
      const alt = (jetzt - e.geboren) / 1000, rein = alt > 0.6 ? 1 : 1 - Math.exp(-alt * 9) * Math.cos(alt * 15), bald = e.bis && e.bis - jetzt < 3000 && Math.floor(jetzt / 130) % 2;
      const m = obst[e.art], i = zahl[e.art] = (zahl[e.art] ?? -1) + 1; if (i >= 80) continue;
      const hops = Math.abs(Math.sin(alt * 2.6 + e.x)), dreh = e.bis ? sec * 2.2 : Math.sin(sec * 1.3 + e.x * 2 + e.y) * 0.4;
      setze(m, i, x, 0.44 + hops * 0.13 + (e.bis ? 0.25 : 0), y, e.bis ? -0.35 : 0, dreh, 0, Math.max(0.001, rein * (bald ? 0.75 : 1) * (e.rest ? 0.86 : 1.12) * (e.bis ? 1.15 : 1)));
      if (e.bis && st < 12) setze(strahlen, st++, x, 0.3, y, 0, sec * 0.7, 0, 1 + Math.sin(sec * 5) * 0.08);
    }
    for (const [a, m] of Object.entries(obst)) { m.count = Math.min(80, (zahl[a] ?? -1) + 1); fertig(m); } strahlen.count = st; fertig(strahlen);
    for (const { m, orte } of deko) {
      let i = 0; for (const [a, b, w, g] of orte) { const x = kam.x + abst(a - kam.x, WB), y = kam.y + abst(b - kam.y, WH); if (Math.abs(x - kam.x) > sicht || Math.abs(y - kam.y) > 27) continue; const platt = spur[Math.floor(b) % WH * WB + Math.floor(a) % WB]; setze(m, i++, x, 0, y, Math.sin(sec * 1.7 + a) * 0.07, w, platt * 0.3, g, g * (1 - platt * 0.8)); }
      m.count = i; fertig(m);
    }
    for (let i = 0; i < spur.length; i++) spurBytes[i] = spur[i] * 255; spurT.needsUpdate = true;

    for (const z of zustaende.values()) z.frisch = false;
    for (const s of schlangen) maleSchlange(s, t, jetzt, essen);
    for (const [s, z] of zustaende) if (!z.frisch) { szene.remove(z.kopf.g, ...z.kopien); z.geo.dispose(); z.kopf.lid.dispose(); zustaende.delete(s); }

    for (const g of falter) { const { a, b, i } = g.userData, q = sec * 0.32 + i * 2.1, px = kam.x * 0.35, x = Math.sin(q * 1.1 + i) * 7 + Math.sin(q * 2.7) * 1.4 + i * 5 - px, y = Math.cos(q * 0.8 + i * 2) * 9 + i * 7 - kam.y * 0.35, X = kam.x + abst(x, 30), Y = kam.y - 3 + abst(y, 36);
      g.rotation.y = Math.atan2(g.position.x - X, g.position.z - Y); g.position.set(X, 1.5 + Math.sin(q * 5) * 0.35, Y); g.scale.setScalar(0.95); const f = Math.sin(sec * 13 + i * 2) * 0.85 + 0.25; a.rotation.z = f; b.rotation.z = -f; }

    teilchen = teilchen.filter(p => (p.leben -= dt * 0.95) > 0);
    teilchen.forEach((p, i) => { p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt; p.vh -= 17 * dt; if (p.h < 0.08) { p.h = 0.08; p.vh *= -0.45; p.vx *= 0.6; p.vy *= 0.6; } setze(konf, i, kam.x + abst(p.x - kam.x, WB), p.h, kam.y + abst(p.y - kam.y, WH), p.d + sec * 6, p.d * 2, sec * 4, p.g * Math.min(1, p.leben * 3)); konf.setColorAt(i, p.f); });
    konf.count = teilchen.length; fertig(konf); konf.instanceColor.needsUpdate = true;
    renderer.render(szene, kamera);
  }
  return { male, groesse, ort, spritzer, info: () => renderer.info };
}

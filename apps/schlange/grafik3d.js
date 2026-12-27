// Schlange in 3D: malt den Spielort, die Schlangen und die Kugeln.
// Die Spielregeln stehen alle in index.html – hier wird nur gemalt.
// Koordinaten: Kästchen x -> X, Kästchen y -> Z, Höhe -> Y. 1 Kästchen = 1.
import * as THREE from './vendor/three.js';

const PI = Math.PI, V3 = THREE.Vector3;
const ring = (v, n) => ((v % n) + n) % n;
const wickel = (d, n) => ring(d + n / 2, n) - n / 2;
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

// ---------- Kleine Deko (niedrig, damit niemand denkt, es wäre ein Hindernis) ----------
function blume(bluete, mitte, n, lang, breit, hoch) {
  const t = [stiel([[0, 0, 0], [0.02, hoch * 0.5, 0], [0, hoch, 0]], 0.018, '#3F9A35'), kugel(breit * 0.62, 0, hoch + 0.015, 0, mitte, 10)];
  for (let i = 0; i < n; i++) t.push(blatt(lang, breit, 0.05, bluete, bluete).rotateY(i / n * PI * 2).translate(0, hoch, 0));
  t.push(blatt(0.17, 0.08, 0.05).rotateY(0.6), blatt(0.15, 0.08, 0.05).rotateY(3.4));
  return klebe(t);
}
const zyl = (r1, r2, h, x, y, z, farbe, seiten = 12) => faerbe(new THREE.CylinderGeometry(r1, r2, h, seiten).translate(x, y + h / 2, z), farbe);
const kiste = (b, h, t, x, y, z, farbe) => faerbe(new THREE.BoxGeometry(b, h, t).translate(x, y + h / 2, z), farbe);
function stein(r, x, y, z, farbe, flach = 0.6, fein = 2) { const g = new THREE.IcosahedronGeometry(r, fein), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = 1 + 0.12 * Math.sin(p.getX(i) * 5 / r + 1) * Math.sin(p.getZ(i) * 4 / r); p.setXYZ(i, p.getX(i) * a, p.getY(i) * flach * a, p.getZ(i) * a); } g.computeVertexNormals(); return faerbe(g.translate(x, y, z), farbe); }
const busch = (n, lang, breit, bogen, hell, dunkel) => klebe(Array.from({ length: n }, (_, i) => blatt(lang, breit, bogen, hell, dunkel).rotateY(i / n * PI * 2 + 0.3)));
function kaktus(h, arme) {                    // h = Höhe
  const r = h * 0.13, farbe = (x, y, z) => F(Math.sin(Math.atan2(z, x) * 10) > 0.2 ? '#4FA35A' : '#357F45'), t = [faerbe(new THREE.CapsuleGeometry(r, h - 2 * r, 6, 20).translate(0, h / 2, 0), farbe)];
  if (arme) for (const [s, y] of [[1, 0.42], [-1, 0.56]]) t.push(faerbe(new THREE.CapsuleGeometry(r * 0.62, h * 0.2, 4, 10).rotateZ(PI / 2).translate(s * h * 0.17, h * y, 0), '#3F9150'), faerbe(new THREE.CapsuleGeometry(r * 0.62, h * 0.24, 4, 10).translate(s * h * 0.29, h * (y + 0.13), 0), '#4FA35A'));
  t.push(kugel(r * 0.45, 0, h, 0, '#FF6FA5', 8)); return klebe(t);
}
function baum(h, kronen, stamm = '#7A5230') { // Laubbaum aus dicken Blätterkugeln
  const t = [zyl(h * 0.045, h * 0.07, h * 0.6, 0, 0, 0, stamm, 8)];
  [[0, 0.72, 0, 0.3], [0.2, 0.6, 0.08, 0.22], [-0.19, 0.62, -0.06, 0.23], [0.02, 0.58, 0.2, 0.21], [0, 0.6, -0.2, 0.2]].forEach(([x, y, z, r], i) => t.push(stein(r * h, x * h, y * h, z * h, kronen[i % kronen.length], 0.85)));
  return klebe(t);
}
function palme(h, blaetter = 9) {
  const t = [stiel([[0, 0, 0], [h * 0.05, h * 0.5, 0], [h * 0.16, h, 0]], h * 0.035, '#8A6238')];
  for (let i = 0; i < blaetter; i++) t.push(blatt(h * 0.62, h * 0.17, h * 0.17, '#5FC046', '#1F7A34').rotateY(i / blaetter * PI * 2).translate(h * 0.16, h, 0));
  return klebe(t);
}
function haus(b, h, t, wand, dach) {
  const T = [kiste(b, h, t, 0, 0, 0, wand), kiste(b + 0.2, 0.18, t + 0.2, 0, h, 0, dach), kiste(b * 0.3, 0.5, t * 0.3, b * 0.2, h + 0.18, 0, '#8A919C')];
  for (let y = 0.6; y < h - 0.6; y += 1.1) for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const an = (i * 7 + Math.round(y * 5) + s) % 3 ? '#8FC7E8' : '#FFE08A';
    T.push(kiste(b * 0.2, 0.62, 0.06, (i - 1) * b * 0.3, y, s * t / 2, an), kiste(0.06, 0.62, t * 0.2, s * b / 2, y, (i - 1) * t * 0.3, an));
  }
  return klebe(T);
}
// Jeder Spielort: Farben vom Boden, Himmel, Licht, kleine Deko innen und große Sachen draußen hinter der roten Linie.
// boden: Karo 1, Karo 2, Flecken 1, Flecken 2, plattgetreten. deko: [Anzahl, Form]
const ORTE = {
  garten: { boden: [[.105, .325, .035], [.175, .44, .055], [.33, .47, .05], [.03, .27, .09], [.2, .27, .07]], muster: 0, gras: 1, tief: 0.72, himmel: '#8CCB62', nebel: '#A9DC7C', sonne: '#FFF0CF', staerke: 3.1, falter: true,
    deko: () => [[90, () => blume('#FFFFFF', '#FFC928', 9, 0.17, 0.085, 0.3)],
  [60, () => blume('#FFE14A', '#F2A414', 5, 0.13, 0.12, 0.26)],
  [60, () => blume('#8E8BFF', '#FFF2A8', 6, 0.13, 0.09, 0.24)],
  [45, () => blume('#FFA3D4', '#FFF0C0', 6, 0.15, 0.11, 0.3)],
  [60, () => klebe([0, 1, 2, 3, 4].map(i => blatt(0.3, 0.13, 0.13, '#8ADB4C', '#3F9A35').rotateY(i * 1.26 + 0.3)))],
  [50, () => { const z = wuerfler(9), t = []; for (const [r, x, zz] of [[0.14, 0, 0], [0.09, 0.19, 0.06], [0.06, 0.1, 0.17]]) { const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 0.6); g.computeVertexNormals(); t.push(faerbe(g.translate(x, r * 0.4, zz), z() > 0.5 ? '#B9BDC0' : '#CFCBC0')); } return klebe(t); }],
  [26, () => { const pilz = (x, z, s) => { const p = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * PI / 2; p.push([Math.cos(a) * 0.15 * s, (0.17 + Math.sin(a) * 0.12) * s]); } return klebe([drehform([[0, 0.17 * s], ...p], '#C98B4E', 16), drehform([[0.05 * s, 0], [0.04 * s, 0.18 * s]], '#F6E9CF', 10)]).translate(x, 0, z); }; return klebe([pilz(0, 0, 1), pilz(0.17, 0.1, 0.65)]); }]],
    draussen: () => [[56, () => baum(4.6, ['#4FA83A', '#5DBB45', '#3F9433'])], [22, () => baum(3.6, ['#FF9EC4', '#FFB7D4', '#F58AB5'])], [40, () => klebe([stein(0.7, 0, 0.35, 0, '#3F9433', 0.8), stein(0.5, 0.6, 0.25, 0.2, '#56AF43', 0.8)])]] },
  wueste: { boden: [[.74, .49, .2], [.8, .55, .24], [.86, .63, .33], [.62, .36, .13], [.55, .35, .14]], muster: 1, gras: 0, tief: 0.9, himmel: '#F2CF8C', nebel: '#F5D9A2', sonne: '#FFE2AE', staerke: 3.3, falter: false,
    deko: () => [[60, () => kaktus(0.42, false)], [70, () => klebe([stein(0.16, 0, 0.05, 0, '#B98A5A'), stein(0.1, 0.2, 0.03, 0.08, '#CFA06C'), stein(0.07, 0.08, 0.02, 0.19, '#A67848')])], [90, () => busch(7, 0.3, 0.035, 0.22, '#D9BE6A', '#9C8238')], [30, () => klebe([kugel(0.1, 0, 0.06, 0, '#F4EBD8', 10), stiel([[0.1, 0.05, 0], [0.25, 0.09, 0.05], [0.4, 0.03, 0.12]], 0.03, '#F4EBD8')])]],
    draussen: () => [[34, () => kaktus(3.4, true)], [30, () => klebe([stein(1.5, 0, 0.6, 0, '#B9783F', 0.9), stein(0.9, 1.4, 0.3, 0.5, '#CC8B4E', 0.8)])], [12, () => palme(4.2)], [9, () => faerbe(new THREE.ConeGeometry(4.2, 4.4, 4).rotateY(PI / 4).translate(0, 2.2, 0), (x, y) => F(Math.sin(y * 12) > 0 ? '#DDB063' : '#CD9C4F'))]] },
  stadt: { boden: [[.29, .31, .35], [.34, .36, .4], [.37, .37, .38], [.24, .27, .33], [.2, .2, .22]], muster: 2, gras: 0, tief: 0.95, himmel: '#A9C4DC', nebel: '#BCD0E2', sonne: '#FFF2DC', staerke: 2.9, falter: false,
    deko: () => [[36, () => klebe([zyl(0.34, 0.34, 0.03, 0, 0, 0, '#4A4F58', 24), zyl(0.27, 0.27, 0.045, 0, 0, 0, '#6A707B', 24), kiste(0.4, 0.055, 0.05, 0, 0, 0, '#3A3E46'), kiste(0.05, 0.055, 0.4, 0, 0, 0, '#3A3E46')])], [40, () => klebe([kiste(0.3, 0.03, 0.3, 0, 0, 0, '#E8622A'), zyl(0.03, 0.12, 0.36, 0, 0.03, 0, (x, y) => F(y > 0.15 && y < 0.25 ? '#FFFFFF' : '#FF7A2E'), 16)])], [34, () => klebe([zyl(0.17, 0.12, 0.17, 0, 0, 0, '#B5613A', 14), blume('#FF5A7A', '#FFE07A', 7, 0.13, 0.1, 0.32), blume('#FFD23F', '#F29A14', 7, 0.11, 0.09, 0.26).translate(0.07, 0, 0.06)])], [40, () => faerbe(new THREE.CircleGeometry(0.5, 24).rotateX(-PI / 2).scale(1, 1, 0.65).translate(0, 0.015, 0), '#5E86A8')]],
    draussen: () => [[30, () => haus(3.4, 6.4, 3.2, '#D9775A', '#8C3F30')], [30, () => haus(3.2, 4.6, 3, '#F0D9A8', '#A8683A')], [26, () => haus(3.8, 8.2, 3.4, '#7FA3BF', '#4C6478')], [18, () => baum(2.8, ['#5DBB45', '#4FA83A'])]] },
  regenwald: { boden: [[.03, .17, .05], [.05, .23, .06], [.16, .2, .05], [.02, .13, .08], [.12, .11, .04]], muster: 0, gras: 1, tief: 0.8, himmel: '#2E6B46', nebel: '#4F9468', sonne: '#F2FFD0', staerke: 2.7, falter: true,
    deko: () => [[120, () => busch(8, 0.46, 0.12, 0.26, '#4CC04A', '#14692E')], [60, () => klebe([busch(5, 0.4, 0.26, 0.2, '#36A85A', '#0E5A34'), blume('#FF4D6A', '#FFE24A', 6, 0.2, 0.12, 0.36)])], [46, () => blume('#C264FF', '#FFE24A', 5, 0.22, 0.14, 0.32)], [40, () => { const pilz = (x, z, g) => klebe([zyl(0.04 * g, 0.05 * g, 0.2 * g, 0, 0, 0, '#F6E9CF', 10), faerbe(new THREE.SphereGeometry(0.16 * g, 16, 8, 0, PI * 2, 0, PI / 2).translate(0, 0.17 * g, 0), '#E8344A'), kugel(0.03 * g, 0.07 * g, 0.31 * g, 0.03 * g, '#FFF', 8), kugel(0.026 * g, -0.07 * g, 0.3 * g, 0.06 * g, '#FFF', 8), kugel(0.026 * g, 0, 0.3 * g, -0.1 * g, '#FFF', 8)]).translate(x, 0, z); return klebe([pilz(0, 0, 1.1), pilz(0.2, 0.1, 0.7)]); }], [40, () => klebe([stein(0.2, 0, 0.06, 0, '#5E7A52'), stein(0.12, 0.24, 0.04, 0.06, '#7A8F6A')])]],
    draussen: () => [[46, () => baum(6.2, ['#1F7A34', '#2C9142', '#176329'], '#5A3E26')], [40, () => palme(4.6, 10)], [60, () => busch(9, 1.7, 0.5, 0.9, '#3FB04A', '#0F5E2C')]] },
};

// Krone für die längste Schlange (klein) und den König (groß)
function krone(gross) {
  const zacken = gross ? 7 : 5, t = [drehform([[0.27, 0], [0.31, 0], [0.32, 0.06], [0.31, 0.16], [0.28, 0.17], [0.27, 0]], '#FFC93C', 28)];
  for (let i = 0; i < zacken; i++) {
    const w = i / zacken * PI * 2, x = Math.cos(w) * 0.295, z = Math.sin(w) * 0.295;
    t.push(faerbe(new THREE.ConeGeometry(0.085, 0.26, 4).translate(x, 0.27, z), '#FFC93C'), kugel(0.045, x, 0.41, z, gross ? '#FF3B52' : '#FFF3C0', 10));
    if (gross) { const a = w + PI / zacken; t.push(kugel(0.04, Math.cos(a) * 0.315, 0.09, Math.sin(a) * 0.315, i % 2 ? '#3FA8FF' : '#FF3B52', 10)); }
  }
  if (gross) t.push(faerbe(new THREE.SphereGeometry(0.26, 18, 10, 0, PI * 2, 0, PI / 2).translate(0, 0.08, 0), '#C2183A'));
  return klebe(t);
}

// ---------- Haut der Schlange: jede Schuppe wird einzeln angemalt ----------
const HB = 256, HH = 512, HAUTLANG = 3;       // Bild: rundherum × 3 Kästchen lang
const MUSTER = {                              // q: 0 = Rücken, 1 = Bauch; v: 0…1 längs. 1 = dunkel, 2 = heller Rand
  gruen: (q, v) => { const d = q / 0.5 + Math.abs(ring(v * 3, 1) - 0.5) / 0.46; return d < 0.72 ? 1 : d < 1 ? 2 : 0; },
  blau: (q, v) => { const d = Math.abs(ring(v * 4, 1) - 0.5); return q > 0.72 ? 0 : d < 0.17 ? 1 : d < 0.26 ? 2 : 0; },
  lila: (q, v) => { const d = Math.abs(q - 0.08 - Math.abs(ring(v * 3, 1) - 0.5) * 0.75); return d < 0.1 ? 1 : d < 0.17 ? 2 : 0; },
  gold: (q, v) => { const f = (a, w) => Math.hypot(q - a, (ring(v * 3 + w, 1) - 0.5) * 0.9); const d = Math.min(f(0, 0) * 0.8, f(0.5, 0.5)); return d < 0.17 ? 1 : d < 0.24 ? 2 : 0; },
  wasser: (q, v) => { const d = Math.abs(ring(v * 4 + Math.sin(q * 9) * 0.16, 1) - 0.5); return d < 0.1 ? 2 : d < 0.22 ? 1 : 0; },             // Wellen
  eis: (q, v) => { const d = Math.abs(ring(v * 5 + q * 1.4, 1) - 0.5) + Math.abs(ring(v * 5 - q * 1.4, 1) - 0.5); return d < 0.3 ? 1 : d < 0.42 ? 2 : 0; },   // Kristalle
  feuer: (q, v) => { const f = ring(v * 5, 1), h = 0.25 + 0.5 * Math.abs(f - 0.5) * 2; return q < h * 0.55 ? 1 : q < h * 0.8 ? 2 : 0; },            // Flammen
  schatten: (q, v) => { const d = Math.abs(q - 0.3 - Math.abs(ring(v * 5, 1) - 0.5) * 0.7); return d < 0.07 ? 1 : 0; },                         // Blitz-Zickzack
  koenig: (q, v) => { const d = q / 0.45 + Math.abs(ring(v * 4, 1) - 0.5) / 0.42; return d < 0.6 ? 1 : d > 0.95 && d < 1.08 ? 1 : 0; },            // goldene Rauten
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
  const [hell, mittel, dunkel, bauch = [255, 244, 205]] = farben.map(rgb), rand = hell.map(v => v + (255 - v) * 0.6), d = new Uint8Array(HB * HH * 4);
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
  const bild = textur(d, true), glueht = { feuer: 0.5, schatten: 0.45, wasser: 0.15, eis: 0.12, koenig: 0.12 }[name];     // besondere Schlangen leuchten
  return haeute[name] = new THREE.MeshPhysicalMaterial({ ...(glueht && { emissive: '#FFFFFF', emissiveMap: bild, emissiveIntensity: glueht }), map: bild, normalMap: hautNormal, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22 });
}

// ---------- Boden und Gras (läuft auf der Grafikkarte) ----------
const GLSL = `
uniform sampler2D spur; uniform float zeit; uniform vec2 welt;
float zf(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float rau(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(zf(i),zf(i+vec2(1,0)),f.x),mix(zf(i+vec2(0,1)),zf(i+vec2(1,1)),f.x),f.y); }
float wolken(vec2 p){ vec2 q=p*.075+vec2(zeit*.022,zeit*.012); return 1.-.3*smoothstep(.5,.78,rau(q)*.65+rau(q*2.3)*.35); }
uniform vec3 f1,f2,f3,f4; uniform float muster;
float drinnen(vec2 p){ vec2 a=step(vec2(0.),p)*step(p,welt); return a.x*a.y; }
float platt(vec2 p){ return texture2D(spur,p/welt).r*drinnen(p); }
vec3 rasen(vec2 p){
  float k=mod(floor(p.x)+floor(p.y),2.);
  vec3 c=mix(f1,f2,k);
  c=mix(c,f3,rau(p*.23)*.42);
  c=mix(c,f4,rau(p*.17+40.)*.4)*(.9+.2*rau(p*1.7));
  if(muster>.5&&muster<1.5) c*=.93+.1*sin(p.y*4.5+p.x*.8+rau(p*.35)*9.);          // Sandwellen
  if(muster>1.5){                                                                // Pflastersteine und Straßen
    vec2 g=abs(fract(p)-.5); c*=1.-.3*smoothstep(.455,.49,max(g.x,g.y));
    vec2 q=mod(p,17.5)-8.75, s=1.-smoothstep(1.55,1.6,abs(q));
    vec3 teer=vec3(.105,.11,.125)*(.85+.3*rau(p*3.));
    float strich=(1.-smoothstep(.05,.075,abs(q.x)))*step(.5,fract(p.y*.5))*(1.-s.y)+(1.-smoothstep(.05,.075,abs(q.y)))*step(.5,fract(p.x*.5))*(1.-s.x);
    c=mix(mix(c,teer,max(s.x,s.y)),vec3(.85,.82,.7),strich*.85);
  }
  return c*mix(.5,1.,drinnen(p));                                                // hinter der roten Linie ist es dunkler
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
  const himmelslicht = new THREE.HemisphereLight('#CDE8FF', '#6FA548', 0.75); szene.add(sonne, sonne.target, himmelslicht);

  // Spur: Wo eine Schlange war, liegt das Gras platt und richtet sich langsam wieder auf
  const spur = new Float32Array(WB * WH), spurBytes = new Uint8Array(WB * WH), spurT = new THREE.DataTexture(spurBytes, WB, WH, THREE.RedFormat);
  spurT.wrapS = spurT.wrapT = THREE.RepeatWrapping; spurT.magFilter = spurT.minFilter = THREE.LinearFilter; spurT.unpackAlignment = 1;
  const uni = { spur: { value: spurT }, zeit: { value: 0 }, welt: { value: new THREE.Vector2(WB, WH) }, mitte: { value: new THREE.Vector2() }, muster: { value: 0 }, tief: { value: 0.72 } };
  for (let i = 1; i <= 5; i++) uni['f' + i] = { value: new V3() };

  const bodenM = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.5 });
  bodenM.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW; uniform vec3 f5; uniform float tief;' + GLSL)
      .replace('#include <color_fragment>', 'float sp=platt(vW)*(muster<.5?1.:.5); diffuseColor.rgb=mix(rasen(vW)*tief,f5,sp*.55)*wolken(vW)*(1.-.18*sp);');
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
          float sp=platt(w), h=zuf.y*(1.-.86*sp), y=position.y;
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
  function vorrat(geo, mat, n, schatten = true) { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = schatten; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; szene.add(m); return m; }
  // Leuchtende Kugeln zum Einsammeln: jede bekommt ihre eigene Farbe und glüht von innen
  const kugelM = new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08 });
  kugelM.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.55;'); };
  const KUGELN = 300, kugeln = vorrat(new THREE.SphereGeometry(1, 20, 14), kugelM, KUGELN); kugeln.setColorAt(0, F('#fff'));
  const farbe3 = {}, F3 = h => farbe3[h] || (farbe3[h] = F(h));

  // Deko: klein innen, groß draußen. Wird beim Wechsel des Spielorts neu aufgestellt.
  let deko = [], ortJetzt = '';
  function setzeOrt(name) {
    if (name === ortJetzt || !ORTE[name]) return; ortJetzt = name; const o = ORTE[name], z = wuerfler(4242);
    for (const { m } of deko) { szene.remove(m); m.geometry.dispose(); m.dispose(); }
    o.boden.forEach((f, i) => uni['f' + (i + 1)].value.set(...f)); uni.muster.value = o.muster; uni.tief.value = o.tief; gras.visible = !!o.gras;
    szene.background.set(o.himmel); szene.fog.color.set(o.nebel); sonne.color.set(o.sonne); sonne.intensity = o.staerke; himmelslicht.groundColor.set(o.himmel);
    for (const g of falter) g.visible = o.falter;
    const flaeche = WB * WH / 4900, umfang = (WB + WH) / 140;         // größere Welt = mehr Deko
    deko = o.deko().map(([n, form]) => [Math.round(n * flaeche), form]).map(([n, form]) => ({ m: vorrat(form(), matt, n), orte: Array.from({ length: n }, () => [z() * WB, z() * WH, z() * 6.28, 0.8 + z() * 0.5]) }));
    // Draußen: rundherum verteilt, vorne (zur Kamera hin) kleiner und weiter weg, damit nichts die Sicht verdeckt
    for (const [n, form] of o.draussen().map(([n, form]) => [Math.round(n * umfang), form])) deko.push({ starr: true, m: vorrat(form(), matt, n), orte: Array.from({ length: n }, (_, i) => {
      const seite = i % 4, weg = (seite === 2 ? 5.5 : 3.2) + z() * 9, l = z() * (WB + 20) - 10, g = (seite === 2 ? 0.55 : 0.8) + z() * 0.4, w = name === 'stadt' ? Math.floor(z() * 4) * PI / 2 : z() * 6.28;
      return [[l, -weg, w, g], [WB + weg, l, w, g], [l, WH + weg, w, g], [-weg, l, w, g]][seite];
    }) });
  }

  // Die rote Linie am Rand der Welt: leuchtet und pulsiert
  const linieM = new THREE.MeshBasicMaterial({ color: '#FF1828', toneMapped: false, fog: false }), scheinM = new THREE.MeshBasicMaterial({ color: '#FF2030', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  for (const [x, y, b, t] of [[WB / 2, -0.12, WB + 0.48, 0.24], [WB / 2, WH + 0.12, WB + 0.48, 0.24], [-0.12, WH / 2, 0.24, WH], [WB + 0.12, WH / 2, 0.24, WH]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b, 0.36, t), linieM), g = new THREE.Mesh(new THREE.PlaneGeometry(b + 1.3, t + 1.3).rotateX(-PI / 2), scheinM);
    m.position.set(x, 0.18, y); g.position.set(x, 0.1, y); szene.add(m, g);
  }

  // Spucke: Tropfen, Eis und Feuer sind Kugeln mit Schweif, Blitze sind Zickzack-Stäbe
  const SCHUSS = 60, leucht = new THREE.MeshBasicMaterial({ toneMapped: false });
  const tropfen = vorrat(new THREE.SphereGeometry(1, 14, 10), leucht, SCHUSS, false), blitze = vorrat(new THREE.BoxGeometry(1, 1, 1), leucht, SCHUSS, false);
  tropfen.setColorAt(0, F('#fff')); blitze.setColorAt(0, F('#fff'));
  function maleSchuesse(schuesse, t, sec) {
    let a = 0, b = 0;
    for (const s of schuesse) {
      const x = s.ax + (s.x - s.ax) * t + 0.5, y = s.ay + (s.y - s.ay) * t + 0.5, r = s.r, h = 0.6;
      if (s.art === 'schatten') {
        for (let strang = 0; strang < 2; strang++) {
          let px = x, py = y, ph = h;
          for (let i = 1; i <= 8 && b < SCHUSS; i++) {
            const q = (Math.random() - 0.5) * 0.9, nx = x - r.x * i * 0.45 + r.y * q, ny = y - r.y * i * 0.45 + r.x * q, nh = h + (Math.random() - 0.4) * 0.5, l = Math.hypot(nx - px, ny - py, nh - ph);
            blitze.setMatrixAt(b, M.compose(v.set((px + nx) / 2, (ph + nh) / 2, (py + ny) / 2), Q.setFromUnitVectors(ACHSE, SK.set(nx - px, nh - ph, ny - py).normalize()), SK.set(l, strang ? 0.05 : 0.11, strang ? 0.05 : 0.11)));
            blitze.setColorAt(b++, F3(strang ? '#B45CFF' : '#F6E2FF')); px = nx; py = ny; ph = nh;
          }
        }
        continue;
      }
      const f = FARBEN[s.art];
      for (let i = 9; i >= 0 && a < SCHUSS; i--) { const w = i ? 0.12 * i / 4 : 0; setze(tropfen, a, x - r.x * i * 0.24 + Math.sin(sec * 40 + i * 2) * w * r.y, h + Math.cos(sec * 33 + i * 3) * w, y - r.y * i * 0.24 + Math.sin(sec * 40 + i * 2) * w * r.x, 0, 0, 0, 0.36 * (1 - i / 11)); tropfen.setColorAt(a++, F3(f[i < 2 ? 0 : i < 6 ? 1 : i % 2 ? 0 : 1])); }
    }
    tropfen.count = a; blitze.count = b; fertig(tropfen); fertig(blitze); tropfen.instanceColor.needsUpdate = blitze.instanceColor.needsUpdate = true;
  }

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

  // Besondere Schlangen verlieren Tropfen, Eissterne, Funken oder Schattenrauch
  function aura(s, x, y) {
    const f = { wasser: ['#6FE6FF', 1.2], eis: ['#FFFFFF', 0.6], feuer: [Math.random() < 0.5 ? '#FFC22E' : '#FF5312', 3.4], schatten: [Math.random() < 0.5 ? '#C45CFF' : '#2A1244', 2.4], koenig: ['#FFD54A', 1.6] }[s.farbe];
    if (f && teilchen.length < KONF - 60) teilchen.push({ x, y, h: 0.6, vx: (Math.random() - 0.5) * 1.6, vy: (Math.random() - 0.5) * 1.6, vh: f[1] * (0.7 + Math.random()), leicht: true, leben: 0.7, g: 0.07 + Math.random() * 0.09, f: F3(f[0]), d: Math.random() * 9 });
  }

  // ---------- Schlangenkopf ----------
  const farbMat = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2, ...o });
  const weiss = farbMat({ color: '#FFFFFF', roughness: 0.12, clearcoat: 1 }), schwarz = farbMat({ color: '#0C0C10', roughness: 0.08, clearcoat: 1 }), rosa = farbMat({ color: '#E8344A' }), rachen = farbMat({ color: '#8E1230', clearcoat: 0.2 });
  const backe = new THREE.MeshStandardMaterial({ color: '#FF6F8E', transparent: true, opacity: 0.6, roughness: 0.6 }), glanz = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  const K1 = new THREE.SphereGeometry(1, 20, 14);
  const kopfGeos = {};
  function kopfForm(name) {
    if (kopfGeos[name]) return kopfGeos[name];
    const [hell, mittel, dunkel] = FARBEN[name].map(F), creme = F(FARBEN[name][3] || '#FFF1C8');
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
    return kopfGeos[name] = [oben, faerbe(un, FARBEN[name][3] || '#FFEBB8')];
  }
  const kopfLack = farbMat({ vertexColors: true });
  const zungeG = klebe([stiel([[0, 0, 0], [0.18, 0.02, 0], [0.36, 0, 0]], 0.028, '#fff'), stiel([[0.35, 0, 0], [0.44, 0.01, 0.03], [0.5, 0.03, 0.09]], 0.02, '#fff'), stiel([[0.35, 0, 0], [0.44, 0.01, -0.03], [0.5, 0.03, -0.09]], 0.02, '#fff')]);
  const zahnG = new THREE.ConeGeometry(0.07, 0.62, 12).translate(0, -0.31, 0).rotateX(PI), kronenG = {};
  const lila = farbMat({ color: '#E6B8FF', emissive: '#B030FF', emissiveIntensity: 0.9, roughness: 0.15 });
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
      neu(K1, s.farbe === 'schatten' ? lila : weiss, a, 0, 0, 0, 0.185);
      const blick = new THREE.Group(); a.add(blick);
      const pup = neu(K1, schwarz, blick, 0.085, 0.085, z * 0.035, 0.108); neu(K1, glanz, blick, 0.12, 0.19, z * 0.035 - 0.05, 0.03);
      const d = neu(deckelG, lid, a, 0, 0, 0, 0.202);
      const x = new THREE.Group(); a.add(x); x.position.y = 0.17; for (const w of [-1, 1]) { const b = neu(new THREE.CapsuleGeometry(0.03, 0.2, 3, 8).rotateX(PI / 2), schwarz, x); b.rotation.y = w * PI / 4; }
      augen.push({ blick, d, x, z, pup });
      neu(K1, schwarz, o, 0.56, 0.08, z * 0.1, 0.025);
      if (!s.bot) neu(K1, backe, o, 0.16, 0.05, z * 0.44, 0.12, 0.075, 0.07);
    }
    if (s.farbe === 'schatten') for (const z of [-1, 1]) {      // besonders lange Zähne!
      const zahn = neu(zahnG, weiss, o, 0.47, -0.03, z * 0.24); zahn.rotation.z = -1.95; zahn.castShadow = true;
    }
    for (const m of [obenM, unten]) { m.castShadow = true; m.receiveShadow = true; }
    szene.add(g);
    return { g, o, unten, zunge, augen, lid, krone: null, kroneArt: '' };
  }

  // ---------- Schlangenkörper: ein weicher Schlauch entlang des Weges ----------
  const S = 14, SCHRITT = 0.25, zustaende = new Map();
  function setzeKrone(kf, art) {
    if (kf.kroneArt === art) return; kf.kroneArt = art; if (kf.krone) kf.g.remove(kf.krone); kf.krone = null;
    if (!art) return;
    const m = kf.krone = new THREE.Mesh(kronenG[art] || (kronenG[art] = krone(art === 'gross')), gold); m.castShadow = true;
    m.position.set(-0.24, 0.34, 0); m.scale.setScalar(art === 'gross' ? 1.6 : 1); kf.g.add(m);
  }
  function weg(z) { szene.remove(z.kopf.g, ...z.kopien); if (z.geo) z.geo.dispose(); z.kopf.lid.dispose(); }
  function neuerZustand(s) { return { farbe: s.farbe, kopf: baueKopf(s), geo: null, platz: 0, kopien: [], weg: 0, letzter: null, maul: 0 }; }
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
    let z = zustaende.get(s);
    // Weit weg? Dann gar nicht erst ausrechnen – so bleibt es auch mit 50 Schlangen flüssig
    if (!s.koerper.some(q => Math.abs(q.x - kam.x) < sicht + 3 && Math.abs(q.y - kam.y) < 28)) {
      if (z) { z.frisch = true; z.kopf.g.visible = false; for (const m of z.kopien) m.visible = false; }
      return;
    }
    if (z && z.farbe !== s.farbe) { weg(z); z = null; }      // verwandelt: neue Haut, neuer Kopf
    if (!z) zustaende.set(s, z = neuerZustand(s));
    z.frisch = true;
    // Weg der Schlange: Kästchen für Kästchen vom Kopf nach hinten
    const k = s.koerper, v = s.vorher, steht = v[0].x === k[0].x && v[0].y === k[0].y, vers = steht ? 0 : 1 - t, n = k.length;
    if (z.letzter !== k[0]) { z.letzter = k[0]; z.weg++; }
    const P = [[0, 0]], ende = v[v.length - 1];
    P[0] = [k[0].x + 0.5, k[0].y + 0.5];
    for (let i = 1; i <= n; i++) { const q = i < n ? k[i] : ende, a = i < n ? k[i - 1] : k[n - 1], l = P[i - 1]; P.push([l[0] + q.x - a.x, l[1] + q.y - a.y]); }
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
    let m = z.kopien[0]; if (!m) { m = new THREE.Mesh(z.geo); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; szene.add(m); z.kopien.push(m); }
    const RX = sicht + 1, RY = 26, hautName = s.frost ? 'eis' : s.farbe;           // eingefroren = Eishaut
    m.material = haut(hautName, FARBEN[hautName]);
    m.visible = xb > kam.x - RX && xa < kam.x + RX && yb > kam.y - RY && ya < kam.y + RY;
    if (m.visible && s.lebt && jetzt - (z.funke || 0) > 55) { z.funke = jetzt; const p = bei(Math.random() * lang); aura(s, p[0], p[1]); }

    // Kopf
    const kf = z.kopf, h = bei(0), hi = roh(0.55), gr = dick / 0.37 * 1.02, sec = jetzt / 1000;
    if (h[0] !== hi[0] || h[1] !== hi[1]) kf.g.rotation.y = -Math.atan2(h[1] - hi[1], h[0] - hi[0]);
    kf.g.position.set(h[0], dick * 1.02 + 0.03, h[1]); kf.g.scale.setScalar(gr);
    kf.g.visible = true; setzeKrone(kf, s.krone || ''); if (kf.krone) kf.krone.quaternion.setFromEuler(E.set(0, -kf.g.rotation.y, 0)).multiply(Q.setFromEuler(E.set(-0.6, 0, 0)));   // Krone immer schön von vorn zeigen
    let nah = 9, zx = 0, zy = 0;                                   // Kugel in der Nähe? Hinschauen und Maul auf!
    for (const e of essen.values()) { const dx = e.x + 0.5 - h[0], dy = e.y + 0.5 - h[1], d = Math.hypot(dx, dy); if (d < nah && dx * s.richtung.x + dy * s.richtung.y > -0.3) { nah = d; zx = dx; zy = dy; } }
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
  const v = new V3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), SK = new V3(), ACHSE = new V3(1, 0, 0);
  const setze = (m, i, x, h, y, rx, ry, rz, s, sy = s) => { m.setMatrixAt(i, M.compose(v.set(x, h, y), Q.setFromEuler(E.set(rx, ry, rz)), SK.set(s, sy, s))); };
  const fertig = m => { m.instanceMatrix.needsUpdate = true; };
  function ort(x, y, h = 0) { v.set(x, h, y).project(kamera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }

  function male({ jetzt, t, anteil, schlangen, schuesse, ich, essen, kopf, wackeln }) {
    const dt = klemm((jetzt - letzte) / 1000, 0.001, 0.05), roh = jetzt - letzte; letzte = jetzt; const sec = jetzt / 1000;
    // Zu langsam? Dann etwas gröber malen, damit es flüssig bleibt
    if (ich && roh < 200) { langsam = langsam * 0.98 + roh * 0.02; if (langsam > 23 && dpr > 1.1) { dpr = Math.max(1.1, dpr - 0.3); renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); gras.geometry.instanceCount = Math.max(HALME / 2, gras.geometry.instanceCount - HALME / 6); langsam = 12; } }
    if (kopf) { const dx = kopf.x - kam.x, dy = kopf.y - kam.y, f = Math.hypot(dx, dy) > 6 ? 1 : 1 - Math.exp(-dt * 11); kam.x += dx * f; kam.y += dy * f; } else { kam.x = WB / 2 + Math.sin(sec * 0.05) * 16; kam.y = WH / 2 + Math.cos(sec * 0.04) * 16; }      // Menü: langsamer Rundflug
    naeh += ((ich ? 1 : 0) - naeh) * (1 - Math.exp(-dt * 2.6)); zoom += ((ich ? Math.min(ich.koerper.length, 80) / 80 * 0.22 : 0) - zoom) * 0.02;
    const hoch = 0.78 + naeh * 0.21, d = weit * (0.62 + naeh * 0.38 + zoom), wx = (Math.random() - 0.5) * wackeln * 0.03, wy = (Math.random() - 0.5) * wackeln * 0.03;
    kamera.position.set(kam.x + wx, Math.sin(hoch) * d, kam.y + Math.cos(hoch) * d + wy); kamera.lookAt(kam.x + wx, 0, kam.y + wy); kamera.updateMatrixWorld();
    szene.fog.near = d * 1.05; szene.fog.far = d * 2.6;
    boden.position.set(kam.x, 0, kam.y); uni.mitte.value.set(kam.x, kam.y - 5); uni.zeit.value = sec;
    // Schatten-Raster festhalten, sonst flimmern die Ränder
    const T = 2 * SR / 2048 * 8, gx = Math.round(kam.x / T) * T, gy = Math.round((kam.y - 3) / T) * T; sonne.target.position.set(gx, 0, gy); sonne.position.set(gx - 17, 30, gy - 13);

    // Platt getretenes Gras
    const ab = Math.exp(-dt / 1.5); for (let i = 0; i < spur.length; i++) spur[i] *= ab;
    for (const s of schlangen) if (s.lebt || s === ich) s.koerper.forEach((q, i) => { if ((i || t > 0.35) && q.x >= 0 && q.y >= 0 && q.x < WB && q.y < WH) { const o = q.y * WB + q.x; spur[o] += (1 - spur[o]) * Math.min(1, dt * 14); } });

    linieM.color.setRGB(1, 0.03 + 0.03 * Math.sin(sec * 4), 0.03); scheinM.opacity = 0.2 + 0.1 * Math.sin(sec * 4);

    // Kugeln
    let st = 0, ku = 0;
    for (const e of essen.values()) {
      const x = e.x + 0.5, y = e.y + 0.5, o = e.y * WB + e.x; spur[o] = Math.max(spur[o], 0.6);
      if (Math.abs(x - kam.x) > sicht || Math.abs(y - kam.y) > 26 || ku >= KUGELN) continue;
      const alt = (jetzt - e.geboren) / 1000, rein = alt > 0.6 ? 1 : 1 - Math.exp(-alt * 9) * Math.cos(alt * 15), bald = e.bis && e.bis - jetzt < 3000 && Math.floor(jetzt / 130) % 2;
      const g = Math.max(0.001, rein * (bald ? 0.7 : 1) * (e.wert > 1 ? 0.44 : e.rest ? 0.2 : 0.26) * (1 + Math.sin(sec * 4 + e.x) * 0.06));
      setze(kugeln, ku, x, 0.36 + g * 0.5 + Math.sin(alt * 2.6 + e.x) * 0.08, y, 0, 0, 0, g); kugeln.setColorAt(ku++, F3(e.farbe));
      if (e.bis && st < 12) setze(strahlen, st++, x, 0.3, y, 0, sec * 0.7, 0, 1 + Math.sin(sec * 5) * 0.08);
    }
    kugeln.count = ku; fertig(kugeln); kugeln.instanceColor.needsUpdate = true; strahlen.count = st; fertig(strahlen);
    for (const { m, orte, starr } of deko) {
      let i = 0; const weiter = starr ? 5 : 0;
      for (const [x, y, w, g] of orte) {
        if (Math.abs(x - kam.x) > sicht + weiter || Math.abs(y - kam.y) > 27 + weiter) continue;
        const platt = starr ? 0 : spur[Math.floor(y) * WB + Math.floor(x)];
        setze(m, i++, x, 0, y, starr || !gras.visible ? 0 : Math.sin(sec * 1.7 + x) * 0.07, w, platt * 0.3, g, g * (1 - platt * 0.8));
      }
      m.count = i; fertig(m);
    }
    for (let i = 0; i < spur.length; i++) spurBytes[i] = spur[i] * 255; spurT.needsUpdate = true;

    for (const z of zustaende.values()) z.frisch = false;
    for (const s of schlangen) maleSchlange(s, anteil(s, t), jetzt, essen);
    maleSchuesse(schuesse, t, sec);
    for (const [s, z] of zustaende) if (!z.frisch) { weg(z); zustaende.delete(s); }

    for (const g of falter) { const { a, b, i } = g.userData, q = sec * 0.32 + i * 2.1, px = kam.x * 0.35, x = Math.sin(q * 1.1 + i) * 7 + Math.sin(q * 2.7) * 1.4 + i * 5 - px, y = Math.cos(q * 0.8 + i * 2) * 9 + i * 7 - kam.y * 0.35, X = kam.x + wickel(x, 30), Y = kam.y - 3 + wickel(y, 36);
      g.rotation.y = Math.atan2(g.position.x - X, g.position.z - Y); g.position.set(X, 1.5 + Math.sin(q * 5) * 0.35, Y); g.scale.setScalar(0.95); const f = Math.sin(sec * 13 + i * 2) * 0.85 + 0.25; a.rotation.z = f; b.rotation.z = -f; }

    teilchen = teilchen.filter(p => (p.leben -= dt * 0.95) > 0);
    teilchen.forEach((p, i) => { p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt; p.vh -= (p.leicht ? 1.5 : 17) * dt; if (p.h < 0.08) { p.h = 0.08; p.vh *= -0.45; p.vx *= 0.6; p.vy *= 0.6; } setze(konf, i, p.x, p.h, p.y, p.d + sec * 6, p.d * 2, sec * 4, p.g * Math.min(1, p.leben * 3)); konf.setColorAt(i, p.f); });
    konf.count = teilchen.length; fertig(konf); konf.instanceColor.needsUpdate = true;
    renderer.render(szene, kamera);
  }
  setzeOrt('garten');
  // Häute der besonderen Schlangen schon vorher anmalen, damit das Verwandeln nicht ruckelt
  ['wasser', 'eis', 'feuer', 'schatten', 'koenig'].forEach((n, i) => setTimeout(() => { haut(n, FARBEN[n]); kopfForm(n); }, 600 + i * 350));
  return { male, groesse, setzeOrt, ort, spritzer, info: () => renderer.info };
}

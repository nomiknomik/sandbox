// Muster für Böden, Wände, Stoffe … werden direkt im Programm gemalt (keine Bilder zum Laden).
// Jedes Muster hat Farbe UND Höhe: aus der Höhe wird eine „Normalen-Karte“ – so sieht man Fugen,
// Maserung und Stoff im Licht richtig plastisch, obwohl die Fläche flach ist.
import * as THREE from '../vendor/three.js';
const T = THREE;

const klemm = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const weich = (a, b, v) => { v = klemm((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const misch = (a, b, t) => a + (b - a) * t;
const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const mf = (a, b, t) => [misch(a[0], b[0], t), misch(a[1], b[1], t), misch(a[2], b[2], t)];
function wuerfel(x, y = 0, s = 0) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647 / 7 | 0); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; }
// Kachelbares Rauschen: u, v = 0..1, px/py = Anzahl Zellen
function rausch(u, v, px, py = px, s = 0) {
  const x = u * px, y = v * py, xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const m = (a, n) => ((a % n) + n) % n, h = (a, b) => wuerfel(m(a, px), m(b, py), s);
  return misch(misch(h(xi, yi), h(xi + 1, yi), fx), misch(h(xi, yi + 1), h(xi + 1, yi + 1), fx), fy);
}
const wolke = (u, v, p, s = 0, n = 3) => { let a = 0, g = 0.5; for (let i = 0; i < n; i++) { a += rausch(u, v, p << i, p << i, s + i) * g; g /= 2; } return a / (1 - 1 / 2 ** n); };

// Muster malen: f(u, v) → [farbe [r,g,b], höhe 0..1].  staerke = wie tief das Relief wirkt
function bauen(n, meter, staerke, f, rauh) {
  const farbe = new Uint8Array(n * n * 4), h = new Float32Array(n * n), nor = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [c, hh] = f((x + 0.5) / n, (y + 0.5) / n), i = y * n + x;
    farbe[i * 4] = klemm(c[0], 0, 255); farbe[i * 4 + 1] = klemm(c[1], 0, 255); farbe[i * 4 + 2] = klemm(c[2], 0, 255); farbe[i * 4 + 3] = 255; h[i] = hh;
  }
  const k = staerke * n / meter / 100;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * k, dy = (h[(y + 1) % n * n + x] - h[(y + n - 1) % n * n + x]) * k, l = Math.hypot(dx, dy, 1);
    nor[i * 4] = (-dx / l * 0.5 + 0.5) * 255; nor[i * 4 + 1] = (-dy / l * 0.5 + 0.5) * 255; nor[i * 4 + 2] = (0.5 / l + 0.5) * 255; nor[i * 4 + 3] = 255;
  }
  const mach = (d, srgb) => { const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mach(farbe, true), normalMap: mach(nor, false), meter, rauh };
}

// Parkett / Dielen: Bretter mit Maserung, Astlöchern und Fugen
function bretter(n, meter, reihen, stoesse, dunkel, hell, streu) {
  const D = hex(dunkel), H = hex(hell);
  return bauen(n, meter, 0.35, (u, v) => {
    const r = Math.floor(v * reihen), fv = v * reihen - r, uu = (u + wuerfel(r, 7) * 0.9) % 1, s = Math.floor(uu * stoesse), fu = uu * stoesse - s;
    const id = wuerfel(s, r, 3), id2 = wuerfel(s, r, 5);
    const zieh = rausch(u, v, 6, reihen * 3, s * 31 + r) * 2.2;
    const ring = Math.sin((fv * 5 + zieh + id * 20) * 4.2) * 0.5 + 0.5, faser = rausch(u, v, 14, n / 3 | 0, 11);
    const breite = 1 / reihen * meter, lang = 1 / stoesse * meter;
    const fuge = weich(0, 0.0045, Math.min(fv, 1 - fv) * breite) * weich(0, 0.0045, Math.min(fu, 1 - fu) * lang);
    let t = 0.5 + (id - 0.5) * streu + (ring - 0.5) * 0.24 + (faser - 0.5) * 0.34;
    let c = mf(D, H, klemm(t)); c = [c[0] * (0.97 + id2 * 0.06), c[1], c[2] * (1.04 - id2 * 0.1)];
    return [mf([c[0] * 0.28, c[1] * 0.24, c[2] * 0.22], c, fuge), fuge * 0.8 + faser * 0.07 + ring * 0.05];
  }, 0.5);
}
// Steine/Ziegel/Platten im Verband
function verband(n, meter, nx, ny, fugeM, fugeF, farbe, staerke, versatz = 0.5, rundung = 0.008) {
  const F = hex(fugeF);
  return bauen(n, meter, staerke, (u, v) => {
    const r = Math.floor(v * ny), fv = v * ny - r, uu = u + (r % 2) * versatz / nx, s = Math.floor(uu * nx), fu = uu * nx - s, sx = ((s % nx) + nx) % nx;
    const wack = (rausch(u, v, 24, 24, 9) - 0.5) * fugeM * 0.8;
    const rand = Math.min(Math.min(fu, 1 - fu) * meter / nx, Math.min(fv, 1 - fv) * meter / ny) + wack;
    const k = weich(fugeM * 0.5, fugeM * 0.5 + rundung, rand);
    return [mf(F.map(q => q * (0.9 + rausch(u, v, 90, 90, 4) * 0.2)), farbe(wuerfel(sx, r, 1), wuerfel(sx, r, 2), u, v), k), k * 0.85 + rausch(u, v, 60, 60, 6) * 0.12];
  });
}

// Tapete: unten weiße Holz-Kassetten, oben ein Muster. Ein Bild = 1,2 m breit und eine ganze Wand hoch.
function tapete(grund, muster, akzent, art) {
  const n = 768, G = hex(grund), M = hex(muster), A = hex(akzent), W = [246, 242, 232];
  const HOCH = 2.6, BREIT = 1.2, SOCKEL = 0.82;
  // Blume: Abstand/Winkel → [Blütenblatt, Mitte]
  const t = bauen(n, BREIT, 0.55, (u, v) => {
    const x = u * BREIT, y = v * HOCH;
    if (y < SOCKEL) {
      const fx = (x % 0.4) - 0.2, ax = Math.abs(fx), oben = SOCKEL - y;
      let hh = 0.5, c = W;
      if (oben < 0.045) hh = 0.9 * weich(0, 0.012, oben) * weich(0.05, 0.04, oben) + 0.1;           // Abschlussleiste
      else if (y > 0.17 && oben > 0.11) {
        const d = Math.min(0.145 - ax, Math.min(y - 0.17, oben - 0.11));                               // Kassette
        hh = 0.5 + 0.25 * weich(0, 0.006, d) * weich(0.022, 0.012, d) - 0.3 * weich(0.014, 0.022, d) + 0.24 * weich(0.03, 0.055, d);
      }
      const s = rausch(u, v, 40, 8, 2) * 5;
      return [c.map(q => q - s - (0.5 - Math.min(0.5, hh)) * 34), hh];
    }
    // oben: Muster im Halbversatz
    let c = mf(G, G.map(q => q * 0.93), wolke(u, v, 5, 3)), hh = 0.5 + rausch(u, v, 200, 400, 8) * 0.06;
    if (art === 'streifen') {
      const s = (x / 0.15) % 1, k = weich(0.02, 0.05, s) * weich(0.52, 0.49, s);
      c = mf(c, M, k * 0.5);
      const gx = ((x + (Math.floor(y / 0.15) % 2) * 0.15) % 0.3) - 0.115, gy = (y % 0.15) - 0.075, d = Math.hypot(gx, gy), w = Math.atan2(gy, gx);
      const st = weich(0.024, 0.02, d * (1.35 - 0.5 * Math.cos(w * 5)));
      c = mf(c, A, st * 0.85); hh += st * 0.12;
    } else {
      const zelle = 0.3, r = Math.floor(y / 0.26), gx = (((x + (r % 2) * 0.15) % zelle) + zelle) % zelle - zelle / 2, gy = y - r * 0.26 - 0.13;
      const d = Math.hypot(gx, gy), w = Math.atan2(gy, gx);
      const blatt = (bx, by, dr, l) => { const dx = gx - bx, dy = gy - by, a = dx * Math.cos(dr) + dy * Math.sin(dr), b = -dx * Math.sin(dr) + dy * Math.cos(dr), q = a / l; return q > 0 && q < 1 ? weich(0.0022, 0, Math.abs(b) - l * 0.3 * Math.sin(Math.PI * Math.pow(q, 0.8))) : 0; };
      const stiel = weich(0.0035, 0.0015, Math.abs(gx - Math.sin((gy + 0.13) * 24) * 0.018)) * (Math.abs(gy) < 0.13 ? 1 : 0);
      let l = stiel; for (const [bx, by, dr, le] of [[0.01, -0.075, 0.6, 0.075], [-0.01, -0.095, 2.5, 0.07], [0.004, 0.075, 0.8, 0.055], [-0.004, 0.09, 2.3, 0.05]]) l = Math.max(l, blatt(bx, by, dr, le));
      c = mf(c, M, l * 0.75);
      const bl = weich(0.052, 0.047, d / (0.72 + 0.28 * Math.abs(Math.cos(w * 2.5))));
      c = mf(c, mf(A, [255, 250, 240], weich(0.012, 0.05, d) * 0.45), bl); hh += (bl + l * 0.5) * 0.12;
      const mi = weich(0.014, 0.011, d); c = mf(c, hex('#E9B949'), mi);
      const kx = gx - 0.1, ky = gy - 0.02, k = weich(0.017, 0.013, Math.hypot(kx, ky) / (0.75 + 0.25 * Math.cos(Math.atan2(ky, kx) * 5))); c = mf(c, A, k * 0.75);
    }
    return [c, hh];
  }, 0.85);
  t.hoch = HOCH; return t;
}

export const TEX = {
  holz: () => bretter(1024, 1.8, 14, 2, '#8A4F27', '#D79A5C', 0.55),
  dielen: () => bretter(512, 2.4, 12, 1, '#7A5434', '#C49A6A', 0.45),
  fliesen: () => bauen(512, 1.2, 0.5, (u, v) => {
    // helle Fliesen mit kleinen blauen Zier-Steinen an den Ecken
    const k = 4, x = u * k % 1, y = v * k % 1, sx = Math.floor(u * k), sy = Math.floor(v * k), m = 1.2 / k;
    const ex = Math.min(x, 1 - x), ey = Math.min(y, 1 - y), raute = ex + ey, kante = Math.min(ex, ey);
    const z = raute < 0.2, d = z ? (0.2 - raute) * m * 0.7 : Math.min(kante, (raute - 0.2) * 0.7) * m;
    const g = weich(0.0012, 0.0045, d), wo = wolke(u, v, 6, 5);
    const c = z ? mf([58, 98, 132], [86, 132, 164], wo) : mf([226, 222, 212], [246, 243, 236], wo * 0.8 + wuerfel(sx, sy) * 0.2);
    return [mf([168, 162, 152], c, g), g];
  }, 0.24),
  teppich: () => bauen(512, 0.7, 0.9, (u, v) => {
    const a = rausch(u, v, 130, 130, 1), b = wolke(u, v, 5, 3); return [mf([186, 146, 150], [236, 204, 202], a * 0.6 + b * 0.4), a];
  }, 1),
  beton: () => bauen(512, 3, 0.4, (u, v) => { const a = wolke(u, v, 6, 1, 4), r = rausch(u, v, 170, 170, 7), loch = weich(0.1, 0.03, rausch(u, v, 60, 60, 12)); return [mf([140, 134, 126], [186, 180, 170], a * 0.8 + r * 0.2).map(q => q * (1 - loch * 0.25)), a * 0.4 + r * 0.2 - loch * 0.4]; }, 0.85),
  gras: () => bauen(512, 2, 0.8, (u, v) => {
    const a = wolke(u, v, 5, 1), h = rausch(u, v, 110, 60, 2) * 0.6 + rausch(u, v, 60, 130, 3) * 0.4;
    return [mf(mf([52, 88, 28], [82, 126, 38], h), [120, 148, 54], a * 0.35 + h * 0.15), h];
  }, 1),
  putz: () => bauen(512, 1.2, 0.35, (u, v) => { const a = wolke(u, v, 30, 1), b = wolke(u, v, 4, 5); return [[232, 232, 232].map(q => q + a * 14 + b * 9), a]; }, 0.92),
  fassade: () => bauen(512, 1.6, 1.1, (u, v) => { const a = Math.pow(wolke(u, v, 22, 1), 1.4), b = wolke(u, v, 3, 5); return [[222, 222, 222].map(q => q + a * 22 + b * 18), a]; }, 0.95),
  ziegel: () => verband(512, 1.2, 5, 16, 0.009, '#CFC4B2', (a, b, u, v) => mf([142, 66, 44], [196, 112, 78], a * 0.7 + rausch(u, v, 60, 60, 3) * 0.3), 1.2),
  naturstein: () => verband(512, 1.8, 4, 7, 0.016, '#8D857A', (a, b, u, v) => mf(mf([134, 126, 114], [178, 166, 148], a), [150, 128, 104], b * 0.4).map(q => q * (0.86 + wolke(u, v, 16, 3) * 0.28)), 1.8, 0.45, 0.03),
  pflaster: () => verband(512, 1.2, 6, 6, 0.007, '#6E675D', (a, b, u, v) => mf(mf([150, 143, 134], [192, 183, 170], a), [176, 150, 130], b * 0.35).map(q => q * (0.88 + rausch(u, v, 120, 120, 3) * 0.2)), 1.1, 0.5, 0.012),
  asphalt: () => bauen(512, 1.2, 1.0, (u, v) => { const a = rausch(u, v, 150, 150, 1), b = rausch(u, v, 70, 70, 2), w = wolke(u, v, 3, 4); return [mf([54, 56, 60], [96, 97, 99], a * 0.45 + b * 0.2 + w * 0.3), a * 0.6 + b * 0.4]; }, 0.85),
  dachziegel: () => bauen(512, 1.2, 3.2, (u, v) => {
    const ny = 4, nx = 6, r = Math.floor(v * ny), fv = v * ny - r, s = Math.floor(u * nx), fu = u * nx - s;
    const w = Math.sin(fu * Math.PI), a = wuerfel(s, r), sch = weich(0, 0.12, fv);
    return [mf([150, 134, 128], [255, 240, 232], a * 0.55 + w * 0.3 + rausch(u, v, 70, 70, 2) * 0.15).map(q => q * (0.45 + 0.55 * sch) * (0.62 + 0.38 * weich(0, 0.3, w))), w * 0.7 + (1 - fv) * 0.5];
  }, 0.75),
  mosaik: () => bauen(512, 0.8, 0.5, (u, v) => {
    const k = 16, sx = Math.floor(u * k), sy = Math.floor(v * k), d = Math.min(Math.min(u * k % 1, 1 - u * k % 1), Math.min(v * k % 1, 1 - v * k % 1)) * 0.05, g = weich(0.001, 0.003, d), a = wuerfel(sx, sy);
    return [mf([206, 232, 236], mf([92, 188, 212], [160, 222, 232], a), g), g];
  }, 0.25),
  rinde: () => bauen(512, 0.9, 2.4, (u, v) => { const a = rausch(u, v, 16, 4, 1) * 0.6 + rausch(u, v, 34, 9, 2) * 0.4, k = weich(0.32, 0.55, a); return [mf([58, 40, 26], [142, 106, 74], k * 0.8 + rausch(u, v, 80, 40, 5) * 0.2), k]; }, 0.95),
  maserung: () => bauen(512, 0.9, 0.22, (u, v) => {
    const z = rausch(u, v, 3, 8, 1) * 3 + rausch(u, v, 2, 3, 4) * 4, ring = Math.sin((v * 10 + z) * 6.283) * 0.5 + 0.5, f = rausch(u, v, 10, 170, 3);
    const t = ring * 0.45 + f * 0.55; return [[255, 255, 255].map((q, i) => q * misch([0.7, 0.62, 0.55][i], 1.0, t)), f * 0.6 + ring * 0.2];
  }, 0.5),
  stoff: () => bauen(512, 0.12, 0.035, (u, v) => {
    const k = 24, x = u * k, y = v * k, ob = (Math.floor(x) + Math.floor(y)) % 2, fx = x % 1 - 0.5, fy = y % 1 - 0.5;
    const h = ob ? Math.cos(fx * 2.6) * (0.75 + 0.25 * Math.cos(fy * 6)) : Math.cos(fy * 2.6) * (0.75 + 0.25 * Math.cos(fx * 6));
    const n = wolke(u, v, 8, 2); return [[255, 255, 255].map(q => q * (0.74 + h * 0.18 + n * 0.1)), h];
  }, 0.95),
  fein: () => bauen(256, 0.5, 0.12, (u, v) => { const a = wolke(u, v, 24, 1); return [[246, 246, 246].map(q => q + a * 9), a]; }, 0.7),
  tapete_eg: () => tapete('#E9DFC2', '#7C9A74', '#D98C86', 'blumen'),
  tapete_og: () => tapete('#D6E3E8', '#EAF1F2', '#7FA3BE', 'streifen'),
};

const cache = {};
export function muster(name) { return cache[name] || (cache[name] = (TEX[name] || TEX.putz)()); }
// Muster mit Wiederholung für eine Fläche von w × h Metern (UV 0..1). Mit w = h = null: UV ist schon in Metern.
function kopie(t, w, h, m, mh = m) { const k = t.clone(); k.repeat.set((w ?? 1) / m, (h ?? 1) / mh); k.needsUpdate = true; return k; }
export function bilder(name, w = null, h = null) { const m = muster(name); return { map: kopie(m.map, w, h, m.meter), normalMap: kopie(m.normalMap, w, h, m.meter) }; }
export function belag(name, w = null, h = null, extra = {}) {
  const m = muster(name);
  return new T.MeshStandardMaterial({ ...bilder(name, w, h), roughness: m.rauh ?? 0.85, ...extra });
}
// Tapete: UV in Metern, v = Höhe über dem Boden
export function wandbelag(name) {
  const m = muster(name);
  if (!m.hoch) return belag(name);
  return new T.MeshStandardMaterial({ map: kopie(m.map, null, null, m.meter, m.hoch), normalMap: kopie(m.normalMap, null, null, m.meter, m.hoch), roughness: 0.82 });
}
export function textur(name, w, h) { return bilder(name, w, h).map; }

// Blätter-Büschel mit durchsichtigem Rand (für Bäume und Büsche)
let laubT = null;
export function laub() {
  if (laubT) return laubT;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.translate(128, 128);
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4, r = 18 + (i / 44) * 78, x = Math.cos(a) * r * (1 - i / 160), y = Math.sin(a) * r * (1 - i / 160), l = 24 + wuerfel(i) * 12;
    g.save(); g.translate(x, y); g.rotate(a + (wuerfel(i, 3) - 0.5) * 1.6);
    const h = 58 + wuerfel(i, 1) * 40; g.fillStyle = `rgb(${h * 1.9 | 0},${h * 2.35 | 0},${h * 1.35 | 0})`;
    g.beginPath(); g.moveTo(-l * 0.7, 0); g.quadraticCurveTo(0, -l * 0.52, l, 0); g.quadraticCurveTo(0, l * 0.52, -l * 0.7, 0); g.fill();
    g.strokeStyle = 'rgba(255,255,220,.28)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-l * 0.6, 0); g.lineTo(l * 0.9, 0); g.stroke(); g.restore();
  }
  // Farbe auch unter die durchsichtigen Stellen legen, sonst gibt es dunkle Ränder
  const d = g.getImageData(0, 0, 256, 256); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] < 8) { d.data[i] = 120; d.data[i + 1] = 150; d.data[i + 2] = 84; }
  const t = new T.DataTexture(new Uint8Array(d.data.buffer), 256, 256, T.RGBAFormat); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return laubT = t;
}

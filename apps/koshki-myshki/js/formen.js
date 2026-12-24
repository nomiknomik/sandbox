// Formen-Werkzeuge: glatte Figuren „kneten“ und Muster passend auf Kisten legen.
import * as THREE from '../vendor/three.js';
const T = THREE;

// Muster (Holz, Stoff …) in echter Größe auf eine Form legen: 1 UV-Einheit = 1 Meter.
// Jedes Dreieck bekommt das Muster von der Seite, in die es schaut. laengs = Achse der Holzmaserung (0=x, 1=y, 2=z).
const hypot = (a, b, c) => Math.sqrt(a * a + b * b + c * c);
export function meterUV(geo, laengs = 0, ox = 0, oy = 0, oz = 0) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2), ix = geo.index;
  const o = [ox, oy, oz], v = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const n = ix ? ix.count : p.count;
  for (let i = 0; i < n; i += 3) {
    const e = [0, 1, 2].map(k => ix ? ix.getX(i + k) : i + k);
    e.forEach((j, k) => { v[k][0] = p.getX(j) + o[0]; v[k][1] = p.getY(j) + o[1]; v[k][2] = p.getZ(j) + o[2]; });
    const a = [1, 2, 0].map((_, k) => v[1][k] - v[0][k]), b = [0, 1, 2].map(k => v[2][k] - v[0][k]);
    const nx = Math.abs(a[1] * b[2] - a[2] * b[1]), ny = Math.abs(a[2] * b[0] - a[0] * b[2]), nz = Math.abs(a[0] * b[1] - a[1] * b[0]);
    const weg = nx >= ny && nx >= nz ? 0 : ny >= nz ? 1 : 2;            // diese Achse fällt weg
    let [s, t] = [0, 1, 2].filter(k => k !== weg);
    if (t === laengs) [s, t] = [t, s];
    e.forEach((j, k) => { uv[j * 2] = v[k][s]; uv[j * 2 + 1] = v[k][t]; });
  }
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return geo;
}
export const laengste = (w, h, d) => (w >= h && w >= d ? 0 : h >= d ? 1 : 2);

// ---------- Kneten ----------
// Eine Figur besteht aus weichen Teilen (Kugeln und Kegel-Stäben), die ineinander fließen.
//   { a:[x,y,z], r:[rx,ry,rz] | r }                 Kugel / Ei
//   { a:[…], b:[…], r:r1, r2:r2, flach:[sx,sy,sz] }  Stab von a nach b (oben r1, unten r2)
//   weich = wie stark der Teil mit den anderen verschmilzt · weg:true = Teil wird herausgeschnitten
//   f = Farbe, k = Knochen (für bewegliche Figuren)
function abstand(t, x, y, z) {
  if (t.fn) return t.fn(x, y, z);
  const f = t.flach;
  if (t.b) {
    let px = x - t.a[0], py = y - t.a[1], pz = z - t.a[2], bx = t.b[0] - t.a[0], by = t.b[1] - t.a[1], bz = t.b[2] - t.a[2];
    if (f) { px *= f[0]; py *= f[1]; pz *= f[2]; bx *= f[0]; by *= f[1]; bz *= f[2]; }
    const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
    const d = hypot(px - bx * h, py - by * h, pz - bz * h) - (t.r + ((t.r2 ?? t.r) - t.r) * h);
    return f ? d / (t._mf ??= Math.max(...f)) : d;
  }
  const r = Array.isArray(t.r) ? t.r : null;
  let dx = x - t.a[0], dy = y - t.a[1], dz = z - t.a[2];
  if (t.dreh) { const c = Math.cos(t.dreh), s = Math.sin(t.dreh); [dy, dz] = [dy * c + dz * s, dz * c - dy * s]; }
  if (!r) return hypot(dx, dy, dz) - t.r;
  const k0 = hypot(dx / r[0], dy / r[1], dz / r[2]), k1 = hypot(dx / (r[0] * r[0]), dy / (r[1] * r[1]), dz / (r[2] * r[2]));
  return k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
}
export function feld(teile, x, y, z) {
  let d = 1e3;
  for (const t of teile) {
    const e = abstand(t, x, y, z), k = t.weich ?? 0.02;
    if (t.weg) { const h = Math.max(k - Math.abs(-e - d), 0) / k; d = Math.max(-e, d) + h * h * k * 0.25; }
    else { const h = Math.max(k - Math.abs(e - d), 0) / k; d = Math.min(e, d) - h * h * k * 0.25; }
  }
  return d;
}
// Aus dem Teile-Feld eine glatte Oberfläche machen (Verfahren: „Surface Nets“)
export function knete(teile, zelle) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const t of teile) if (!t.weg && !t.fn) for (const [c, r] of t.b ? [[t.a, t.r], [t.b, t.r2 ?? t.r]] : [[t.a, Array.isArray(t.r) ? Math.max(...t.r) : t.r]])
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c[i] - r - zelle * 2.5); hi[i] = Math.max(hi[i], c[i] + r + zelle * 2.5); }
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / zelle) + 1), [nx, ny, nz] = n;
  const F = new Float32Array(nx * ny * nz), id = (x, y, z) => x + nx * (y + ny * z);
  // Erst grob schauen (Blöcke von 5): nur wo die Oberfläche in der Nähe ist, wird fein gerechnet
  const B = 5, nah = zelle * B * 1.25, dick = zelle * B * 0.9, wer = new Array(Math.ceil(nx / B) * Math.ceil(ny / B) * Math.ceil(nz / B)), bx = Math.ceil(nx / B), by = Math.ceil(ny / B);
  const block = (x, y, z) => (x / B | 0) + bx * ((y / B | 0) + by * (z / B | 0));
  for (let z = 0; z < nz; z += B) for (let y = 0; y < ny; y += B) for (let x = 0; x < nx; x += B) {
    const m = feld(teile, lo[0] + (x + 2) * zelle, lo[1] + (y + 2) * zelle, lo[2] + (z + 2) * zelle), fein = Math.abs(m) < nah;
    // nur die Teile merken, die hier in der Nähe sind – das spart viel Rechnerei
    const nahe = fein ? teile.filter(t => abstand(t, lo[0] + (x + 2) * zelle, lo[1] + (y + 2) * zelle, lo[2] + (z + 2) * zelle) < (t.weg ? 0 : Math.max(m, 0)) + 2 * dick + 1.5 * zelle + (t.weich ?? 0.02)) : teile;
    wer[block(x, y, z)] = nahe;
    const ze = Math.min(nz, z + B), ye = Math.min(ny, y + B), xe = Math.min(nx, x + B);
    for (let c = z; c < ze; c++) for (let b = y; b < ye; b++) for (let a = x; a < xe; a++) F[id(a, b, c)] = fein ? feld(nahe, lo[0] + a * zelle, lo[1] + b * zelle, lo[2] + c * zelle) : m;
  }
  const ecke = new Int32Array(F.length).fill(-1), pos = [], ix = [], beiE = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const w = new Float32Array(8);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let m = 0;
    for (let i = 0; i < 8; i++) { w[i] = F[id(x + (i & 1), y + (i >> 1 & 1), z + (i >> 2))]; if (w[i] < 0) m |= 1 << i; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, c = 0;
    for (const [a, b] of E) if ((w[a] < 0) !== (w[b] < 0)) {
      const t = w[a] / (w[a] - w[b]); c++;
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
    }
    ecke[id(x, y, z)] = pos.length / 3; beiE.push(wer[block(x, y, z)]);
    pos.push(lo[0] + (x + sx / c) * zelle, lo[1] + (y + sy / c) * zelle, lo[2] + (z + sz / c) * zelle);
  }
  const viereck = (a, b, c, d, um) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; um ? ix.push(a, c, b, a, d, c) : ix.push(a, b, c, a, c, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const s = F[id(x, y, z)] < 0;
    if (s !== F[id(x + 1, y, z)] < 0) viereck(ecke[id(x, y - 1, z - 1)], ecke[id(x, y, z - 1)], ecke[id(x, y, z)], ecke[id(x, y - 1, z)], !s);
    if (s !== F[id(x, y + 1, z)] < 0) viereck(ecke[id(x - 1, y, z - 1)], ecke[id(x - 1, y, z)], ecke[id(x, y, z)], ecke[id(x, y, z - 1)], !s);
    if (s !== F[id(x, y, z + 1)] < 0) viereck(ecke[id(x - 1, y - 1, z)], ecke[id(x, y - 1, z)], ecke[id(x, y, z)], ecke[id(x - 1, y, z)], !s);
  }
  // Ecken genau auf die Oberfläche schieben, Richtung (Normale) = Steigung des Feldes
  const nor = new Float32Array(pos.length), h = zelle * 0.5;
  for (let i = 0; i < pos.length; i += 3) for (let runde = 0; runde < 2; runde++) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2], teile = beiE[i / 3];
    let gx = feld(teile, x + h, y, z) - feld(teile, x - h, y, z), gy = feld(teile, x, y + h, z) - feld(teile, x, y - h, z), gz = feld(teile, x, y, z + h) - feld(teile, x, y, z - h);
    const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    if (runde === 0) { const d = Math.max(-zelle, Math.min(zelle, feld(teile, x, y, z))) * 0.8; pos[i] -= gx * d; pos[i + 1] -= gy * d; pos[i + 2] -= gz * d; }
    nor[i] = gx; nor[i + 1] = gy; nor[i + 2] = gz;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  g.setIndex(ix);
  return g;
}
// Farbe jeder Ecke: vom nächsten Teil (an der Grenze ein kleiner weicher Übergang)
// maler(x, y, z, farbe) darf die Farbe danach noch ändern (Schürze, Karos, Knöpfe …)
export function knetfigur(teile, zelle, rand = 0.004, maler = null) {
  const g = knete(teile, zelle), p = g.attributes.position, c = new Float32Array(p.count * 3), farben = teile.map(t => new T.Color(t.f || '#ffffff')), F = new T.Color();
  for (let i = 0; i < p.count; i++) {
    let su = 0, r = 0, gg = 0, b = 0, best = 1e9; const d = teile.map(t => { if (t.weg) return 1e9; const e = Math.abs(t.weg ? abstand(t, p.getX(i), p.getY(i), p.getZ(i)) : abstand(t, p.getX(i), p.getY(i), p.getZ(i))) - (t.vor || 0); best = Math.min(best, e); return e; });
    d.forEach((e, k) => { const w = Math.exp(-(e - best) / rand); if (w < 0.01) return; su += w; r += farben[k].r * w; gg += farben[k].g * w; b += farben[k].b * w; });
    F.setRGB(r / su, gg / su, b / su); if (maler) maler(p.getX(i), p.getY(i), p.getZ(i), F);
    c[i * 3] = F.r; c[i * 3 + 1] = F.g; c[i * 3 + 2] = F.b;
  }
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  return g;
}
export { abstand };

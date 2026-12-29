// Die Reiserakete (gerade so groß, dass eine Katze hineinpasst – und ein Kind) und ihr Landeplatz: roter Knopf drücken → Bodenluke geht auf → Rakete fährt aus dem Boden.
import * as THREE from '../vendor/three.js';
import { mat } from './modelle.js';
import { belag } from './texturen.js';
import { verkleben } from './baukasten.js';

const T = THREE;
// Hier steht der Landeplatz zu Hause (Mitte der Luke): auf der Wiese westlich vom Gartenzaun
export const PLATZ = { x: -16, z: 14 };
export const GROESSE = 0.5;                                            // gezeichnet ist sie 9 m hoch, im Spiel halb so groß
export const LUKE = 1.0, FELD = 3.1, TIEF = 5.4, PLATTE = 0.06;       // halbe Luke, halbes Feld, Tiefe vom Schacht, Dicke der Platte
export const RAMPE = { fuss: 1.65, tuer: 0.5, hoch: 0.86 };            // Rampe: Fuß und Tür (Abstand von der Mitte), Höhe der Tür
export const ROT_KNOPF = { x: PLATZ.x + 4.6, z: PLATZ.z - 3.4, h: 0.5 };
const quadrat = (x, z, r) => ({ x0: x - r, x1: x + r, z0: z - r, z1: z + r });
export const landeLoch = quadrat(PLATZ.x, PLATZ.z, LUKE);
export const landeFeld = quadrat(PLATZ.x, PLATZ.z, FELD);

function bildMat(w, h, malen, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; malen(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return new T.MeshStandardMaterial({ map: t, roughness: 0.7, ...o });
}
const streifen = (g, w, h, b = 40) => { g.fillStyle = '#F6C21C'; g.fillRect(0, 0, w, h); g.fillStyle = '#22242A'; for (let i = -h; i < w + h; i += b * 2) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + b, h); g.lineTo(i + b + h, 0); g.lineTo(i + h, 0); g.fill(); } };

// ---------- Die Rakete ----------
// Steht auf y = 0, gezeichnet gut 9 m hoch (dann mit GROESSE verkleinert). Tür und Fenster zeigen nach +x.
export function baueRakete() {
  const wurzel = new T.Group(), fest = new T.Group(); wurzel.add(fest);
  const FUSS = RAMPE.fuss / GROESSE;
  const lack = (f, o = {}) => mat(f, { r: 0.28, m: 0.12, ...o });
  const weiss = lack('#F7F5F0'), rot = lack('#E23A2E'), blau = lack('#2F6FD0'), grau = mat('#8B939C', { r: 0.35, m: 0.75 }), dunkel = mat('#2A2D34', { r: 0.5, m: 0.5 });
  const dreh = (pts, m, seg = 48) => { const k = new T.Mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), seg), m); k.castShadow = k.receiveShadow = true; fest.add(k); return k; };
  const add = (geo, m, x, y, z, e = fest) => { const k = new T.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; e.add(k); return k; };
  dreh([[0.55, 1.05], [0.82, 1.15], [0.96, 1.5], [1.07, 2.3], [1.13, 3.4]], weiss);
  dreh([[1.13, 3.4], [1.145, 3.75]], rot); dreh([[1.145, 3.75], [1.15, 4.3], [1.12, 5.4], [1.03, 6.35]], weiss);
  dreh([[1.03, 6.35], [0.99, 6.6]], blau);
  dreh([[0.99, 6.6], [0.83, 7.3], [0.6, 7.95], [0.32, 8.5], [0.1, 8.83], [0, 8.9]], rot);
  add(new T.CylinderGeometry(0.02, 0.05, 0.7, 10), grau, 0, 9.15, 0); add(new T.SphereGeometry(0.09, 16, 12), mat('#FFD23F', { e: 0xFFC21F, ei: 1.6 }), 0, 9.52, 0);
  for (const y of [1.5, 3.4, 3.75, 6.35, 6.6]) { const r = y === 1.5 ? 0.965 : y < 3.8 ? 1.142 : y < 6.4 ? 1.035 : 0.995; const k = add(new T.TorusGeometry(r, 0.022, 8, 48), grau, 0, y, 0); k.rotation.x = Math.PI / 2; }
  // Triebwerk
  dreh([[0.36, 1.1], [0.42, 0.9], [0.56, 0.62], [0.66, 0.42], [0.62, 0.42], [0.5, 0.64], [0.3, 1.0]], dunkel).material.side = T.DoubleSide;
  // Vier Flossen, auf denen die Rakete steht
  const s = new T.Shape(); s.moveTo(0.86, 2.7); s.bezierCurveTo(1.3, 2.45, 1.75, 1.7, 1.72, 0.12); s.lineTo(1.5, 0.12); s.bezierCurveTo(1.45, 0.75, 1.2, 1.1, 0.82, 1.3); s.lineTo(0.86, 2.7);
  const flosse = new T.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -0.05);
  for (let i = 0; i < 4; i++) { const w = Math.PI / 4 + i * Math.PI / 2, f = add(flosse, rot, 0, 0, 0); f.rotation.y = w; const p = add(new T.CylinderGeometry(0.2, 0.24, 0.12, 20), grau, Math.cos(w) * 1.6, 0.06, -Math.sin(w) * 1.6); p.receiveShadow = true; }
  // Tür unten (nach +x)
  const tuer = new T.Group(); tuer.position.set(1.0, 1.72, 0); wurzel.add(tuer);
  const oeffnung = add(new T.CapsuleGeometry(0.36, 0.42, 8, 24), mat('#FFDFA0', { e: 0xFFC76A, ei: 0.7 }), 0.0, 0.42, 0, tuer); oeffnung.scale.x = 0.36;
  const rahmen = add(new T.TorusGeometry(0.4, 0.05, 10, 40), grau, 0.09, 0.42, 0, tuer); rahmen.rotation.y = Math.PI / 2; rahmen.scale.y = 1.42;
  const deckel = new T.Group(); deckel.position.set(0.12, 0.42, 0.4); tuer.add(deckel);
  const blatt = add(new T.CapsuleGeometry(0.35, 0.4, 8, 24), blau, 0, 0, -0.4, deckel); blatt.scale.x = 0.2;
  // Rampe: klappt aus
  const rampe = new T.Group(); rampe.position.set(1.05, 1.72, 0); wurzel.add(rampe);
  const lang = Math.hypot(FUSS - 1.05, 1.7), brett = add(new T.BoxGeometry(lang, 0.06, 0.8), grau, lang / 2, 0, 0, rampe);
  for (let i = 1; i < 11; i++) add(new T.BoxGeometry(0.05, 0.035, 0.72), dunkel, i * lang / 11, 0.045, 0, rampe);
  for (const z of [-0.41, 0.41]) add(new T.BoxGeometry(lang, 0.1, 0.04), rot, lang / 2, 0.03, z, rampe);
  // Zwei große Bullaugen: oben schaut die Katze raus, unten das Kind
  const glas = glasMat(0.1);
  const fenster = [[5.35, 0.5, 1.12], [4.1, 0.36, 1.15]].map(([y, r, x]) => {
    const g = new T.Group(); g.position.set(x - 0.06, y, 0); g.rotation.y = Math.PI / 2; wurzel.add(g);
    const innen = add(new T.CircleGeometry(r, 36), mat('#27406B', { e: 0x3B6FC0, ei: 0.35 }), 0, 0, 0.07, g); innen.castShadow = false;
    add(new T.TorusGeometry(r, 0.07, 12, 44), grau, 0, 0, 0.06, g);
    for (let i = 0; i < 8; i++) { const w = i / 8 * 6.283; add(new T.SphereGeometry(0.022, 8, 6), dunkel, Math.cos(w) * r, Math.sin(w) * r, 0.13, g); }
    const k = add(new T.SphereGeometry(r * 0.98, 28, 12, 0, 6.2832, 0, Math.PI / 2).rotateX(Math.PI / 2), glas, 0, 0, 0.06, g); k.scale.z = 0.75; k.castShadow = false; k.renderOrder = 4;
    const kopf = new T.Group(); kopf.position.z = 0.16; kopf.visible = false; g.add(kopf); return kopf;
  });
  katzenKopf(fenster[0], add); kinderKopf(fenster[1], add);
  // Flamme
  const flamme = new T.Group(); flamme.position.y = 0.45; flamme.visible = false; wurzel.add(flamme);
  const feuer = [[0.52, 3.4, '#FF6A1A', 0.55], [0.36, 2.5, '#FFB52E', 0.8], [0.2, 1.6, '#FFF6D0', 1]].map(([r, l, f, op]) => {
    const m = new T.MeshBasicMaterial({ color: new T.Color(f).multiplyScalar(2.2), transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false });
    const k = new T.Mesh(new T.ConeGeometry(r, l, 24, 1, true).rotateX(Math.PI).translate(0, -l / 2, 0), m); k.renderOrder = 5; flamme.add(k); return k;
  });
  verkleben(fest); wurzel.scale.setScalar(GROESSE);

  let auf = 0;
  const r = {
    wurzel, fenster, soll: 0, feuerAn: 0,
    // Tür + Rampe: soll = 1 offen, 0 zu.  Flamme flackert.
    schritt(dt, zeit) {
      auf += Math.max(-dt / 1.1, Math.min(dt / 1.1, r.soll - auf)); r.auf = auf;
      const s = auf * auf * (3 - 2 * auf);
      deckel.rotation.y = -s * 2.3;
      rampe.scale.x = Math.max(0.001, s); rampe.visible = auf > 0.02;
      rampe.rotation.z = -Math.asin(1.7 / lang) * s;
      flamme.visible = r.feuerAn > 0.02;
      if (flamme.visible) feuer.forEach((f, i) => { const w = r.feuerAn * (0.85 + 0.15 * Math.sin(zeit * (47 + i * 13)) + 0.08 * Math.sin(zeit * 91 + i)); f.scale.set(0.8 + w * 0.25, w, 0.8 + w * 0.25); });
      fenster.forEach((k, i) => { k.rotation.z = Math.sin(zeit * 1.3 + i) * 0.07; k.rotation.y = Math.sin(zeit * 0.7 + i * 2) * 0.25; });
    },
  };
  return r;
}
// Glas, das am Rand spiegelt und in der Mitte durchsichtig ist (Bullauge, Helm)
export function glasMat(mitte = 0.05) {
  const m = new T.MeshStandardMaterial({ color: '#DDF1FF', transparent: true, opacity: 0.3, roughness: 0.04, metalness: 0, depthWrite: false, envMapIntensity: 1.6 });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ float fr = pow(1. - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 2.2); diffuseColor.a = mix(${mitte.toFixed(3)}, .72, fr); }\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'glas' + mitte;
  return m;
}
export const katzenFarben = { fell: new T.MeshStandardMaterial({ color: '#E8913A', roughness: 0.8 }), hell: new T.MeshStandardMaterial({ color: '#FBE3C4', roughness: 0.8 }) };
function katzenKopf(g, add) {
  const { fell, hell } = katzenFarben, schwarz = mat('#141414', { r: 0.15 }), rosa = mat('#E8808E', { r: 0.4 });
  add(new T.SphereGeometry(0.2, 24, 18), fell, 0, -0.03, 0, g).scale.set(1.1, 0.95, 0.8);
  add(new T.SphereGeometry(0.09, 18, 14), hell, 0, -0.1, 0.13, g).scale.set(1.25, 0.8, 0.8);
  add(new T.SphereGeometry(0.022, 12, 8), rosa, 0, -0.065, 0.2, g);
  for (const s of [-1, 1]) {
    const o = add(new T.ConeGeometry(0.075, 0.15, 4), fell, s * 0.13, 0.17, 0, g); o.rotation.z = -s * 0.3;
    add(new T.SphereGeometry(0.042, 16, 12), schwarz, s * 0.08, 0.01, 0.145, g); add(new T.SphereGeometry(0.014, 8, 6), mat('#fff', { e: 0xffffff, ei: 0.4 }), s * 0.08 - 0.012, 0.03, 0.182, g);
  }
}
function kinderKopf(g, add) {
  const haut = mat('#F3C69A', { r: 0.6 }), haar = mat('#7A4A24', { r: 0.9 }), schwarz = mat('#141414', { r: 0.15 });
  g.scale.setScalar(0.85);
  add(new T.SphereGeometry(0.19, 24, 18), haut, 0, -0.03, 0, g);
  add(new T.SphereGeometry(0.205, 24, 14, 0, 6.2832, 0, 1.35), haar, 0, 0.0, -0.025, g);
  for (const [x, y] of [[-0.09, 0.15], [0, 0.17], [0.09, 0.15]]) add(new T.SphereGeometry(0.06, 12, 10), haar, x, y, 0.08, g);
  for (const s of [-1, 1]) add(new T.SphereGeometry(0.026, 12, 10), schwarz, s * 0.07, 0.0, 0.165, g);
  const m = add(new T.TorusGeometry(0.055, 0.011, 8, 18, Math.PI * 0.8), mat('#B9544A'), 0, -0.07, 0.165, g); m.rotation.z = Math.PI + 0.314;
}

// ---------- Landefeld (zu Hause mit Schacht, auf den Planeten ohne) ----------
export function baueLandefeld(scene, bau, x, z, { schacht = false } = {}) {
  const g = new T.Group(); scene.add(g);
  const beton = belag('beton'), F = FELD, L = schacht ? LUKE : 0;
  const s = new T.Shape(), e = 0.7; s.moveTo(-F + e, -F); s.lineTo(F - e, -F); s.quadraticCurveTo(F, -F, F, -F + e); s.lineTo(F, F - e); s.quadraticCurveTo(F, F, F - e, F); s.lineTo(-F + e, F); s.quadraticCurveTo(-F, F, -F, F - e); s.lineTo(-F, -F + e); s.quadraticCurveTo(-F, -F, -F + e, -F);
  if (schacht) { const h = new T.Path(); h.moveTo(-L, -L); h.lineTo(-L, L); h.lineTo(L, L); h.lineTo(L, -L); h.lineTo(-L, -L); s.holes.push(h); }
  const platte = new T.Mesh(new T.ExtrudeGeometry(s, { depth: PLATTE + 0.02, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.02, 0), beton); platte.position.set(x, 0, z); platte.receiveShadow = true; scene.add(platte);
  // Aufgemalt: Ring, Pfeile zur Tür-Seite
  const farbe = bildMat(1024, 1024, (c, w) => {
    c.clearRect(0, 0, w, w); c.translate(w / 2, w / 2); const e = w / (2 * F), m = e * F / 4.6;
    c.strokeStyle = '#F6C21C'; c.lineWidth = 0.16 * m; c.beginPath(); c.arc(0, 0, 3.55 * m, 0, 7); c.stroke();
    c.strokeStyle = '#ffffffdd'; c.lineWidth = 0.07 * m; c.beginPath(); c.arc(0, 0, 3.8 * m, 0, 7); c.stroke();
    for (let i = 0; i < 24; i++) { c.save(); c.rotate(i / 24 * 6.283); c.fillStyle = i % 2 ? '#E23A2E' : '#fff'; c.fillRect(-0.09 * m, -4.35 * m, 0.18 * m, 0.4 * m); c.restore(); }
    c.fillStyle = '#ffffffdd'; for (const d of [2.35, 2.75, 3.15]) { c.beginPath(); c.moveTo((d - 0.0) * m, 0); c.lineTo((d + 0.3) * m, -0.34 * m); c.lineTo((d + 0.3) * m, 0.34 * m); c.fill(); }
    if (schacht) c.clearRect(-L * e, -L * e, 2 * L * e, 2 * L * e);
  }, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const bild = new T.Mesh(new T.PlaneGeometry(2 * F, 2 * F).rotateX(-Math.PI / 2), farbe); bild.position.set(x, PLATTE + 0.006, z); bild.receiveShadow = true; scene.add(bild);
  bau.kollider(x, PLATTE / 2 - 0.1, z, 2 * F, PLATTE + 0.2, 2 * F);
  // Lampen am Rand
  const lampM = [];
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const px = x + a * (F - 0.45), pz = z + b * (F - 0.45);
    const p = new T.Mesh(new T.CylinderGeometry(0.07, 0.1, 0.35, 12), mat('#4A4F58', { r: 0.4, m: 0.6 })); p.position.set(px, 0.2, pz); p.castShadow = true; g.add(p);
    const m = new T.MeshStandardMaterial({ color: '#FF7A2A', emissive: '#FF5A10', emissiveIntensity: 0.6, roughness: 0.3 }); lampM.push(m);
    const l = new T.Mesh(new T.SphereGeometry(0.09, 16, 12), m); l.position.set(px, 0.42, pz); scene.add(l);
    bau.kollider(px, 0.25, pz, 0.18, 0.5, 0.18);
  }
  verkleben(g);
  return { blinken(zeit, an) { lampM.forEach((m, i) => { m.emissiveIntensity = an ? (Math.sin(zeit * 9 + i * 1.57) > 0 ? 5 : 0.2) : 0.6 + 0.4 * Math.sin(zeit * 2 + i); }); } };
}

// ---------- Schacht mit Luke, Aufzug und rotem Knopf ----------
export function baueSchacht(scene, bau) {
  const { x, z } = PLATZ, g = new T.Group(); scene.add(g);
  const wand = belag('beton', null, null, { color: '#7C828C' }), L = LUKE, k = (x0, x1, y0, y1, z0, z1, m) => bau.block(x + x0, x + x1, y0, y1, z + z0, z + z1, m, { fest: false, ziel: g });
  k(-L - 0.2, -L, -TIEF, -0.02, -L - 0.2, L + 0.2, wand); k(L, L + 0.2, -TIEF, -0.02, -L - 0.2, L + 0.2, wand);
  k(-L, L, -TIEF, -0.02, -L - 0.2, -L, wand); k(-L, L, -TIEF, -0.02, L, L + 0.2, wand); k(-L, L, -TIEF - 0.2, -TIEF, -L, L, wand);
  const licht = mat('#8FE3FF', { e: 0x4FC8FF, ei: 2.2 });
  for (let y = -1; y > -TIEF; y -= 1.1) for (const s of [-1, 1]) { k(s < 0 ? -L : L - 0.03, s < 0 ? -L + 0.03 : L, y - 0.04, y, -0.65, 0.65, licht); k(-0.65, 0.65, y - 0.04, y, s < 0 ? -L : L - 0.03, s < 0 ? -L + 0.03 : L, licht); }
  // Zwei Schiebetüren mit Warnstreifen (verschwinden unter dem Beton)
  const warn = bildMat(512, 1024, (c, w, h) => { c.fillStyle = '#9AA1AB'; c.fillRect(0, 0, w, h); c.save(); c.beginPath(); c.rect(0, 0, w, 70); c.rect(0, h - 70, w, 70); c.rect(w - 90, 0, 90, h); c.clip(); streifen(c, w, h, 44); c.restore(); c.fillStyle = '#0003'; for (let y = 160; y < h - 100; y += 110) c.fillRect(50, y, w - 190, 10); }, { metalness: 0.35, roughness: 0.45 });
  const tueren = [-1, 1].map(s => {
    const m = new T.Mesh(new T.BoxGeometry(L, 0.07, 2 * L), [0, 1, 2, 3, 4, 5].map(i => i === 2 ? warn : mat('#59606A', { r: 0.5, m: 0.4 }))); if (s > 0) m.rotation.y = Math.PI;
    m.receiveShadow = m.castShadow = true; scene.add(m); return { m, s };
  });
  // Aufzug-Platte unter der Rakete
  const lift = new T.Mesh(new T.BoxGeometry(2 * L - 0.04, 0.12, 2 * L - 0.04), belag('beton', null, null, { color: '#B9BEC6', metalness: 0.2 })); lift.receiveShadow = true; scene.add(lift);
  // Sperre: Laserzaun, solange sich etwas bewegt (damit niemand reinfällt)
  const zaun = new T.Group(); zaun.position.set(x, 0, z); scene.add(zaun);
  const laser = new T.MeshBasicMaterial({ color: new T.Color('#FF3B30').multiplyScalar(2), transparent: true, opacity: 0.75, depthWrite: false }), Z = L + 0.25;
  for (const y of [0.25, 0.55, 0.85]) for (const [dx, dz, w] of [[0, -Z, 0], [0, Z, 0], [-Z, 0, 1], [Z, 0, 1]]) { const b = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 2 * Z, 6), laser); b.position.set(dx, y, dz); w ? b.rotation.x = Math.PI / 2 : b.rotation.z = Math.PI / 2; zaun.add(b); }
  const sperren = [[0, -Z, 2 * Z, 0.1], [0, Z, 2 * Z, 0.1], [-Z, 0, 0.1, 2 * Z], [Z, 0, 0.1, 2 * Z]].map(([dx, dz, w, d]) => { const c = bau.kollider(x + dx, 1.6, z + dz, w, 3.2, d); c.setEnabled(false); return c; });
  // Der große rote Knopf auf einem Sockel
  const K = ROT_KNOPF, sockel = new T.Mesh(new T.CylinderGeometry(0.44, 0.52, K.h, 32), warnRund()); sockel.position.set(K.x, K.h / 2, K.z); sockel.castShadow = sockel.receiveShadow = true; scene.add(sockel);
  const ring = new T.Mesh(new T.TorusGeometry(0.4, 0.045, 12, 40), mat('#C9CED6', { r: 0.25, m: 0.9 })); ring.rotation.x = Math.PI / 2; ring.position.set(K.x, K.h, K.z); scene.add(ring);
  const knopfM = new T.MeshPhysicalMaterial({ color: '#E3170A', emissive: '#FF1200', emissiveIntensity: 0.35, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const knopf = new T.Mesh(new T.LatheGeometry([[0.36, 0], [0.36, 0.1], [0.33, 0.16], [0.24, 0.205], [0.12, 0.225], [0, 0.23]].map(p => new T.Vector2(...p)), 40), knopfM); knopf.position.set(K.x, K.h, K.z); knopf.castShadow = true; scene.add(knopf);
  bau.kollider(K.x, K.h / 2, K.z, 0.74, K.h, 0.74); bau.kollider(K.x, K.h + 0.05, K.z, 0.56, 0.12, 0.56);
  // Schild daneben
  const schild = new T.Mesh(new T.PlaneGeometry(1.1, 0.55), bildMat(512, 256, (c, w, h) => { streifen(c, w, h, 26); c.fillStyle = '#1D2B4A'; c.fillRect(20, 20, w - 40, h - 40); c.fillStyle = '#fff'; c.font = 'bold 62px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('RAKETE', w / 2, 112); c.font = '50px system-ui, sans-serif'; c.fillText('🔴 drücken!', w / 2, 188); }, { side: T.DoubleSide }));
  schild.position.set(K.x + 0.1, 1.25, K.z - 0.75); schild.rotation.y = 0.5; schild.castShadow = true; scene.add(schild);
  const pfahl = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1.25, 10), mat('#8B939C', { r: 0.4, m: 0.7 })); pfahl.position.set(K.x + 0.1, 0.62, K.z - 0.78); pfahl.castShadow = true; scene.add(pfahl);
  verkleben(g);

  const st = {
    t: 0, soll: 0, druck: 0,                          // t: 0 = Rakete unten und Luke zu, 1 = Rakete steht oben
    get bewegt() { return st.t !== st.soll; },
    // Gibt die Höhe zurück, auf der die Rakete steht
    schritt(dt, zeit, mitRakete) {
      if (st.bewegt) { st.t += Math.sign(st.soll - st.t) * dt / 9; if (Math.abs(st.soll - st.t) < dt / 9) st.t = st.soll; }
      const weich = a => { a = Math.max(0, Math.min(1, a)); return a * a * (3 - 2 * a); };
      const auf = weich(st.t / 0.22), hoch = weich((st.t - 0.2) / 0.8), y = -TIEF + 0.1 + (TIEF - 0.1) * hoch;
      for (const { m, s } of tueren) { m.position.set(x + s * (L / 2 + auf * (L + 0.02)), 0.018, z); m.visible = auf < 1; }
      lift.position.set(x, y - 0.06 + PLATTE * hoch, z);
      lift.visible = g.visible = st.t > 0;
      zaun.visible = st.bewegt; for (const c of sperren) if (c.isEnabled() !== st.bewegt) c.setEnabled(st.bewegt);
      laser.opacity = 0.55 + 0.3 * Math.sin(zeit * 20);
      st.druck = Math.max(0, st.druck - dt * 1.6); knopf.scale.y = 1 - 0.55 * Math.min(1, st.druck * 1.5);
      knopfM.emissiveIntensity = st.bewegt ? (Math.sin(zeit * 9) > 0 ? 2.2 : 0.2) : 0.35 + 0.25 * Math.sin(zeit * 2.5);
      return y + PLATTE * hoch;
    },
  };
  return st;
}
function warnRund() { return bildMat(1024, 128, (c, w, h) => streifen(c, w, h, 32)); }

// ---------- Rauch beim Start ----------
export class Rauch {
  constructor(scene) {
    this.p = Array.from({ length: 46 }, () => { const m = new T.Mesh(rauchGeo, new T.MeshStandardMaterial({ color: '#F1EDE6', roughness: 1, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); return { m, t: 9, v: new T.Vector3() }; }); this.i = 0;
  }
  puff(x, y, z, kraft) {
    const q = this.p[this.i++ % this.p.length], w = Math.random() * 6.283, s = kraft * (0.6 + Math.random() * 0.8);
    q.t = 0; q.m.visible = true; q.m.position.set(x + Math.cos(w) * 0.35, y, z + Math.sin(w) * 0.35); q.v.set(Math.cos(w) * s, 0.3 + Math.random() * 0.7, Math.sin(w) * s); q.g = 0.3 + Math.random() * 0.35;
  }
  schritt(dt) {
    for (const q of this.p) { if (!q.m.visible) continue; q.t += dt; if (q.t > 2.6) { q.m.visible = false; continue; } q.m.position.addScaledVector(q.v, dt); q.v.multiplyScalar(Math.exp(-1.2 * dt)); q.m.scale.setScalar(q.g * (0.5 + q.t * 1.1)); q.m.material.opacity = 0.62 * Math.min(1, q.t * 5) * (1 - q.t / 2.6); }
  }
}
const rauchGeo = new T.SphereGeometry(1, 14, 10);

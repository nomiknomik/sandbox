// Der Atemanzug: auf fremden Planeten gibt es keine Luft. Glaskugel auf dem Kopf, Schlauch, Luftflasche auf dem Rücken.
import * as THREE from '../vendor/three.js';
import { mat } from './modelle.js';
import { glasMat } from './rakete.js';
const T = THREE;

const teil = (g, geo, m, x, y, z) => { const k = new T.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; g.add(k); return k; };
const silber = () => mat('#DDE2E8', { r: 0.3, m: 0.7 }), rot = () => mat('#E8503A', { r: 0.4 }), schlauchM = () => mat('#F0A030', { r: 0.5 });
function schlauch(g, punkte, r) {
  const k = new T.CatmullRomCurve3(punkte.map(p => new T.Vector3(...p)));
  teil(g, new T.TubeGeometry(k, 40, r, 12), schlauchM(), 0, 0, 0);
  const n = 14, a = new T.Vector3(0, 0, 1);                     // Rippen wie bei einem Staubsaugerschlauch
  for (let i = 1; i < n; i++) { const m = teil(g, new T.TorusGeometry(r * 1.05, r * 0.24, 6, 14), schlauchM(), ...k.getPointAt(i / n).toArray()); m.quaternion.setFromUnitVectors(a, k.getTangentAt(i / n)); }
}
function flasche(g, x, y, z, r, l, liegend) {
  const f = new T.Group(); f.position.set(x, y, z); if (liegend) f.rotation.x = Math.PI / 2; g.add(f);
  teil(f, new T.CapsuleGeometry(r, l, 8, 20), silber(), 0, 0, 0); teil(f, new T.CylinderGeometry(r * 1.04, r * 1.04, l * 0.3, 20), rot(), 0, 0, 0);
  teil(f, new T.CylinderGeometry(r * 0.35, r * 0.35, r * 0.8, 10), mat('#4A4F58', { m: 0.6, r: 0.4 }), 0, l / 2 + r * 1.2, 0);
}

export function katzenAnzug(modell) {
  const kopf = new T.Group(), koerper = new T.Group(); modell.kopf.add(kopf); modell.koerper.add(koerper);
  const kugel = teil(kopf, new T.SphereGeometry(0.142, 36, 26), glasMat(0.04), 0, 0.022, 0.012); kugel.castShadow = false; kugel.renderOrder = 4;
  const kragen = teil(kopf, new T.TorusGeometry(0.078, 0.014, 12, 36), silber(), 0, -0.088, -0.035); kragen.rotation.x = Math.PI / 2 - 0.55;
  teil(kopf, new T.CylinderGeometry(0.017, 0.02, 0.022, 14), rot(), 0, 0.045, -0.128).rotation.x = Math.PI / 2 - 0.2;
  for (const s of [-1, 1]) flasche(koerper, s * 0.031, 0.376, -0.035, 0.027, 0.075, true);
  schlauch(koerper, [[0, 0.405, 0.055], [0.015, 0.45, 0.03], [0.055, 0.45, -0.03], [0.06, 0.415, -0.085], [0.034, 0.384, -0.09]], 0.0095);
  for (const z of [0.02, -0.075]) { const r = teil(koerper, new T.TorusGeometry(0.098, 0.0085, 8, 36), rot(), 0, 0.24, z); r.scale.set(0.93, 1.04, 1.5); }
  const g = { an: false, setze(an) { g.an = an; kopf.visible = koerper.visible = an; } }; g.setze(false); return g;
}
export function kinderAnzug(m) {
  const kopf = new T.Group(), k = new T.Group(); m.kopf.add(kopf); m.koerper.add(k);
  const kugel = teil(kopf, new T.SphereGeometry(0.21, 36, 26), glasMat(0.04), 0, 0.03, 0.01); kugel.castShadow = false; kugel.renderOrder = 4;
  teil(kopf, new T.TorusGeometry(0.115, 0.02, 12, 36), silber(), 0, -0.15, 0).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) flasche(k, s * 0.055, 0.72, -0.165, 0.05, 0.16, false);
  schlauch(k, [[0.0, 1.08, -0.2], [0.05, 1.12, -0.27], [0.13, 1.0, -0.28], [0.1, 0.9, -0.22], [0.055, 0.87, -0.17]], 0.016);
  const g = { setze(an) { kopf.visible = k.visible = an; } }; g.setze(false); return g;
}

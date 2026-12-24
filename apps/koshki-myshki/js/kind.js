// Das Kind – der beste Freund der Katze.
// Miaut die Katze in seiner Nähe → es gibt ein Leckerli (+❤️).
// Wird die Katze gejagt und läuft zum Kind → es lenkt Oma/Opa ab („Guck mal, ein Eichhörnchen!“).
import * as THREE from '../vendor/three.js';
import { mat } from './modelle.js';
import { kopf as baueKopf, arm as baueArm, bein, rumpf } from './figur.js';

const T = THREE;
const TEMPO = 1.3;

export class Kind {
  constructor(scene, netz, haus, def) {
    this.netz = netz; this.def = def;
    this.e = haus.etagen.findIndex(x => x.id === def.etage);
    this.y = haus.etagen[this.e].y;
    this.pos = new T.Vector3(def.x, this.y, def.z);
    this.yaw = 0; this.weg = null; this.warte = 2; this.runde = 0; this.tempo = 0; this.phase = 0;
    this.leckerliWarte = 0; this.rettenWarte = 0; this.winken = 0;
    this.m = baueKind(); scene.add(this.m.wurzel);
  }
  wegZu(x, z) { const p = this.netz.pfad(this.e, this.pos.x, this.pos.z, this.e, x, z); return p ? p.map(q => ({ x: q.x, z: q.z })) : null; }

  // miaut = hat die Katze gerade miaut?  Gibt { leckerli } oder { rettet: figur } zurück
  schritt(dt, katze, bewohner, miaut) {
    const aus = {};
    this.leckerliWarte -= dt; this.rettenWarte -= dt; this.winken -= dt;
    const k = katze.fuesse, gleich = Math.abs(k.y - this.y) < 1.2, d = Math.hypot(k.x - this.pos.x, k.z - this.pos.z);
    // Leckerli
    if (miaut && gleich && d < 2.5 && this.leckerliWarte <= 0) { this.leckerliWarte = 20; this.winken = 1.5; aus.leckerli = true; this.weg = null; this.warte = 3; }
    // Retten: eine Figur jagt die Katze, die Katze ist beim Kind
    if (gleich && d < 2.5 && this.rettenWarte <= 0) {
      const jaeger = bewohner.find(b => b.zustand === 'jagd' || b.zustand === 'schlag');
      if (jaeger) { this.rettenWarte = 30; this.winken = 2; aus.rettet = jaeger; this.weg = null; this.warte = 3; }
    }
    // Herumlaufen
    if (this.warte > 0) this.warte -= dt;
    else if (!this.weg || !this.weg.length) {
      const r = this.def.runde[this.runde++ % this.def.runde.length];
      this.weg = this.wegZu(r[0], r[1]); this.warte = this.weg ? 0 : 1;
    }
    this.tempo = 0;
    if (this.weg && this.weg.length && this.warte <= 0) {
      const z = this.weg[0], dx = z.x - this.pos.x, dz = z.z - this.pos.z, l = Math.hypot(dx, dz), s = Math.min(l, TEMPO * dt);
      if (l > 0.001) { this.pos.x += dx / l * s; this.pos.z += dz / l * s; this.yaw = Math.atan2(dx, dz); }
      if (l < 0.1) { this.weg.shift(); if (!this.weg.length) this.warte = 2 + Math.random() * 4; }
      this.tempo = s / dt;
    } else if (d < 3 && gleich) this.yaw = Math.atan2(k.x - this.pos.x, k.z - this.pos.z);   // schaut zur Katze
    return aus;
  }

  zeichne(dt, zeit) {
    const m = this.m;
    m.wurzel.position.copy(this.pos); m.wurzel.rotation.y = this.yaw;
    this.phase += dt * this.tempo * 6;
    const g = Math.min(1, this.tempo / 1);
    m.beine.forEach((b, i) => b.rotation.x = Math.sin(this.phase + i * Math.PI) * 0.5 * g);
    m.armL.rotation.x = Math.sin(this.phase) * 0.5 * g;
    m.armR.rotation.x = this.winken > 0 ? -2.8 : Math.sin(this.phase + Math.PI) * 0.5 * g;
    m.armR.rotation.z = this.winken > 0 ? Math.sin(zeit * 12) * 0.35 : 0;
    m.koerper.position.y = Math.abs(Math.sin(this.phase)) * 0.025 * g;
  }
}

function baueKind() {
  const wurzel = new T.Group(), koerper = new T.Group(); wurzel.add(koerper);
  const HAUT = '#F3C69A', SHIRT = '#F4C430', HOSE = '#3F6FB5';
  const beine = [-0.07, 0.07].map(x => { const g = bein(HOSE, '#E74C3C', 0.5, 0.062); g.position.set(x, 0.5, 0); koerper.add(g); return g; });
  const R = new T.Color('#E74C3C'), W = new T.Color('#FFF8E6');
  koerper.add(rumpf('kind', () => [{ a: [0, 0.53, 0], r: [0.13, 0.085, 0.105], f: HOSE }, { a: [0, 0.7, 0.008], r: [0.145, 0.17, 0.115], f: SHIRT, weich: 0.02 }, { a: [-0.085, 0.86, 0], b: [0.085, 0.86, 0], r: 0.055, f: SHIRT, weich: 0.05 }],
    (x, y, z, c) => {
      c.set(y > 0.575 ? SHIRT : HOSE);
      if (z > 0) { const d = Math.hypot(x, y - 0.74), w = Math.atan2(x, y - 0.74) / 6.283 * 5; if (d < 0.032 + 0.034 * Math.abs(((w % 1) + 1.5) % 1 * 2 - 1)) c.copy(R); }        // Stern auf dem T-Shirt
      if (y > 0.565 && y < 0.585) c.copy(W);
    }, 0.013, [0.42, 0.95]));
  const kopf = new T.Group(); kopf.position.set(0, 1.05, 0); koerper.add(kopf);
  kopf.add(baueKopf({ haut: HAUT, haar: '#7A4A24', frisur: 'wuschel', kind: true }));
  const arm = x => { const g = new T.Group(); g.position.set(x, 0.85, 0); koerper.add(g); const a = baueArm(HAUT, SHIRT, 0.72, true); a.rotation.z = Math.sign(x) * 0.16; g.add(a); return g; };
  return { wurzel, koerper, beine, armL: arm(-0.135), armR: arm(0.135) };
}

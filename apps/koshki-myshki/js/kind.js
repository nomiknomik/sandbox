// Das Kind – der beste Freund der Katze.
// Miaut die Katze in seiner Nähe → es gibt ein Leckerli (+❤️).
// Mit dem Knopf 📣 kann man es rufen: dann läuft es der Katze hinterher – auch bis in die Rakete und auf fremde Planeten.
// Wird die Katze gejagt und läuft zum Kind → es lenkt Oma/Opa ab („Guck mal, ein Eichhörnchen!“).
import * as THREE from '../vendor/three.js';
import { mat } from './modelle.js';
import { kinderAnzug } from './anzug.js';
import { kopf as baueKopf, arm as baueArm, bein, rumpf } from './figur.js';

const T = THREE;
const TEMPO = 1.3, FOLGEN = 3.0;

export class Kind {
  constructor(scene, netz, haus, def) {
    this.netz = netz; this.def = def;
    this.e = haus.etagen.findIndex(x => x.id === def.etage);
    this.y = haus.etagen[this.e].y;
    this.pos = new T.Vector3(def.x, this.y, def.z);
    this.yaw = 0; this.weg = null; this.warte = 2; this.runde = 0; this.tempo = 0; this.phase = 0;
    this.leckerliWarte = 0; this.rettenWarte = 0; this.winken = 0;
    this.m = baueKind(); scene.add(this.m.wurzel);
    this.haus = haus; this.world = netz.world; this.anzug = kinderAnzug(this.m);
    this.art = 'zuhause';            // zuhause (läuft seine Runde) · folgt · wartet (bleibt stehen) · heim (geht zurück) · bord (in der Rakete)
    this.ort = 'erde'; this.planet = null; this.hof = null; this.planZeit = 0; this.nichtHin = 0; this.staunZeit = 25;
  }

  // ---------- Mitkommen ----------
  folge(ja) { this.art = ja ? 'folgt' : this.planet ? 'wartet' : 'heim'; this.weg = null; this.planZeit = 0; this.winken = 1.2; this.staunZeit = 25 + Math.random() * 20; }
  etageVon(y) { const E = this.haus.etagen; for (let i = E.length - 1; i >= 0; i--) if (y >= E[i].y - 0.5) return i; return 0; }
  imHaus(p) { return !this.planet && p.x > 0 && p.x < 14 && p.z > 0 && p.z < 10; }
  // Weg zu einem Punkt: im Haus über die Treppen (netz), im Garten und bis zur Rakete über das Hof-Netz
  planen(z) {
    const p = this.pos;
    if (this.planet) return this.planet.netz.pfad(0, p.x, p.z, 0, z.x, z.z);
    const EG = this.haus.etagen.findIndex(e => e.id === 'eg'), ich = this.imHaus(p) ? this.etageVon(p.y) : EG, ziel = this.imHaus(z) ? this.etageVon(z.y) : EG;
    if (ich !== ziel || ich !== EG) {
      if (!this.imHaus(p)) return this.hof.pfad(0, p.x, p.z, 0, 5.5, 8.6);                    // erst ins Haus
      const t = this.imHaus(z) ? z : { x: 5.5, z: 8.6 };                                    // oder erst runter zur Terrassentür
      return this.netz.pfad(ich, p.x, p.z, ziel, t.x, t.z);
    }
    return this.hof.pfad(0, p.x, p.z, 0, z.x, z.z);
  }
  // ziel = Katze oder Rampe der Rakete
  unterwegs(dt, katze, aus) {
    this.tempo = 0;
    if (this.art === 'bord' || this.art === 'rampe') return aus;
    const k = this.rampe || katze.fuesse, z = this.art === 'heim' ? { x: this.def.x, y: this.y, z: this.def.z } : k, p = this.pos;
    const d = Math.hypot(z.x - p.x, z.z - p.z), da = d < (this.rampe ? 0.45 : this.art === 'heim' ? 0.4 : 1.15) && Math.abs(z.y - p.y) < 1.6;
    if (this.art === 'wartet') { this.yaw = Math.atan2(katze.fuesse.x - p.x, katze.fuesse.z - p.z); this.boden(dt); return aus; }
    if (da) {
      this.weg = null; this.nichtHin = 0;
      if (this.art === 'heim') { this.art = 'zuhause'; this.e = this.etageVon(p.y); this.warte = 2; aus.daheim = true; return aus; }
      if (this.rampe) aus.anRampe = true;
      this.yaw = Math.atan2(z.x - p.x, z.z - p.z);
    } else {
      const treppe = this.weg?.[0]?.treppe; this.planZeit -= dt;
      if (this.planZeit <= 0 && !treppe) {
        this.planZeit = 0.7; const w = this.planen(z);
        if (w && w.length) { this.weg = w; this.nichtHin = 0; } else { this.weg = null; this.nichtHin += 0.7; if (this.nichtHin > 2 && this.nichtHin < 2.8) aus.kommNicht = true; if (this.nichtHin > 15) this.nichtHin = 0; }
      }
      if (this.weg?.length) {
        const q = this.weg[0], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz), v = Math.min(FOLGEN, 1.4 + Math.max(0, d - 1.2) * 0.8), s = Math.min(l, v * dt);
        if (l > 0.001) { p.x += dx / l * s; p.z += dz / l * s; let w = Math.atan2(dx, dz) - this.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); this.yaw += w * Math.min(1, dt * 9); }
        if (l < 0.12) this.weg.shift();
        this.tempo = s / dt;
      }
      // Auf fremden Planeten gibt es so viel zu sehen … manchmal bleibt das Kind stehen und staunt
      if (this.planet && !this.rampe && (this.staunZeit -= dt) < 0) { this.art = 'wartet'; this.weg = null; this.winken = 2; aus.staunt = true; }
    }
    this.boden(dt); return aus;
  }
  // Höhe: immer auf dem Boden oder der Treppe stehen
  boden(dt) {
    const p = this.pos, h = this.world.boden(p.x, p.y + 0.7, p.z);
    if (h !== null) p.y += (h - p.y) * Math.min(1, dt * 14);
  }
  wegZu(x, z) { const p = this.netz.pfad(this.e, this.pos.x, this.pos.z, this.e, x, z); return p ? p.map(q => ({ x: q.x, z: q.z })) : null; }

  // miaut = hat die Katze gerade miaut?  Gibt { leckerli } oder { rettet: figur } zurück
  schritt(dt, katze, bewohner, miaut) {
    const aus = {};
    this.leckerliWarte -= dt; this.rettenWarte -= dt; this.winken -= dt;
    const k = katze.fuesse, gleich = Math.abs(k.y - this.pos.y) < 1.2, d = Math.hypot(k.x - this.pos.x, k.z - this.pos.z);
    // Leckerli
    if (miaut && gleich && d < 2.5 && this.leckerliWarte <= 0) { this.leckerliWarte = 20; this.winken = 1.5; aus.leckerli = true; this.weg = null; this.warte = 3; }
    // Retten: eine Figur jagt die Katze, die Katze ist beim Kind
    if (gleich && d < 2.5 && this.rettenWarte <= 0) {
      const jaeger = bewohner.find(b => b.zustand === 'jagd' || b.zustand === 'schlag');
      if (jaeger) { this.rettenWarte = 30; this.winken = 2; aus.rettet = jaeger; this.weg = null; this.warte = 3; }
    }
    // Gerufen? Dann hinter der Katze her (siehe unten). Sonst herumlaufen
    if (this.art !== 'zuhause') return this.unterwegs(dt, katze, aus);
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
  return { wurzel, koerper, kopf, beine, armL: arm(-0.135), armR: arm(0.135) };
}

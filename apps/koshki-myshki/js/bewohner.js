// Жители дома. Пока одна: бабуля со сковородкой.
// Состояния:  ruhe (занимается делами) → jagd (гонится) → schlag (замах сковородкой) → снова ruhe
import * as THREE from '../vendor/three.js';
import { mat, holzmat } from './modelle.js';
import { kopf as baueKopf, arm as baueArm, bein, rumpf, doppelt, schnitt, fussGelenk } from './figur.js';

const T = THREE;
const R_KAPS = 0.24, H_KAPS = 0.56, MITTE = R_KAPS + H_KAPS;   // рост ≈ 1,6 м
const RUHE_TEMPO = 1.0, JAGD_TEMPO = 2.15;
const WUT_JAGD = 50;               // с какой злости начинается погоня

// Was die Figuren rufen
const SPRUECHE = {
  babulya: { jagd: 'Na warte, du Frechdachs! 🍳', ruhig: 'Na gut … 😤', mimo: 'Daneben! 😠', wo: 'Wo ist diese Katze?! 🤨', runter: 'Komm sofort da runter! 👊' },
  opa:     { jagd: 'Hey! Du Rabauke! 📰', ruhig: 'Hmpf … zurück zur Zeitung. 📰', mimo: 'Verflixt, daneben! 😠', wo: 'Wo steckt das Biest? 🧐', runter: 'Na komm schon runter! 👊', puste: 'Puh … ich muss verschnaufen 😮‍💨' },
};

export class Babulya {
  constructor(scene, world, R, netz, haus, def) {
    this.R = R; this.world = world; this.netz = netz; this.haus = haus; this.def = def;
    const ei = haus.etagen.findIndex(e => e.id === def.etage);
    this.startP = { x: def.x, y: haus.etagen[ei].y, z: def.z };
    this.body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(def.x, this.startP.y + MITTE + 0.05, def.z));
    this.col = world.createCollider(R.ColliderDesc.capsule(H_KAPS, R_KAPS).setFriction(0), this.body);
    const c = world.createCharacterController(0.02);
    c.setUp({ x: 0, y: 1, z: 0 }); c.setMaxSlopeClimbAngle(50 * Math.PI / 180);
    c.enableAutostep(0.25, 0.15, true); c.enableSnapToGround(0.3);
    c.setApplyImpulsesToDynamicBodies(true); c.setCharacterMass(60);
    this.ctrl = c;
    this.vy = 0; this.yaw = 0; this.wut = 0; this.zustand = 'ruhe';
    this.weg = null; this.wegZeit = 0; this.runde = 0; this.warte = 1;
    this.schlagZeit = 0; this.pause = 0; this.phase = 0; this.tempo = 0;
    this.klemmt = 0; this.letztePos = new T.Vector3(); this.ausweichen = 0;
    this.spruch = '';
    this.opa = def.typ === 'opa';
    this.S = def.sprueche || SPRUECHE[def.typ] || SPRUECHE.babulya;
    this.emoji = def.emoji ? def.emoji : this.opa ? '👴' : '👵';
    this.jagdTempo = this.opa ? 3.0 : JAGD_TEMPO;     // Opa ist schnell …
    this.jagdZeit = 0;                                // … aber schnell müde
    this.m = def.modell ? def.modell(anzeige) : this.opa ? baueOpa() : baueBabulya();
    scene.add(this.m.wurzel);
  }

  get fuesse() { const p = this.body.translation(); return { x: p.x, y: p.y - MITTE, z: p.z }; }
  etageVon(y) { const E = this.haus.etagen; for (let i = E.length - 1; i >= 0; i--) if (y >= E[i].y - 0.4) return i; return 0; }

  // Шум или шалость: бабуля злится (если слышит)
  aergern(wo, plus, laut = true) {
    const f = this.fuesse;
    const gleich = this.etageVon(f.y) === this.etageVon(wo.y);
    const d = Math.hypot(f.x - wo.x, f.z - wo.z);
    if (!laut && !(gleich && d < 7)) return false;
    const faktor = gleich ? 1 : 0.6;
    this.wut = Math.min(100, this.wut + plus * faktor);
    if (this.wut >= WUT_JAGD && this.zustand === 'ruhe') { this.zustand = 'jagd'; this.spruch = this.S.jagd; this.weg = null; }
    return true;
  }

  siehtKatze(katze) {
    if (katze.versteckt) return false;           // im Versteck sieht sie keiner
    const p = this.body.translation(), k = katze.pos;
    const kopf = { x: p.x, y: p.y + 0.6, z: p.z };
    const dx = k.x - kopf.x, dy = k.y - kopf.y, dz = k.z - kopf.z, l = Math.hypot(dx, dy, dz);
    if (l > 12) return false;
    const hit = this.world.castRay(new this.R.Ray(kopf, { x: dx / l, y: dy / l, z: dz / l }), l + 0.2, true, this.R.QueryFilterFlags.EXCLUDE_DYNAMIC, undefined, this.col);
    return !!hit && hit.collider.handle === katze.col.handle;
  }

  // Zurück auf Anfang (nach Game over)
  reset() {
    this.body.setTranslation({ x: this.startP.x, y: this.startP.y + MITTE + 0.05, z: this.startP.z }, true);
    this.body.setNextKinematicTranslation({ x: this.startP.x, y: this.startP.y + MITTE + 0.05, z: this.startP.z });
    this.wut = 0; this.zustand = 'ruhe'; this.weg = null; this.vy = 0; this.jagdZeit = 0;
  }

  // Ein Physik-Schritt. Gibt 'treffer' zurück, wenn die Pfanne die Katze erwischt.
  schritt(dt, katze) {
    let ergebnis = null;
    const f = this.fuesse, k = katze.fuesse;
    const meineE = this.etageVon(f.y), katzeE = this.etageVon(k.y);
    const dxz = Math.hypot(k.x - f.x, k.z - f.z), dy = k.y - f.y;
    let ziel = null, tempo = RUHE_TEMPO;

    if (this.zustand === 'jagd' || this.zustand === 'schlag') {
      const sieht = this.siehtKatze(katze);
      // Wut lässt langsam nach, schneller wenn die Katze weg ist
      this.wut -= dt * (sieht ? 1.5 : 5) + (katze.versteckt ? dt * 6 : 0);   // im Versteck beruhigt man sich schnell
      if (this.wut < 20 && this.zustand === 'jagd') { this.zustand = 'ruhe'; this.spruch = this.S.ruhig; this.weg = null; }
      tempo = this.jagdTempo;
      // Opa: nach 4,5 Sekunden Rennen außer Puste
      if (this.opa && this.zustand === 'jagd') {
        this.jagdZeit += dt;
        if (this.jagdZeit > 4.5) { this.zustand = 'puste'; this.pusteZeit = 3; this.spruch = this.S.puste; this.weg = null; }
      }
      const erreichbar = dy < 1.35 && dy > -0.6;
      if (this.zustand === 'schlag') {
        this.schlagZeit += dt;
        if (!this.getroffen && this.schlagZeit > 0.28) {
          this.getroffen = true;
          if (dxz < 1.0 && erreichbar && !katze.unverwundbar) ergebnis = 'treffer';
          else this.spruch = this.S.mimo;
        }
        if (this.schlagZeit > 0.6) { this.zustand = 'jagd'; this.pause = 0.8; }
      } else if (dxz < 0.85 && erreichbar && meineE === katzeE && this.pause <= 0 && !katze.versteckt) {
        this.zustand = 'schlag'; this.schlagZeit = 0; this.getroffen = false;
      } else {
        // Weg zur Katze (neu planen jede Sekunde)
        this.wegZeit -= dt;
        const aufTreppe = this.weg && this.weg[0] && this.weg[0].treppe;
        if (katze.versteckt && !aufTreppe) {
          // Katze ist weg! Oma bleibt stehen und schaut sich um
          this.weg = null;
          if (!this.unerreichbarGesagt) { this.spruch = this.S.wo; this.unerreichbarGesagt = true; }
        } else if (!this.weg || (this.wegZeit <= 0 && !aufTreppe)) {
          this.wegZeit = 1;
          this.weg = this.netz.pfad(meineE, f.x, f.z, katzeE, k.x, k.z);
          if (!this.weg) { this.wut -= dt * 10; if (!this.unerreichbarGesagt) { this.spruch = this.S.wo; this.unerreichbarGesagt = true; } }
          else this.unerreichbarGesagt = false;
        }
        if (!erreichbar && dxz < 1.2 && meineE === katzeE) { this.weg = null; if (Math.random() < dt * 0.4) this.spruch = this.S.runter; }
      }
      this.pause -= dt;
    } else if (this.zustand === 'puste') {
      // steht still und schnauft
      this.pusteZeit -= dt; this.wut -= dt * 4;
      if (this.pusteZeit <= 0) { this.jagdZeit = 0; this.zustand = this.wut >= 20 ? 'jagd' : 'ruhe'; this.weg = null; }
    } else {
      // Ruhe: Runde durchs Haus mit Pausen
      this.wut = Math.max(0, this.wut - dt * 2);
      if (this.warte > 0) { this.warte -= dt; this.weg = null; }
      else if (!this.weg) {
        const r = this.def.runde[this.runde % this.def.runde.length];
        const e = this.haus.etagen.findIndex(x => x.id === r[0]);
        this.weg = this.netz.pfad(meineE, f.x, f.z, e, r[1], r[2]);
        if (!this.weg) { this.runde++; this.warte = 1; }
      }
    }
    // Wegpunkt ansteuern
    if (this.weg && this.weg.length && this.zustand !== 'schlag') {
      let p = this.weg[0];
      if (Math.hypot(p.x - f.x, p.z - f.z) < 0.35 && Math.abs(this.haus.etagen[p.e].y - f.y) < 1.2) {
        this.weg.shift();
        if (!this.weg.length) { this.weg = null; if (this.zustand === 'ruhe') { this.runde++; this.warte = 2 + Math.random() * 3; } }
        p = this.weg && this.weg[0];
      }
      if (p) ziel = p;
    }
    if (this.zustand === 'jagd' && !this.weg && dxz > 0.6 && meineE === katzeE && !katze.versteckt) ziel = { x: k.x, z: k.z };

    let mx = 0, mz = 0;
    if (ziel) {
      mx = ziel.x - f.x; mz = ziel.z - f.z;
      const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
      // Feststecken? kurz zur Seite ausweichen
      if (this.ausweichen > 0) { this.ausweichen -= dt; const t = mx; mx = mx * 0.3 - mz * this.seite; mz = mz * 0.3 + t * this.seite; }
    }
    this.vy -= 20 * dt;
    const want = { x: mx * tempo * dt, y: this.vy * dt, z: mz * tempo * dt };
    this.ctrl.computeColliderMovement(this.col, want, this.R.QueryFilterFlags.EXCLUDE_SENSORS);
    const m = this.ctrl.computedMovement(), p = this.body.translation();
    this.body.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z });
    if (this.ctrl.computedGrounded() && this.vy < 0) this.vy = 0;
    this.tempo = Math.hypot(m.x, m.z) / dt;
    // Blickrichtung
    let blick = null;
    if (ziel && (mx || mz)) blick = Math.atan2(mx, mz);
    if (this.zustand === 'schlag' || (this.zustand === 'jagd' && dxz < 2)) blick = Math.atan2(k.x - f.x, k.z - f.z);
    if (blick !== null) { let d = blick - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 8); }
    // Feststeck-Erkennung
    this.klemmt += dt;
    if (this.klemmt > 1.2) {
      const jetzt = new T.Vector3(p.x, p.y, p.z);
      if (ziel && jetzt.distanceTo(this.letztePos) < 0.15) { this.ausweichen = 0.7; this.seite = Math.random() < 0.5 ? 1 : -1; this.wegZeit = 0; }
      this.letztePos.copy(jetzt); this.klemmt = 0;
    }
    if (p.y < -8) this.reset();
    return ergebnis;
  }

  zeichne(dt, zeit) {
    const m = this.m, p = this.body.translation();
    m.wurzel.position.set(p.x, p.y - MITTE, p.z);
    m.wurzel.rotation.y = this.yaw;
    this.phase += dt * this.tempo * 5;
    const geht = Math.min(1, this.tempo / 1.2);
    m.koerper.position.y = Math.abs(Math.sin(this.phase)) * 0.03 * geht;
    m.koerper.rotation.z = Math.sin(this.phase) * 0.05 * geht;
    m.fuesse.forEach((fu, i) => fu.position.z = Math.sin(this.phase + i * Math.PI) * 0.12 * geht);
    m.armL.rotation.x = Math.sin(this.phase + Math.PI) * 0.4 * geht;
    // Pfannen-Arm: ruhig unten, bei Jagd erhoben, beim Schlag runter
    let a = Math.sin(this.phase) * 0.3 * geht;
    if (this.zustand === 'jagd') a = -2.4 + Math.sin(zeit * 9) * 0.15;
    if (this.zustand === 'schlag') a = this.schlagZeit < 0.22 ? -2.9 : -2.9 + Math.min(1, (this.schlagZeit - 0.22) / 0.12) * 2.6;
    m.armR.rotation.x = a;
    // Wut-Anzeige über dem Kopf
    m.wutBalken.scale.x = Math.max(0.001, this.wut / 100);
    m.wutBalken.material.color.setHSL(0.15 - 0.15 * this.wut / 100, 0.9, 0.5);
    m.wutAnzeige.visible = this.wut > 3;
    m.wutAnzeige.quaternion.copy(m.kamera ? m.kamera.quaternion : m.wutAnzeige.quaternion);
    m.ausruf.visible = this.zustand !== 'ruhe' && this.zustand !== 'puste';
    if (this.zustand === 'puste') m.koerper.rotation.x = 0.25 + Math.sin(zeit * 8) * 0.05; else m.koerper.rotation.x = 0;
    m.ausruf.scale.setScalar(0.28 + Math.sin(zeit * 10) * 0.03);
  }
}

function baueBabulya() {
  const wurzel = new T.Group(), koerper = new T.Group(); wurzel.add(koerper);
  const HAUT = '#F2C6A0', KLEID = '#8A5BB5', SCH = '#FFF6E8';
  const add = (geo, m, x, y, z, eltern = koerper) => { const me = new T.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; eltern.add(me); return me; };
  // Kleid mit Blümchen, davor die Schürze, um die Schultern ein Strickjäckchen
  const S = new T.Color(SCH), R = new T.Color('#E2737F'), J = new T.Color('#D9A9C6'), P = new T.Color('#F6E7F4'), GELB = new T.Color('#EDB84A');
  koerper.add(rumpf('oma', () => [
    { a: [0, 0.92, 0], b: [0, 0.3, 0], r: 0.175, r2: 0.3, f: KLEID, flach: [1, 1, 1.12] }, { a: [0, 1.1, 0.0], r: [0.2, 0.25, 0.155], f: KLEID, weich: 0.08 },
    { a: [0, 1.15, 0.07], r: [0.155, 0.095, 0.085], f: KLEID, weich: 0.06 }, { a: [-0.13, 1.28, -0.01], b: [0.13, 1.28, -0.01], r: 0.075, f: KLEID, weich: 0.06 },
    ...Array.from({ length: 11 }, (_, i) => { const w = i / 11 * 6.283 + 0.28; return { a: [Math.sin(w) * 0.2, 0.75, Math.cos(w) * 0.18], b: [Math.sin(w) * 0.33, 0.15, Math.cos(w) * 0.29], r: 0.02, r2: 0.05, f: KLEID, weich: 0.045 }; }),
    { a: [-0.035, 0.96, -0.2], b: [-0.1, 0.98, -0.215], r: 0.024, r2: 0.035, f: SCH, weich: 0.01 }, { a: [0.035, 0.96, -0.2], b: [0.1, 0.98, -0.215], r: 0.024, r2: 0.035, f: SCH, weich: 0.01 }, schnitt(0.17),
  ], (x, y, z, c) => {
    c.set(KLEID); const w = Math.atan2(x, z), rand = Math.abs(w) - (y < 0.93 ? 0.98 : 0.62), sch = z > 0 && rand < 0 && y > 0.3 && y < 1.2;
    if (sch) { c.copy(S); if (rand > -0.09 || y < 0.34) c.copy(R).lerp(S, 0.45); if (y > 0.6 && y < 0.78 && Math.abs(Math.abs(x) - 0.1) < 0.055 && (y > 0.765 || y < 0.612 || Math.abs(Math.abs(Math.abs(x) - 0.1) - 0.05) < 0.007)) c.multiplyScalar(0.78); }
    else if (Math.abs(y - 0.945) < 0.022) c.copy(S);
    else if (y > 1.02 && Math.abs(w) > 0.62) { c.copy(J).multiplyScalar(0.93 + 0.1 * Math.sin(w * 60)); }
    else { const gx = w * 0.28 / 0.075, gy = y / 0.075, r = Math.floor(gy), fx = (gx + (r % 2) * 0.5) % 1, d = Math.hypot(((fx + 1) % 1) - 0.5, gy - r - 0.5); if (d < 0.24) c.copy(d < 0.09 ? GELB : P); }
  }, 0.019, [0.1, 1.4]));
  add(new T.TorusGeometry(0.075, 0.017, 8, 28), mat(SCH, { r: 0.9 }), 0, 1.335, 0.0).rotation.x = Math.PI / 2 - 0.2;       // Kragen
  const kopf = new T.Group(); kopf.position.set(0, 1.47, 0.01); koerper.add(kopf);
  kopf.add(baueKopf({ haut: HAUT, haar: '#D4D4DC', frisur: 'dutt', alt: true }));
  add(new T.SphereGeometry(0.008, 10, 8), mat('#F6EFE2', { r: 0.15 }), -0.12, -0.045, 0.0, kopf); add(new T.SphereGeometry(0.008, 10, 8), mat('#F6EFE2', { r: 0.15 }), 0.12, -0.045, 0.0, kopf);   // Perlen-Ohrringe
  const gold = mat('#C9973E', { m: 0.9, r: 0.25 });
  for (const x of [-0.044, 0.044]) { add(new T.TorusGeometry(0.034, 0.0034, 8, 28), gold, x, 0.014, 0.131, kopf); const bg = add(new T.CylinderGeometry(0.0025, 0.0025, 0.13, 6), gold, x * 2.45, 0.02, 0.066, kopf); bg.rotation.set(Math.PI / 2, 0, x > 0 ? 0.2 : -0.2); }
  add(new T.CylinderGeometry(0.0032, 0.0032, 0.024, 6), gold, 0, 0.02, 0.137, kopf).rotation.z = Math.PI / 2;
  const arm = x => { const g = new T.Group(); g.position.set(x, 1.27, 0); koerper.add(g); const a = baueArm(HAUT, '#D9A9C6', 0.96); a.rotation.z = Math.sign(x) * 0.12; g.add(a); return g; };
  const armL = arm(-0.2), armR = arm(0.2);
  // Bratpfanne in der rechten Hand
  const pfanne = new T.Group(); pfanne.position.set(0.065, -0.53, 0.05); armR.add(pfanne);
  add(new T.CapsuleGeometry(0.017, 0.24, 6, 12), holzmat('#7A4A24'), 0, 0.0, 0.12, pfanne).rotation.x = Math.PI / 2;
  const topf = add(new T.LatheGeometry([[0, -0.022], [0.13, -0.022], [0.145, -0.012], [0.172, 0.03], [0.178, 0.03], [0.15, -0.024], [0.135, -0.034], [0, -0.034]].map(q => new T.Vector2(...q)), 40), mat('#3A3A3E', { m: 0.85, r: 0.36, zwei: 1 }), 0, 0, 0.42, pfanne); topf.material.side = T.DoubleSide;
  topf.rotation.x = Math.PI / 2;
  // Beine mit Hausschuhen
  const fuesse = [-0.1, 0.1].map(x => { const b = bein('#C9A58A', '#C2556B', 0.42, 0.05, HAUT); b.position.set(x, 0.42, 0); wurzel.add(b); return fussGelenk(b, 0.42); });
  const { wutAnzeige, wutBalken, ausruf } = anzeige(wurzel, add);
  return { wurzel, koerper, kopf, armL, armR, fuesse, wutAnzeige, wutBalken, ausruf };
}

// Wut-Balken und „!“ über dem Kopf (für alle Figuren)
function anzeige(wurzel, add) {
  // Wut-Anzeige (immer zur Kamera gedreht)
  const wutAnzeige = new T.Group(); wutAnzeige.position.set(0, 1.85, 0); wurzel.add(wutAnzeige);
  add(new T.PlaneGeometry(0.5, 0.07), new T.MeshBasicMaterial({ color: '#222', transparent: true, opacity: 0.5, depthTest: false }), 0, 0, 0, wutAnzeige).renderOrder = 10;
  const wutBalken = add(new T.PlaneGeometry(0.48, 0.05), new T.MeshBasicMaterial({ color: '#f00', depthTest: false }), 0, 0, 0.001, wutAnzeige);
  wutBalken.geometry.translate(0.24, 0, 0); wutBalken.position.x = -0.24; wutBalken.renderOrder = 11;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.font = 'bold 56px sans-serif'; x.textAlign = 'center'; x.fillStyle = '#E8231A'; x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeText('!', 32, 54); x.fillText('!', 32, 54);
  const ausruf = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false }));
  ausruf.position.set(0, 2.12, 0); ausruf.renderOrder = 12; wurzel.add(ausruf);
  return { wutAnzeige, wutBalken, ausruf };
}

// Opa: Hemd, Hosenträger, Glatze mit Haarkranz, Schnurrbart – und eine zusammengerollte Zeitung
function baueOpa() {
  const wurzel = new T.Group(), koerper = new T.Group(); wurzel.add(koerper);
  const HAUT = '#EFC09A', HEMD = '#7FB2DE', HOSE = '#6B5644';
  const add = (geo, m, x, y, z, eltern = koerper) => { const me = new T.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; eltern.add(me); return me; };
  const W = new T.Color('#F3F6FA'), B = new T.Color('#3F6FA8'), RT = new T.Color('#C0392B'), G = new T.Color('#4A3022');
  koerper.add(rumpf('opa', () => [
    { a: [0, 0.88, 0], r: [0.185, 0.13, 0.15], f: HOSE }, { a: [0, 1.13, 0.035], r: [0.21, 0.2, 0.19], f: HEMD, weich: 0.03 }, { a: [0, 1.3, 0], r: [0.195, 0.16, 0.135], f: HEMD, weich: 0.06 },
    { a: [-0.14, 1.41, -0.01], b: [0.14, 1.41, -0.01], r: 0.072, f: HEMD, weich: 0.06 },
  ], (x, y, z, c) => {
    c.set(y > 0.965 ? HEMD : HOSE);
    if (y > 0.985) { const w = Math.atan2(x, z) * 0.2, k = v => Math.abs(((v / 0.062) % 1 + 1) % 1 - 0.5) < 0.12; if (k(w)) c.lerp(W, 0.55); if (k(y)) c.lerp(B, 0.42); if (z > 0 && Math.abs(x) < 0.017) c.lerp(W, 0.5); }
    else if (y > 0.945) c.copy(G);
    if (y > 0.96 && Math.abs(Math.abs(x) - (z > 0 ? 0.1 : 0.1 - Math.max(0, 1.3 - y) * 0.25)) < 0.019) c.copy(RT);       // Hosenträger
  }, 0.018, [0.72, 1.5]));
  for (const y of [1.06, 1.16, 1.26, 1.36]) add(new T.SphereGeometry(0.0085, 10, 8), mat('#FBF7EC', { r: 0.3 }), 0, y, 0.035 + 0.19 * Math.sqrt(Math.max(0.1, 1 - ((y - 1.13) / 0.27) ** 2)), koerper).scale.z = 0.5;
  add(new T.BoxGeometry(0.055, 0.04, 0.012), mat('#D8B04A', { m: 0.9, r: 0.3 }), 0, 0.965, 0.182);
  add(new T.TorusGeometry(0.07, 0.018, 8, 28), mat('#8FBDE4', { r: 0.9 }), 0, 1.47, 0.005).rotation.x = Math.PI / 2 - 0.22;
  const kopf = new T.Group(); kopf.position.set(0, 1.6, 0.01); koerper.add(kopf);
  kopf.add(baueKopf({ haut: HAUT, haar: '#E6E6EA', frisur: 'kranz', bart: '#EDEDF0', alt: true }));
  const arm = x => { const g = new T.Group(); g.position.set(x, 1.4, 0); koerper.add(g); const a = baueArm(HAUT, HEMD, 1); a.rotation.z = Math.sign(x) * 0.13; g.add(a); return g; };
  const armL = arm(-0.215), armR = arm(0.215);
  // Zeitung, zusammengerollt
  const z = add(new T.CylinderGeometry(0.04, 0.04, 0.45, 10), mat('#F2EFE6', { r: 0.95 }), 0.06, -0.54, 0.18, armR); z.rotation.x = Math.PI / 2;
  add(new T.CylinderGeometry(0.041, 0.041, 0.06, 10), mat('#333'), 0, 0, 0.1, z);
  const fuesse = [-0.095, 0.095].map(x => { const b = bein(HOSE, '#6B4128', 0.86, 0.088); b.position.set(x, 0.86, 0); wurzel.add(b); return fussGelenk(b, 0.86); });
  const { wutAnzeige, wutBalken, ausruf } = anzeige(wurzel, add);
  return { wurzel, koerper, kopf, armL, armR, fuesse, wutAnzeige, wutBalken, ausruf };
}

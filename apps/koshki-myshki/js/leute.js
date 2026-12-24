// Leute draußen: Fußgänger auf dem Gehweg, die Nachbarin und der Kellner im Restaurant.
// Nette Leute: Miau in ihrer Nähe → sie streicheln dich (+Punkte) oder geben dir etwas zu fressen (+❤️).
// Grummel-Leute (dunkle Kleidung, böses Gesicht): komm ihnen nicht zu nah – „Kschh!“ und −❤️.
import * as THREE from '../vendor/three.js';
import { mat } from './modelle.js';
import { kopf as baueKopf, arm as baueArm, bein, rumpf as knetRumpf, schnitt, setzeGrob } from './figur.js';
import { PLAN } from './draussen.js';

const T = THREE;

// Sprechblase mit Emoji über dem Kopf
const blasenTex = new Map();
function blase(emoji) {
  if (!blasenTex.has(emoji)) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffffee'; g.beginPath(); g.arc(64, 58, 52, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(50, 104); g.lineTo(64, 126); g.lineTo(78, 104); g.fill();
    g.font = '64px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(emoji, 64, 62);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; blasenTex.set(emoji, t);
  }
  return blasenTex.get(emoji);
}

// Ein Mensch aus Grundformen.  f = Farben/Extras
export function baueMensch(f) {
  setzeGrob(1.65);
  const wurzel = new T.Group(), koerper = new T.Group(); wurzel.add(koerper);
  const add = (geo, m, x, y, z, eltern = koerper) => { const me = new T.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; eltern.add(me); return me; };
  const beine = [-0.09, 0.09].map(x => { const g = bein(f.rock ? f.haut : f.unten, f.schuhe || '#5A3A2A', 0.85, f.rock ? 0.056 : 0.08, f.rock ? f.haut : null); g.position.set(x, 0.85, 0); koerper.add(g); return g; });
  if (f.rock) koerper.add(knetRumpf('rock' + f.unten, () => [{ a: [0, 0.9, 0], b: [0, 0.55, 0], r: 0.165, r2: 0.25, f: f.unten },
    ...Array.from({ length: 9 }, (_, i) => { const w = i / 9 * 6.283; return { a: [Math.sin(w) * 0.17, 0.8, Math.cos(w) * 0.17], b: [Math.sin(w) * 0.27, 0.42, Math.cos(w) * 0.27], r: 0.02, r2: 0.045, f: f.unten, weich: 0.04 }; }), schnitt(0.44)], null, 0.019));
  const rumpf = new T.Group(); rumpf.position.y = 0.9; koerper.add(rumpf);       // zum Bücken
  const weiss = new T.Color('#FFFFFF'), dunkel = new T.Color(f.oben).multiplyScalar(0.6);
  rumpf.add(knetRumpf('leute' + [f.oben, f.unten, !!f.schuerze, !!f.lang], () => [{ a: [0, 0.02, 0], r: [0.172, 0.12, 0.135], f: f.unten }, { a: [0, 0.24, 0.01], r: [0.168, 0.23, 0.13], f: f.oben, weich: 0.03 }, { a: [0, 0.39, f.lang ? 0.03 : 0.01], r: [0.172, 0.14, 0.13], f: f.oben, weich: 0.06 },
    { a: [-0.13, 0.53, -0.01], b: [0.13, 0.53, -0.01], r: 0.065, f: f.oben, weich: 0.06 }], (x, y, z, c) => {
    if (f.schuerze && z > 0 && Math.abs(x) < 0.13 && y < 0.36) c.copy(weiss);
    else if (y > 0.05 && z > 0 && Math.abs(x) < 0.008) c.copy(dunkel);                // Knopfleiste
    else if (y > 0.05 && y < 0.085) c.copy(dunkel);
  }, 0.0155));
  const kopf = new T.Group(); kopf.position.set(0, 0.76, 0); rumpf.add(kopf);
  kopf.add(baueKopf({ haut: f.haut, haar: f.haar || '#4A3526', frisur: f.lang ? 'lang' : 'kurz', grummel: f.grummel, fein: 0.0105 }));
  if (f.hut) { add(new T.LatheGeometry([[0, 0.1], [0.075, 0.1], [0.1, 0.085], [0.118, 0], [0.12, -0.03], [0.2, -0.04], [0.205, -0.032], [0.125, -0.02]].map(q => new T.Vector2(...q)), 32), mat(f.hut, { r: 0.9, zwei: 1 }), 0, 0.125, -0.015, kopf).material.side = T.DoubleSide; add(new T.TorusGeometry(0.121, 0.012, 8, 32).scale(1, 1, 1.6), mat('#2A211B'), 0, 0.105, -0.015, kopf).rotation.x = Math.PI / 2; }
  const arm = x => { const g = new T.Group(); g.position.set(x, 0.52, 0); rumpf.add(g); const a = baueArm(f.haut, f.oben, 1.02); a.rotation.z = Math.sign(x) * 0.11; g.add(a); return g; };
  const armL = arm(-0.19), armR = arm(0.19);
  if (f.tasche) { const t = add(new T.BoxGeometry(0.22, 0.18, 0.08), mat(f.tasche, { r: 0.6 }), 0, -0.68, 0, armR); t.userData.tasche = true; }
  if (f.tablett) { add(new T.CylinderGeometry(0.2, 0.2, 0.02, 16), mat('#C9CED3', { m: 0.7, r: 0.3 }), 0, -0.6, 0.1, armR); }
  setzeGrob(1.12);
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: blase('💕'), depthTest: false }));
  sprite.scale.set(0.4, 0.4, 1); sprite.position.y = 2.05; sprite.visible = false; sprite.renderOrder = 20; wurzel.add(sprite);
  return { wurzel, koerper, rumpf, beine, armL, armR, sprite };
}

const NETT = [
  { haut: '#F1C27D', oben: '#E57373', unten: '#3F51B5', haar: '#5D4037' },
  { haut: '#C68642', oben: '#81C784', unten: '#455A64', haar: '#1B1B1B', lang: true, rock: true },
  { haut: '#FFDBAC', oben: '#FFD54F', unten: '#6D4C41', haar: '#E0B060', lang: true },
  { haut: '#8D5524', oben: '#4FC3F7', unten: '#37474F', haar: '#222' },
  { haut: '#F1C27D', oben: '#BA68C8', unten: '#BA68C8', haar: '#B0B0B0', rock: true, lang: true, tasche: '#C0392B' },
  { haut: '#E0AC69', oben: '#FF8A65', unten: '#1565C0', haar: '#3E2723', hut: '#795548' },
];
const GRUMMEL = [
  { haut: '#E8C39E', oben: '#3D3D45', unten: '#26262B', haar: '#555', grummel: true, tasche: '#222' },
  { haut: '#D9A877', oben: '#4A3B33', unten: '#2B2B2B', hut: '#222', grummel: true },
];
export const SPRUECHE_NETT = ['„Na, du Süße! Komm her!“', '„Oh, was für eine schöne Katze!“', '„Miez, miez, miez!“', '„Du bist aber flauschig!“'];
const FUTTER = ['🌭 „Hier, ein Stück Wurst!“', '🧀 „Magst du Käse?“', '🐟 „Ein Fischbrötchen – nur für dich!“', '🍪 „Psst, ein Keks!“'];
const GRUMMEL_SPRUCH = ['😠 „Kschh! Hau ab, du Flohschleuder!“', '😠 „Weg da! Ich hab’s eilig!“', '😠 „Igitt, eine Katze! Husch!“'];

// ---------- Ein Mensch, der irgendwo herumläuft ----------
export class Mensch {
  // def: { grummel, x, z, strasse: true }  oder  { innen: {x0,x1,z0,z1}, x, z, name }
  constructor(scene, def, aussehen) {
    this.def = def; this.grummel = !!def.grummel;
    this.pos = new T.Vector3(def.x, def.strasse ? 0.1 : 0, def.z);
    this.ziele = []; this.yaw = 0; this.tempo = 0; this.phase = 0;
    this.max = def.strasse ? 1.1 + Math.random() * 0.5 : 0.9;
    this.warte = Math.random() * 2; this.nett = 0; this.cool = 0; this.boese = 0; this.blaseZeit = 0; this.schlag = 0;
    this.seite = def.z > (PLAN.strasse.z0 + PLAN.strasse.z1) / 2 ? 'N' : 'S';
    this.m = baueMensch(aussehen || (this.grummel ? GRUMMEL : NETT)[Math.floor(Math.random() * (this.grummel ? GRUMMEL : NETT).length)]);
    scene.add(this.m.wurzel);
  }
  get aufStrasse() { const S = PLAN.strasse; return this.pos.z > S.z0 - 0.3 && this.pos.z < S.z1 + 0.3; }
  zeige(emoji, s = 2) { this.m.sprite.material.map = blase(emoji); this.m.sprite.visible = true; this.blaseZeit = s; }

  // Neue Ziele ausdenken
  plane() {
    if (this.def.innen) {
      const r = this.def.innen;
      this.ziele.push({ x: r.x0 + 0.6 + Math.random() * (r.x1 - r.x0 - 1.2), z: r.z0 + 0.6 + Math.random() * (r.z1 - r.z0 - 1.2) });
      return;
    }
    const S = PLAN.strasse, zN = (PLAN.gehwegN.z0 + PLAN.gehwegN.z1) / 2 + (Math.random() - 0.5), zS = (PLAN.gehwegS.z0 + PLAN.gehwegS.z1) / 2 + (Math.random() - 0.5);
    const meinZ = this.seite === 'N' ? zN : zS;
    if (Math.random() < 0.55) {
      // über die Straße: am Zebrastreifen oder an der Ampel
      const ampel = Math.random() < 0.5, ue = ampel ? PLAN.ampel : PLAN.zebra;
      const x = ue.x0 + 0.5 + Math.random() * (ue.x1 - ue.x0 - 1);
      const randHier = this.seite === 'N' ? S.z1 + 0.4 : S.z0 - 0.4, randDort = this.seite === 'N' ? S.z0 - 0.4 : S.z1 + 0.4;
      this.ziele.push({ x, z: meinZ }, { x, z: randHier, ampel, zebra: !ampel }, { x, z: randDort }, { x, z: this.seite === 'N' ? zS : zN, wechsel: true });
    } else this.ziele.push({ x: -34 + Math.random() * 86, z: meinZ });
  }

  // gibt zurück: { gestreichelt, futter, spruch, gehauen }
  schritt(dt, katze, miaut, verkehr) {
    const aus = {};
    this.cool -= dt; this.blaseZeit -= dt; this.schlag -= dt;
    if (this.blaseZeit <= 0) this.m.sprite.visible = false;
    const k = katze.fuesse, d = Math.hypot(k.x - this.pos.x, k.z - this.pos.z), nah = Math.abs(k.y - this.pos.y) < 1.0;
    // --- Katze in der Nähe ---
    if (this.grummel) {
      if (nah && d < 1.7 && this.cool <= 0) {
        if (this.boese <= 0) { this.boese = 0.7; this.zeige('😠', 1.5); }
        else { this.boese -= dt; if (this.boese <= 0.05 && d < 1.2 && !katze.versteckt) { aus.gehauen = true; aus.spruch = GRUMMEL_SPRUCH[Math.floor(Math.random() * GRUMMEL_SPRUCH.length)]; this.cool = 6; this.schlag = 0.5; this.boese = 0; } }
      } else this.boese = 0;
    } else if (miaut && nah && d < 2.2 && this.cool <= 0) {
      this.nett = 2.2; this.cool = 12; this.warte = 2.4;
      aus.gestreichelt = true; aus.spruch = '💕 ' + SPRUECHE_NETT[Math.floor(Math.random() * SPRUECHE_NETT.length)] + ' Streichel-streichel!';
      if (Math.random() < 0.45 || this.def.innen) { aus.futter = FUTTER[Math.floor(Math.random() * FUTTER.length)]; this.zeige('🍖', 2.2); }
      else this.zeige('💕', 2.2);
    }
    if (this.nett > 0 || this.schlag > 0 || (this.grummel && this.boese > 0)) this.yaw = Math.atan2(k.x - this.pos.x, k.z - this.pos.z);   // schaut zur Katze
    this.nett -= dt;
    // --- Laufen ---
    this.tempo = 0;
    if (this.warte > 0) { this.warte -= dt; return aus; }
    if (!this.ziele.length) this.plane();
    const z = this.ziele[0];
    // an der Ampel/am Zebrastreifen warten
    if (z.ampel && Math.hypot(z.x - this.pos.x, z.z - this.pos.z) < 0.15 && !verkehr.fussGruen) return aus;
    if (z.zebra && Math.hypot(z.x - this.pos.x, z.z - this.pos.z) < 0.15 && verkehr.autoNahe(z.x, 16)) return aus;
    if (this.nett > 0) return aus;
    const dx = z.x - this.pos.x, dz = z.z - this.pos.z, l = Math.hypot(dx, dz), s = Math.min(l, this.max * (this.aufStrasse ? 1.5 : 1) * dt);
    if (l > 0.001) { this.pos.x += dx / l * s; this.pos.z += dz / l * s; this.yaw = Math.atan2(dx, dz); }
    this.tempo = s / dt;
    if (l < 0.08) { this.ziele.shift(); if (z.wechsel) this.seite = this.seite === 'N' ? 'S' : 'N'; if (!this.ziele.length) this.warte = Math.random() * 3; }
    // Höhe: Gehweg 10 cm, Straße 0
    if (this.def.strasse) this.pos.y = this.aufStrasse ? 0 : 0.1;
    return aus;
  }

  zeichne(dt, zeit) {
    const m = this.m;
    m.wurzel.position.copy(this.pos); m.wurzel.rotation.y = this.yaw;
    this.phase += dt * this.tempo * 5;
    const g = Math.min(1, this.tempo / 1);
    m.beine.forEach((b, i) => b.rotation.x = Math.sin(this.phase + i * Math.PI) * 0.45 * g);
    // Bücken + streicheln
    const bueck = this.nett > 0 ? Math.min(1, this.nett * 2, (2.2 - this.nett) * 3) : 0;
    m.rumpf.rotation.x = bueck * 0.9;
    m.armL.rotation.x = bueck ? -1.2 * bueck + Math.sin(zeit * 9) * 0.15 : Math.sin(this.phase) * 0.45 * g;
    m.armR.rotation.x = this.schlag > 0 ? -2.4 * Math.sin(this.schlag / 0.5 * Math.PI) : bueck ? -1.2 * bueck : Math.sin(this.phase + Math.PI) * 0.45 * g;
    m.koerper.position.y = Math.abs(Math.sin(this.phase)) * 0.025 * g;
  }
}

// ---------- Kellner im Restaurant ----------
// Sitzt die Katze auf einem Tisch, wird er sauer und jagt sie mit dem Tablett.
export class Kellner {
  constructor(scene, raum, tische) {
    this.raum = raum; this.tische = tische;
    this.pos = new T.Vector3(21, 0, raum.z0 + 1.4);
    this.yaw = 0; this.tempo = 0; this.phase = 0; this.ziel = null; this.warte = 1; this.wut = 0; this.schlag = 0; this.pause = 0; this.blaseZeit = 0;
    this.m = baueMensch({ haut: '#F1C27D', oben: '#FFFFFF', unten: '#1E1E24', haar: '#2B1B12', schuerze: true, tablett: true, schuhe: '#111' });
    scene.add(this.m.wurzel);
  }
  zeige(emoji, s = 2) { this.m.sprite.material.map = blase(emoji); this.m.sprite.visible = true; this.blaseZeit = s; }
  schritt(dt, katze) {
    const aus = {}, r = this.raum, k = katze.fuesse;
    const drin = k.x > r.x0 && k.x < r.x1 && k.z > r.z0 && k.z < r.z1 && k.y < 2;
    const aufTisch = drin && k.y > 0.55;
    this.blaseZeit -= dt; if (this.blaseZeit <= 0) this.m.sprite.visible = false;
    this.pause -= dt; this.schlag -= dt;
    if (aufTisch && this.wut < 50) { this.wut = 100; aus.spruch = '🤵 „He! Katzen haben auf dem Tisch nichts zu suchen!“'; this.zeige('😡', 3); }
    this.wut -= dt * (drin ? 8 : 25);
    let ziel, tempo = 0.9;
    const d = Math.hypot(k.x - this.pos.x, k.z - this.pos.z);
    if (this.wut > 0 && drin) {
      ziel = { x: k.x, z: k.z }; tempo = 2.5;
      if (d < 0.9 && k.y < 1.4 && this.pause <= 0 && !katze.unverwundbar) {
        this.schlag = 0.5; this.pause = 1.5; aus.treffer = true; aus.spruch = '🍽️ SCHEPPER! Das Tablett! −❤️';
      }
    } else {
      if (this.warte > 0) this.warte -= dt;
      else if (!this.ziel) { const t = this.tische[Math.floor(Math.random() * this.tische.length)]; this.ziel = { x: t.x, z: t.z + 0.75 }; }
      ziel = this.warte > 0 ? null : this.ziel;
    }
    this.tempo = 0;
    if (ziel) {
      const dx = ziel.x - this.pos.x, dz = ziel.z - this.pos.z, l = Math.hypot(dx, dz), s = Math.min(Math.max(0, l - (this.wut > 0 ? 0.6 : 0)), tempo * dt);
      if (l > 0.01) { this.pos.x += dx / l * s; this.pos.z += dz / l * s; this.yaw = Math.atan2(dx, dz); }
      this.tempo = s / dt;
      if (this.wut <= 0 && l < 0.1) { this.ziel = null; this.warte = 2 + Math.random() * 3; }
    }
    this.pos.x = Math.min(r.x1 - 0.5, Math.max(r.x0 + 0.5, this.pos.x)); this.pos.z = Math.min(r.z1 - 0.5, Math.max(r.z0 + 0.5, this.pos.z));
    if (this.wut > 0 && d < 3) this.yaw = Math.atan2(k.x - this.pos.x, k.z - this.pos.z);
    return aus;
  }
  zeichne(dt) {
    const m = this.m;
    m.wurzel.position.copy(this.pos); m.wurzel.rotation.y = this.yaw;
    this.phase += dt * this.tempo * 5;
    const g = Math.min(1, this.tempo);
    m.beine.forEach((b, i) => b.rotation.x = Math.sin(this.phase + i * Math.PI) * 0.45 * g);
    m.armL.rotation.x = Math.sin(this.phase) * 0.4 * g;
    m.armR.rotation.x = this.schlag > 0 ? -2.6 * Math.sin(this.schlag / 0.5 * Math.PI) : -0.6;
  }
}

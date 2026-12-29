// Zusammen spielen: ein Gastgeber und ein Mitspieler, ohne Netz und ohne 3D-Bild.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Welt } from '../js/welt.js';
import { Fortschritt } from '../js/fortschritt.js';
import { Maus } from '../js/tiere.js';
import { Hund } from '../js/hund.js';
import { Sauger } from '../js/sauger.js';
import { GLTFLoader, Vector3 } from '../vendor/three.js';
GLTFLoader.prototype.load = () => {};          // das Hundemodell braucht es hier nicht

const DT = 1 / 60;
const netz = { zelle: () => 0, frei: [true], pfad: (e, x, z, e2, zx, zz) => [{ x: zx, y: 0, z: zz }],
  world: { castRay: () => null }, R: { Ray: class {}, QueryFilterFlags: {} } };
const haus = { etagen: [{ id: 'eg', y: 0 }] };
const szene = { add() {} };

// Ein Kind ohne 3D-Bild: nur das, was zwischen den Geräten wandert
const kindAttrappe = () => ({ pos: new Vector3(1, 0, 1), yaw: 0, tempo: 0, art: 'zuhause', ort: 'erde', winken: 0, fremd: false,
  m: { wurzel: { scale: { x: 1, setScalar(v) { this.x = v; } } } }, anzug: { an: false, setze(an) { this.an = an; } },
  heimsetzen() { this.art = 'zuhause'; this.ort = 'erde'; this.pos.set(1, 0, 1); this.anzug.setze(false); } });

// Ein Gerät mit allem, was die Welt braucht
function geraet(nr, x, z) {
  const pos = { x, y: 0.18, z };
  const katze = { pos, get fuesse() { return { x: pos.x, y: pos.y - 0.18, z: pos.z }; }, yaw: 0, versteckt: false, gesundheit: { verwundbar: true } };
  const g = { nr, katze, gefangen: 0, meldungen: [], aufgaben: new Fortschritt(null),
    maeuse: [new Maus(szene, netz, haus, { etage: 'eg', x: 0, z: 0 })], hunde: [], sauger: [] };
  g.kind = kindAttrappe();
  g.kindRufen = () => { g.kind.art = 'folgt'; g.gerufen = (g.gerufen || 0) + 1; };
  // Planeten werden erst gebaut, wenn jemand sie braucht
  g.raum = { ort: 'erde', frei: true, planeten: {}, baue(id) { if (!this.planeten[id]) { g.gebaut = (g.gebaut || 0) + 1; this.planeten[id] = planet(id); } return this.planeten[id]; } };
  g.zusammen = { nr, andere: new Map(), ereignis: (m, an) => g.post(JSON.parse(JSON.stringify(m)), an) };
  const sachen = { beginne() {}, ende() {}, stand: () => [], uebernimm() {} };
  g.welt = new Welt({ zusammen: g.zusammen, sachen, aquarium: { umgekippte: () => [], kippe() {} }, bewohner: [], maeuse: g.maeuse, hunde: g.hunde, sauger: g.sauger,
    bau: { dyn: [] }, aufgaben: g.aufgaben, katze, kind: g.kind, kindRufen: () => g.kindRufen(), raum: g.raum, ton: { wuff() {} },
    meldung: t => g.meldungen.push(t), gefangen: () => { g.gefangen++; g.aufgaben.melde('maus'); }, mausRaus() {}, hundBellt() { g.gebellt = (g.gebellt || 0) + 1; } });
  return g;
}
const stand = g => ({ p: [g.katze.pos.x, g.katze.pos.y, g.katze.pos.z], y: 0, s: g.raum.frei, o: g.raum.ort, v: false, vw: true });
// Gastgeber (Katze 0) und Mitspieler (Katze 1) verbinden
function paar(a = [3, 3], b = [8, 8]) {
  const wirt = geraet(0, ...a), gast = geraet(1, ...b);
  wirt.post = m => gast.welt.hoere(0, m); gast.post = m => wirt.welt.hoere(1, m);
  // was sonst zusammen.js 20-mal in der Sekunde erledigt
  const abgleich = () => {
    for (const [ich, du] of [[wirt, gast], [gast, wirt]]) ich.zusammen.andere.set(du.nr, { pos: du.katze.pos, yaw: 0, stand: JSON.parse(JSON.stringify({ ...stand(du), kd: du.welt.kindMelden() })) });
    gast.welt.figurenHoeren(JSON.parse(JSON.stringify(wirt.welt.figuren())));
  };
  wirt.welt.beginne('wirt'); gast.welt.beginne('gast'); abgleich(); wirt.welt.dazu(1);
  const lauf = (s = DT) => { for (let t = 0; t < s - 1e-9; t += DT) { wirt.welt.tiereSchritt(DT); abgleich(); gast.welt.tiereSchritt(DT); wirt.welt.kindSchritt(1); gast.welt.kindSchritt(1); wirt.welt.schmuckSchritt(); gast.welt.schmuckSchritt(); } };
  return { wirt, gast, lauf };
}
// die Maus sitzt beim Gastgeber an dieser Stelle und schnuppert
const mausBei = (g, x, z) => Object.assign(g.maeuse[0], { zustand: 'raus', warte: 99, weg: null, schutz: 0 }).pos.set(x, 0, z);

test('beide sehen die Maus an derselben Stelle', () => {
  const { wirt, gast, lauf } = paar();
  mausBei(wirt, 1, 2); lauf();
  assert.equal(gast.maeuse[0].zustand, 'raus');
  assert.deepEqual([gast.maeuse[0].pos.x, gast.maeuse[0].pos.z], [wirt.maeuse[0].pos.x, wirt.maeuse[0].pos.z]);
});
test('die Maus flieht auch vor der Katze des Mitspielers', () => {
  const { wirt, lauf } = paar([9, 9], [1, 2]);
  mausBei(wirt, 1.8, 2); lauf();
  assert.equal(wirt.maeuse[0].zustand, 'flucht');
});
test('wer sie mit der Pfote fängt, fängt sie für alle – und nur er bekommt sie', () => {
  const { wirt, gast, lauf } = paar([9, 9], [2, 2]);
  mausBei(wirt, 2, 2.3); gast.katze.pos.z = 2; wirt.maeuse[0].schreck = 9; lauf();
  assert.equal(gast.welt.fange(), true); lauf();
  assert.deepEqual([gast.gefangen, wirt.gefangen], [1, 0]);
  assert.equal(wirt.maeuse[0].zustand, 'gefangen'); assert.equal(gast.maeuse[0].zustand, 'gefangen');
  assert.equal(wirt.aufgaben.stand.maus, 1); assert.equal(gast.aufgaben.stand.maus, 1);
  assert.equal(wirt.welt.fange(), false);       // schon weg
  lauf(3);
  assert.equal(wirt.maeuse[0].zustand, 'heim'); assert.ok(gast.meldungen.some(t => t.includes('entwischt')));
  assert.ok(!wirt.meldungen.some(t => t.includes('entwischt')));
});
test('geht der Fänger, entwischt die Maus', () => {
  const { wirt, gast, lauf } = paar([9, 9], [2, 2]);
  mausBei(wirt, 2, 2.3); lauf(); gast.welt.fange();
  wirt.zusammen.andere.clear(); wirt.welt.tiereSchritt(DT);
  assert.equal(wirt.maeuse[0].zustand, 'heim');
});

test('der Hund bellt für alle, die Aufgabe zählt nur einmal', () => {
  const { wirt, gast, lauf } = paar([9, 9], [2, 2]);
  for (const g of [wirt, gast]) g.hunde.push(new Hund(szene, netz.world, netz.R, netz, haus, { etage: 'eg', x: 2, z: 3, runde: [[2, 3]] }));
  gast.welt.figurenHoeren(wirt.welt.figuren());       // erster Abgleich: alte Beller zählen nicht
  lauf(); lauf(0.1);
  assert.equal(wirt.hunde[0].zustand, 'jagd'); assert.equal(wirt.hunde[0].wen, 1);
  assert.equal(gast.hunde[0].zustand, 'jagd');
  assert.deepEqual([wirt.gebellt, gast.gebellt], [1, 1]);
  assert.equal(wirt.aufgaben.stand.hund, 1); assert.equal(gast.aufgaben.stand.hund, 1);
});
test('der Staubsauger ist beim Mitspieler dort, wo er beim Gastgeber ist', () => {
  const { wirt, gast, lauf } = paar();
  const welt = { createRigidBody: () => ({ setNextKinematicTranslation() {} }), createCollider() {} };
  const kette = new Proxy(function () {}, { get: () => () => kette });
  const R = { RigidBodyDesc: kette, ColliderDesc: kette };
  for (const g of [wirt, gast]) g.sauger.push(new Sauger(szene, welt, R, netz, haus, { etage: 'eg', x: 5, z: 5 }));
  gast.sauger[0].pos.set(7, 0, 7);
  lauf(2);
  const [a, b] = [wirt.sauger[0].pos, gast.sauger[0].pos];
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.05, `${a.x},${a.z} ≠ ${b.x},${b.z}`);
});
test('ist das gemeinsame Spiel vorbei, fängt die Maus beim Mitspieler sauber neu an', () => {
  const { wirt, gast, lauf } = paar([9, 9], [2, 2]);
  mausBei(wirt, 2, 2.3); lauf(); gast.welt.fange(); lauf();
  gast.welt.ende();
  assert.equal(gast.maeuse[0].zustand, 'loch');
});

// Eine einfache Oma zum Prüfen: sie tut nichts, hat aber alles, was erzählt wird
const oma = () => ({ yaw: 0, wut: 0, zustand: 'ruhe', tempo: 0, schlagZeit: 0, pusteZeit: 0, weg: null, warte: 0, gesehen: [],
  body: { translation: () => ({ x: 0, y: 0, z: 0 }), setTranslation() {}, setNextKinematicTranslation() {} },
  schritt(dt, katze) { this.gesehen.push(katze); return null; } });

test('beim Mitspieler holt der Hund auch sichtbar zum Bellen aus', () => {
  const { wirt, gast, lauf } = paar([9, 9], [2, 2]);
  for (const g of [wirt, gast]) g.hunde.push(new Hund(szene, netz.world, netz.R, netz, haus, { etage: 'eg', x: 2, z: 3, runde: [[2, 3]] }));
  gast.welt.figurenHoeren(wirt.welt.figuren()); lauf(); lauf(0.1);
  assert.ok(gast.hunde[0].bellAnim > 0);
});
test('Opa kommt auch nach dem gemeinsamen Spiel wieder zu Atem', () => {
  const { wirt, gast, lauf } = paar();
  const [a, b] = [oma(), oma()]; wirt.welt.c.bewohner.push(a); gast.welt.c.bewohner.push(b);
  Object.assign(a, { zustand: 'puste', pusteZeit: 2.5 }); lauf();
  assert.equal(b.pusteZeit, 2.5);
});
test('geht die gejagte Katze, jagt Oma nicht plötzlich eine andere', () => {
  const { wirt } = paar();
  const o = oma(); wirt.welt.c.bewohner.push(o);
  Object.assign(o, { zustand: 'jagd', wut: 80, wen: 1 }); wirt.zusammen.andere.clear();
  wirt.welt.bewohnerSchritt(DT);
  assert.deepEqual([o.zustand, o.wut, o.wen], ['ruhe', 0, 0]);
});
test('macht der Gastgeber Pause, geht es für die anderen weiter – ihn sieht dann keiner', () => {
  const { wirt } = paar([2, 2], [8, 8]);
  wirt.welt.c.pause = () => true;
  const o = oma(); wirt.welt.c.bewohner.push(o); wirt.welt.bewohnerSchritt(DT);
  assert.equal(o.gesehen[0].versteckt, true);
  assert.deepEqual([...wirt.welt.katzen().keys()], [1]);
});

// ---------- Ein Kind für alle ----------
const ort = k => [k.pos.x, k.pos.z, k.art, k.ort];
test('das Kind ist bei allen am selben Ort', () => {
  const { wirt, gast, lauf } = paar();
  wirt.kind.pos.set(4, 0, 5); lauf();
  assert.deepEqual(ort(gast.kind), [4, 5, 'zuhause', 'erde']);
  assert.equal(gast.kind.fremd, true); assert.equal(wirt.kind.fremd, false);
});
test('ruft der Mitspieler, folgt es ihm – und alle sehen, wohin es läuft', () => {
  const { wirt, gast, lauf } = paar();
  lauf(); gast.welt.kindUebernehmen();
  assert.deepEqual([gast.kind.fremd, wirt.kind.fremd, gast.gerufen], [false, true, 1]);
  gast.kind.pos.set(7, 0, 7); lauf();
  assert.deepEqual(ort(wirt.kind), [7, 7, 'folgt', 'erde']);
});
test('der Gastgeber kann es zurückrufen', () => {
  const { wirt, gast, lauf } = paar();
  lauf(); gast.welt.kindUebernehmen(); lauf();
  wirt.welt.kindUebernehmen();
  assert.deepEqual([wirt.kind.fremd, gast.kind.fremd, wirt.gerufen], [false, true, 1]);
});
test('es fliegt mit auf den Planeten und hat dort bei allen den Atemanzug an', () => {
  const { wirt, gast, lauf } = paar();
  lauf(); gast.welt.kindUebernehmen();
  Object.assign(gast.kind, { art: 'bord', ort: 'glibbon' }); lauf();
  assert.deepEqual([wirt.kind.art, wirt.kind.ort, wirt.kind.anzug.an], ['bord', 'glibbon', true]);
});
test('wer dazukommt, findet das Kind dort, wo es gerade ist', () => {
  const { wirt, gast } = paar();
  Object.assign(wirt.kind, { art: 'wartet', ort: 'aurelia' }); wirt.kind.pos.set(2, 0, 9);
  wirt.welt.dazu(1);
  assert.deepEqual(ort(gast.kind), [2, 9, 'wartet', 'aurelia']);
});
test('ist es wieder zu Hause, passt der Gastgeber darauf auf', () => {
  const { wirt, gast, lauf } = paar();
  lauf(); gast.welt.kindUebernehmen(); gast.kind.art = 'zuhause'; lauf();
  assert.deepEqual([wirt.kind.fremd, gast.kind.fremd], [false, true]);
});
test('geht die Katze, der es folgt: auf der Erde ist es daheim, auf einem Planeten wartet es', () => {
  for (const [wo, soll] of [['erde', 'zuhause'], ['glibbon', 'wartet']]) {
    const { wirt, gast, lauf } = paar();
    lauf(); gast.welt.kindUebernehmen(); gast.kind.ort = wo; lauf();
    wirt.zusammen.andere.clear(); wirt.welt.kindSchritt(DT);
    assert.deepEqual([wirt.kind.fremd, wirt.kind.art, wirt.kind.ort], [false, soll, wo]);
  }
});
test('nach dem gemeinsamen Spiel hat der Mitspieler wieder sein eigenes Kind zu Hause', () => {
  const { wirt, gast, lauf } = paar();
  wirt.kind.ort = 'glibbon'; wirt.kind.art = 'wartet'; lauf();
  gast.welt.ende();
  assert.deepEqual([gast.kind.fremd, gast.kind.art, gast.kind.ort, gast.kind.anzug.an], [false, 'zuhause', 'erde', false]);
});
test('geht die Katze mit dem Kind an Bord, übernimmt eine, die auch in der Rakete sitzt', () => {
  const { wirt, gast, lauf } = paar();
  lauf(); gast.welt.kindUebernehmen(); gast.kind.art = 'bord'; lauf();
  wirt.welt.c.raum.frei = false; wirt.zusammen.andere.clear(); wirt.welt.kindSchritt(DT);
  assert.deepEqual([wirt.kind.fremd, wirt.kind.art], [false, 'bord']);
});
test('bleibt es auf einem Planeten allein zurück, ist es wieder groß und hat den Anzug an', () => {
  const { wirt, gast, lauf } = paar();
  lauf(); gast.welt.kindUebernehmen(); Object.assign(gast.kind, { art: 'rampe', ort: 'glibbon' }); gast.kind.m.wurzel.scale.setScalar(0.5); lauf();
  wirt.zusammen.andere.clear(); wirt.welt.kindSchritt(DT);
  assert.deepEqual([wirt.kind.art, wirt.kind.m.wurzel.scale.x, wirt.kind.anzug.an], ['wartet', 1, true]);
});
test('das Kind rettet nur die Katze, die selbst gejagt wird', () => {
  const { wirt, gast, lauf } = paar();
  const [a, b] = [oma(), oma()]; wirt.welt.c.bewohner.push(a); gast.welt.c.bewohner.push(b);
  a.wen = 1; lauf();
  assert.deepEqual([wirt.welt.meineJaeger().length, gast.welt.meineJaeger().length], [0, 1]);
});

// ---------- Die Planeten ----------
function planet(id) {
  if (id === 'glibbon') return { bewohner: [oma()], maeuse: [new Maus(szene, netz, haus, { etage: 'eg', x: 0, z: 0 })], hunde: [] };
  // Goldplanet: drei Plätze, an denen Schmuck liegen kann
  const p = { bewohner: [], maeuse: [], hunde: [], schatz: [],
    verteilen(runde) { p.runde = runde; p.schatz = [0, 1, 2].map(i => ({ i, da: true })); },
    nehmen(s) { s.da = false; } };
  p.verteilen(); return p;
}
const fliege = (g, ort) => { g.raum.ort = ort; if (ort !== 'erde') g.raum.baue(ort); };
const da = g => g.raum.planeten.aurelia.schatz.map(s => s.da);
const nimm = (g, i) => { const p = g.raum.planeten.aurelia; p.nehmen(p.schatz[i]); g.welt.schmuckGenommen(i); };

test('ist ein Mitspieler auf Glibbon, rechnet der Gastgeber auch dort – ohne selbst hinzufliegen', () => {
  const { wirt, gast, lauf } = paar();
  fliege(gast, 'glibbon'); lauf(0.1);
  assert.equal(wirt.gebaut, 1);
  wirt.raum.planeten.glibbon.bewohner[0].yaw = 2; lauf(0.1);
  assert.equal(gast.raum.planeten.glibbon.bewohner[0].yaw, 2);
});
test('die Aliens jagen die Katze, die den Unsinn gemacht hat, und treffen nur sie', () => {
  const { wirt, gast, lauf } = paar();
  const getroffen = [];
  for (const g of [wirt, gast]) { g.welt.c.getroffen = b => getroffen.push([g.nr, b]); fliege(g, 'glibbon'); }
  lauf(0.1);
  const alien = wirt.raum.planeten.glibbon.bewohner[0];
  alien.aergern = () => { alien.zustand = 'jagd'; alien.wut = 80; return true; };
  gast.welt.aergern({ x: 0, y: 0, z: 0 }, 60, true);
  assert.equal(alien.wen, 1);
  alien.schritt = (dt, katze) => (alien.ziel = katze, 'treffer'); wirt.welt.bewohnerSchritt(DT);
  assert.equal(alien.ziel.pos.x, gast.katze.pos.x);
  assert.deepEqual(getroffen, [[1, gast.raum.planeten.glibbon.bewohner[0]]]);
  lauf();
  assert.equal(gast.welt.meineJaeger().length, 1); assert.equal(wirt.welt.meineJaeger().length, 0);
});
test('die Aliens sehen keine Katze, die woanders ist', () => {
  const { wirt, gast, lauf } = paar();
  fliege(gast, 'glibbon'); lauf(0.1);
  const alien = wirt.raum.planeten.glibbon.bewohner[0];
  wirt.welt.bewohnerSchritt(DT);
  assert.equal(alien.gesehen.at(-1).versteckt, true);      // der Gastgeber ist zu Hause
});
test('die Alienmaus sehen alle, und der Mitspieler kann sie fangen', () => {
  const { wirt, gast, lauf } = paar([9, 9], [2, 2]);
  fliege(gast, 'glibbon'); lauf(0.1);
  const [w, g] = [wirt, gast].map(x => x.raum.planeten.glibbon.maeuse[0]);
  Object.assign(w, { zustand: 'raus', warte: 99, weg: null, schutz: 0, schreck: 9 }).pos.set(2, 0, 2.3); gast.katze.pos.z = 2; lauf();
  assert.equal(g.pos.z, w.pos.z);
  assert.equal(gast.welt.fange(), true); lauf();
  assert.deepEqual([g.zustand, gast.gefangen, wirt.gefangen], ['gefangen', 1, 0]);
});
test('aufgehobener Schmuck verschwindet bei allen, auch bei wem erst später landet', () => {
  const { wirt, gast, lauf } = paar();
  fliege(gast, 'aurelia'); lauf(0.1); nimm(gast, 1); lauf(0.1);
  fliege(wirt, 'aurelia'); lauf(0.1);
  assert.deepEqual(da(wirt), [true, false, true]);
  nimm(wirt, 0); lauf(0.1);
  assert.deepEqual(da(gast), [false, false, true]);
  assert.equal(gast.raum.planeten.aurelia.runde, wirt.raum.planeten.aurelia.runde);   // überall dasselbe Stück
});
test('war keine Katze mehr auf dem Goldplaneten, liegt wieder überall Schmuck', () => {
  const { gast, lauf } = paar();
  fliege(gast, 'aurelia'); lauf(0.1); nimm(gast, 2); lauf(0.1);
  fliege(gast, 'erde'); lauf(0.1); fliege(gast, 'aurelia'); lauf(0.1);
  assert.deepEqual(da(gast), [true, true, true]);
});
test('nach dem gemeinsamen Spiel stehen auch die Aliens wieder allein da', () => {
  const { wirt, gast, lauf } = paar();
  for (const g of [wirt, gast]) fliege(g, 'glibbon');
  lauf(0.1); wirt.raum.planeten.glibbon.maeuse[0].zustand = 'raus'; lauf(0.1);
  gast.welt.ende();
  assert.equal(gast.raum.planeten.glibbon.maeuse[0].zustand, 'loch');
});
test('wird Glibbon erst später gebaut, liegen dort schon die Scherben', () => {
  const { wirt } = paar();
  const weg = [], vase = { id: 'vase:300:0:1' };
  wirt.welt.c.scherben = { zerspringen: d => { weg.push(d.id); return { x: 0, y: 0, z: 0 }; } };
  wirt.welt.zerstoere(vase.id, false);
  wirt.welt.c.bau.dyn.push(vase); wirt.welt.neueSachen([vase]);
  assert.deepEqual(weg, [vase.id]);
});
test('nach dem gemeinsamen Spiel jagen die Aliens nicht die falsche Katze weiter', () => {
  const { wirt, gast, lauf } = paar();
  for (const g of [wirt, gast]) fliege(g, 'glibbon');
  lauf(0.1);
  Object.assign(wirt.raum.planeten.glibbon.bewohner[0], { zustand: 'jagd', wut: 80, wen: 0 }); lauf(0.1);
  gast.welt.ende();
  const alien = gast.raum.planeten.glibbon.bewohner[0];
  assert.deepEqual([alien.zustand, alien.wut], ['ruhe', 0]);
});

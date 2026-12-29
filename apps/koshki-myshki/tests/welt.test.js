// Zusammen spielen: ein Gastgeber und ein Mitspieler, ohne Netz und ohne 3D-Bild.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Welt } from '../js/welt.js';
import { Fortschritt } from '../js/fortschritt.js';
import { Maus } from '../js/tiere.js';
import { Hund } from '../js/hund.js';
import { Sauger } from '../js/sauger.js';
import { GLTFLoader } from '../vendor/three.js';
GLTFLoader.prototype.load = () => {};          // das Hundemodell braucht es hier nicht

const DT = 1 / 60;
const netz = { zelle: () => 0, frei: [true], pfad: (e, x, z, e2, zx, zz) => [{ x: zx, y: 0, z: zz }],
  world: { castRay: () => null }, R: { Ray: class {}, QueryFilterFlags: {} } };
const haus = { etagen: [{ id: 'eg', y: 0 }] };
const szene = { add() {} };

// Ein Gerät mit allem, was die Welt braucht
function geraet(nr, x, z) {
  const pos = { x, y: 0.18, z };
  const katze = { pos, get fuesse() { return { x: pos.x, y: pos.y - 0.18, z: pos.z }; }, yaw: 0, versteckt: false, gesundheit: { verwundbar: true } };
  const g = { nr, katze, gefangen: 0, meldungen: [], aufgaben: new Fortschritt(null),
    maeuse: [new Maus(szene, netz, haus, { etage: 'eg', x: 0, z: 0 })], hunde: [], sauger: [] };
  g.zusammen = { nr, andere: new Map(), ereignis: (m, an) => g.post(JSON.parse(JSON.stringify(m)), an) };
  const sachen = { beginne() {}, ende() {}, stand: () => [], uebernimm() {} };
  g.welt = new Welt({ zusammen: g.zusammen, sachen, aquarium: { umgekippte: () => [], kippe() {} }, bewohner: [], maeuse: g.maeuse, hunde: g.hunde, sauger: g.sauger,
    bau: { dyn: [] }, aufgaben: g.aufgaben, katze, raum: { ort: 'erde', frei: true }, ton: { wuff() {} },
    meldung: t => g.meldungen.push(t), gefangen: () => { g.gefangen++; g.aufgaben.melde('maus'); }, mausRaus() {}, hundBellt() { g.gebellt = (g.gebellt || 0) + 1; } });
  return g;
}
const stand = g => ({ p: [g.katze.pos.x, g.katze.pos.y, g.katze.pos.z], y: 0, s: true, o: 'erde', v: false, vw: true });
// Gastgeber (Katze 0) und Mitspieler (Katze 1) verbinden
function paar(a = [3, 3], b = [8, 8]) {
  const wirt = geraet(0, ...a), gast = geraet(1, ...b);
  wirt.post = m => gast.welt.hoere(0, m); gast.post = m => wirt.welt.hoere(1, m);
  // was sonst zusammen.js 20-mal in der Sekunde erledigt
  const abgleich = () => {
    for (const [ich, du] of [[wirt, gast], [gast, wirt]]) ich.zusammen.andere.set(du.nr, { pos: du.katze.pos, yaw: 0, stand: stand(du) });
    gast.welt.figurenHoeren(JSON.parse(JSON.stringify(wirt.welt.figuren())));
  };
  wirt.welt.beginne('wirt'); gast.welt.beginne('gast'); abgleich(); wirt.welt.dazu(1);
  const lauf = (s = DT) => { for (let t = 0; t < s - 1e-9; t += DT) { wirt.welt.tiereSchritt(DT); abgleich(); gast.welt.tiereSchritt(DT); } };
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

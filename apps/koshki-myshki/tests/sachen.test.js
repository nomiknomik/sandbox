// Zusammen spielen: verschobene und getragene Sachen. Zwei Geräte mit echter Physik, ohne Netz und ohne 3D-Bild.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../vendor/rapier.js';
import { Welt } from '../js/welt.js';
import { Sachen } from '../js/sachen.js';
import { Maul } from '../js/tragen.js';
import { Aquarium } from '../js/aquarium.js';
import { Fortschritt } from '../js/fortschritt.js';
await R.init();
// das Angel-Fenster braucht eine Seite – hier tut es ein Nichts
const nix = new Proxy(function () {}, { get: (_, n) => n === Symbol.toPrimitive ? () => '' : nix, apply: () => nix, set: () => true });
globalThis.document = nix;

const DT = 1 / 60;
const BALL = 'ball:1:0:1';

// Ein Gerät: Boden, ein Ball und eine Katze
function geraet(nr, x, z) {
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.createCollider(R.ColliderDesc.cuboid(20, 0.5, 20).setTranslation(0, -0.5, 0));
  world.createCollider(R.ColliderDesc.cuboid(5, 0.5, 5).setTranslation(300, -0.5, 0));     // Boden auf dem Planeten
  const dyn = [];
  const stelle = (id, sx, sy, sz) => {
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(sx, sy + 0.1, sz).setLinearDamping(1));
    const col = world.createCollider(R.ColliderDesc.cuboid(0.1, 0.1, 0.1).setFriction(0.8), body);
    const d = { id, body, col, k: { tragbar: true, name: 'Ball', emoji: '⚽' }, prev: 0 }; dyn.push(d); return d;
  };
  stelle(BALL, 1, 0, 1);
  const pos = { x, y: 0.18, z };
  const katze = { pos, get fuesse() { return { x: pos.x, y: pos.y - 0.18, z: pos.z }; }, yaw: 0, tempo: 0 };
  const g = { nr, world, dyn, katze, daheim: false, andere: new Map(), aufgaben: new Fortschritt(null) };
  g.maul = new Maul({ katze, bau: { dyn }, R, meldung() {}, schalk() {}, aufgaben: g.aufgaben,
    landkarte: { geheimDaheim: () => g.daheim }, angefasst: d => g.sachen.angefasst(d) });
  g.sachen = new Sachen({ dyn, R, katze, maul: g.maul, andere: g.andere, nr: () => nr, stelle: (typ, x, y, z) => stelle(`${typ}:${x}:${y}:${z}`, x, y, z) });
  g.zusammen = { nr, andere: g.andere, ereignis: (m, an) => g.post(JSON.parse(JSON.stringify(m)), an) };
  g.sachen.c.sende = m => g.welt.sache(m);
  g.welt = new Welt({ zusammen: g.zusammen, sachen: g.sachen, aquarium: { umgekippte: () => [], kippe() {} }, bewohner: [], maeuse: [], hunde: [], sauger: [],
    bau: { dyn }, aufgaben: g.aufgaben, katze, raum: { ort: 'erde', frei: true } });
  return g;
}
const stand = g => ({ p: [g.katze.pos.x, g.katze.pos.y, g.katze.pos.z], y: g.katze.yaw, s: true, o: 'erde', g: g.maul.beute?.id });
const wo = (g, id = BALL) => g.dyn.find(d => d.id === id).body.translation();
const nah = (a, b, was) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.05, `${was}: ${a.x},${a.y},${a.z} ≠ ${b.x},${b.y},${b.z}`);

// Gastgeber (Katze 0) und Mitspieler (Katze 1)
function paar(vorher = () => {}) {
  const wirt = geraet(0, 5, 5), gast = geraet(1, -5, -5);
  const abgleich = () => { for (const [ich, du] of [[wirt, gast], [gast, wirt]]) ich.andere.set(du.nr, { pos: du.katze.pos, yaw: du.katze.yaw, stand: stand(du) }); };
  const lauf = (s = DT) => {
    for (let t = 0; t < s - 1e-9; t += DT) {
      for (const g of [wirt, gast]) { g.maul.schritt(); g.world.step(); }
      abgleich();
      for (const g of [wirt, gast]) g.sachen.schritt(DT);
    }
  };
  wirt.post = m => gast.welt.hoere(0, m); gast.post = m => wirt.welt.hoere(1, m);
  vorher(wirt, gast, () => { for (let i = 0; i < 60; i++) wirt.world.step(); });
  wirt.welt.beginne('wirt'); gast.welt.beginne('gast'); abgleich(); wirt.welt.dazu(1);
  lauf(1);
  return { wirt, gast, lauf };
}
const stupse = (g, id = BALL) => { const d = g.dyn.find(d => d.id === id); g.sachen.angefasst(d); d.body.applyImpulse({ x: 3 * d.body.mass(), y: 0, z: 0 }, true); };

test('was der Gastgeber schubst, liegt beim Mitspieler am selben Platz', () => {
  const { wirt, gast, lauf } = paar();
  stupse(wirt); lauf(4);
  assert.ok(wo(wirt).x > 1.5); nah(wo(gast), wo(wirt), 'Ball');
});
test('was der Mitspieler schubst, liegt beim Gastgeber am selben Platz', () => {
  const { wirt, gast, lauf } = paar();
  stupse(gast); lauf(4);
  assert.ok(wo(gast).x > 1.5); nah(wo(wirt), wo(gast), 'Ball');
});

// die Katze stellt sich vor den Ball und packt zu
const nimm = g => { Object.assign(g.katze.pos, { x: 1, z: 0.8 }); g.maul.nehmen(); assert.equal(g.maul.beute?.id, BALL); };
const geh = (g, x, z, yaw = 0) => { Object.assign(g.katze.pos, { x, z }); g.katze.yaw = yaw; };

test('Getragenes hängt beim anderen im Maul der richtigen Katze', () => {
  const { wirt, gast, lauf } = paar();
  nimm(gast); geh(gast, 2, -5, Math.PI / 2); lauf(0.2);
  nah(wo(wirt), { x: 2.27, y: 0.24, z: -5 }, 'im Maul');
});
test('Abgelegtes liegt bei beiden dort, und eine Trophäe bleibt eine', () => {
  const { wirt, gast, lauf } = paar();
  nimm(gast); geh(gast, 2, -5); lauf(0.2);
  gast.daheim = true; gast.maul.ablegen(); lauf(3);
  nah(wo(wirt), wo(gast), 'abgelegt'); nah(wo(wirt), { x: 2, y: 0.1, z: -4.73 }, 'vor der Katze');
  assert.equal(wirt.dyn[0].trophae, true);
});
test('was im Maul des anderen hängt, kann man nicht nehmen', () => {
  const { wirt, gast, lauf } = paar();
  nimm(gast); lauf(0.2);
  geh(wirt, 1, 0.8); wirt.maul.nehmen();
  assert.equal(wirt.maul.beute, null);
});
test('greifen beide gleichzeitig zu, behält es der Gastgeber', () => {
  const { wirt, gast, lauf } = paar();
  nimm(wirt); nimm(gast); lauf(0.2);
  assert.equal(wirt.maul.beute?.id, BALL); assert.equal(gast.maul.beute, null);
});
test('geht der Träger, fällt die Sache herunter', () => {
  const { wirt, gast, lauf } = paar();
  nimm(gast); lauf(0.2);
  wirt.andere.clear();
  for (let i = 0; i < 120; i++) { wirt.world.step(); wirt.sachen.schritt(DT); }
  assert.ok(wo(wirt).y < 0.2);
});
test('wer später dazukommt, sieht, was vorher verschoben wurde', () => {
  const { wirt, gast } = paar((wirt, gast, ruhe) => {
    wirt.dyn[0].body.setTranslation({ x: 3, y: 0.1, z: 3 }, true); ruhe();
    gast.dyn[0].body.setTranslation({ x: -2, y: 0.1, z: 0 }, true);      // allein gespielt
  });
  nah(wo(gast), wo(wirt), 'Ball');
});
test('allein Verschobenes beim Mitspieler steht wieder wie beim Gastgeber', () => {
  const { gast } = paar((wirt, gast) => gast.dyn[0].body.setTranslation({ x: -2, y: 0.1, z: 0 }, true));
  nah(wo(gast), { x: 1, y: 0.1, z: 1 }, 'Ball');
});
test('ein Glücksstern, den nur einer gewonnen hat, liegt auch beim anderen', () => {
  const stern = 'gluecksstern:4:0:4';
  const { wirt, gast, lauf } = paar();
  gast.sachen.c.stelle('gluecksstern', 4, 0, 4); lauf(0.1);
  stupse(gast, stern); lauf(4);
  nah(wo(wirt, stern), wo(gast, stern), 'Stern');
});

test('läuft die Katze dagegen, liegt es danach bei beiden gleich', () => {
  const { wirt, gast, lauf } = paar();
  geh(gast, 0.7, 1); gast.katze.tempo = 1; stoss(gast); lauf(4);
  nah(wo(wirt), wo(gast), 'Ball'); assert.ok(wo(wirt).x > 1.5);
});
const stoss = g => { const b = g.dyn[0].body; b.applyImpulse({ x: 3 * b.mass(), y: 0, z: 0 }, true); };

// ---------- Das Aquarium ----------
function mitAquarium(g) {
  const nichts = () => {};
  g.becken = { obj: { userData: {} }, x: 0, y: 0, z: 0, rot: 0, cols: [] };
  g.aquarium = g.welt.c.aquarium = new Aquarium({ katze: g.katze, scene: { add: nichts, remove: nichts }, tropfen: { spritzen: nichts },
    schalk: nichts, meldung: nichts, aergern: nichts, aufgaben: g.aufgaben, umgekippt: i => g.welt.aquariumUm(i) }, [g.becken]);
}
const wirfUm = g => { Object.assign(g.katze.pos, { x: 0, y: 1.3, z: 0 }); for (let i = 0; i < 3; i++) g.aquarium.pfote(); };

test('das umgekippte Aquarium sehen beide', () => {
  for (const wer of ['wirt', 'gast']) {
    const p = paar((wirt, gast) => { mitAquarium(wirt); mitAquarium(gast); });
    wirfUm(p[wer]);
    assert.deepEqual([p.wirt.becken.umgekippt, p.gast.becken.umgekippt], [true, true], `${wer} wirft um`);
    assert.equal(p.gast.aufgaben.stand.aquarium, 1);
    for (const g of [p.wirt, p.gast]) g.aquarium.uhr(30);
    assert.deepEqual([p.wirt.becken.umgekippt, p.gast.becken.umgekippt], [false, false], 'wieder aufgeräumt');
  }
});
test('wer später dazukommt, sieht das umgekippte Aquarium', () => {
  const { gast } = paar((wirt, gast) => { mitAquarium(wirt); mitAquarium(gast); wirfUm(wirt); });
  assert.equal(gast.becken.umgekippt, true);
});

// ---------- Kniffliges (aus dem Code-Review) ----------
test('ein frischer Glücksstern ist sofort bei beiden da, auch im Maul für Nachzügler', () => {
  const stern = 'gluecksstern:4:0:4';
  const p = paar();
  p.gast.sachen.c.stelle('gluecksstern', 4, 0, 4); p.lauf(1);
  assert.ok(p.wirt.dyn.some(d => d.id === stern), 'liegt beim Gastgeber');
  const q = paar(wirt => { wirt.sachen.c.stelle('gluecksstern', 4, 0, 4); Object.assign(wirt.katze.pos, { x: 4, z: 3.8 }); wirt.maul.nehmen(); });
  assert.equal(q.wirt.maul.beute?.id, stern);
  assert.equal(q.gast.dyn.find(d => d.id === stern)?.traeger, 0);
});
test('was das Geschubste anstößt, liegt auch bei beiden gleich', () => {
  const zwei = 'ball:1.5:0:1';
  const { wirt, gast, lauf } = paar((wirt, gast) => { for (const g of [wirt, gast]) g.sachen.c.stelle('ball', 1.5, 0, 1); });
  stupse(gast);      // der erste Ball rollt in den zweiten
  lauf(4);
  nah(wo(wirt, zwei), wo(gast, zwei), 'zweiter Ball');
});
test('direkt wieder an dieselbe Stelle gelegt, liegt es auch beim anderen dort', () => {
  const { wirt, gast, lauf } = paar();
  nimm(gast); lauf(0.2);
  geh(gast, 1, 0.73); gast.maul.ablegen(); lauf(3);
  nah(wo(wirt), wo(gast), 'Ball');
});
test('kommt „abgelegt“ vor dem neuen Katzen-Zettel an, bleibt es abgelegt', () => {
  const { wirt, gast } = paar();
  nimm(gast);
  wirt.andere.set(1, { pos: gast.katze.pos, yaw: 0, stand: stand(gast) }); wirt.sachen.schritt(DT);
  wirt.sachen.hoere({ id: BALL, p: [3, 0.1, 3], q: [0, 0, 0, 1], v: [0, 0, 0] });
  for (let i = 0; i < 30; i++) { wirt.world.step(); wirt.sachen.schritt(DT); }     // der alte Zettel sagt noch «im Maul»
  wirt.andere.clear(); for (let i = 0; i < 60; i++) { wirt.world.step(); wirt.sachen.schritt(DT); }
  nah(wo(wirt), { x: 3, y: 0.1, z: 3 }, 'Ball');
});
test('Punkte und Scherben macht nur, wer es war', () => {
  const { wirt, gast, lauf } = paar();
  assert.equal(gast.sachen.meins(gast.dyn[0]), false, 'beim Mitspieler zählt nur Angefasstes');
  stupse(gast); lauf(0.1);
  assert.deepEqual([gast.sachen.meins(gast.dyn[0]), wirt.sachen.meins(wirt.dyn[0])], [true, false]);
  lauf(4); gast.sachen.ende(); wirt.sachen.ende();
  assert.deepEqual([gast.sachen.meins(gast.dyn[0]), wirt.sachen.meins(wirt.dyn[0])], [true, true], 'allein zählt wieder alles');
});
test('wer am umkippenden Aquarium angelt, hört auf', () => {
  const p = paar((wirt, gast) => { mitAquarium(wirt); mitAquarium(gast); });
  Object.assign(p.gast.katze.pos, { x: 0, y: 0.18, z: 0.5 }); p.gast.aquarium.pfote();
  assert.equal(p.gast.aquarium.angelt, true);
  wirfUm(p.wirt);
  assert.equal(p.gast.aquarium.angelt, false);
});

// ---------- Sachen auf Planeten: es gibt sie erst, wenn der Planet gebaut ist ----------
const VASE = 'ball:300:0:1';
function mitPlanet(g) {
  let gebaut = false;
  g.baue = () => {
    if (gebaut) return; gebaut = true;
    const d = g.sachen.c.stelle('ball', 300, 0, 1); g.sachen.anfang([d]);
  };
  g.sachen.c.baue = g.baue;
}
test('baut der Gastgeber einen Planeten, meldet er dessen Sachen nicht als neu', () => {
  const { wirt, gast, lauf } = paar();
  const gesendet = [], sende = wirt.post; wirt.post = m => { gesendet.push(m); sende(m); };
  mitPlanet(wirt); wirt.baue(); lauf(1);
  assert.deepEqual(gesendet.filter(m => m.e === 'sache'), []);
  assert.equal(gast.dyn.filter(d => d.id === VASE).length, 0);
});
test('wird etwas auf einem noch nicht gebauten Planeten bewegt, entsteht es nur einmal', () => {
  const { wirt, gast, lauf } = paar();
  mitPlanet(wirt); mitPlanet(gast); gast.baue();
  stupse(gast, VASE); lauf(2); wirt.baue();
  assert.equal(wirt.dyn.filter(d => d.id === VASE).length, 1);
});

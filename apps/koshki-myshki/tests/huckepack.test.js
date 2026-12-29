// Zusammen spielen: eine Katze trägt die andere. Ohne Netz und ohne 3D-Bild.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Huckepack } from '../js/huckepack.js';

// Ein Gerät: eine Katze, und was es von den anderen weiß
function geraet(nr, x, z = 0) {
  const pos = { x, y: 0.18, z };
  const katze = { pos, yaw: Math.PI / 2, vy: 0, schub: { x: 0, z: 0 }, amBoden: true, tempo: 0,
    teleport(p) { Object.assign(pos, { x: p.x, y: p.y + 0.23, z: p.z }); this.vy = 0; } };
  const g = { nr, katze, andere: new Map(), ort: 'erde', frei: true, tragbar: true, meldungen: [] };
  g.h = new Huckepack({ katze, andere: () => g.andere, nr: () => nr, ort: () => g.ort, frei: () => g.frei, tragbar: () => g.tragbar, meldung: t => g.meldungen.push(t) });
  return g;
}
// was sonst zusammen.js 20-mal in der Sekunde erledigt
const stand = g => ({ o: g.ort, s: g.frei, ...g.h.melden() });
function abgleich(geraete) {
  for (const ich of geraete) {
    ich.andere.clear();
    for (const du of geraete) if (du !== ich) ich.andere.set(du.nr, { pos: { ...du.katze.pos }, yaw: du.katze.yaw, stand: stand(du) });
  }
}
function lauf(...geraete) { for (let i = 0; i < 4; i++) { abgleich(geraete); for (const g of geraete) { g.h.schritt(); if (g.h.getragen) g.h.haenge(); } } }
const nah = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.5 && Math.abs(a.y - b.y) < 0.3;
// A schaut nach +x, B sitzt direkt davor
const paar = () => { const a = geraet(0, 0), b = geraet(1, 0.4); lauf(a, b); return [a, b]; };

test('die getragene Katze hängt bei beiden am Maul der anderen', () => {
  const [a, b] = paar();
  assert.equal(a.h.maulKnopf(), true); lauf(a, b);
  a.katze.pos.x = 5; lauf(a, b);
  assert.ok(b.h.getragen);
  assert.ok(nah(b.katze.pos, a.katze.pos), 'B ist nicht mitgekommen');
  abgleich([a, b]);
  const puppe = a.andere.get(1); a.h.zeige(a.andere);
  assert.ok(nah(puppe.pos, a.katze.pos), 'A sieht B woanders');
});
test('Springen befreit die getragene Katze', () => {
  const [a, b] = paar();
  a.h.maulKnopf(); lauf(a, b);
  b.h.springen(); assert.equal(b.h.getragen, false); assert.ok(b.katze.vy > 0);
  lauf(a, b);
  assert.equal(a.h.melden().h, undefined); assert.equal(b.h.getragen, false);
  a.katze.pos.x = 9; lauf(a, b);
  assert.ok(!nah(b.katze.pos, a.katze.pos));
});
test('nochmal drücken setzt sie ab, danach kann man sie wieder nehmen', () => {
  const [a, b] = paar();
  a.h.maulKnopf(); lauf(a, b); a.h.maulKnopf(); lauf(a, b);
  assert.equal(b.h.getragen, false);
  b.katze.pos.x = 0.4; b.katze.pos.y = 0.18; lauf(a, b);
  a.h.maulKnopf(); lauf(a, b);
  assert.ok(b.h.getragen);
});
test('nach dem Losstrampeln kann man sie wieder nehmen', () => {
  const [a, b] = paar();
  a.h.maulKnopf(); lauf(a, b); b.h.springen(); lauf(a, b);
  Object.assign(b.katze.pos, { x: 0.4, y: 0.18 }); lauf(a, b);
  a.h.maulKnopf(); lauf(a, b);
  assert.ok(b.h.getragen);
});
test('zu weit weg, hinter mir oder woanders: nichts zu tragen', () => {
  for (const [x, ort] of [[2, 'erde'], [-0.4, 'erde'], [0.4, 'glibbon']]) {
    const a = geraet(0, 0), b = geraet(1, x); b.ort = ort; lauf(a, b);
    assert.equal(a.h.maulKnopf(), false);
  }
});
test('packen sich zwei gleichzeitig, trägt die kleinere Nummer', () => {
  const [a, b] = paar(); b.katze.yaw = -Math.PI / 2; lauf(a, b);
  a.h.maulKnopf(); b.h.maulKnopf(); lauf(a, b);
  assert.deepEqual([a.h.getragen, b.h.getragen, a.h.melden().h, b.h.melden().h], [false, true, 1, undefined]);
});
test('wollen zwei dieselbe Katze, bekommt sie nur eine', () => {
  const a = geraet(0, 0), b = geraet(1, 0.4), c = geraet(2, 0.8); c.katze.yaw = -Math.PI / 2; lauf(a, b, c);
  a.h.maulKnopf(); c.h.maulKnopf(); lauf(a, b, c);
  assert.deepEqual([b.h.getragen, a.h.melden().h, c.h.melden().h], [true, 1, undefined]);
});
test('wer selbst getragen wird oder eine Katze trägt, wird nicht gepackt', () => {
  const a = geraet(0, 0), b = geraet(1, 0.4), c = geraet(2, 0.8); c.katze.yaw = -Math.PI / 2; lauf(a, b, c);
  a.h.maulKnopf(); lauf(a, b, c);
  assert.deepEqual([a.h.melden().h, b.h.getragen], [1, true]);
  assert.equal(c.h.maulKnopf(), false);      // B wird getragen, A trägt
});
test('steigt die Trägerin in die Rakete, oder kann die andere nicht mehr, ist sie frei', () => {
  for (const was of [(a) => a.frei = false, (a, b) => b.tragbar = false, (a, b) => b.frei = false, (a) => a.ort = 'glibbon']) {
    const [a, b] = paar(); a.h.maulKnopf(); lauf(a, b);
    was(a, b); lauf(a, b);
    assert.deepEqual([b.h.getragen, a.h.melden().h], [false, undefined]);
  }
});
test('geht die Trägerin, sitzt die getragene wieder frei', () => {
  const [a, b] = paar(); a.h.maulKnopf(); lauf(a, b);
  b.andere.clear(); b.h.schritt();
  assert.equal(b.h.getragen, false);
});
test('wer nach einer Funkpause noch «ich trage dich» sagt, holt niemanden von weit her', () => {
  const [a, b] = paar(); a.h.maulKnopf(); lauf(a, b);
  b.andere.clear(); b.h.schritt(); b.katze.pos.x = 8;
  lauf(a, b);
  assert.deepEqual([b.h.getragen, a.h.melden().h, b.katze.pos.x], [false, undefined, 8]);
});
test('endet das gemeinsame Spiel, steht die getragene Katze wieder bei der Trägerin auf dem Boden', () => {
  const [a, b] = paar(); a.h.maulKnopf(); lauf(a, b);
  b.h.ende();
  assert.equal(b.h.getragen, false);
  assert.ok(nah(b.katze.pos, a.katze.pos) && b.katze.pos.x === a.katze.pos.x);
});

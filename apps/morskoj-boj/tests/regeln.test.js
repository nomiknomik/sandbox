const test = require('node:test'), assert = require('node:assert');
const R = require('../regeln.js');

const seite = () => ({ schiffe: R.zufallsFlotte(), schuesse: R.gitter() });

test('Treffer: nochmal. Wasser: der andere. Alles versenkt: gewonnen', () => {
  const ziel = { schiffe: [{ len: 2, r: 0, c: 0, senk: false }], schuesse: R.gitter() };
  assert.deepEqual(R.nachSchuss(ziel, R.schiessen(ziel, 5, 5), 0), { sieg: false, dran: 1 });
  assert.deepEqual(R.nachSchuss(ziel, R.schiessen(ziel, 0, 0), 0), { sieg: false, dran: 0 });
  assert.deepEqual(R.nachSchuss(ziel, R.schiessen(ziel, 0, 1), 0), { sieg: true, dran: 0 });
});

test('Neue Akte hat jedes Mal eigene, leere Orden', () => {
  R.akteLeer().orden.erster = 1;
  assert.deepEqual(R.akteLeer().orden, {});
});

test('Der Computer versenkt jede Flotte, ohne ein Feld doppelt zu beschießen', () => {
  for (const stufe of ['matrose', 'admiral']) {
    const ziel = seite();
    let n = 0;
    while (!R.alleVersenkt(ziel) && n < 100) { assert.ok(R.schiessen(ziel, ...R.computerZiel(ziel, stufe))); n++; }
    assert.ok(R.alleVersenkt(ziel), stufe);
  }
});

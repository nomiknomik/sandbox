const test = require('node:test'), assert = require('node:assert');
const R = require('../regeln.js');

test('Alte Spielstände bekommen für neue Waffen den Startwert', () => {
  const m = R.ladeMunition({ banane: 0 });
  assert.equal(m.banane, 0);
  assert.equal(m.panzer, 0);
  assert.equal(m.bazooka, -1);
});

test('Leere oder noch gesperrte Waffen darf man nicht benutzen', () => {
  const m = R.startMunition();
  assert.ok(R.darfBenutzen(m, 'bazooka', 1));
  assert.ok(!R.darfBenutzen(m, 'uboot', 1));
  assert.ok(!R.darfBenutzen({ ...m, trampolin: 0 }, 'trampolin', 9));
});

test('Nochmal schießen: Sieg über Gegner vor Panzer vor Bonus', () => {
  const lage = { lebt: true, teams: 2, neuBesiegt: false, geschossen: true, panzerSchuesse: 0, bonusSchuesse: 0 };
  assert.equal(R.nochEinSchuss(lage), null);
  assert.equal(R.nochEinSchuss({ ...lage, bonusSchuesse: 1 }), 'bonus');
  assert.equal(R.nochEinSchuss({ ...lage, panzerSchuesse: 1, bonusSchuesse: 1 }), 'panzer');
  assert.equal(R.nochEinSchuss({ ...lage, neuBesiegt: true, panzerSchuesse: 1 }), 'besiegt');
  assert.equal(R.nochEinSchuss({ ...lage, neuBesiegt: true, teams: 1 }), null);
});

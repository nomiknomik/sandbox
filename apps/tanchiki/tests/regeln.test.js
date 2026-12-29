const test = require('node:test'), assert = require('node:assert');
const R = require('../regeln.js');

const lage = { duell: false, angriff: false, gegnerIdx: 20, boss: 0, panzer: [{ sp: 0 }] };

test('Vor dem Boss ist das Level noch nicht geschafft', () => {
  assert.ok(!R.levelGeschafft(lage));
  assert.ok(!R.levelGeschafft({ ...lage, boss: 1 }));
  assert.ok(R.levelGeschafft({ ...lage, boss: 2 }));
  assert.ok(!R.levelGeschafft({ ...lage, boss: 2, panzer: [{ sp: -1 }] }));
});

test('Gemerkt wird nur ein laufendes Spiel auf diesem Gerät', () => {
  const S = { opt: {}, phase: 'spiel' };
  assert.ok(R.darfSichern(S, 'lokal'));
  assert.ok(!R.darfSichern(S, 'wirt'));
  assert.ok(!R.darfSichern({ ...S, netz: true }, 'lokal'));
  assert.ok(!R.darfSichern({ ...S, phase: 'gameover' }, 'lokal'));
  assert.ok(!R.darfSichern(null, 'lokal'));
  assert.ok(!R.istVorbei(null));
});

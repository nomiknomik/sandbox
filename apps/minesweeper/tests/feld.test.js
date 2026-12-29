const test = require('node:test'), assert = require('node:assert');
const M = require('../feld.js');

const speicher = () => { const d = {}; return { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = String(v); } }; };

test('Der erste Klick und seine Nachbarn sind nie eine Mine', () => {
  for (let n = 0; n < 50; n++) {
    const f = M.neuesFeld('e');
    M.aufdecken(f, 100);
    assert.equal(f.mine.filter(Boolean).length, 99);
    assert.ok([100, ...M.nachbarn(f, 100)].every(i => !f.mine[i]));
  }
});

test('Zwei falsche Fahnen um eine Zahl: beide Minen gehen auf einmal hoch', () => {
  const f = M.neuesFeld('b'); f.started = true;
  f.mine[0] = f.mine[2] = true; M.zaehleMinen(f);
  M.aufdecken(f, 10);                       // Feld (1,1) zeigt eine 2
  M.fahne(f, 9); M.fahne(f, 11);
  M.aufdecken(f, 10);
  assert.deepEqual(f.knall, [0, 2]);
  assert.ok(f.over && !f.won);
});

test('0 Sekunden ist eine Bestzeit und wird nicht überschrieben', () => {
  const s = speicher();
  assert.ok(M.merkeZeit(s, 'b', 0));
  assert.ok(!M.merkeZeit(s, 'b', 5));
  assert.equal(M.bestzeit(s, 'b'), 0);
  assert.equal(M.liesStufe(s), 'b');
});

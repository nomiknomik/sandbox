const test = require('node:test'), assert = require('node:assert');
const R = require('../regeln.js');

const spiel = (stufe = 3) => R.neuesSpiel([{ n: 'A', fig: '🚗', f: '#000' }, { n: 'B', fig: '🐶', f: '#111', ki: true }], { start: 1500, stufe });
const braun = R.F.map((f, i) => f.g === 'braun' ? i : -1).filter(i => i >= 0);
// Alle 32 Häuser sind verbaut, dazu steht ein Hotel auf einer braunen Straße
function hotelOhneHaeuser(stufe) {
  const st = spiel(stufe); st.dran = 0;
  st.besitz[braun[0]] = { o: 0, h: 5, hyp: false }; st.besitz[braun[1]] = { o: 0, h: 0, hyp: false };
  R.F.map((f, i) => f.t === 's' && f.g !== 'braun' ? i : -1).filter(i => i >= 0).slice(0, 8).forEach(i => st.besitz[i] = { o: 1, h: 4, hyp: false });
  return st;
}

test('Häuser-Vorrat wird beim Notverkauf nie negativ', () => {
  const st = hotelOhneHaeuser(1); st.spieler[0].geld = 0;
  R.zahle(st, 0, 10, -1, 'Test');
  assert.ok(R.vorrat(st).h >= 0);
  assert.equal(st.besitz[braun[0]].h, 0);
  assert.equal(st.spieler[0].geld, 5 * 25 - 10);
});

test('Ein Hotel lässt sich auch ohne freie Häuser verkaufen', () => {
  const st = hotelOhneHaeuser(3), neu = R.anwenden(R.kopie(st), { t: 'abreissen', p: 0, f: braun[0] });
  assert.ok(neu);
  assert.equal(neu.besitz[braun[0]].h, 0);
  assert.equal(neu.spieler[0].geld, st.spieler[0].geld + 125);
});

test('Computer gegen Computer läuft viele Züge ohne hängen zu bleiben', () => {
  const st = spiel();
  for (let n = 0; n < 400 && st.status === 'laeuft'; n++) {
    const p = R.amZug(st), a = R.kiAktion(st);
    assert.ok(a && R.anwenden(st, { ...a, p }), 'Zug ' + n + ' in Phase ' + st.phase);
    assert.ok(R.vorrat(st).h >= 0 && R.vorrat(st).ho >= 0);
  }
});

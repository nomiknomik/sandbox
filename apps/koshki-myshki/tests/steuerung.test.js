import test from 'node:test';
import assert from 'node:assert/strict';
import { folgeBlick, FesteRichtung, tasten } from '../js/steuerregeln.js';

const lauf = (o, sek) => { let blick = o.blick; for (let i = 0; i < sek * 60; i++) blick = folgeBlick({ ruhig: 9, z: 1, x: 0, stufe: 'schnell', ...o, blick, dt: 1 / 60 }); return blick; };

test('beim Laufen schwenkt die Kamera hinter die Katze, auf dem kurzen Weg', () => {
  assert.ok(Math.abs(lauf({ blick: 0, katze: 1.5 }, 4) - 1.5) < 0.05);
  assert.ok(lauf({ blick: 3, katze: -3 }, 4) > 3);                     // über π hinweg, nicht einmal ganz herum
});
test('die Kamera bleibt, wenn man gerade selbst schaut, steht oder „Aus“ gewählt hat', () => {
  for (const o of [{ ruhig: 0.2 }, { z: 0, x: 0 }, { stufe: 'aus' }]) assert.equal(lauf({ blick: 0, katze: 1.5, ...o }, 1), 0);
});
test('rückwärts schwenkt die Kamera hinter die umgekehrte Katze', () => {
  assert.ok(Math.abs(lauf({ blick: 0, katze: Math.PI, z: -1 }, 5) - Math.PI) < 0.05);
});
// Wie im Spiel: Pfeil halten, die Katze läuft in die Laufrichtung, die Kamera folgt ihr.
function spiel() {
  const richtung = new FesteRichtung(), s = { kamera: 0, katze: 0 };
  s.halte = (x, z, sek, selbst = 0) => {
    for (let i = 0; i < sek * 60; i++) {
      s.kamera += selbst / 60;
      const lauf = richtung.lenken(x, z, s.kamera);
      if (x || z) s.katze = lauf + Math.atan2(-x, z);                    // links ist +
      const neu = folgeBlick({ blick: s.kamera, katze: s.katze, x, z, ruhig: selbst ? 0 : 9, stufe: 'schnell', dt: 1 / 60 });
      richtung.mitgedreht(neu - s.kamera); s.kamera = neu;
    }
  };
  return s;
}
const gleich = (a, b) => assert.ok(Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.05, `${a} statt ${b}`);

for (const [name, x, z, ziel] of [['rückwärts', 0, -1, Math.PI], ['seitwärts', 1, 0, -Math.PI / 2], ['schräg', -0.7, -0.7, 3 * Math.PI / 4]]) {
  test(`${name} halten: die Katze läuft geradeaus und die Kamera landet hinter ihr`, () => {
    const s = spiel();
    for (let i = 0; i < 6; i++) { s.halte(x, z, 1); gleich(s.katze, ziel); }
    gleich(s.kamera, ziel);
  });
}
test('eine neue Eingabe zählt wieder von der Kamera aus', () => {
  const s = spiel();
  s.halte(0, -1, 5); s.halte(0, 0, 0.1); s.halte(0, -1, 5);          // loslassen, nochmal: wieder umkehren
  gleich(s.katze, 0);
  s.halte(1, 0, 5);                                                   // anderer Pfeil
  gleich(s.katze, -Math.PI / 2);
});
test('ein wackelnder Joystick ist keine neue Eingabe', () => {
  const s = spiel();
  s.halte(0, -1, 5); s.halte(0.1, -0.8, 5);
  gleich(s.katze, Math.PI + Math.atan2(0.1, 0.8));                  // nur ein bisschen nach rechts
});
test('wer beim Laufen selbst schaut, lenkt die Katze mit', () => {
  const s = spiel();
  s.halte(0, 1, 1); s.halte(0, 1, 1, 0.5);                            // eine Sekunde lang die Kamera drehen
  gleich(s.katze, 0.5);
});
test('neue Belegung: Pfeile laufen, WASD schauen', () => {
  const t = tasten(new Set(['ArrowUp', 'ArrowLeft', 'KeyD', 'KeyS']), 'pfeile');
  assert.deepEqual(t, { x: -1, z: 1, dreh: 1, neig: -1 });
});
test('alte Belegung: WASD und Pfeile laufen', () => {
  assert.deepEqual(tasten(new Set(['KeyW', 'ArrowRight']), 'wasd'), { x: 1, z: 1, dreh: 0, neig: 0 });
});

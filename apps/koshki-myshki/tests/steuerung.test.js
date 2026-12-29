import test from 'node:test';
import assert from 'node:assert/strict';
import { folgeBlick, tasten } from '../js/steuerregeln.js';

const lauf = (o, sek) => { let blick = o.blick; for (let i = 0; i < sek * 60; i++) blick = folgeBlick({ ruhig: 9, z: 1, x: 0, stufe: 'schnell', ...o, blick, dt: 1 / 60 }); return blick; };

test('beim Laufen schwenkt die Kamera hinter die Katze, auf dem kurzen Weg', () => {
  assert.ok(Math.abs(lauf({ blick: 0, katze: 1.5 }, 4) - 1.5) < 0.05);
  assert.ok(lauf({ blick: 3, katze: -3 }, 4) > 3);                     // über π hinweg, nicht einmal ganz herum
});
test('die Kamera bleibt, wenn man gerade selbst schaut, steht, rückwärts läuft oder „Aus“ gewählt hat', () => {
  for (const o of [{ ruhig: 0.2 }, { z: 0, x: 0 }, { z: -1 }, { stufe: 'aus' }]) assert.equal(lauf({ blick: 0, katze: 1.5, ...o }, 1), 0);
});
test('neue Belegung: Pfeile laufen, WASD schauen', () => {
  const t = tasten(new Set(['ArrowUp', 'ArrowLeft', 'KeyD', 'KeyS']), 'pfeile');
  assert.deepEqual(t, { x: -1, z: 1, dreh: 1, neig: -1 });
});
test('alte Belegung: WASD und Pfeile laufen', () => {
  assert.deepEqual(tasten(new Set(['KeyW', 'ArrowRight']), 'wasd'), { x: 1, z: 1, dreh: 0, neig: 0 });
});

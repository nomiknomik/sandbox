import test from 'node:test';
import assert from 'node:assert/strict';
import { UMLAUF, neuerUmlauf, umlaufRegel, kreisen } from '../js/umlauf.js';

const orte = [{ id: 'glibbon', r: 40, p: { x: 0, y: 0, z: 0 } }, { r: 80, p: { x: 500, y: 0, z: 0 } }];   // der zweite: Gasplanet ohne id
const bei = hoch => ({ x: 0, y: 0, z: -(40 + hoch) });
const ruhe = { lenkt: false, turbo: false, ziel: null };

test('Wer nah genug an einen Planeten kommt, kreist von selbst', () => {
  const u = neuerUmlauf();
  assert.equal(umlaufRegel(u, orte, bei(UMLAUF.beginn + 2), ruhe), null);
  assert.equal(umlaufRegel(u, orte, bei(UMLAUF.beginn - 1), ruhe), 'beginnt');
  assert.equal(u.id, 'glibbon');
  assert.equal(umlaufRegel(u, orte, bei(UMLAUF.hoehe), ruhe), null);
  assert.equal(u.id, 'glibbon');
});

test('Gasplaneten haben keine Umlaufbahn', () => {
  const u = neuerUmlauf();
  assert.equal(umlaufRegel(u, orte, { x: 500, y: 0, z: -90 }, ruhe), null);
  assert.equal(u.id, null);
});

for (const [was, ein] of [['Lenken', { ...ruhe, lenkt: true }], ['Turbo', { ...ruhe, turbo: true }], ['ein neues Autopilot-Ziel', { ...ruhe, ziel: 'erde' }]])
  test(`${was} verlässt die Umlaufbahn, und sie beginnt erst weiter weg wieder`, () => {
    const u = neuerUmlauf();
    umlaufRegel(u, orte, bei(10), ruhe);
    assert.equal(umlaufRegel(u, orte, bei(6), ein), 'verlassen');
    assert.equal(umlaufRegel(u, orte, bei(8), ruhe), null);
    assert.equal(u.id, null);
    umlaufRegel(u, orte, bei(UMLAUF.frei + 1), ruhe);
    assert.equal(umlaufRegel(u, orte, bei(10), ruhe), 'beginnt');
  });

test('Beim Lenken oder mit Turbo wird man nicht eingefangen', () => {
  const u = neuerUmlauf();
  assert.equal(umlaufRegel(u, orte, bei(10), { ...ruhe, lenkt: true }), null);
  assert.equal(umlaufRegel(u, orte, bei(10), { ...ruhe, turbo: true }), null);
});

test('Nach dem Abheben fängt der Startplanet nicht sofort wieder ein', () => {
  const u = neuerUmlauf('glibbon');
  assert.equal(umlaufRegel(u, orte, bei(13), ruhe), null);
  umlaufRegel(u, orte, bei(UMLAUF.frei + 1), ruhe);
  assert.equal(umlaufRegel(u, orte, bei(13), ruhe), 'beginnt');
});

test('Wer den Planeten als Autopilot-Ziel antippt, kommt wieder in seine Umlaufbahn', () => {
  const u = neuerUmlauf('glibbon');
  assert.equal(umlaufRegel(u, orte, bei(13), { ...ruhe, ziel: 'glibbon' }), 'beginnt');
});

test('Kreisen: die Rakete sinkt auf die Bahnhöhe, fliegt herum und schaut am Boden entlang', () => {
  let pos = bei(UMLAUF.beginn), blick = { x: 0, y: 0, z: 1 };       // Nase zeigt genau auf den Planeten
  const start = pos;
  for (let i = 0; i < 600; i++) ({ pos, blick } = kreisen(pos, blick, orte[0].p, 40, 1 / 30));
  const d = Math.hypot(pos.x, pos.y, pos.z);
  assert.ok(Math.abs(d - 40 - UMLAUF.hoehe) < 0.1, `Höhe ${d - 40}`);
  assert.ok(Math.abs(blick.x * pos.x + blick.y * pos.y + blick.z * pos.z) / d < 0.01, 'Nase zeigt entlang der Oberfläche');
  assert.ok(Math.hypot(pos.x - start.x, pos.z - start.z) > 30, 'ist weitergeflogen');
  assert.ok([pos.x, pos.y, pos.z, blick.x].every(Number.isFinite));
});

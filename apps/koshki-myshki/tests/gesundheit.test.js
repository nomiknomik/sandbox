import test from 'node:test';
import assert from 'node:assert/strict';
import { Gesundheit, VOLL } from '../js/gesundheit.js';

const warte = (g, s) => { for (let t = 0; t < s; t += 1 / 60) g.schritt(1 / 60); };

test('Treffer kostet ein Herz, danach ist kurz Schonzeit', () => {
  const g = new Gesundheit();
  assert.equal(g.treffer(), 'aua'); assert.equal(g.herzen, VOLL - 1);
  assert.equal(g.treffer(), 'geschont'); assert.equal(g.herzen, VOLL - 1);
});
test('nach der Schonzeit zählt auch der zweite Treffer (Fehler bis v0.14)', () => {
  const g = new Gesundheit(); g.treffer(); warte(g, 2.6);
  assert.equal(g.verwundbar, true); assert.equal(g.treffer(), 'aua'); assert.equal(g.herzen, VOLL - 2);
});
test('keine Herzen mehr → ohnmächtig, Aufwachen füllt alles auf', () => {
  const g = new Gesundheit(); assert.equal(g.treffer(VOLL), 'ohnmacht'); assert.equal(g.herzen, 0);
  g.aufwachen(); assert.equal(g.herzen, VOLL); assert.equal(g.verwundbar, false); warte(g, 2.1); assert.equal(g.verwundbar, true);
});
test('Heilen geht nie über das Maximum und meldet nur echte Änderungen', () => {
  const g = new Gesundheit(); let n = 0; g.geaendert = () => n++;
  g.heilen(); assert.equal(g.herzen, VOLL); assert.equal(n, 0);
  g.treffer(2); g.heilen(); assert.equal(g.herzen, VOLL - 1); assert.equal(n, 2);
});

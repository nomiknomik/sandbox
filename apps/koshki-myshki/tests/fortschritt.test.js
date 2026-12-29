import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { Fortschritt, AUFGABEN } from '../js/fortschritt.js';

const speicher = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };

test('zählt bis zum Ziel, meldet einmal „geschafft“ und merkt es sich', () => {
  const s = speicher(), f = new Fortschritt(s), fertig = []; f.geschafft = a => fertig.push(a.id);
  const a = AUFGABEN.find(a => a.id === 'vase'); for (let i = 0; i < a.ziel + 2; i++) f.melde('vase');
  assert.deepEqual(fertig, ['vase']); assert.equal(new Fortschritt(s).anzahl, 1);
});
test('einmal() zählt jedes Versteck nur einmal', () => {
  const f = new Fortschritt(speicher()); f.einmal('verstecke', 'Sofa'); f.einmal('verstecke', 'Sofa'); f.einmal('verstecke', 'Bett');
  assert.equal(f.stand.verstecke, 2);
});
test('„von vorn“ vergisst auch Entdeckungen (Fehler bis v0.14)', () => {
  const f = new Fortschritt(speicher());
  assert.equal(f.erstesMal('gang:A'), true); assert.equal(f.erstesMal('gang:A'), false); f.einmal('geheimgang', 'A');
  f.vonVorn(); assert.equal(f.anzahl, 0); assert.equal(f.erstesMal('gang:A'), true); f.einmal('geheimgang', 'A'); assert.equal(f.stand.geheimgang, 1);
});
test('ohne Speicher (privater Modus) läuft das Spiel trotzdem', () => { const f = new Fortschritt(null); f.melde('vase'); assert.equal(f.stand.vase, 1); });
test('jede gemeldete Aufgabe gibt es, und jede Aufgabe wird irgendwo gemeldet', () => {
  const ordner = new URL('../js/', import.meta.url), text = readdirSync(ordner).map(d => readFileSync(new URL(d, ordner), 'utf8')).join('\n');
  const gemeldet = new Set([...text.matchAll(/\.(?:melde|einmal)\('(\w+)'/g)].map(m => m[1])), ids = AUFGABEN.map(a => a.id);
  for (const id of gemeldet) assert.ok(ids.includes(id), `Aufgabe „${id}“ fehlt in der Liste`);
  for (const id of ids) assert.ok(gemeldet.has(id), `Aufgabe „${id}“ wird nie gemeldet`);
});

test('zusammen spielen: der Mitspieler meldet an den Gastgeber und behält seinen eigenen Stand', () => {
  const s = speicher(), gast = new Fortschritt(s), wirt = new Fortschritt(speicher()), fertig = [];
  gast.melde('maus'); gast.geschafft = a => fertig.push(a.id);
  gast.gemeinsam((art, ...w) => wirt[art](...w));
  gast.uebernimm(wirt.stand);                  // Stand beim Dazukommen
  gast.melde('schlafen'); gast.einmal('verstecke', 'Sofa');
  assert.equal(wirt.anzahl, 1); assert.equal(wirt.stand.verstecke, 1);
  gast.uebernimm(wirt.stand);
  assert.deepEqual(fertig, ['schlafen']); assert.equal(gast.anzahl, 1);
  gast.allein();
  assert.equal(gast.anzahl, 0); assert.equal(gast.stand.maus, 1); assert.equal(new Fortschritt(s).stand.maus, 1);
});

test('zusammen geschafft: die Krone bleibt nicht fürs Alleinspielen', () => {
  const gast = new Fortschritt(speicher()); let abgesetzt = 0; gast.neuBegonnen = () => abgesetzt++;
  gast.gemeinsam(() => {}); gast.uebernimm(Object.fromEntries(AUFGABEN.map(a => [a.id, a.ziel])));
  gast.allein(); assert.equal(abgesetzt, 1);
});

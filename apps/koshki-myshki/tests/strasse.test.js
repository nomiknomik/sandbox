import test from 'node:test';
import assert from 'node:assert/strict';
import { Strasse } from '../js/strasse.js';
import { PLAN } from '../js/plan.js';
import { Fortschritt } from '../js/fortschritt.js';

const ZX = (PLAN.zebra.x0 + PLAN.zebra.x1) / 2, AX = (PLAN.ampel.x0 + PLAN.ampel.x1) / 2, N = PLAN.strasse.z1 + 0.5, S = PLAN.strasse.z0 - 0.5, MITTE = (PLAN.strasse.z0 + PLAN.strasse.z1) / 2 + 1;       // von Norden her auf der Straße
function aufbau() {
  const p = { x: ZX, y: 0, z: N }, verkehr = { fussGruen: false, unachtsam: false, schritt: () => ({}) }, aufgaben = new Fortschritt(null), texte = [];
  const s = new Strasse({ katze: { fuesse: p, gesundheit: { verwundbar: true } }, aufgaben, meldung: t => texte.push(t) }, verkehr, () => {});
  let zeit = 100; return { p, verkehr, aufgaben, texte, tick(z, blick = 0, sek = 0.1) { p.z = z; zeit += sek; s.schritt(sek, zeit, blick, []); } };
}
const RECHTS = Math.PI / 2, LINKS = -Math.PI / 2;

test('erst links und rechts schauen → Autos passen auf, Aufgabe Zebrastreifen zählt', () => {
  const a = aufbau(); a.tick(N, LINKS); a.tick(N, RECHTS); a.tick(MITTE); assert.equal(a.verkehr.unachtsam, false); a.tick(S); assert.equal(a.aufgaben.stand.zebra, 1);
});
test('ohne Schauen sehen die Autos die Katze zu spät', () => { const a = aufbau(); a.tick(N, LINKS); a.tick(MITTE); assert.equal(a.verkehr.unachtsam, true); a.tick(S); assert.equal(a.verkehr.unachtsam, false); });
test('ein Blick zählt nur 8 Sekunden', () => { const a = aufbau(); a.tick(N, LINKS); a.tick(N, RECHTS); a.tick(N, 0, 9); a.tick(MITTE); assert.equal(a.verkehr.unachtsam, true); });
test('Ampel zählt nur bei Grün', () => {
  const rot = aufbau(); rot.p.x = AX; rot.tick(N); rot.tick(MITTE); rot.tick(S); assert.equal(rot.aufgaben.stand.ampel, undefined);
  const gruen = aufbau(); gruen.p.x = AX; gruen.verkehr.fussGruen = true; gruen.tick(N); gruen.tick(MITTE); gruen.tick(S); assert.equal(gruen.aufgaben.stand.ampel, 1);
});
test('umkehren zählt nicht', () => { const a = aufbau(); a.tick(N); a.tick(MITTE); a.tick(N); assert.equal(a.aufgaben.stand.zebra, undefined); });

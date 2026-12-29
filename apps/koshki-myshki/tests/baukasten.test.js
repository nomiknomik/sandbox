import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { minus, wandTeile } from '../js/baukasten.js';
import { OEFFNUNG } from '../js/katalog.js';

const flaeche = l => l.reduce((s, r) => s + (r.x1 - r.x0) * (r.z1 - r.z0), 0), fast = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test('Loch im Boden: 4 Stücke, Fläche stimmt', () => { const r = minus([{ x0: 0, x1: 4, z0: 0, z1: 4 }], { x0: 1, x1: 2, z0: 1, z1: 2 }); assert.equal(r.length, 4); fast(flaeche(r), 15); });
test('Loch daneben oder am Rand', () => { const b = [{ x0: 0, x1: 4, z0: 0, z1: 4 }]; assert.deepEqual(minus(b, { x0: 5, x1: 6, z0: 0, z1: 1 }), b); fast(flaeche(minus(b, { x0: 3, x1: 9, z0: -1, z1: 9 })), 12); });
test('Wand mit Fenster: Stück links, unten, oben, rechts', () => {
  const w = wandTeile([0, 0], [4, 0], 2.8, [{ typ: 'fenster', pos: 2 }]), st = w.teile.filter(t => !t.oeffnung);
  assert.equal(w.langX, true); assert.equal(st.length, 4); fast(st.reduce((s, t) => s + (t.s1 - t.s0) * (t.y1 - t.y0), 0), 4 * 2.8 - OEFFNUNG.fenster.breite * OEFFNUNG.fenster.hoehe);
});
test('pos zählt immer ab Punkt a, auch bei Wänden „rückwärts“', () => {
  const mitte = w => { const o = w.teile.find(t => t.oeffnung).oeffnung; return w.s0 + (o.s0 + o.s1) / 2; };
  fast(mitte(wandTeile([1, 0], [6, 0], 2.8, [{ typ: 'tuer', pos: 1 }])), 2); fast(mitte(wandTeile([6, 0], [1, 0], 2.8, [{ typ: 'tuer', pos: 1 }])), 5);
});
test('alle Öffnungen in den Leveln stehen in der Größentabelle', () => {
  const lies = d => JSON.parse(readFileSync(new URL(`../level/${d}`, import.meta.url), 'utf8')), typen = new Set();
  for (const e of lies('haus.json').etagen) for (const w of e.waende) for (const o of w.oeffnungen || []) typen.add(o.typ);
  for (const h of lies('siedlung.json').haeuser) for (const e of h.etagen || []) for (const o of [...(e.waende || []).flatMap(w => w.o || []), ...Object.values(e.aussen || {}).flat()]) typen.add(o.typ);
  assert.ok(typen.size > 3); for (const t of typen) assert.ok(OEFFNUNG[t], `Größe für „${t}“ fehlt`);
});

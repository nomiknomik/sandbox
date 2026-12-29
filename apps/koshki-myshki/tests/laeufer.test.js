import test from 'node:test';
import assert from 'node:assert/strict';
import { Laeufer, dreheZu, siehtKatze } from '../js/laeufer.js';

const DT = 1 / 60;
test('läuft den Weg Punkt für Punkt ab und bleibt am Ende stehen', () => {
  const l = new Laeufer({ x: 0, y: 0, z: 0 }); l.weg = [{ x: 1, z: 0 }, { x: 1, z: 1 }];
  let n = 0, erreicht = 0; while (l.unterwegs && n++ < 600) if (l.folgeWeg(DT, 1)) erreicht++;
  assert.equal(erreicht, 2); assert.ok(l.abstand({ x: 1, z: 1 }) < 0.1); assert.ok(n > 100 && n < 130); assert.equal(l.folgeWeg(DT, 1), null);
});
test('hält Abstand, wenn gewünscht', () => { const l = new Laeufer({ x: 0, y: 0, z: 0 }); for (let i = 0; i < 300; i++) l.geheZu({ x: 2, z: 0 }, DT, 2, { halt: 0.6 }); assert.ok(Math.abs(l.pos.x - 1.4) < 0.01); });
test('dreht sich auf dem kürzeren Weg', () => { assert.ok(dreheZu(3, -3, 0.5) > 3); assert.ok(Math.abs(Math.sin(dreheZu(3, -3, 1) + 3)) < 1e-9); });
test('sieht keine versteckte und keine zu weit entfernte Katze', () => {
  const welt = { world: { castRay: () => ({ collider: { handle: 7 } }) }, R: { Ray: class {}, QueryFilterFlags: {} } }, k = (o = {}) => ({ pos: { x: 3, y: 0, z: 0 }, col: { handle: 7 }, ...o }), auge = { x: 0, y: 0, z: 0 };
  assert.equal(siehtKatze(welt, auge, k(), 7), true); assert.equal(siehtKatze(welt, auge, k({ versteckt: true }), 7), false); assert.equal(siehtKatze(welt, auge, k(), 2), false); assert.equal(siehtKatze(welt, auge, k({ col: { handle: 8 } }), 7), false);
});

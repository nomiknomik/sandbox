import test from 'node:test';
import assert from 'node:assert/strict';
import { Landkarte, ZUHAUSE } from '../js/landkarte.js';

const kammer = { name: 'Geheimkammer', geheim: true };
const oma = { ort: () => ({ name: 'Dachboden', raum: kammer, haus: { name: ZUHAUSE } }), verstecke: [{ name: 'Sofa', x0: 0, x1: 1, z0: 0, z1: 1, y: 0 }] };
const villa = { ort: p => p.x > 100 ? { name: 'Villa', raum: kammer, haus: { name: 'Villa' } } : null, geheimgaenge: [{ name: 'Gang', x0: 100, x1: 102, z0: 0, z1: 1, y0: 0, y1: 1 }] };
const planet = { ort: () => ({ name: 'Glibbon' }) };
const karte = () => { const k = new Landkarte([{ x: 0, y: 0, z: 0, warte: 0 }]); k.trageEin(villa, oma); return k; };

test('fragt die Orte der Reihe nach', () => { const k = karte(); assert.equal(k.wo({ x: 101, y: 0, z: 0 }).name, 'Villa'); assert.equal(k.wo({ x: 1, y: 0, z: 0 }).name, 'Dachboden'); });
test('nur bei Oma ist ein Geheimraum „daheim“', () => { const k = karte(); assert.equal(k.geheimDaheim({ x: 1, y: 0, z: 0 }), true); assert.equal(k.geheimDaheim({ x: 101, y: 0, z: 0 }), false); });
test('auf einem Planeten gilt nur dessen Karte', () => { const k = karte(); k.planet = planet; const w = k.wo({ x: 101, y: 0, z: 0 }); assert.equal(w.name, 'Glibbon'); assert.equal(w.innen, false); assert.equal(k.versteck({ x: 0.5, y: 0, z: 0.5 }), null); });
test('findet Verstecke, Gänge und volle Näpfe', () => {
  const k = karte(); assert.equal(k.versteck({ x: 0.5, y: 0.1, z: 0.5 }).name, 'Sofa'); assert.equal(k.versteck({ x: 0.5, y: 2, z: 0.5 }), null);
  assert.equal(k.gang({ x: 101, y: 0.5, z: 0.5 }).name, 'Gang'); assert.ok(k.napf({ x: 0.1, y: 0, z: 0 })); k.naepfe[0].warte = 5; assert.equal(k.napf({ x: 0.1, y: 0, z: 0 }), undefined);
});

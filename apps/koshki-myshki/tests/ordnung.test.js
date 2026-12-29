import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const wurzel = new URL('../', import.meta.url), sw = readFileSync(new URL('sw.js', wurzel), 'utf8');
test('alle Dateien stehen in sw.js (sonst fehlt offline etwas)', () => {
  for (const o of ['js', 'level', 'modelle', 'toene', 'vendor']) for (const d of readdirSync(new URL(o + '/', wurzel))) if (!/\.(md|txt)$/i.test(d)) assert.ok(sw.includes(`./${o}/${d}'`), `${o}/${d} fehlt in sw.js`);
});

// Die Leitung zum Verbindungs-Dienst, ohne Netz: Dienst und Leitung sind nachgemacht.
import test from 'node:test';
import assert from 'node:assert/strict';

// So verhält sich der echte Dienst: «auf» = angenommen · 4009 = erst offen, dann gleich „belegt“ · 1006 = kein Netz
let antworten = [], leitungen = [];
class Dienst {
  constructor(url) {
    this.url = url; this.readyState = 0; leitungen.push(this);
    const code = antworten.shift() ?? 'auf';
    queueMicrotask(() => {
      if (code !== 1006) { this.readyState = 1; this.onopen?.(); }
      if (code !== 'auf') this.zu(code);
    });
  }
  zu(code) { this.readyState = 3; this.onclose?.({ code }); }
  send() {}
  close() { this.readyState = 3; }
}
Object.assign(globalThis, { WebSocket: Dienst, location: { hostname: 'spiel' }, fetch: async () => ({ ok: true, json: async () => ({ iceServers: [] }) }) });
const { eroeffnen, nochmal } = await import('../js/netz.js');

const ruhe = () => new Promise(r => setImmediate(r));
// Zeit vorspulen, in kleinen Schritten, damit alles Wartende drankommt
const spule = async (t, ms) => { for (let i = 0; i < ms; i += 100) { await ruhe(); t.mock.timers.tick(100); } await ruhe(); };

async function gastgeber(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  antworten = []; leitungen = [];
  const stand = [];
  let leitung;
  eroeffnen('geheim', { onDa() {}, onNachricht() {}, onWeg() {}, onErsetzt: () => stand.push('ersetzt'), onAus: () => stand.push('aus'), onStand: s => stand.push(s) }).then(l => leitung = l);
  await spule(t, 1000);
  return { leitung, stand };
}

test('Gastgeber: ist die Leitung weg, versucht er es so lange, bis sie wieder da ist', async t => {
  const { leitung, stand } = await gastgeber(t);
  antworten = [1006, 1006];
  leitungen[0].zu(1006);
  await spule(t, 10000);
  assert.equal(leitungen.length, 4);
  assert.deepEqual(stand, ['weg', 'da']);
  leitung.schliessen();
});

test('Gastgeber: ist sein Platz beim Wiederkommen besetzt, erfährt er es', async t => {
  const { leitung, stand } = await gastgeber(t);
  antworten = [4009, 4009];
  leitungen[0].zu(1006);
  await spule(t, 10000);
  assert.deepEqual(stand, ['weg', 'belegt', 'da']);
  assert(!leitungen.slice(1).some(l => l.url.includes('ersetzen')), 'darf beim Wiederkommen niemanden verdrängen');
  leitung.schliessen();
});

test('Gastgeber: wer selbst aufhört, verbindet nicht neu', async t => {
  const { leitung } = await gastgeber(t);
  antworten = [1006];
  leitungen[0].zu(1006);
  await spule(t, 1000);
  leitung.schliessen();
  await spule(t, 10000);
  assert.equal(leitungen.length, 1);
});

test('Gastgeber: nach 5 Minuten ohne Verbindung gibt er auf und holt sich den Raum nicht zurück', async t => {
  const { stand } = await gastgeber(t);
  antworten = Array(1000).fill(4009);
  leitungen[0].zu(1006);
  await spule(t, 320000);
  const n = leitungen.length;
  antworten = [];                                   // der Platz wäre jetzt frei
  await spule(t, 20000);
  assert.equal(leitungen.length, n);
  assert.equal(stand.at(-1), 'aus');
});

test('Gastgeber: war das Gerät lange aus, versucht er es gar nicht erst', async t => {
  const { stand } = await gastgeber(t);
  t.mock.timers.setTime(Date.now() + 20 * 60000);   // Bildschirm aus: keine Uhr lief mit
  leitungen[0].zu(1006);
  await spule(t, 10000);
  assert.equal(leitungen.length, 1);
  assert.deepEqual(stand, ['weg', 'aus']);
});

test('nochmal: probiert, bis es klappt', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  let n = 0, ergebnis;
  nochmal(async () => { if (++n < 3) throw new Error('kein Spiel'); return 'verbunden'; }).then(e => ergebnis = e);
  await spule(t, 20000);
  assert.equal(ergebnis, 'verbunden'); assert.equal(n, 3);
});

test('nochmal: gibt nach einigen Minuten auf, bei falschem Passwort und auf Wunsch sofort', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const lauf = async (versuch, wahl) => { let e; nochmal(versuch, wahl).catch(x => e = x.message); await spule(t, 400000); return e; };
  let n = 0;
  assert.equal(await lauf(async () => { n++; throw new Error('kein Spiel'); }), 'kein Spiel');
  assert(n > 50 && n < 110, `${n} Versuche`);
  n = 0;
  await lauf(async () => { n++; throw Object.assign(new Error('Passwort'), { passwort: true }); });
  assert.equal(n, 1);
  n = 0;
  await lauf(async () => { n++; throw new Error('kein Spiel'); }, { aus: () => n >= 2 });
  assert.equal(n, 2);
});

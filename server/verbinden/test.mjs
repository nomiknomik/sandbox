// Probiert den Dienst auf dem eigenen Rechner aus:  node test.mjs   (lädt wrangler über npx)
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import assert from 'node:assert/strict';

const turn = createServer((q, a) => { a.writeHead(201, { 'Content-Type': 'application/json' });
  a.end(JSON.stringify({ iceServers: [{ urls: ['stun:x:3478', 'stun:x:53'] }] })); }).listen(8798);
const dienst = spawn('npx', ['--yes', 'wrangler@4', 'dev', '--port', '8799', '--var', 'PASSWORT:geheim-äöü',
  '--var', 'TURN_KEY_ID:a', '--var', 'TURN_KEY_API_TOKEN:b', '--var', 'TURN_API:http://127.0.0.1:8798'], { stdio: 'ignore', detached: true });
const ende = () => { try { process.kill(-dienst.pid); } catch {} turn.close(); };
process.on('exit', ende);

const http = 'http://127.0.0.1:8799', ws = 'ws://127.0.0.1:8799';
for (let i = 0; ; i++) { try { await fetch(http); break; } catch { assert(i < 120, 'Dienst startet nicht'); await new Promise(r => setTimeout(r, 1000)); } }

const ice = passwort => fetch(http + '/ice', { method: 'POST', body: JSON.stringify({ passwort }) });
assert.equal((await ice('falsch')).status, 401);
assert.deepEqual(await (await ice('geheim-äöü')).json(), { iceServers: [{ urls: ['stun:x:3478'] }] });

function geraet(rolle, pw = 'geheim-äöü', zusatz = '') {
  const s = new WebSocket(`${ws}/raum/0000?rolle=${rolle}${zusatz}`, ['km', Buffer.from(pw).toString('base64url')]);
  const post = [], warten = [];
  const rein = m => (warten.shift() || (x => post.push(x)))(m);
  s.onmessage = e => rein(JSON.parse(e.data));
  s.onclose = e => rein({ zu: e.code });
  // nach 30 Sekunden ohne Antwort scheitert die Prüfung, statt ewig zu warten
  s.naechste = (stelle = new Error().stack.split('\n')[2]) => post.length ? Promise.resolve(post.shift()) : new Promise((r, nein) => {
    const t = setTimeout(() => nein(new Error(`keine Antwort für ${rolle}${zusatz} ${stelle}`)), 30000);
    warten.push(x => { clearTimeout(t); r(x); });
  });
  s.offen = new Promise(r => s.onopen = r);
  return s;
}
assert.deepEqual(await geraet('wirt', 'falsch').naechste(), { zu: 4001 });
assert.deepEqual(await geraet('gast').naechste(), { zu: 4004 });
const wirt = geraet('wirt'); await wirt.offen;
assert.deepEqual(await geraet('wirt').naechste(), { zu: 4009 });
const g1 = geraet('gast'); assert.deepEqual(await g1.naechste(), { t: 'du', nr: 1 }); assert.deepEqual(await wirt.naechste(), { t: 'da', nr: 1 });
const g2 = geraet('gast'); assert.deepEqual(await g2.naechste(), { t: 'du', nr: 2 }); assert.deepEqual(await wirt.naechste(), { t: 'da', nr: 2 });
assert.deepEqual(await geraet('gast').naechste(), { zu: 4003 });
g1.send(JSON.stringify({ d: 'hallo' })); assert.deepEqual(await wirt.naechste(), { von: 1, d: 'hallo' });
wirt.send(JSON.stringify({ an: 2, d: 'zurück' })); assert.deepEqual(await g2.naechste(), { von: 0, d: 'zurück' });
g1.close(); assert.deepEqual(await wirt.naechste(), { t: 'weg', nr: 1 });
wirt.close(); assert.deepEqual(await g2.naechste(), { zu: 4000 });

// Gastgeber ersetzen: der hängengebliebene alte und seine Mitspieler fliegen raus
const alt = geraet('wirt'); await alt.offen;
const altGast = geraet('gast'); await altGast.naechste(); await alt.naechste();
const neu = geraet('wirt', 'geheim-äöü', '&ersetzen=1'); await neu.offen;
assert.deepEqual(await alt.naechste(), { zu: 4008 });
assert.deepEqual(await altGast.naechste(), { zu: 4000 });
const g3 = geraet('gast'); assert.deepEqual(await g3.naechste(), { t: 'du', nr: 1 }); assert.deepEqual(await neu.naechste(), { t: 'da', nr: 1 });
// auch wenn die alten Leitungen erst jetzt ganz zu sind, bleibt das neue Spiel ungestört
await new Promise(r => setTimeout(r, 500));
g3.send(JSON.stringify({ d: 'neu' })); assert.deepEqual(await neu.naechste(), { von: 1, d: 'neu' });
assert.deepEqual(await geraet('wirt').naechste(), { zu: 4009 });
// ohne laufendes Spiel ist Ersetzen ein ganz normales Eröffnen
neu.close(); assert.deepEqual(await g3.naechste(), { zu: 4000 });
const solo = geraet('wirt', 'geheim-äöü', '&ersetzen=1'); await solo.offen;
assert.deepEqual(await geraet('wirt').naechste(), { zu: 4009 }); solo.close();
console.log('✓ Verbindungs-Dienst: alle Prüfungen bestanden');
process.exit(0);

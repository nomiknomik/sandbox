const test = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');

// Die Regeln laufen wie auf der Seite – Ton, Funken und Anzeigen sind stumme Attrappen
function welt() {
  const c = vm.createContext({ performance: { now: () => 0 }, setTimeout: () => 0 });
  const lauf = code => vm.runInContext(code, c);
  lauf(`const einst = { farbe: 'gruen', tempo: '🐇 Normal', gegner: '🐍 15', ton: false };
    let ton = () => {}, spritzer = () => {}, ansage = () => {}, zeigLevel = () => {}, gewinn = n => { punkte += n; }, grund = '';
    const ende = g => { grund = g; laeuft = false; };`);
  lauf(fs.readFileSync(path.join(__dirname, '../regeln.js'), 'utf8'));
  lauf(`ich = neueSchlange(100, 100, 3, 'gruen', false); schlangen = [ich]; laeuft = true; koenig = neueSchlange(10, 10, 30, 'koenig', true); schlangen.push(koenig);`);
  return lauf;
}

test('Wer die rote Linie überquert, hat verloren', () => {
  const lauf = welt();
  lauf(`for (let i = 0; i < 200 && laeuft; i++) schritt();`);
  assert.match(lauf('grund'), /rote Linie/);
});

test('Während der Pause läuft der Bonus nicht ab', () => {
  const lauf = welt();
  lauf(`essen.set(1, { x: 1, y: 0, bis: 100, weg: 200 }); uhrAnhalten(5000);`);
  assert.deepEqual(JSON.parse(lauf('JSON.stringify(essen.get(1))')), { x: 1, y: 0, bis: 5100, weg: 5200 });
});

test('Nach einem Hänger werden nicht alle Schritte nachgeholt', () => {
  const lauf = welt();
  assert.equal(lauf('holeAuf(1500, 0, 140)'), 1360);
  assert.equal(lauf('holeAuf(300, 0, 140)'), 0);
});

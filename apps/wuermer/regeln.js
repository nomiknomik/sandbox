// Waffen und Spielregeln rund ums Schießen – ohne Bildschirm und ohne Ton.
// Die Seite lädt diese Datei zuerst; die Tests laden sie ohne Browser (tests/).
// Die Waffen – hier kann man Werte ändern!
//   sterne = wie stark, ab = ab welcher Runde es sie gibt, start = wie oft (fehlt = unendlich)
const WAFFEN = {
  bazooka:    { icon: '🚀', name: 'Bazooka',      sterne: 2, radius: 38, schaden: 40, ab: 1, info: 'Der Wind lenkt sie ab' },
  granate:    { icon: '💣', name: 'Granate',      sterne: 2, radius: 42, schaden: 45, ab: 1, zuender: 3, info: 'Hüpft – explodiert nach 3 Sekunden' },
  banane:     { icon: '🍌', name: 'Bananenbombe', sterne: 4, radius: 50, schaden: 40, ab: 2, zuender: 3, start: 1, info: 'Zerplatzt in 5 Mini-Bananen' },
  schaf:      { icon: '🐑', name: 'Schaf',        sterne: 3, radius: 62, schaden: 60, ab: 3, zuender: 10, start: 2, info: 'Läuft los – mit 💥 ZÜNDEN sprengst du es' },
  luftschlag: { icon: '✈️', name: 'Luftschlag',   sterne: 4, radius: 30, schaden: 26, ab: 4, start: 1, info: 'Tippe auf das Ziel!' },
  dynamit:    { icon: '🧨', name: 'Dynamit',      sterne: 5, radius: 80, schaden: 75, ab: 5, zuender: 5, start: 1, info: 'Hinlegen – und schnell weglaufen!' },
  graben:     { icon: '', name: 'Pressluftbohrer', sterne: 0, ab: 1, info: 'In die Richtung ziehen, in die du bohren willst – bohrt, bis die Zeit um ist (⤴ = aufhören). Danach darfst du nicht mehr schießen!' },
  erdbrecher: { icon: '🪨', name: 'Erdbrecher',   sterne: 0, radius: 55, schaden: 0, ab: 1, nurErde: true, info: 'Sprengt nur Erde weg – tut keinem Wurm weh' },
  trampolin:  { icon: '', name: 'Trampolin',    sterne: 0, ab: 1, start: 2, schaden: 10, info: 'Zielen wie mit der Bazooka – du fliegst selbst und wirfst andere Würmer um!' },
  flinte:     { icon: '🔫', name: 'Schrotflinte',  sterne: 2, schaden: 18, ab: 1, info: '2 Schüsse kurz hintereinander, geradeaus – kein Wind, keine Kurve' },
  zielsuch:   { icon: '🎯', name: 'Zielsuchrakete', sterne: 4, radius: 38, schaden: 42, ab: 3, start: 1, info: 'Erst kurz auf das Ziel tippen 🎯, dann wie die Bazooka abschießen' },
  molotow:    { icon: '🔥', name: 'Molotow',       sterne: 3, schaden: 4, ab: 2, start: 2, info: 'Zerplatzt und setzt den Boden in Brand' },
  mine:       { icon: '💥', name: 'Landmine',      sterne: 3, radius: 40, schaden: 40, ab: 2, start: 2, info: 'Hinlegen – wer drauftritt, fliegt in die Luft' },
  seil:       { icon: '🪢', name: 'Ninja-Seil',    sterne: 0, ab: 1, info: 'Seil schießen, mit ◀ ▶ schaukeln, ⤴ = loslassen. Der Zug geht weiter' },
  uboot:      { icon: '', name: 'U-Boot', sterne: 5, radius: 48, schaden: 50, ab: 4, start: 1, info: 'Ziel antippen – ein U-Boot taucht auf und schießt eine Rakete dorthin' },
  panzer:     { icon: '', name: 'Panzer', sterne: 5, ab: 1, start: 0, nurKiste: true, schuesse: 1, info: 'Einsteigen! ◀ ▶ fahren, zielen wie immer – 1 Schuss. Im Panzer nur halber Schaden.' },
  bunker:     { icon: '🛡️', name: 'Bunker', sterne: 0, ab: 1, start: 0, nurKiste: true, info: 'Ziehen und loslassen – ein Bunker schützt deinen Wurm bis zu seinem nächsten Zug. Der Zug ist danach vorbei.' },
  teleport:   { icon: '🌀', name: 'Teleporter',   sterne: 0, ab: 1, start: 0, nurKiste: true, info: 'Tippe, wohin du willst! – der Zug geht danach weiter' },
};

// Wie oft hat ein Team jede Waffe am Anfang?  (-1 = unendlich oft)
const startMunition = () => Object.fromEntries(Object.entries(WAFFEN).map(([k, v]) => [k, v.start ?? -1]));
// Alte Spielstände kennen neue Waffen noch nicht: dann gilt der Startwert
const ladeMunition = m => ({ ...startMunition(), ...m });
const darfBenutzen = (munition, art, runde) => !!WAFFEN[art] && munition[art] !== 0 && WAFFEN[art].ab <= runde;
// Bei diesen Waffen tippt man auf ein Ziel – die Leertaste allein reicht nicht
const brauchtZiel = art => ['uboot', 'luftschlag', 'teleport'].includes(art);

// Darf man nach dem Schuss gleich nochmal? Antwort: warum – oder null, dann ist der Nächste dran.
//   lebt: der eigene Wurm lebt noch · teams: wie viele Teams noch im Spiel sind
function nochEinSchuss({ lebt, teams, neuBesiegt, geschossen, panzerSchuesse, bonusSchuesse }) {
  if (!lebt || teams < 2) return null;
  if (neuBesiegt) return 'besiegt';
  if (!geschossen) return null;
  if (panzerSchuesse > 0) return 'panzer';
  return bonusSchuesse > 0 ? 'bonus' : null;
}

// Für die Tests: außerhalb des Browsers alles herausgeben
if (typeof module !== 'undefined') module.exports = { WAFFEN, startMunition, ladeMunition, darfBenutzen, brauchtZiel, nochEinSchuss };

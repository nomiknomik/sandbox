// Die Spielregeln von Schlange: Welt, Schlangen, Fressen, Spucke.
// Ton, Funken und Anzeigen macht die Seite (ton, spritzer, ansage, zeigLevel, gewinn, ende);
// die Tests setzen dafür stumme Attrappen ein (tests/).

const FARBEN = { gruen: ['#4CD964', '#2E9E45', '#1C6B2E'], blau: ['#4DB8FF', '#2479D6', '#174C8F'],
                 lila: ['#C07CFF', '#8A45D9', '#5A2A96'], gold: ['#FFD54A', '#E0A21A', '#9A6A08'], rot: ['#FF6B5E', '#D93A2F', '#8F1F18'] };
const NORMALE = Object.keys(FARBEN);       // diese Farben kann man aussuchen
// Besondere Schlangen: hell, mittel, dunkel, Bauch
Object.assign(FARBEN, { wasser: ['#6FE6FF', '#1C8CE8', '#0A3F9E', '#D8F8FF'], eis: ['#FFFFFF', '#A6E0F7', '#4C9CCB', '#FFFFFF'],
  feuer: ['#FFC22E', '#FF5312', '#8E0B08', '#FFE08A'], schatten: ['#1E0B36', '#35125F', '#C45CFF', '#5A2A8C'], koenig: ['#E8354E', '#9C1030', '#FFCF3F', '#FFE9A8'] });
const LEUCHT = a => FARBEN[a][a === 'schatten' ? 2 : 0];       // Farbe für Funken
// Level: Ab so vielen Punkten verwandelt sich deine Schlange
const LEVEL = [
  { name: 'Schlange', zeichen: '🐍', ab: 0 },
  { name: 'Wasserschlange', zeichen: '💧', ab: 30, art: 'wasser', tut: 'Spucke bremst die anderen' },
  { name: 'Eisschlange', zeichen: '❄️', ab: 80, art: 'eis', tut: 'Spucke friert die anderen ein' },
  { name: 'Feuerschlange', zeichen: '🔥', ab: 160, art: 'feuer', tut: 'Spucke macht die anderen kürzer' },
  { name: 'Schattenschlange', zeichen: '⚡', ab: 280, art: 'schatten', tut: 'Blitze! Jetzt kannst du den König beißen' },
];
const TEMPOS = { '🐢 Langsam': 190, '🐇 Normal': 140, '🚀 Schnell': 95 };
const GEGNER = { '🐍 15': 15, '🐍 30': 30, '🐍 50': 50 };
// ---------- Die Welt ----------
// Am Rand ist eine rote Linie: Wer sie berührt, hat verloren!
const WB = 210, WH = 210;                    // Weltgröße in Kästchen
const KUGELFARBEN = ['#FF4D5E', '#FF9A2E', '#FFE04A', '#4CE06A', '#3FD0FF', '#5B7BFF', '#C264FF', '#FF7AC8'];
const KUGEL_ANZAHL = 800;
const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
const drin = (x, y) => x >= 0 && y >= 0 && x < WB && y < WH;   // innerhalb der roten Linie?
const entfernt = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const feldNr = (x, y) => y * WB + x;
// ---------- Spielzustand ----------
let schlangen = [], ich = null, essen = new Map(), punkte = 0, laeuft = false, pausiert = false, tot = false;
let takt, letzterSchritt, funken = [], texte = [], wackeln = 0, kamera = { x: WB / 2, y: WH / 2 }, bonusUhr = 0;
let level = 0, koenig = null, laengste = null, schuesse = [], spuckBereit = 0, uhr = 0, bissPause = 0, amZiel = false;

const RICHTUNGEN = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
function neueSchlange(x, y, laenge, farbe, bot, richtung = { x: 1, y: 0 }) {
  const koerper = [];
  for (let i = 0; i < laenge; i++) koerper.push({ x: x - richtung.x * i, y: y - richtung.y * i });
  return { koerper, vorher: koerper.map(s => ({ ...s })), richtung, wunsch: [], farbe, bot, lebt: true, wachsen: 0, frost: 0, bremse: 0, phase: -1, geboren: performance.now() };
}
// Gegner an einer freien Stelle, nicht direkt vor deiner Nase und nicht zu nah am Rand
function neuerGegner(istKoenig) {
  const farben = NORMALE.filter(f => f !== einst.farbe);
  const laenge = istKoenig ? 30 : Math.min(40, 3 + Math.floor(Math.random() * Math.max(4, ich ? ich.koerper.length + 4 : 8)));
  const weg = istKoenig ? 70 : 14;
  const nah = !istKoenig && ich && Math.random() < 0.2;      // die Welt ist riesig: einige Gegner kommen in deiner Nähe dazu
  for (let n = 0; n < 400; n++) {
    let x = 5 + Math.floor(Math.random() * (WB - 10)), y = 5 + Math.floor(Math.random() * (WH - 10));
    if (nah) { x = klemm(ich.koerper[0].x + Math.floor((Math.random() - 0.5) * 80), 5, WB - 6); y = klemm(ich.koerper[0].y + Math.floor((Math.random() - 0.5) * 80), 5, WH - 6); }
    const r = RICHTUNGEN[Math.floor(Math.random() * 4)];
    if (!drin(x - r.x * laenge, y - r.y * laenge) || belegt(x, y)) continue;
    const s = neueSchlange(x, y, laenge, istKoenig ? 'koenig' : farben[Math.floor(Math.random() * farben.length)], true, r);
    if (ich && (entfernt(s.koerper[0], ich.koerper[0]) < weg || s.koerper.some(k => entfernt(k, ich.koerper[0]) < 9))) continue;
    s.jaeger = Math.random() < 0.5;          // Jäger greifen dich an, wenn du König bist
    if (istKoenig) { koenig = s; s.krone = 'gross'; }
    schlangen.push(s); return;
  }
}
function belegt(x, y) {
  return essen.has(feldNr(x, y)) || schlangen.some(s => s.lebt && s.koerper.some(k => k.x === x && k.y === y));
}
function legeEssen(farbe, extra) {
  let x, y, n = 0;
  do { x = Math.floor(Math.random() * WB); y = Math.floor(Math.random() * WH); } while (belegt(x, y) && ++n < 500);
  essen.set(feldNr(x, y), { x, y, farbe, wert: 1, geboren: performance.now(), ...extra });
}
const zufallsFarbe = () => KUGELFARBEN[Math.floor(Math.random() * KUGELFARBEN.length)];
// ---------- Computer-Schlangen denken nach ----------
// Für jede der 3 möglichen Richtungen (geradeaus, links, rechts) gibt es Punkte.
// Die Richtung mit den meisten Punkten gewinnt.
function botDenkt(b, wer) {
  const kopf = b.koerper[0], len = b.koerper.length;
  const r = b.richtung;
  const moeglich = [r, { x: r.y, y: -r.x }, { x: -r.y, y: r.x }];
  // Bist du König, wollen dich die Jäger in den Schwanz beißen!
  const jagt = b.jaeger && ich.koenig && ich.lebt && !bissPause;
  // Ziel suchen: kleinere Schlange in der Nähe jagen, sonst nächste Kugel
  let ziel = null, zielAbst = 1e9;
  if (jagt) for (let i = 5; i < ich.koerper.length; i++) { const d = entfernt(ich.koerper[i], kopf); if (d < 26 && d < zielAbst) { ziel = ich.koerper[i]; zielAbst = d; } }
  if (!ziel && b !== koenig) for (const s of schlangen) {              // der König jagt nicht, er bummelt herum
    if (s === b || s === koenig || !s.lebt || s.koerper.length >= len) continue;
    const d = entfernt(s.koerper[0], kopf);
    if (d < (s === ich && s.koenig ? 20 : 8) && d < zielAbst) { ziel = s.koerper[0]; zielAbst = d; }
  }
  if (!ziel) for (const e of essen.values()) {
    const d = entfernt(e, kopf) - (e.bis ? 4 : 0);
    if (d < zielAbst) { ziel = e; zielAbst = d; }
  }
  let beste = r, besteWertung = -1e9;
  for (const m of moeglich) {
    const n = { x: kopf.x + m.x, y: kopf.y + m.y };
    let wertung = Math.random() * 3 + (m === r ? 1 : 0);
    if (!drin(n.x, n.y)) wertung -= 3000;                          // Hilfe, die rote Linie!
    const da = drin(n.x, n.y) ? wer.get(feldNr(n.x, n.y)) : null;
    if (da === b) wertung -= 1000;                                 // nicht in sich selbst beißen
    else if (da && (da === koenig || b === koenig)) wertung -= 1000;  // vor dem König haben alle Angst, und er weicht aus
    else if (da) wertung += da.koerper.length < len || (jagt && da === ich) ? 40 : -1000;  // kleinere fressen, größere meiden
    for (const s of schlangen) {                                   // Abstand halten von großen Köpfen – und von deinem!
      if (s === b || !s.lebt || (s.koerper.length < len && s !== ich)) continue;
      const d = entfernt(s.koerper[0], n);
      if (s === ich ? d <= 1 : d <= 2) wertung -= (s === ich ? 30 : (3 - d) * 60);   // vor dir laufen sie nur noch wenig weg
    }
    if (wertung > -500 && !da && platz(n.x, n.y, wer, Math.min(len + 4, 50)) < Math.min(len + 4, 50)) wertung -= 400;   // Sackgasse?
    if (ziel) wertung -= entfernt(ziel, n) * 3;
    if (wertung > besteWertung) { besteWertung = wertung; beste = m; }
  }
  b.richtung = beste;
}
// Wie viel freier Platz ist hinter diesem Feld? (Flutfüllung, hört bei 'genug' auf)
function platz(x, y, wer, genug) {
  const gesehen = new Set([feldNr(x, y)]), liste = [[x, y]];
  while (liste.length && gesehen.size < genug) {
    const [cx, cy] = liste.pop();
    for (const { x: dx, y: dy } of RICHTUNGEN) {
      const nx = cx + dx, ny = cy + dy, nr = feldNr(nx, ny);
      if (!drin(nx, ny) || gesehen.has(nr) || wer.has(nr)) continue;
      gesehen.add(nr); liste.push([nx, ny]);
    }
  }
  return gesehen.size;
}
// ---------- Ein Schritt für alle Schlangen ----------
function karte() {           // welches Feld gehört welcher Schlange?
  const wer = new Map();
  for (const s of schlangen) if (s.lebt) for (const k of s.koerper) wer.set(feldNr(k.x, k.y), s);
  return wer;
}
function schritt() {
  if (ich.wunsch.length) {
    const w = ich.wunsch.shift();
    if (w.x !== -ich.richtung.x || w.y !== -ich.richtung.y) ich.richtung = w;
  }
  uhr++; if (bissPause) bissPause--;
  const wer = karte();
  for (const s of schlangen) if (s.lebt && s.bot && !s.frost && s.phase !== 0) botDenkt(s, wer);
  // Alle bewegen sich gleichzeitig
  for (const s of schlangen) {
    if (!s.lebt) continue;
    s.steht = false;
    if (s.frost) { s.frost--; s.phase = -1; s.steht = true; s.vorher = s.koerper.map(k => ({ ...k })); continue; }   // eingefroren
    if (s.phase === 0) { s.phase = 1; s.steht = true; continue; }                  // gebremst: zweite Hälfte vom Kästchen
    s.phase = s.bremse > 0 ? (s.bremse--, 0) : -1;
    s.vorher = s.koerper.map(k => ({ ...k }));
    const k = s.koerper[0];
    s.koerper.unshift({ x: k.x + s.richtung.x, y: k.y + s.richtung.y });
    if (s.bot && s.koerper.length >= 40) s.wachsen = 0;    // Gegner werden höchstens 40 lang – du kannst größer werden!
    if (s.wachsen > 0) { s.wachsen--; s.vorher.push({ ...s.vorher[s.vorher.length - 1] }); }
    else s.koerper.pop();
  }
  // Rote Linie berührt? Game Over!
  for (const s of schlangen) if (s.lebt && !drin(s.koerper[0].x, s.koerper[0].y)) zerfallen(s, 'Du hast die rote Linie berührt!');
  // Kugeln einsammeln
  for (const s of schlangen) {
    if (!s.lebt) continue;
    const k = s.koerper[0], nr = feldNr(k.x, k.y), e = essen.get(nr);
    if (!e) continue;
    essen.delete(nr);
    s.wachsen += e.wert > 3 ? 3 : 1;
    (s.beulen = s.beulen || []).push(performance.now());   // in 3D wandert die Kugel als Beule durch den Bauch
    if (s === ich) gewinn(e.wert, e, e.farbe);
    if (!e.rest) legeEssen(zufallsFarbe());          // Reste von Schlangen wachsen nicht nach
  }
  // Kopftreffer (Superkraft, nur für dich): Triffst du mit deinem Kopf den Kopf
  // einer Gegnerschlange, frisst du sie – egal wie groß sie ist!
  // Leicht gemacht: Es zählt auch, wenn du die ersten 4 Felder (Kopf + Hals) triffst
  // oder direkt neben dem Kopf landest (auch schräg).
  if (ich.lebt) {
    const k = ich.koerper[0];
    for (const b of schlangen) {
      if (b === ich || !b.lebt || (b === koenig && level < 4)) continue;   // den König schafft nur die Schattenschlange
      const bk = b.koerper[0];
      const nebenKopf = Math.abs(bk.x - k.x) <= 1 && Math.abs(bk.y - k.y) <= 1;
      if (nebenKopf || b.koerper.slice(0, 4).some(t => t.x === k.x && t.y === k.y)) { fressen(ich, b, true); break; }
    }
  }
  // Zusammenstöße: Wer größer ist, frisst den anderen!
  for (const a of schlangen) {
    if (!a.lebt) continue;
    const k = a.koerper[0];
    // In den eigenen Schwanz gebissen: Das Stück ab der Bissstelle ist weg
    const biss = a.steht ? -1 : a.koerper.findIndex((t, i) => i && t.x === k.x && t.y === k.y);
    if (biss > 0) {
      const ab = a.koerper.length - biss;
      kuerze(a, ab);
      if (a === ich) { texte.push({ x: k.x + 0.5, y: k.y - 0.6, t: '✂️ −' + ab, leben: 1.4 }); wackeln = 8; ton(260, 0.2, 'sawtooth', 0.09); }
    }
    for (const b of schlangen) {
      if (b === a || !b.lebt) continue;
      if (!b.koerper.some(t => t.x === k.x && t.y === k.y)) continue;
      if (b === koenig || a === koenig) {                         // Der König ist stärker als alle Kleineren – sein Körper ist unbesiegbar
        const anderer = a === koenig ? b : a;
        if (anderer.koerper.length < koenig.koerper.length || (anderer === ich && level < 4)) fressen(koenig, anderer);
        else if (anderer === ich && a === ich && !a.steht) texte.push({ x: k.x + 0.5, y: k.y - 0.6, t: 'In den Kopf beißen!', leben: 1.4 });
      }
      else if (b === ich && ich.koenig && a.koerper.length <= ich.koerper.length) {   // Angriff auf dich als König
        const ab = kuerze(ich, 6); bissPause = 25;
        texte.push({ x: k.x + 0.5, y: k.y - 0.6, t: '😬 −' + ab, leben: 1.4 }); wackeln = 8; ton(260, 0.2, 'sawtooth', 0.09);
        zerfallen(a);
      }
      else if (a.koerper.length > b.koerper.length) fressen(a, b);
      else fressen(b, a);
      break;
    }
  }
  fliegen();
  schlangen = schlangen.filter(s => s.lebt || s === ich);
  if (koenig && !koenig.lebt) koenig = null;
  if (!koenig && !ich.koenig) neuerGegner(true);          // es muss immer einen König geben
  kroneVergeben();
  // Bonus taucht ab und zu auf
  if (++bonusUhr > 40) { bonusUhr = 0; legeEssen(...(Math.random() < 0.6 ? ['#FFC21A', { wert: 5, bis: performance.now() + 15000 }] : ['#7FF0FF', { wert: 3, bis: performance.now() + 15000 }])); }
  for (const [nr, e] of essen) if (performance.now() > (e.bis || e.weg || Infinity)) essen.delete(nr);   // Bonus und Reste verschwinden wieder
  // Neue Gegner kommen nach
  while (schlangen.filter(s => s.bot && s !== koenig).length < GEGNER[einst.gegner]) { const n = schlangen.length; neuerGegner(); if (schlangen.length === n) break; }
  takt = Math.max(70, TEMPOS[einst.tempo] - ich.koerper.length * 0.6);   // je länger, desto schneller
}
// Nimmt der Schlange hinten n Stücke weg (3 bleiben immer übrig). Reste werden auf Wunsch zu Kugeln.
function kuerze(s, n, reste) {
  n = Math.min(n, s.koerper.length - 3); if (n <= 0) return 0;
  const ab = s.koerper.splice(s.koerper.length - n); s.vorher.length = Math.min(s.vorher.length, s.koerper.length);
  ab.forEach((k, i) => { if (i % 3 === 0) spritzer(k.x, k.y, FARBEN[s.farbe][0], 5); if (reste && i % 2 === 0) restKugel(k, FARBEN[s.farbe][0]); });
  return n;
}
function restKugel(k, farbe) {
  if (drin(k.x, k.y) && !essen.has(feldNr(k.x, k.y))) essen.set(feldNr(k.x, k.y), { x: k.x, y: k.y, farbe, wert: 1, geboren: performance.now(), rest: true, weg: performance.now() + 25000 });
}
// Die längste Schlange trägt die kleine Krone (der König zählt nicht mit, er hat die große)
function kroneVergeben() {
  const dabei = schlangen.filter(s => s.lebt && s !== koenig && !s.koenig);
  let l = dabei.includes(laengste) ? laengste : null;
  for (const s of dabei) if (!l || s.koerper.length > l.koerper.length) l = s;
  if (l !== laengste && l === ich) { texte.push({ x: ich.koerper[0].x + 0.5, y: ich.koerper[0].y - 1.2, t: '👑 Längste Schlange!', leben: 1.8 }); ton(700, 0.1, 'triangle', 0.12); setTimeout(() => ton(1050, 0.2, 'triangle', 0.12), 90); }
  laengste = l;
  for (const s of schlangen) s.krone = s === koenig || s.koenig ? 'gross' : s === l ? 'klein' : '';
}
function pruefeLevel() {
  const alt = level;
  while (LEVEL[level + 1] && punkte >= LEVEL[level + 1].ab) level++;
  if (level !== alt) {
    const l = LEVEL[level], k = ich.koerper[0];
    ich.farbe = l.art; spuckBereit = 0;
    ansage(l.zeichen + ' ' + l.name + '!', l.tut);
    for (const t of ich.koerper.slice(0, 20)) spritzer(t.x, t.y, LEUCHT(l.art), 6);
    [520, 660, 780, 1040].forEach((f, i) => setTimeout(() => ton(f, 0.14, 'triangle', 0.13), i * 90));
  }
  zeigLevel();
}
// ---------- Spucken ----------
const SPUCKPAUSE = 9;                      // so viele Schritte dauert es, bis neue Spucke da ist
function spucke() {
  if (!laeuft || pausiert || !level || uhr < spuckBereit) return;
  const k = ich.koerper[0], r = ich.richtung;
  schuesse.push({ x: k.x, y: k.y, ax: k.x, ay: k.y, r, art: LEVEL[level].art, reichweite: 14 });
  spuckBereit = uhr + SPUCKPAUSE;
  if (level === 4) { ton(1600, 0.05, 'sawtooth', 0.1); setTimeout(() => ton(180, 0.25, 'sawtooth', 0.12), 40); }
  else ton([0, 340, 1250, 160][level], 0.18, ['', 'sine', 'triangle', 'sawtooth'][level], 0.14);
}
// Alle Schüsse fliegen 4 Kästchen pro Schritt. Es zählt auch, wenn sie knapp danebengehen.
function fliegen() {
  schuesse = schuesse.filter(s => !s.fertig);
  if (!schuesse.length) return;
  const wer = karte();
  for (const s of schuesse) {
    s.ax = s.x; s.ay = s.y;
    for (let i = 0; i < 4 && !s.fertig; i++) {
      s.x += s.r.x; s.y += s.r.y;
      if (!drin(s.x, s.y) || --s.reichweite <= 0) { s.fertig = true; break; }
      for (const q of [0, 1, -1]) {
        const x = s.x + s.r.y * q, y = s.y + s.r.x * q, b = drin(x, y) && wer.get(feldNr(x, y));
        if (b && b.bot && b.lebt) { treffer(b, s.art, x, y); s.fertig = true; break; }
      }
    }
  }
}
function treffer(b, art, x, y) {
  let t = '', plus = 2;
  if (art === 'wasser') { b.bremse = 12; t = '💧 gebremst'; }
  if (art === 'eis') { b.frost = 14; t = '❄️ eingefroren'; }
  if (art === 'feuer') t = '🔥';
  if (art === 'schatten') { b.frost = 14; t = '⚡'; plus = 10; }         // Blitze geben viel mehr Punkte!
  if (art === 'feuer' || art === 'schatten') {
    if (b === koenig) t += art === 'feuer' ? ' König ist zu stark!' : ' eingefroren';
    else { const ab = kuerze(b, Math.ceil(b.koerper.length * (art === 'feuer' ? 0.35 : 0.5)), true); if (ab) t += ' −' + ab; }
  }
  spritzer(x, y, LEUCHT(art), 26);
  texte.push({ x: x + 0.5, y: y - 0.8, t, leben: 1.3 });
  gewinn(plus, { x, y }, LEUCHT(art));
}
// ---------- Endziel: selbst König werden ----------
function werdeKoenig() {
  ich.koenig = true; amZiel = true; bissPause = 40;
  ansage('👑 Du bist der König!', 'Vorsicht: Jetzt wollen dich alle beißen');
  for (const k of ich.koerper.slice(0, 25)) spritzer(k.x, k.y, '#FFD54A', 9);
  [523, 523, 523, 698, 880, 1047].forEach((f, i) => setTimeout(() => ton(f, 0.22, 'triangle', 0.15), i * 130));
  zeigLevel();
}
function fressen(gross, klein, kopftreffer) {
  klein.lebt = false;
  gross.wachsen += klein.koerper.length;
  const k = klein.koerper[0];
  spritzer(k.x, k.y, FARBEN[klein.farbe][0], 34);
  if (gross === ich) { gewinn(klein.koerper.length, k, FARBEN[klein.farbe][0]); ton(300, 0.15, 'square', 0.1); setTimeout(() => ton(900, 0.2, 'triangle', 0.12), 100); }
  if (kopftreffer) { texte.push({ x: k.x + 0.5, y: k.y - 0.6, t: '💥 KOPFTREFFER!', leben: 1.4 }); wackeln = 8; spritzer(k.x, k.y, '#FFE14D', 30); }
  if (klein === koenig && gross === ich) werdeKoenig();
  if (klein === ich) ende(gross === koenig ? 'Der König hat dich gefressen!' : 'Eine größere Schlange hat dich gefressen!');
}
// Ohne Fresser zerfällt die Schlange zu Kugeln
function zerfallen(s, grund) {
  s.lebt = false;
  s.koerper.forEach((k, i) => { if (i % 2 === 0) restKugel(k, zufallsFarbe()); });
  spritzer(s.koerper[0].x, s.koerper[0].y, FARBEN[s.farbe][0], 20);
  if (s === ich) ende(grund);
}

// Nach einer Pause alle Ablaufzeiten um die Pausenlänge nach hinten schieben
function uhrAnhalten(dauer) {
  for (const e of essen.values()) { if (e.bis) e.bis += dauer; if (e.weg) e.weg += dauer; }
}

// Nach einem Hänger höchstens ein paar Schritte nachholen, sonst läuft man blind irgendwo hinein
const NACHHOLEN = 3;
const holeAuf = (jetzt, letzter, takt) => jetzt - letzter > NACHHOLEN * takt ? jetzt - takt : letzter;

// Die Spielregeln der Seeschlacht – ohne Bildschirm und ohne Ton.
// Die Seite lädt diese Datei zuerst; die Tests laden sie ohne Browser (tests/).
const zufall = n => Math.floor(Math.random() * n);

/* =====================================================================
   SPIELREGELN
   ===================================================================== */
// Zwei Flotten zur Wahl. FLOTTE ist die Flotte des laufenden Spiels.
// Unsere Flotte: je ein Schiff mit 5, 4, 3, 2 und 1 Feld.
// (FLOTTE kann bei alten, gespeicherten Spielen noch anders aussehen.)
const STANDARD_FLOTTE = [5, 4, 3, 2, 1];
let FLOTTE = STANDARD_FLOTTE;
const NAME = { 5: 'Flugzeugträger', 4: 'Schlachtschiff', 3: 'Kreuzer', 2: 'Zerstörer', 1: 'Schnellboot' };
const gitter = () => Array.from({ length: 10 }, () => Array(10).fill(0));
// Schuss-Gitter: 0 = unbekannt, 1 = Wasser, 2 = Treffer, 3 = versenkt

function felderVon(s) { return Array.from({ length: s.len }, (_, k) => [s.r + (s.senk ? k : 0), s.c + (s.senk ? 0 : k)]); }

// Passt ein Schiff hierhin? Nicht über den Rand, und kein anderes Schiff daneben (auch nicht über Eck)
function passt(schiffe, idx, len, r, c, senk) {
  for (let k = 0; k < len; k++) {
    const rr = r + (senk ? k : 0), cc = c + (senk ? 0 : k);
    if (rr < 0 || cc < 0 || rr > 9 || cc > 9) return false;
    for (let j = 0; j < schiffe.length; j++) {
      const o = schiffe[j]; if (j === idx || !o.gesetzt) continue;
      for (const [r2, c2] of felderVon(o)) if (Math.abs(rr - r2) <= 1 && Math.abs(cc - c2) <= 1) return false;
    }
  }
  return true;
}

function zufallsFlotte() {
  while (true) {
    const schiffe = FLOTTE.map(len => ({ len, r: 0, c: 0, senk: false, gesetzt: false }));
    let ok = true;
    for (let i = 0; i < schiffe.length && ok; i++) {
      const s = schiffe[i]; let versuch = 0;
      do { s.senk = Math.random() < .5; s.r = zufall(10); s.c = zufall(10); versuch++; }
      while (!passt(schiffe, i, s.len, s.r, s.c, s.senk) && versuch < 300);
      if (versuch >= 300) ok = false; else s.gesetzt = true;
    }
    if (ok) return schiffe;
  }
}

function schiffAuf(spieler, r, c) { return spieler.schiffe.findIndex(s => felderVon(s).some(([a, b]) => a === r && b === c)); }
const istVersenkt = (spieler, s) => felderVon(s).every(([r, c]) => spieler.schuesse[r][c] === 3);
const alleVersenkt = spieler => spieler.schiffe.every(s => istVersenkt(spieler, s));

// Ein Schuss auf das Feld (r,c) des Spielers „ziel“
function schiessen(ziel, r, c) {
  const g = ziel.schuesse;
  if (g[r][c]) return null;
  const i = schiffAuf(ziel, r, c);
  if (i < 0) { g[r][c] = 1; return { art: 'miss' }; }
  g[r][c] = 2;
  const s = ziel.schiffe[i], felder = felderVon(s);
  if (!felder.every(([a, b]) => g[a][b] === 2)) return { art: 'hit' };
  felder.forEach(([a, b]) => g[a][b] = 3);
  return { art: 'sunk', schiff: s, felder, rundum: wasserRundum(g, felder) };
}

// Rund um ein versenktes Schiff ist immer Wasser
function wasserRundum(g, felder) {
  const rundum = [];
  felder.forEach(([a, b]) => { for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const rr = a + dr, cc = b + dc;
    if (rr >= 0 && cc >= 0 && rr < 10 && cc < 10 && !g[rr][cc]) { g[rr][cc] = 1; rundum.push([rr, cc]); }
  } });
  return rundum;
}

// Online: Wir kennen die feindlichen Schiffe nicht – wir tragen nur die Antwort ein
function eintragen(sp, z) {
  const g = sp.schuesse;
  if (z.e === 'miss') { g[z.r][z.c] = 1; return { art: 'miss' }; }
  if (z.e === 'hit') { g[z.r][z.c] = 2; return { art: 'hit' }; }
  const felder = z.f;
  felder.forEach(([a, b]) => g[a][b] = 3);
  const senk = felder.length > 1 && felder[0][1] === felder[1][1];
  const schiff = { len: felder.length, r: Math.min(...felder.map(f => f[0])), c: Math.min(...felder.map(f => f[1])), senk };
  sp.schiffe.push(schiff);
  return { art: 'sunk', schiff, felder, rundum: wasserRundum(g, felder) };
}

/* =====================================================================
   COMPUTER-GEGNER
   Matrose: schießt meist zufällig, sucht nach einem Treffer manchmal daneben.
   Admiral: rechnet aus, wo noch Schiffe liegen KÖNNEN, und schießt dorthin,
            wo die meisten Möglichkeiten sind.
   ===================================================================== */
function computerZiel(ziel, stufe) {
  const g = ziel.schuesse, frei = [], treffer = [];
  for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) { if (!g[r][c]) frei.push([r, c]); if (g[r][c] === 2) treffer.push([r, c]); }
  const zufallsFrei = () => frei[zufall(frei.length)];
  if (stufe === 'matrose') {
    if (treffer.length && Math.random() < .6) {
      const n = [];
      treffer.forEach(([r, c]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const rr = r + a, cc = c + b; if (rr >= 0 && cc >= 0 && rr < 10 && cc < 10 && !g[rr][cc]) n.push([rr, cc]); }));
      if (n.length) return n[zufall(n.length)];
    }
    return zufallsFrei();
  }
  if (!treffer.length && Math.random() < .08) return zufallsFrei();
  const punkte = gitter();
  ziel.schiffe.filter(s => !istVersenkt(ziel, s)).forEach(({ len }) => {
    for (const senk of len === 1 ? [false] : [false, true])
      for (let r = 0; r <= (senk ? 10 - len : 9); r++) for (let c = 0; c <= (senk ? 9 : 10 - len); c++) {
        let geht = true, h = 0;
        for (let k = 0; k < len; k++) { const v = g[r + (senk ? k : 0)][c + (senk ? 0 : k)]; if (v === 1 || v === 3) { geht = false; break; } if (v === 2) h++; }
        if (!geht || (treffer.length && !h)) continue;
        const gewicht = treffer.length ? h * h * 10 : 1;
        for (let k = 0; k < len; k++) { const rr = r + (senk ? k : 0), cc = c + (senk ? 0 : k); if (!g[rr][cc]) punkte[rr][cc] += gewicht; }
      }
  });
  let best = -1, wahl = [];
  frei.forEach(([r, c]) => { const p = punkte[r][c]; if (p > best) { best = p; wahl = [[r, c]]; } else if (p === best) wahl.push([r, c]); });
  return best > 0 ? wahl[zufall(wahl.length)] : zufallsFrei();
}

/* =====================================================================
   BILDSCHIRME & ABLAUF
   ===================================================================== */

// Wie geht es nach einem Schuss von „wer“ (0 oder 1) weiter? Treffer → nochmal,
// Wasser → der andere ist dran, alles versenkt → gewonnen. Diese Regel steht nur hier.
function nachSchuss(ziel, erg, wer) {
  const sieg = alleVersenkt(ziel);
  return { sieg, dran: !sieg && erg.art === 'miss' ? 1 - wer : wer };
}

// Die leere Dienstakte – jedes Mal frisch, sonst bleiben alte Orden darin kleben
const akteLeer = () => ({ spiele: 0, siege: 0, niederlagen: 0, schuesse: 0, treffer: 0, versenkt: 0, serie: 0, besteSerie: 0, punkte: 0, orden: {} });

// Für die Tests: außerhalb des Browsers alles herausgeben
if (typeof module !== 'undefined') module.exports = { gitter, zufallsFlotte, schiessen, eintragen, computerZiel, alleVersenkt, nachSchuss, akteLeer };

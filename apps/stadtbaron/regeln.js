// Die Spielregeln von Stadtbaron – ohne Bildschirm und ohne Ton.
// Die Seite lädt diese Datei vor allem anderen; die Tests laden sie ohne Browser (tests/).
const kopie = o => JSON.parse(JSON.stringify(o));
const geld = n => n + ' 🪙';

/* =====================================================================
   DAS SPIELFELD – 40 Felder im Kreis. Feld 0 ist START.
   t: s = Straße, b = Bahnhof, w = Werk, er/ks = Karte ziehen, st = Steuer
   m = Miete: ohne Haus, 1, 2, 3, 4 Häuser, Hotel
   ===================================================================== */
const GRUPPEN = {
  braun: ['#8B5A2B', 50], hellblau: ['#86D3F5', 50], pink: ['#E0559B', 100], orange: ['#F39C2B', 100],
  rot: ['#E2342D', 150], gelb: ['#F5D90A', 150], gruen: ['#22A35A', 200], blau: ['#2552C9', 200],
};
const F = [
  { t: 'start', n: 'START', i: '🏁' },
  { t: 's', n: 'Kieselweg', e: '🪨', g: 'braun', p: 60, m: [2, 10, 30, 90, 160, 250] },
  { t: 'ks', n: 'Stadtkasse', i: '💰' },
  { t: 's', n: 'Sandgasse', e: '🏖️', g: 'braun', p: 60, m: [4, 20, 60, 180, 320, 450] },
  { t: 'st', n: 'Steuer', i: '🧾', b: 200 },
  { t: 'b', n: 'Busbahnhof', i: '🚌', p: 200 },
  { t: 's', n: 'Mühlenweg', e: '🌾', g: 'hellblau', p: 100, m: [6, 30, 90, 270, 400, 550] },
  { t: 'er', n: 'Überraschung', i: '❓' },
  { t: 's', n: 'Gartenstraße', e: '🌻', g: 'hellblau', p: 100, m: [6, 30, 90, 270, 400, 550] },
  { t: 's', n: 'Brunnenplatz', e: '⛲', g: 'hellblau', p: 120, m: [8, 40, 100, 300, 450, 600] },
  { t: 'knast', n: 'Gefängnis', i: '🚓' },
  { t: 's', n: 'Rosenallee', e: '🌹', g: 'pink', p: 140, m: [10, 50, 150, 450, 625, 750] },
  { t: 'w', n: 'Kraftwerk', i: '⚡', p: 150 },
  { t: 's', n: 'Tulpenweg', e: '🌷', g: 'pink', p: 140, m: [10, 50, 150, 450, 625, 750] },
  { t: 's', n: 'Fliederplatz', e: '🦋', g: 'pink', p: 160, m: [12, 60, 180, 500, 700, 900] },
  { t: 'b', n: 'Hafen', i: '⚓', p: 200 },
  { t: 's', n: 'Fischmarkt', e: '🐟', g: 'orange', p: 180, m: [14, 70, 200, 550, 750, 950] },
  { t: 'ks', n: 'Stadtkasse', i: '💰' },
  { t: 's', n: 'Muschelweg', e: '🐚', g: 'orange', p: 180, m: [14, 70, 200, 550, 750, 950] },
  { t: 's', n: 'Leuchtturmweg', e: '🗼', g: 'orange', p: 200, m: [16, 80, 220, 600, 800, 1000] },
  { t: 'park', n: 'Pause', i: '🧺' },
  { t: 's', n: 'Burgstraße', e: '🏰', g: 'rot', p: 220, m: [18, 90, 250, 700, 875, 1050] },
  { t: 'er', n: 'Überraschung', i: '❓' },
  { t: 's', n: 'Ritterweg', e: '🛡️', g: 'rot', p: 220, m: [18, 90, 250, 700, 875, 1050] },
  { t: 's', n: 'Drachenplatz', e: '🐉', g: 'rot', p: 240, m: [20, 100, 300, 750, 925, 1100] },
  { t: 'b', n: 'Flughafen', i: '✈️', p: 200 },
  { t: 's', n: 'Sonnenallee', e: '☀️', g: 'gelb', p: 260, m: [22, 110, 330, 800, 975, 1150] },
  { t: 's', n: 'Goldgasse', e: '👑', g: 'gelb', p: 260, m: [22, 110, 330, 800, 975, 1150] },
  { t: 'w', n: 'Wasserwerk', i: '💧', p: 150 },
  { t: 's', n: 'Sternenweg', e: '⭐', g: 'gelb', p: 280, m: [24, 120, 360, 850, 1025, 1200] },
  { t: 'gehknast', n: 'Ab ins Gefängnis', i: '👮' },
  { t: 's', n: 'Parkring', e: '🎡', g: 'gruen', p: 300, m: [26, 130, 390, 900, 1100, 1275] },
  { t: 's', n: 'Waldallee', e: '🌲', g: 'gruen', p: 300, m: [26, 130, 390, 900, 1100, 1275] },
  { t: 'ks', n: 'Stadtkasse', i: '💰' },
  { t: 's', n: 'Seeufer', e: '🦆', g: 'gruen', p: 320, m: [28, 150, 450, 1000, 1200, 1400] },
  { t: 'b', n: 'Seilbahn', i: '🚡', p: 200 },
  { t: 'er', n: 'Überraschung', i: '❓' },
  { t: 's', n: 'Kristallturm', e: '💎', g: 'blau', p: 350, m: [35, 175, 500, 1100, 1300, 1500] },
  { t: 'st', n: 'Luxussteuer', i: '💍', b: 100 },
  { t: 's', n: 'Königsplatz', e: '🏯', g: 'blau', p: 400, m: [50, 200, 600, 1400, 1700, 2000] },
];
const fName = i => (F[i].e || F[i].i || '') + ' ' + F[i].n;
const kaufbar = i => ['s', 'b', 'w'].includes(F[i].t);
const gruppeFelder = g => F.map((f, i) => f.g === g ? i : -1).filter(i => i >= 0);
const BAHNEN = [5, 15, 25, 35], WERKE = [12, 28];
const HAEUSER = 32, HOTELS = 12;

// Karten: a = was passiert
const KARTEN = {
  er: [
    { x: '🏁 Flitz zum START!', a: 'geh', z: 0 },
    { x: '🐉 Ausflug zum Drachenplatz! (Über START? +200)', a: 'geh', z: 24 },
    { x: '🌹 Besuch auf der Rosenallee! (Über START? +200)', a: 'geh', z: 11 },
    { x: '🏯 Ab zum Königsplatz!', a: 'geh', z: 39 },
    { x: '🚌 Fahr zum Busbahnhof! (Über START? +200)', a: 'geh', z: 5 },
    { x: '🚂 Ab zum nächsten Bahnhof! Gehört er jemandem: doppelte Miete.', a: 'bahn' },
    { x: '🚂 Ab zum nächsten Bahnhof! Gehört er jemandem: doppelte Miete.', a: 'bahn' },
    { x: '⚡ Ab zum nächsten Werk! Gehört es jemandem: Nochmal würfeln und die Zahl mal 10 zahlen (7 gewürfelt = 70 🪙).', a: 'werk' },
    { x: '💡 Du hast etwas erfunden! +50', a: 'geld', b: 50 },
    { x: '🎫 RAUS-AUS-DEM-GEFÄNGNIS-Karte! Heb sie gut auf.', a: 'frei' },
    { x: '🙃 Ups, falsch abgebogen! 3 Felder zurück.', a: 'zurueck' },
    { x: '🚓 Ab ins Gefängnis! (Kein Geld von START)', a: 'knast' },
    { x: '🧹 Frühjahrsputz! Pro Haus 25, pro Hotel 100 zahlen.', a: 'repar', h: 25, ho: 100 },
    { x: '🛴 Zu schnell mit dem Roller! −15', a: 'geld', b: -15 },
    { x: '🍦 Du gibst Eis aus! Jeder bekommt 50 von dir.', a: 'jeder', b: -50 },
    { x: '🐷 Dein Sparschwein ist voll! +150', a: 'geld', b: 150 },
  ],
  ks: [
    { x: '🏁 Flitz zum START!', a: 'geh', z: 0 },
    { x: '🤑 Die Bank hat sich verrechnet! +200', a: 'geld', b: 200 },
    { x: '🦷 Zahnarzt! −50', a: 'geld', b: -50 },
    { x: '🧸 Flohmarkt-Verkauf! +50', a: 'geld', b: 50 },
    { x: '🎫 RAUS-AUS-DEM-GEFÄNGNIS-Karte! Heb sie gut auf.', a: 'frei' },
    { x: '🚓 Ab ins Gefängnis! (Kein Geld von START)', a: 'knast' },
    { x: '🏖️ Ferienkasse! +100', a: 'geld', b: 100 },
    { x: '📬 Geld zurück vom Amt! +20', a: 'geld', b: 20 },
    { x: '🎂 Geburtstag! Jeder schenkt dir 10.', a: 'jeder', b: 10 },
    { x: '☂️ Die Versicherung zahlt! +100', a: 'geld', b: 100 },
    { x: '🩹 Beinbruch beim Klettern! −100', a: 'geld', b: -100 },
    { x: '🎒 Klassenfahrt! −50', a: 'geld', b: -50 },
    { x: '📦 Du hilfst beim Umzug! +25', a: 'geld', b: 25 },
    { x: '🚧 Straßen-Baustelle! Pro Haus 40, pro Hotel 115 zahlen.', a: 'repar', h: 40, ho: 115 },
    { x: '🍰 2. Platz beim Kuchen-Backen! +10', a: 'geld', b: 10 },
    { x: '🎁 Ein Geschenk von Oma Bank! +100', a: 'geld', b: 100 },
  ],
};
const KARTEN_NAME = { er: ['ÜBERRASCHUNG', '❓', 'er'], ks: ['STADTKASSE', '💰', 'ks'] };

/* =====================================================================
   SPIELREGELN ALS PROGRAMM
   Der ganze Spielstand ist ein Objekt st. Jede Aktion (würfeln, kaufen …)
   geht durch anwenden(st, a). Ist sie nicht erlaubt, kommt null zurück.
   So rechnen alle Geräte gleich – und man kann prüfen, ob ein Knopf geht.
   Phasen: wuerfeln → (kaufen | auktion | schulden) → zugEnde → nächster
   ===================================================================== */
function mischen(n) { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function neuesSpiel(spieler, opt) {
  const st = {
    id: Math.random().toString(36).slice(2, 10), status: 'laeuft', phase: 'wuerfeln', nr: 0,
    dran: Math.floor(Math.random() * spieler.length),
    spieler: spieler.map(s => ({ n: s.n, fig: s.fig, f: s.f, ki: !!s.ki, g: s.g || null, geld: opt.start, pos: 0, knast: false, versuche: 0, frei: [], pleite: false })),
    besitz: {}, stapel: { er: mischen(16), ks: mischen(16) }, pasch: 0, nochmal: false, topf: 0,
    opt, wurf: [1, 1], wurfNr: 0, ablauf: [], log: [], info: '', runde: 1,
  };
  st.info = spName(st, st.dran) + ' fängt an.';
  return st;
}
const spName = (st, p) => st.spieler[p].fig + ' ' + st.spieler[p].n;
function log(st, text) { st.info = text; st.log.push(text); if (st.log.length > 40) st.log.shift(); }
const ev = (st, e) => st.ablauf.push(e);
// Spielstufe: 1 = 🐣 Einfach, 2 = 🦊 Mittel, 3 = 🦁 Profi (alle Regeln)
const stufe = st => st.opt.stufe || 3;
const toast = (st, s, x) => ev(st, { a: 'toast', s, x });
const aktive = st => st.spieler.map((s, i) => s.pleite ? -1 : i).filter(i => i >= 0);

// Wer muss gerade etwas tun?
function amZug(st) {
  if (st.phase === 'auktion') return st.auktion.reihe[st.auktion.i];
  if (st.phase === 'handel') return st.handel.an;
  return st.dran;
}

// Häuser und Hotels, die noch in der Bank liegen
function vorrat(st) {
  let h = 0, ho = 0;
  for (const b of Object.values(st.besitz)) { if (b.h === 5) ho++; else h += b.h; }
  return { h: HAEUSER - h, ho: HOTELS - ho };
}
// Ein Haus an die Bank zurückverkaufen (halber Preis). Fehlen in der Bank die 4 Häuser,
// gegen die man ein Hotel tauschen müsste, geht das ganze Hotel auf einmal weg.
function verkaufHaus(st, i) {
  const b = st.besitz[i], stueck = b.h === 5 && vorrat(st).h < 4 ? 5 : 1, erloes = stueck * GRUPPEN[F[i].g][1] / 2;
  b.h -= stueck; st.spieler[b.o].geld += erloes;
  return erloes;
}
// Wer liegt vorn? Pleite zählt zuletzt, sonst entscheidet das Vermögen.
const rangliste = st => st.spieler.map((s, p) => p).sort((a, b) => (st.spieler[a].pleite - st.spieler[b].pleite) || vermoegen(st, b) - vermoegen(st, a));
const besitzer = (st, i) => st.besitz[i] ? st.besitz[i].o : -1;
const hatGruppe = (st, p, g) => gruppeFelder(g).every(i => besitzer(st, i) === p);
const gruppeHaeuser = (st, g) => gruppeFelder(g).some(i => st.besitz[i] && st.besitz[i].h > 0);

function miete(st, i, augen, extra) {
  const f = F[i], b = st.besitz[i], o = b.o;
  if (f.t === 's') return b.h > 0 ? f.m[b.h] : f.m[0] * (hatGruppe(st, o, f.g) ? 2 : 1);
  if (f.t === 'b') { const n = BAHNEN.filter(k => besitzer(st, k) === o).length; return 25 * 2 ** (n - 1) * (extra === 'doppelt' ? 2 : 1); }
  if (f.t === 'w') { const n = WERKE.filter(k => besitzer(st, k) === o).length; return augen * (extra === 'werk10' || n === 2 ? 10 : 4); }
  return 0;
}

// Bezahlen. an: Spieler-Nummer, -1 = Bank, 'topf', 'alle' (gleichmäßig an alle anderen)
function zahle(st, p, betrag, an, grund) {
  const s = st.spieler[p];
  if (s.geld >= betrag) { geldGeben(st, p, betrag, an); return true; }
  if (stufe(st) < 3) {
    // Einfach/Mittel: Die Bank kauft Häuser zurück (halber Preis). Reicht es dann nicht: Spielende.
    for (const [i, b] of Object.entries(st.besitz).sort((x, y) => F[y[0]].p - F[x[0]].p))
      while (b.o === p && b.h > 0 && s.geld < betrag) { verkaufHaus(st, +i); log(st, `🏦 Die Bank kauft ein Haus von ${fName(i)} zurück.`); }
    if (s.geld >= betrag) { geldGeben(st, p, betrag, an); return true; }
    st.schuld = { betrag, an, grund, zurueck: st.phase };
    pleiteGehen(st, p);
    return 'pleite';
  }
  st.schuld = { betrag, an, grund, zurueck: st.phase };
  st.phase = 'schulden';
  log(st, `${spName(st, p)} muss ${geld(betrag)} zahlen (${grund}), hat aber nur ${geld(s.geld)}.`);
  return false;
}
function geldGeben(st, p, betrag, an) {
  st.spieler[p].geld -= betrag;
  if (an === 'topf') { if (st.opt.topf) st.topf += betrag; }
  else if (an === 'alle') { const andere = aktive(st).filter(q => q !== p); andere.forEach(q => { st.spieler[q].geld += betrag / andere.length; ev(st, { a: 'zahlung', von: p, an: q, b: betrag / andere.length }); }); }
  else if (an >= 0) { st.spieler[an].geld += betrag; ev(st, { a: 'zahlung', von: p, an, b: betrag }); }   // Münzen fliegen
}

// Nach dem Landen: Pasch → nochmal würfeln, sonst Zug beenden
function fertig(st) { st.phase = st.nochmal ? 'wuerfeln' : 'zugEnde'; }

function insKnast(st, p) {
  const s = st.spieler[p];
  toast(st, '🚓', 'AB INS GEFÄNGNIS!');
  s.pos = 10; s.knast = true; s.versuche = 0; st.nochmal = false; st.pasch = 0;
  ev(st, { a: 'sprung', p, nach: 10 });
  st.phase = 'zugEnde';
}

function bewege(st, p, schritte, augen) {
  const s = st.spieler[p];
  s.pos += schritte;
  ev(st, { a: 'lauf', p, nach: s.pos % 40 });
  if (s.pos >= 40) { s.pos -= 40; s.geld += 200; log(st, `${spName(st, p)} kommt über START: +200 🪙`); }
  landen(st, p, augen);
}
function gehZu(st, p, ziel, augen, extra) {
  const s = st.spieler[p];
  ev(st, { a: 'lauf', p, nach: ziel });
  if (ziel < s.pos) { s.geld += 200; log(st, `${spName(st, p)} kommt über START: +200 🪙`); }
  s.pos = ziel;
  landen(st, p, augen, extra);
}

function landen(st, p, augen, extra) {
  const s = st.spieler[p], i = s.pos, f = F[i];
  fertig(st);
  if (kaufbar(i)) {
    const b = st.besitz[i];
    if (!b) { st.phase = 'kaufen'; log(st, `${spName(st, p)} steht auf ${fName(i)}. Kaufen für ${geld(f.p)}?`); return; }
    if (b.o === p) { log(st, `${spName(st, p)} ist zu Hause: ${fName(i)} 😊`); return; }
    if (b.hyp) { log(st, `${f.n} hat eine Hypothek – keine Miete.`); return; }
    if (extra === 'werk10') augen = 2 + Math.floor(Math.random() * 6) + Math.floor(Math.random() * 6);
    const m = miete(st, i, augen, extra);
    const rechnung = f.t === 'w' ? ` – 🎲 ${augen} × ${m / augen}` : '';   // Werk: Würfel-Zahl mal 4 oder 10
    log(st, `${spName(st, p)} zahlt ${geld(m)} Miete an ${spName(st, b.o)} (${fName(i)}${rechnung}).`);
    zahle(st, p, m, b.o, 'Miete für ' + f.n);
    toast(st, '🪙', `${spName(st, p)} zahlt ${m} 🪙 Miete an ${spName(st, b.o)}`);
    return;
  }
  if (f.t === 'st') { log(st, `${spName(st, p)} zahlt ${geld(f.b)} ${f.n}.`); ev(st, { a: 'geld', p, b: -f.b }); zahle(st, p, f.b, 'topf', f.n); return; }
  if (f.t === 'er' || f.t === 'ks') { st.phase = 'karte'; st.ziehen = { d: f.t, augen }; log(st, `${spName(st, p)} ist auf ${f.i} ${f.n} – Karte ziehen!`); return; }
  if (f.t === 'gehknast') { log(st, `${spName(st, p)} muss ins Gefängnis!`); return insKnast(st, p); }
  if (f.t === 'park' && st.opt.topf && st.topf > 0) { log(st, `${spName(st, p)} macht Pause und bekommt den Topf: ${geld(st.topf)}!`); ev(st, { a: 'geld', p, b: st.topf }); s.geld += st.topf; st.topf = 0; return; }
  if (f.t === 'knast') log(st, `${spName(st, p)} ist nur zu Besuch im Gefängnis.`);
  else log(st, `${spName(st, p)} steht auf ${f.n}.`);
}

function karteZiehen(st, p, d, augen) {
  const s = st.spieler[p], k = st.stapel[d].shift(), kt = KARTEN[d][k];
  if (kt.a === 'frei') s.frei.push(d); else st.stapel[d].push(k);   // Karte kommt unten wieder in den Stapel
  ev(st, { a: 'karte', d, k, p });
  log(st, `${spName(st, p)} zieht ${KARTEN_NAME[d][0]}: ${kt.x}`);
  switch (kt.a) {
    case 'geh': return gehZu(st, p, kt.z, augen);
    case 'bahn': return gehZu(st, p, BAHNEN.find(b => b > s.pos) ?? 5, augen, 'doppelt');
    case 'werk': return gehZu(st, p, WERKE.find(b => b > s.pos) ?? 12, augen, 'werk10');
    case 'zurueck': s.pos = (s.pos + 37) % 40; ev(st, { a: 'sprung', p, nach: s.pos }); return landen(st, p, augen);
    case 'knast': return insKnast(st, p);
    case 'geld':
      ev(st, { a: 'geld', p, b: kt.b });
      if (kt.b > 0) s.geld += kt.b; else zahle(st, p, -kt.b, 'topf', 'Karte');
      return;
    case 'repar': {
      let summe = 0;
      for (const b of Object.values(st.besitz)) if (b.o === p) summe += b.h === 5 ? kt.ho : b.h * kt.h;
      if (summe) { ev(st, { a: 'geld', p, b: -summe }); zahle(st, p, summe, 'topf', 'Reparatur'); }
      return;
    }
    case 'jeder': {
      const andere = aktive(st).filter(q => q !== p);
      if (kt.b < 0) { ev(st, { a: 'geld', p, b: kt.b * andere.length }); zahle(st, p, -kt.b * andere.length, 'alle', 'Karte'); }
      else for (const q of andere) { const x = Math.min(kt.b, st.spieler[q].geld); st.spieler[q].geld -= x; s.geld += x; ev(st, { a: 'geld', p: q, b: -x }); ev(st, { a: 'zahlung', von: q, an: p, b: x }); }
      return;
    }
  }
}

function naechster(st) {
  let q = st.dran;
  for (;;) {
    const alt = q;
    do q = (q + 1) % st.spieler.length; while (st.spieler[q].pleite);
    if (q <= alt) {                                  // alle waren einmal dran → neue Runde
      st.runde = (st.runde || 1) + 1;
      if (st.opt.runden && st.runde > st.opt.runden) { st.dran = q; return spielEnde(st, `⏰ ${st.opt.runden} Runden sind vorbei!`); }
      if (st.opt.runden && st.runde === st.opt.runden) { log(st, '⏰ Letzte Runde!'); toast(st, '⏰', 'LETZTE RUNDE!'); }
    }
    const s = st.spieler[q];
    if (stufe(st) === 1 && s.knast) { s.knast = false; log(st, `${spName(st, q)} sitzt im Gefängnis und setzt einmal aus. 🚓`); continue; }
    break;
  }
  st.dran = q; st.pasch = 0; st.nochmal = false; st.phase = 'wuerfeln';
  const s = st.spieler[q];
  log(st, `${spName(st, q)} ist dran.` + (s.knast ? ' (im Gefängnis 🚓)' : ''));
}

// Vermögen: Geld + Straßen + Häuser (für die Auswertung)
function vermoegen(st, p) {
  let v = st.spieler[p].geld;
  for (const [i, b] of Object.entries(st.besitz)) if (b.o === p) {
    const f = F[i]; v += b.hyp ? f.p / 2 : f.p;
    if (f.t === 's') v += b.h * GRUPPEN[f.g][1];
  }
  return v;
}

function pleiteGehen(st, p) {
  const s = st.spieler[p], an = st.schuld ? st.schuld.an : -1;
  if (stufe(st) < 3) { s.geld = 0; s.pleite = true; st.schuld = null; return spielEnde(st, `💸 ${spName(st, p)} hat kein Geld mehr – das Spiel ist aus!`); }
  const anSpieler = typeof an === 'number' && an >= 0;
  for (const [i, b] of Object.entries(st.besitz)) if (b.o === p) {
    const f = F[i];
    if (b.h) { s.geld += (b.h === 5 ? 5 : b.h) * GRUPPEN[f.g][1] / 2; b.h = 0; }   // Häuser gehen an die Bank zurück
    if (anSpieler) b.o = an; else delete st.besitz[i];                             // Straßen an Gläubiger oder Bank
  }
  if (anSpieler) { st.spieler[an].geld += Math.max(0, s.geld); st.spieler[an].frei.push(...s.frei); }
  else s.frei.forEach(d => st.stapel[d].push(d === 'er' ? 9 : 4));
  s.geld = 0; s.frei = []; s.pleite = true; s.knast = false; st.schuld = null;
  log(st, `💀 ${spName(st, p)} ist pleite!` + (anSpieler ? ` Alles geht an ${spName(st, an)}.` : ''));
  if (stufe(st) < 3) return spielEnde(st, `💸 ${spName(st, p)} hat kein Geld mehr – das Spiel ist aus!`);
  const rest = aktive(st);
  if (rest.length === 1) { st.phase = 'ende'; st.status = 'ende'; st.sieger = rest[0]; log(st, `🏆 ${spName(st, rest[0])} gewinnt!`); return; }
  if (st.dran === p) naechster(st);
}

// Darf Spieler p gerade Häuser bauen / Hypotheken / handeln? (nur im eigenen Zug)
const verwalten = (st, p) => p === st.dran && ['wuerfeln', 'kaufen', 'zugEnde', 'schulden'].includes(st.phase);
const handelbar = (st, i, p) => besitzer(st, i) === p && !(F[i].t === 's' && gruppeHaeuser(st, F[i].g));

function anwenden(st, a) {
  if (!st || st.status !== 'laeuft') return null;
  const p = a.p, s = st.spieler[p];
  if (!s || s.pleite) return null;
  st.ablauf = [];
  const ok = (() => {
    switch (a.t) {
      case 'wurf': {
        if (st.phase !== 'wuerfeln' || p !== st.dran) return false;
        const [w1, w2] = a.w, augen = w1 + w2, pasch = w1 === w2;
        st.wurf = a.w; st.wurfNr++; ev(st, { a: 'wurf', w: a.w });
        if (s.knast) {
          if (pasch) { s.knast = false; st.nochmal = false; log(st, `${spName(st, p)} würfelt einen Pasch und ist frei!`); bewege(st, p, augen, augen); return true; }
          s.versuche++;
          if (s.versuche < 3) { log(st, `${spName(st, p)} würfelt ${w1}+${w2} – kein Pasch, bleibt im Gefängnis.`); st.phase = 'zugEnde'; return true; }
          s.knast = false; st.nochmal = false;
          log(st, `${spName(st, p)}: dritter Versuch ohne Pasch – zahlt 50 🪙 und geht los.`);
          ev(st, { a: 'geld', p, b: -50 });
          st.phase = 'zugEnde';
          const r = zahle(st, p, 50, 'topf', 'Gefängnis'); if (r !== true) { if (st.schuld) st.schuld.weiter = augen; return true; }
          bewege(st, p, augen, augen); return true;
        }
        st.nochmal = pasch;
        if (pasch) { st.pasch++; if (st.pasch === 3) { log(st, `${spName(st, p)} würfelt den dritten Pasch – ab ins Gefängnis!`); insKnast(st, p); return true; } }
        bewege(st, p, augen, augen);
        if (pasch && st.phase !== 'schulden' && st.nochmal) st.info += ' Pasch – nochmal würfeln!';
        return true;
      }
      case 'knastZahlen':
        if (st.phase !== 'wuerfeln' || p !== st.dran || !s.knast || s.geld < 50) return false;
        geldGeben(st, p, 50, 'topf'); s.knast = false; ev(st, { a: 'geld', p, b: -50 });
        log(st, `${spName(st, p)} zahlt 50 🪙 und ist frei. Jetzt würfeln!`); return true;
      case 'knastKarte': {
        if (st.phase !== 'wuerfeln' || p !== st.dran || !s.knast || !s.frei.length) return false;
        const d = s.frei.shift(); st.stapel[d].push(d === 'er' ? 9 : 4); s.knast = false;
        log(st, `${spName(st, p)} benutzt die Raus-Karte. Jetzt würfeln!`); return true;
      }
      case 'kaufen': {
        const i = s.pos, f = F[i];
        if (st.phase !== 'kaufen' || p !== st.dran || s.geld < f.p) return false;
        s.geld -= f.p; st.besitz[i] = { o: p, h: 0, hyp: false }; ev(st, { a: 'geld', p, b: -f.p }); ev(st, { a: 'blink', i });
        toast(st, f.e || f.i, 'GEKAUFT! 🎉');
        log(st, `${spName(st, p)} kauft ${fName(i)} für ${geld(f.p)}.`); fertig(st); return true;
      }
      case 'nicht':
        if (st.phase !== 'kaufen' || p !== st.dran || stufe(st) === 3) return false;
        log(st, `${spName(st, p)} kauft ${fName(s.pos)} nicht.`); fertig(st); return true;
      case 'versteigern': {
        if (st.phase !== 'kaufen' || p !== st.dran || stufe(st) < 3) return false;
        const reihe = []; for (let k = 0; k < st.spieler.length; k++) { const q = (st.dran + k) % st.spieler.length; if (!st.spieler[q].pleite) reihe.push(q); }
        st.auktion = { f: s.pos, gebot: 0, wer: -1, reihe, i: 0 }; st.phase = 'auktion';
        log(st, `${F[s.pos].n} wird versteigert! ${spName(st, reihe[0])} bietet zuerst.`); return true;
      }
      case 'gebot': {
        const A = st.auktion;
        if (st.phase !== 'auktion' || p !== amZug(st) || a.b <= A.gebot || a.b > s.geld) return false;
        A.gebot = a.b; A.wer = p; A.i = (A.i + 1) % A.reihe.length;
        log(st, `${spName(st, p)} bietet ${geld(a.b)}.`); auktionPruefen(st); return true;
      }
      case 'passen': {
        const A = st.auktion;
        if (st.phase !== 'auktion' || p !== amZug(st)) return false;
        A.reihe.splice(A.i, 1); if (A.i >= A.reihe.length) A.i = 0;
        log(st, `${spName(st, p)} steigt aus.`); auktionPruefen(st); return true;
      }
      case 'bauen': {
        const i = a.f, f = F[i], b = st.besitz[i];
        if (!verwalten(st, p) || st.phase === 'schulden' || f.t !== 's' || !b || b.o !== p || b.h >= 5 || !hatGruppe(st, p, f.g)) return false;
        const fs = gruppeFelder(f.g);
        if (fs.some(k => st.besitz[k].hyp) || (stufe(st) > 1 && b.h > Math.min(...fs.map(k => st.besitz[k].h)))) return false;
        const preis = GRUPPEN[f.g][1], v = vorrat(st);
        if (s.geld < preis || (b.h < 4 && v.h < 1) || (b.h === 4 && v.ho < 1)) return false;
        s.geld -= preis; b.h++; ev(st, { a: 'geld', p, b: -preis }); ev(st, { a: 'blink', i });
        toast(st, b.h === 5 ? '🏨' : '🏠', b.h === 5 ? 'HOTEL GEBAUT!' : 'HAUS GEBAUT!');
        log(st, `${spName(st, p)} baut ${b.h === 5 ? 'ein Hotel' : 'ein Haus'} auf ${fName(i)}.`); return true;
      }
      case 'abreissen': {
        const i = a.f, f = F[i], b = st.besitz[i];
        if (!verwalten(st, p) || f.t !== 's' || !b || b.o !== p || !b.h) return false;
        const fs = gruppeFelder(f.g);
        if (stufe(st) > 1 && b.h < Math.max(...fs.map(k => st.besitz[k].h))) return false;
        const hotel = b.h === 5, preis = verkaufHaus(st, i); ev(st, { a: 'geld', p, b: preis });
        log(st, `${spName(st, p)} verkauft ${hotel ? 'das Hotel' : 'ein Haus'} auf ${f.n} (+${preis} 🪙).`); return true;
      }
      case 'hyp': {
        const i = a.f, f = F[i], b = st.besitz[i];
        if (stufe(st) < 3 || !verwalten(st, p) || !b || b.o !== p || b.hyp || (f.t === 's' && gruppeHaeuser(st, f.g))) return false;
        b.hyp = true; s.geld += f.p / 2; ev(st, { a: 'geld', p, b: f.p / 2 });
        log(st, `${spName(st, p)} nimmt eine Hypothek auf ${f.n} (+${f.p / 2} 🪙).`); return true;
      }
      case 'einloesen': {
        const i = a.f, f = F[i], b = st.besitz[i], preis = Math.ceil(f.p / 2 * 1.1);
        if (stufe(st) < 3 || !verwalten(st, p) || st.phase === 'schulden' || !b || b.o !== p || !b.hyp || s.geld < preis) return false;
        b.hyp = false; s.geld -= preis; ev(st, { a: 'geld', p, b: -preis });
        log(st, `${spName(st, p)} löst die Hypothek auf ${f.n} ein (−${preis} 🪙).`); return true;
      }
      case 'handel': {
        if (stufe(st) < 2 || !verwalten(st, p)) return false;
        const q = a.an, o = st.spieler[q];
        if (!o || q === p || o.pleite) return false;
        const g = a.gib, n = a.nimm;
        if (!g.f.every(i => handelbar(st, i, p)) || !n.f.every(i => handelbar(st, i, q))) return false;
        if (g.g < 0 || n.g < 0 || g.g > s.geld || n.g > o.geld || g.k > s.frei.length || n.k > o.frei.length) return false;
        if (!g.f.length && !n.f.length && !g.g && !n.g && !g.k && !n.k) return false;
        st.handel = { von: p, an: q, gib: g, nimm: n, zurueck: st.phase }; st.phase = 'handel';
        log(st, `${spName(st, p)} macht ${spName(st, q)} ein Angebot.`); return true;
      }
      case 'gegen': {
        const H = st.handel;
        if (st.phase !== 'handel' || p !== H.an) return false;
        const q = H.von, o = st.spieler[q], g = a.gib, n = a.nimm;
        if (!g.f.every(i => handelbar(st, i, p)) || !n.f.every(i => handelbar(st, i, q))) return false;
        if (g.g < 0 || n.g < 0 || g.g > s.geld || n.g > o.geld || g.k > s.frei.length || n.k > o.frei.length) return false;
        if (!g.f.length && !n.f.length && !g.g && !n.g && !g.k && !n.k) return false;
        st.handel = { von: p, an: q, gib: g, nimm: n, zurueck: H.zurueck };
        log(st, `🔁 ${spName(st, p)} macht ein Gegenangebot.`); return true;
      }
      case 'handelJa': case 'handelNein': case 'handelWeg': {
        const H = st.handel;
        if (st.phase !== 'handel' || (a.t === 'handelWeg' ? p !== H.von : p !== H.an)) return false;
        st.phase = H.zurueck; st.handel = null;
        if (a.t !== 'handelJa') { log(st, a.t === 'handelWeg' ? `${spName(st, p)} zieht das Angebot zurück.` : `${spName(st, p)} lehnt ab.`); return true; }
        const v = st.spieler[H.von], z = st.spieler[H.an];
        H.gib.f.forEach(i => st.besitz[i].o = H.an); H.nimm.f.forEach(i => st.besitz[i].o = H.von);
        v.geld += H.nimm.g - H.gib.g; z.geld += H.gib.g - H.nimm.g;
        z.frei.push(...v.frei.splice(0, H.gib.k)); v.frei.push(...z.frei.splice(0, H.nimm.k));
        [...H.gib.f, ...H.nimm.f].forEach(i => ev(st, { a: 'blink', i }));
        log(st, `🤝 ${spName(st, H.an)} nimmt das Angebot von ${spName(st, H.von)} an!`); return true;
      }
      case 'zahlen': {
        const S = st.schuld;
        if (st.phase !== 'schulden' || p !== st.dran || s.geld < S.betrag) return false;
        geldGeben(st, p, S.betrag, S.an); st.schuld = null; st.phase = S.zurueck;
        log(st, `${spName(st, p)} hat bezahlt.`);
        if (S.weiter) bewege(st, p, S.weiter, S.weiter);
        return true;
      }
      case 'pleite':
        if (st.phase !== 'schulden' || p !== st.dran) return false;
        pleiteGehen(st, p); return true;
      case 'ziehen': {
        if (st.phase !== 'karte' || p !== st.dran) return false;
        const Z = st.ziehen; st.ziehen = null; fertig(st);
        karteZiehen(st, p, Z.d, Z.augen); return true;
      }
      case 'fertig':
        if (st.phase !== 'zugEnde' || p !== st.dran) return false;
        naechster(st); return true;
    }
    return false;
  })();
  if (!ok) return null;
  st.nr++;
  return st;
}

function auktionPruefen(st) {
  const A = st.auktion;
  if (A.reihe.length > 1 || (A.reihe.length === 1 && A.wer !== A.reihe[0])) return;
  const f = F[A.f];
  if (A.wer >= 0) {
    st.spieler[A.wer].geld -= A.gebot; st.besitz[A.f] = { o: A.wer, h: 0, hyp: false };
    ev(st, { a: 'geld', p: A.wer, b: -A.gebot }); ev(st, { a: 'blink', i: A.f });
    toast(st, f.e || f.i, 'ERSTEIGERT! 🔨');
    log(st, `🔨 ${spName(st, A.wer)} ersteigert ${fName(A.f)} für ${geld(A.gebot)}!`);
  } else log(st, `Niemand wollte ${f.n} – es bleibt bei der Bank.`);
  st.auktion = null; fertig(st);
}

// Spiel vorzeitig auswerten: Wer am meisten besitzt, gewinnt
function spielEnde(st, grund) {
  const rang = rangliste(st);
  st.status = 'ende'; st.phase = 'ende'; st.sieger = rang[0]; st.grund = grund || '';
  if (grund) log(st, grund);
  log(st, `🏆 ${spName(st, rang[0])} ist am reichsten und gewinnt!`);
  return st;
}
function auswerten(st) { st.ablauf = []; spielEnde(st); st.nr++; return st; }

/* =====================================================================
   COMPUTER-SPIELER 🤖 – einfache, aber ganz schlaue Regeln
   ===================================================================== */
function kiAktion(st) {
  const p = amZug(st), s = st.spieler[p];
  const reserve = 120 + 40 * Object.values(st.besitz).filter(b => b.o !== p && b.h > 0).length;
  const probier = a => anwenden(kopie(st), { ...a, p }) ? a : null;
  const wert = i => {                                   // Wie wichtig ist mir dieses Feld?
    const f = F[i]; let w = f.p;
    if (f.t === 's') {
      const fs = gruppeFelder(f.g), meine = fs.filter(k => besitzer(st, k) === p).length, fremd = fs.filter(k => besitzer(st, k) >= 0 && besitzer(st, k) !== p);
      if (meine === fs.length - 1) w *= 2;               // macht meine Farbe komplett
      else if (fremd.length === fs.length - 1 && new Set(fremd.map(k => besitzer(st, k))).size === 1) w *= 1.5;   // blockiert jemanden
      else w *= 1.15;
    } else w *= 1.2;
    return w;
  };
  const bauen = () => {
    for (const g of Object.keys(GRUPPEN).reverse()) {
      if (!hatGruppe(st, p, g)) continue;
      const fs = gruppeFelder(g).sort((x, y) => st.besitz[x].h - st.besitz[y].h);
      if (s.geld - GRUPPEN[g][1] < reserve) continue;
      for (const i of fs) { const a = probier({ t: 'bauen', f: i }); if (a) return a; }
    }
    for (const [i, b] of Object.entries(st.besitz)) if (b.o === p && b.hyp && s.geld - F[i].p * .55 > reserve + 150) { const a = probier({ t: 'einloesen', f: +i }); if (a) return a; }
    return null;
  };
  switch (st.phase) {
    case 'wuerfeln':
      if (s.knast) {
        if (s.frei.length) return { t: 'knastKarte' };
        const frei = F.filter((f, i) => kaufbar(i) && !st.besitz[i]).length;
        if (frei > 8 && s.geld > 300) return { t: 'knastZahlen' };
      }
      return bauen() || { t: 'wurf', w: wuerfeln() };
    case 'zugEnde': return bauen() || { t: 'fertig' };
    case 'karte': return { t: 'ziehen' };
    case 'kaufen': { const f = F[s.pos]; return s.geld - f.p >= Math.min(reserve, 80) || (wert(s.pos) > f.p * 1.4 && s.geld >= f.p) ? { t: 'kaufen' } : { t: stufe(st) < 3 ? 'nicht' : 'versteigern' }; }
    case 'auktion': {
      const A = st.auktion, max = Math.min(wert(A.f), s.geld - 50);
      const schritt = A.gebot < 50 ? 10 : A.gebot < 200 ? 20 : 50, neu = A.gebot + schritt;
      return neu <= max ? { t: 'gebot', b: neu } : { t: 'passen' };
    }
    case 'handel': {
      const H = st.handel, w = l => l.f.reduce((x, i) => x + (st.besitz[i].hyp ? F[i].p / 2 : wert(i)), 0) + l.g + l.k * 50;
      const bekomme = w(H.gib), gebe = H.nimm.f.reduce((x, i) => x + wert(i), 0) * 1.1 + H.nimm.g + H.nimm.k * 50;
      return { t: bekomme >= gebe * 1.15 && bekomme > 0 ? 'handelJa' : 'handelNein' };
    }
    case 'schulden': {
      if (s.geld >= st.schuld.betrag) return { t: 'zahlen' };
      const meine = Object.entries(st.besitz).filter(([, b]) => b.o === p).map(([i]) => +i).sort((x, y) => F[x].p - F[y].p);
      for (const i of meine) { const a = probier({ t: 'abreissen', f: i }); if (a) return a; }
      for (const i of meine) { const a = probier({ t: 'hyp', f: i }); if (a) return a; }
      return { t: 'pleite' };
    }
  }
  return null;
}
const wuerfeln = () => [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];

// Für die Tests: außerhalb des Browsers alles herausgeben
if (typeof module !== 'undefined') module.exports = { F, GRUPPEN, neuesSpiel, anwenden, amZug, vorrat, vermoegen, rangliste, zahle, kiAktion, kopie };

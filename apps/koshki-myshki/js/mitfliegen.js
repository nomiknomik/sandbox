// Zusammen spielen: die Rakete gehört allen.
// Roter Knopf → bei allen kommt sie heraus. Wer drinsitzt, fliegt mit, wenn eine Katze startet
// (die ist dann Pilot und lenkt). Wer draußen steht, sieht sie abheben.
const REISE = ['start', 'flug', 'landung'];

// Was ich den anderen über die Rakete erzähle
export function meineRakete(raum) {
  const w = raum.imFlug && raum.weltall;
  return { z: raum.zustand, t: raum.zustand === 'start' ? raum.t : 0, mit: raum.mit !== null, ziel: raum.zielId,
    kn: raum.knopf, fl: w ? [w.pos.x, w.pos.y, w.pos.z, w.gier, w.nick, w.roll, w.tempo, w.umlauf.id] : null };
}

// andere: Map Nummer → { stand, da }   (da = vor kurzem gehört)
export function raketeSchritt(raum, andere, dt, gastgeber, meineNr) {
  for (const [nr, k] of andere) if (k.da) raum.knopfVonAussen(k.stand.r.kn, !gastgeber && nr === '0');

  const piloten = [...andere].filter(([, k]) => k.da && !k.stand.r.mit && REISE.includes(k.stand.r.z));
  const start = piloten.find(([, k]) => k.stand.r.z === 'start' && k.stand.o === raum.ort);
  // Zwei drücken gleichzeitig „Starten“: die kleinere Nummer steuert
  const gleichzeitig = start && raum.zustand === 'start' && raum.mit === null && raum.t < 3 && Number(start[0]) < meineNr;
  if (start && (raum.zustand === 'drin' || gleichzeitig)) {
    raum.starten(); raum.mit = start[0]; raum.t = start[1].stand.r.t;
  } else if (start && raum.frei && !raum.abflug && start[1].stand.r.t < 3) raum.abflug = { t: start[1].stand.r.t };

  if (raum.mit === null) return;
  if (raum.zustand === 'drin' || raum.zustand === 'raus' || raum.frei) { raum.mit = null; return; }
  const pilot = andere.get(raum.mit);
  if (!pilot?.da) { raum.mit = null; return; }          // Pilot weg → ich lenke selbst
  if (!raum.imFlug) return;
  const s = pilot.stand.r, w = raum.weltall;
  if (s.z === 'landung') raum.landen(s.ziel);
  else if (s.z !== 'start' && s.z !== 'flug') raum.landen(pilot.stand.o);
  else if (s.fl) {
    const [x, y, z, gier, nick, roll, tempo, id = null] = s.fl, a = Math.min(1, dt * 8);
    w.pos.set(w.pos.x + (x - w.pos.x) * a, w.pos.y + (y - w.pos.y) * a, w.pos.z + (z - w.pos.z) * a);
    Object.assign(w, { gier, nick, roll, tempo, weg: true, ziel: null }); w.umlauf.id = id;
  }
}

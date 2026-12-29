// Das Spielfeld: Minen legen, aufdecken, Fahnen, gewonnen oder verloren – ohne Bild und ohne Ton.
// Die Seite lädt diese Datei zuerst; die Tests laden sie ohne Browser (tests/).
const STUFEN = { b: [9, 9, 10], i: [16, 16, 40], e: [30, 16, 99] };   // Breite, Höhe, Minen

function neuesFeld(stufe) {
  const [W, H, M] = STUFEN[stufe], leer = wert => new Array(W * H).fill(wert);
  return { W, H, M, mine: leer(false), num: leer(0), open: leer(false), flag: leer(false), started: false, over: false, won: false, knall: [] };
}
function nachbarn(f, i) {
  const x = i % f.W, y = (i / f.W) | 0, r = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const a = x + dx, b = y + dy;
    if ((dx || dy) && a >= 0 && b >= 0 && a < f.W && b < f.H) r.push(b * f.W + a);
  }
  return r;
}
// Zahlen ausrechnen: wie viele Minen liegen rund um jedes Feld?
const zaehleMinen = f => { f.num = f.num.map((_, i) => nachbarn(f, i).filter(a => f.mine[a]).length); };
// Minen erst beim ersten Antippen legen – dort und rundherum ist nie eine
function legeMinen(f, sicher, zufall = Math.random) {
  const ban = new Set([sicher, ...nachbarn(f, sicher)]), pool = [...f.mine.keys()].filter(i => !ban.has(i));
  for (let j = pool.length - 1; j > 0; j--) { const r = Math.floor(zufall() * (j + 1)); [pool[j], pool[r]] = [pool[r], pool[j]]; }
  for (let m = 0; m < f.M; m++) f.mine[pool[m]] = true;
  zaehleMinen(f);
}
// Breitensuche: Felder nah am Klick zuerst. Gibt [Feld, Entfernung] zurück (für die Welle).
function oeffne(f, i) {
  const q = [[i, 0]], neu = [];
  while (q.length) {
    const [c, tiefe] = q.shift();
    if (f.open[c] || f.flag[c]) continue;
    f.open[c] = true; neu.push([c, tiefe]);
    if (f.num[c] === 0 && !f.mine[c]) for (const a of nachbarn(f, c)) if (!f.open[a]) q.push([a, tiefe + 1]);
  }
  return neu;
}
// Feld antippen. Auf eine schon offene Zahl: alle Nachbarn ohne Fahne aufdecken, wenn die Fahnenzahl passt.
// Antwort: die neu geöffneten Felder. f.knall enthält alle Minen, die dabei hochgegangen sind.
function aufdecken(f, i, zufall) {
  if (f.over || f.flag[i]) return [];
  if (!f.started) { f.started = true; legeMinen(f, i, zufall); }
  let ziele = [i];
  if (f.open[i]) {
    const n = nachbarn(f, i);
    if (!f.num[i] || n.filter(a => f.flag[a]).length !== f.num[i]) return [];
    ziele = n.filter(a => !f.flag[a] && !f.open[a]);
  }
  f.knall = ziele.filter(a => f.mine[a]);
  const neu = [];
  for (const a of ziele) if (!f.mine[a]) neu.push(...oeffne(f, a));
  if (f.knall.length) { f.over = true; f.knall.forEach(a => f.open[a] = true); }
  else if (f.open.filter(Boolean).length === f.W * f.H - f.M) { f.over = f.won = true; f.mine.forEach((m, j) => { if (m) f.flag[j] = true; }); }
  return neu;
}
function fahne(f, i) {
  if (f.over || f.open[i]) return false;
  f.flag[i] = !f.flag[i];
  return true;
}
const restMinen = f => f.M - f.flag.filter(Boolean).length;

// --- Merken auf dem Gerät (speicher = localStorage oder eine Attrappe im Test) ---
function liesZeiten(speicher) { try { return JSON.parse(speicher.getItem('ms-best')) || {}; } catch { return {}; } }
const bestzeit = (speicher, stufe) => liesZeiten(speicher)[stufe] ?? null;     // 0 Sekunden ist auch eine Zeit
function merkeZeit(speicher, stufe, zeit) {
  const alle = liesZeiten(speicher);
  if (alle[stufe] != null && alle[stufe] <= zeit) return false;
  alle[stufe] = zeit;
  try { speicher.setItem('ms-best', JSON.stringify(alle)); } catch {}
  return true;
}
function liesStufe(speicher) { try { const s = speicher.getItem('ms-stufe'); return STUFEN[s] ? s : 'b'; } catch { return 'b'; } }

// Für die Tests: außerhalb des Browsers alles herausgeben
if (typeof module !== 'undefined') module.exports = { neuesFeld, nachbarn, legeMinen, zaehleMinen, aufdecken, fahne, restMinen, bestzeit, merkeZeit, liesStufe };

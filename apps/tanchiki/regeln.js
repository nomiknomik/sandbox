// Regeln, die mehrere Stellen brauchen – ohne Bildschirm und ohne Ton.
// Die Seite (und die 3D-Grafik) fragen hier nach; die Tests laden die Datei ohne Browser (tests/).

// Ist das Level geschafft? Normal: alle 20 Gegner UND der Boss sind weg. Angriff: die Basis oben ist kaputt.
// Im Duell gibt es keine Level. S kann der Spielstand oder die Ansicht eines Mitspielers sein.
function levelGeschafft(S) {
  if (S.duell || S.panzer.some(p => p.sp < 0)) return false;
  return S.angriff ? !!S.basis2Kaputt : S.gegnerIdx >= 20 && S.boss === 2;
}

// Darf dieser Spielstand zum Weiterspielen gemerkt werden? Nur laufende Spiele auf diesem einen Gerät.
const darfSichern = (S, rolle) => !!S && rolle === 'lokal' && !S.netz && !S.vorbei && !S.ende && S.phase !== 'gameover' && !(S.opt && S.opt.demo);
const istVorbei = S => !!S && !!(S.vorbei || S.ende || S.phase === 'gameover');

// Für die Tests: außerhalb des Browsers alles herausgeben
if (typeof module !== 'undefined') module.exports = { levelGeschafft, darfSichern, istVorbei };

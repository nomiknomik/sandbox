// Regeln fürs Steuern, ohne 3D und ohne Seite (tests/steuerung.test.js).

export const TOTE_ZONE = 0.15;                  // so wenig Joystick zählt als losgelassen

// Kamera folgt: nach «warte» Sekunden ohne eigenes Schauen dreht sie sich beim Laufen hinter die Katze
export const FOLGEN = { aus: null, langsam: { warte: 1.5, tempo: 1.2 }, schnell: { warte: 0.6, tempo: 3 } };
export function folgeBlick({ blick, katze, x, z, ruhig, stufe, dt }) {
  const f = FOLGEN[stufe];
  if (!f || ruhig < f.warte || Math.hypot(x, z) < TOTE_ZONE) return blick;
  const diff = Math.atan2(Math.sin(katze - blick), Math.cos(katze - blick));
  return blick + diff * Math.min(1, dt * f.tempo);
}

// Wie beim alten GTA: Solange Pfeil oder Joystick gleich bleiben, läuft die Katze geradeaus, auch wenn die
// Kamera von selbst hinter sie schwenkt. Sonst würde sie bei «rückwärts» ewig im Kreis laufen.
// Wer selbst die Kamera dreht, lenkt die Katze weiter mit.
export class FesteRichtung {
  x = 0; z = 0; gedreht = 0;                    // gemerkte Eingabe; so weit hat sich die Kamera seitdem selbst gedreht
  // Gibt die Blickrichtung zurück, von der aus «vor, zurück, links, rechts» zählt
  lenken(x, z, kamera) {
    const laeuft = Math.hypot(x, z) >= TOTE_ZONE, lief = Math.hypot(this.x, this.z) >= TOTE_ZONE;
    const neu = laeuft !== lief || laeuft && Math.abs(Math.atan2(x * this.z - z * this.x, x * this.x + z * this.z)) > 0.5;   // ein Joystick wackelt ein bisschen
    if (neu) { this.x = x; this.z = z; this.gedreht = 0; }
    return kamera - this.gedreht;
  }
  mitgedreht(wieViel) { this.gedreht += wieViel; }
}

// Welche Tasten laufen (x, z) und welche schauen (dreh, neig)
export function tasten(gedrueckt, belegung) {
  const t = (...c) => c.some(k => gedrueckt.has(k)) ? 1 : 0;
  const wasd = belegung === 'wasd';
  return {
    x: t('ArrowRight', ...wasd ? ['KeyD'] : []) - t('ArrowLeft', ...wasd ? ['KeyA'] : []),
    z: t('ArrowUp', ...wasd ? ['KeyW'] : []) - t('ArrowDown', ...wasd ? ['KeyS'] : []),
    dreh: wasd ? 0 : t('KeyD') - t('KeyA'),
    neig: wasd ? 0 : t('KeyW') - t('KeyS'),
  };
}

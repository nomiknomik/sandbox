// Regeln fürs Steuern, ohne 3D und ohne Seite (tests/steuerung.test.js).

// Kamera folgt: nach «warte» Sekunden ohne eigenes Schauen dreht sie sich beim Laufen hinter die Katze
export const FOLGEN = { aus: null, langsam: { warte: 1.5, tempo: 1.2 }, schnell: { warte: 0.6, tempo: 3 } };
export function folgeBlick({ blick, katze, x, z, ruhig, stufe, dt }) {
  const f = FOLGEN[stufe];
  if (!f || ruhig < f.warte || Math.hypot(x, z) < 0.15 || z < -0.3) return blick;     // rückwärts: nicht herumschwenken
  const diff = Math.atan2(Math.sin(katze - blick), Math.cos(katze - blick));
  return blick + diff * Math.min(1, dt * f.tempo * (0.35 + Math.max(0, z)));          // seitwärts nur sachte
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

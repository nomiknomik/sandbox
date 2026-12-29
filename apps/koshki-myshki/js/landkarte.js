// Landkarte: Wo ist die Katze? Kennt alle Orte (Omas Haus, draußen, Siedlung, Planeten) mit ihren
// Räumen, Verstecken, Geheimgängen und Näpfen. Ein neuer Ort trägt sich einfach ein – mehr braucht das Spiel nicht.
//
// Ein Ort = { ort(p) → { name, raum?, haus?, innen? } oder null,  verstecke?: […], geheimgaenge?: […] }
//   raum = { name, geheim? }   haus = { name }   innen = steht p in einem Zimmer?
//   verstecke: { name, x0, x1, z0, z1, y }       geheimgaenge: { name, x0, x1, z0, z1, y0, y1 }
export const ZUHAUSE = 'Omas Haus';
const imFeld = (p, r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1;

export class Landkarte {
  constructor(naepfe = []) { this.orte = []; this.planet = null; this.naepfe = naepfe; }
  // Wer zuerst eingetragen ist, wird zuerst gefragt
  trageEin(...orte) { this.orte.push(...orte); }
  get hier() { return this.planet ? [this.planet] : this.orte; }     // auf einem Planeten gilt nur dessen Karte

  wo(p) {
    for (const o of this.hier) { const w = o.ort(p); if (w) return { raum: null, haus: null, innen: !!w.raum, ...w }; }
    return { name: '…', raum: null, haus: null, innen: false };
  }
  // Ist p in einem Geheimraum bei Oma zu Hause? (dort wird Beute zur Trophäe)
  geheimDaheim(p) { const w = this.wo(p); return !!w.raum?.geheim && w.haus?.name === ZUHAUSE; }
  versteck(p) { return this.#suche('verstecke', v => imFeld(p, v) && Math.abs(p.y - v.y) < 0.4); }
  gang(p) { return this.#suche('geheimgaenge', g => imFeld(p, g) && p.y > g.y0 && p.y < g.y1); }
  napf(p) { return this.naepfe.find(n => !(n.warte > 0) && Math.hypot(p.x - n.x, p.z - n.z) < 0.4 && Math.abs(p.y - n.y) < 0.3); }

  #suche(was, passt) { for (const o of this.hier) { const f = o[was]?.find(passt); if (f) return f; } return null; }
}

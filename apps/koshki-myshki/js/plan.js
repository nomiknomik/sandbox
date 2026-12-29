// Der Plan von draußen: Straße, Gehwege, Garten, Pool, Nachbarhaus, Restaurant … (alles in Metern)
// Hier kann man Dinge verschieben.
export const PLAN = {
  welt:      { x0: -40, x1: 60, z0: -36, z1: 32 },
  strasse:   { x0: -40, x1: 60, z0: -16, z1: -9 },          // 2 Fahrspuren
  gehwegN:   { z0: -9, z1: -6 },                             // Gehweg auf unserer Seite
  gehwegS:   { z0: -19, z1: -16 },                           // Gehweg gegenüber
  zebra:     { x0: 5.75, x1: 8.25 },                         // Zebrastreifen vor unserem Gartentor
  ampel:     { x0: 22, x1: 24 },                             // Fußgängerampel vor dem Restaurant
  tor:       { x0: 6.2, x1: 7.8 },
  garten:    { x0: -8, x1: 22, z0: -5.9, z1: 30 },
  terrasse:  { x0: 0, x1: 10, z0: 10, z1: 13, h: 0.1 },
  pool:      { x0: 1, x1: 9, z0: 14, z1: 19, wand: 0.25, boden: -2.0, wasser: -0.12 },
  tunnel:    { x0: 4.4, x1: 5.6, z0: 18.75, z1: 23, y0: -2.0, y1: -1.4 },
  schacht:   { x0: 4, x1: 6, z0: 23, z1: 24.6 },             // dort taucht man im Spielzimmer auf
  spielzimmer: { x0: 1, x1: 9, z0: 21.5, z1: 27, h: 2.5 },
  turm:      { x0: 10, x1: 11.2, z0: 14, z1: 15.2, h: 2.4 },  // Rutschen-Turm
  restaurant: { x0: 16, x1: 30, z0: -31, z1: -20, h: 3.2, tuer: 23 },
  nachbar:   { x0: -2, x1: 10, z0: -31, z1: -21, h: 3.0, tuer: 4 },
  gartentor: { z0: 11.0, z1: 12.6 },                         // Tor im Westzaun → zum Raketenplatz
  raketenweg: [{ x0: -12.9, x1: 0, z0: 11.2, z1: 12.4 }],
  kletterbaum: { x: -4.5, z: 19.5 },                         // dicker Baum mit Höhle (Versteck)
  kellerschacht: { x0: 12, x1: 13, z0: 10.125, z1: 11.1, tief: -2.8 },   // Geheimgang: Keller ↔ Garten
  buschloch: { z0: 25.3, z1: 25.7 },                         // Loch in der Wand vom Spielzimmer, hinter Büschen
};

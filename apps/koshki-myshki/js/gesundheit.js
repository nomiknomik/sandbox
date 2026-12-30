// Gesundheit der Katze: Herzen und Schonzeit. Nur hier steht die Regel, ob ein Treffer zählt
// und ob die Katze blinkt.
// (Ohne 3D und ohne Seite – darum einfach zu testen: tests/gesundheit.test.js)
export const VOLL = 5;
const SCHONZEIT = 2.5;          // so viele Sekunden kann ihr nach einem Treffer nichts passieren

export class Gesundheit {
  #schon = 0;                   // geschützt: so lange zählt kein Treffer
  #blink = 0;                   // gerade getroffen: nur dann blinkt sie (in der Rakete ist sie bloß geschützt)
  constructor() { this.herzen = VOLL; this.geaendert = () => {}; }     // geaendert() wird gerufen, wenn sich die Herzen ändern

  get voll() { return this.herzen === VOLL; }
  get verwundbar() { return this.#schon <= 0; }
  get blinkt() { return this.#blink > 0; }
  schonen(sekunden) { this.#schon = Math.max(this.#schon, sekunden); }
  schritt(dt) { if (this.#schon > 0) this.#schon -= dt; if (this.#blink > 0) this.#blink -= dt; }

  // Aua! Gibt 'geschont' (zählt nicht), 'aua' oder 'ohnmacht' (keine Herzen mehr) zurück
  treffer(n = 1) {
    if (!this.verwundbar) return 'geschont';
    this.schonen(SCHONZEIT);
    this.#blink = SCHONZEIT;
    this.#setze(this.herzen - n);
    return this.herzen > 0 ? 'aua' : 'ohnmacht';
  }
  heilen(n = 1) { this.#setze(this.herzen + n); }
  // Nach der Ohnmacht oder dem Krankenhaus: alle Herzen wieder da
  aufwachen(schonzeit = 2) { this.#schon = schonzeit; this.#blink = 0; this.#setze(VOLL); }

  #setze(n) {
    const neu = Math.max(0, Math.min(VOLL, n));
    if (neu !== this.herzen) { this.herzen = neu; this.geaendert(); }
  }
}

// Über die Straße gehen: erst links und rechts schauen, dann am Zebrastreifen oder bei Grün.
// Wer nicht schaut, wird von den Autos zu spät gesehen. (Die Autos selbst fahren in verkehr.js.)
import * as ton from './ton.js';
import { PLAN } from './plan.js';

const GESCHAUT = 8;             // so viele Sekunden zählt ein Blick
const S = PLAN.strasse, Z = PLAN.zebra, A = PLAN.ampel;
const zwischen = (x, feld, rand) => x > feld.x0 - rand && x < feld.x1 + rand;

export class Strasse {
  // angefahren(auto) wird gerufen, wenn ein Auto die Katze erwischt
  constructor({ katze, aufgaben, meldung }, verkehr, angefahren) {
    Object.assign(this, { katze, aufgaben, meldung, verkehr, angefahren });
    this.links = this.rechts = -99;      // wann zuletzt nach links (Westen) / rechts (Osten) geschaut
    this.weg = null;                     // gerade auf der Straße? { von: 'N'/'S', zebra, ampel }
    this.hupPause = 0;
  }
  geschaut(zeit) { return zeit - this.links < GESCHAUT && zeit - this.rechts < GESCHAUT; }

  // blick = Richtung der Kamera, leute = Fußgänger auf der Straße
  schritt(dt, zeit, blick, leute) {
    const k = this.katze.fuesse;
    this.#schauen(k, zeit, blick);
    this.#autos(dt, k, leute);
    this.#ueberqueren(k, zeit);
  }
  #schauen(k, zeit, blick) {
    if (!(k.z > PLAN.gehwegS.z0 - 0.5 && k.z < PLAN.gehwegN.z1 + 0.5 && k.y < 1)) return;
    const bx = Math.sin(blick);
    if (bx > 0.7) this.rechts = zeit;
    if (bx < -0.7) this.links = zeit;
    if (zwischen(k.x, Z, 1.5) && this.aufgaben.erstesMal('hinweis:schauen')) this.meldung('👀 Zebrastreifen! Erst nach links und nach rechts schauen (Kamera drehen) – dann gehen.');
  }
  #autos(dt, k, leute) {
    const v = this.verkehr.schritt(dt, k, leute);
    this.hupPause -= dt;
    if (v.hupe) { ton.hupe(); if (this.hupPause <= 0) { this.hupPause = 6; this.meldung('🚗 HUUUP! Vorsicht, ein Auto! Hier gibt es keinen Zebrastreifen!'); } }
    if (v.ueberfahren && this.katze.gesundheit.verwundbar) this.angefahren(v.ueberfahren);
  }
  #ueberqueren(k, zeit) {
    const drauf = k.z > S.z0 && k.z < S.z1 && k.y < 0.8, { verkehr, meldung, aufgaben } = this;
    if (drauf && !this.weg) {
      const zebra = zwischen(k.x, Z, 0.3), ampel = zwischen(k.x, A, 0.3), ok = this.geschaut(zeit);
      this.weg = { von: k.z > (S.z0 + S.z1) / 2 ? 'N' : 'S', zebra, ampel: ampel && verkehr.fussGruen };
      verkehr.unachtsam = !ok;
      if (zebra) meldung(ok ? '👀 Gut geschaut! Die Autos sehen dich und halten.' : '😱 Du hast nicht geschaut! Die Autos sehen dich zu spät!');
      if (ampel && !verkehr.fussGruen) meldung('🚦 Rot! Die Autos halten nicht für dich – schnell rüber oder zurück!');
    }
    if (this.weg && !drauf) {
      const nach = k.z > S.z1 ? 'N' : 'S', drueben = nach !== this.weg.von && k.z > S.z0 - 3 && k.z < S.z1 + 3;
      if (drueben && this.weg.zebra && zwischen(k.x, Z, 0.8)) { meldung('🦓 Sicher über den Zebrastreifen! Die Autos haben gewartet.'); aufgaben.melde('zebra'); }
      if (drueben && this.weg.ampel && zwischen(k.x, A, 0.8)) { meldung('🚦 Brav bei Grün über die Ampel!'); aufgaben.melde('ampel'); }
      this.weg = null; verkehr.unachtsam = false;
    }
  }
}

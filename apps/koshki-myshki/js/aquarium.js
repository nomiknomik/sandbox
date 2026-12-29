// Aquarien: davor sitzen + Pfote = Fische angeln. Oben drauf 3× schubsen = umwerfen (dann kommen alle!).
import * as THREE from '../vendor/three.js';
import { mat } from './modelle.js';
import * as ton from './ton.js';
import { Angeln } from './tiere.js';

const T = THREE, AUFRAEUMEN = 25;

export class Aquarium {
  constructor(spiel, aquarien) {
    this.spiel = spiel; this.aquarien = aquarien; this.angeln = new Angeln(); this.maul = null;      // maul = geangelter Fisch
    for (const aq of aquarien) aq.warte = 0;
  }
  get angelt() { return this.angeln.aktiv; }
  #nah() {
    const k = this.spiel.katze.fuesse;
    return this.aquarien.find(aq => !aq.umgekippt && Math.hypot(k.x - aq.x, k.z - aq.z) < 0.95 && k.y > aq.y - 0.2 && k.y < aq.y + 1.5) || null;
  }
  // Die Aufräum-Uhr läuft immer, auch wenn die Katze gerade woanders ist
  uhr(dt) { for (const aq of this.aquarien) if (aq.umgekippt && (aq.aufraeumen -= dt) <= 0) this.#aufraeumen(aq); }
  // Zusammen spielen: was ist gerade umgekippt? und: bei mir auch umkippen (ohne Punkte)
  umgekippte() { return this.aquarien.flatMap((aq, i) => aq.umgekippt ? [{ i, rest: aq.aufraeumen }] : []); }
  kippe(i, rest = AUFRAEUMEN) { const aq = this.aquarien[i]; if (aq && !aq.umgekippt) this.#kippen(aq, rest); }
  // Pfote gedrückt. Gibt true zurück, wenn sie hier etwas tut
  pfote() {
    if (this.angelt) { this.#ergebnis(this.angeln.druecken()); return true; }
    const aq = this.#nah(); if (!aq) return false;
    if (this.spiel.katze.fuesse.y > aq.y + 1.0) { this.#schubsen(aq); return true; }
    if (aq.warte > 0) return false;
    this.angeln.start(aq); return true;
  }
  schritt(dt, zeit) {
    if (this.angeln.schritt(dt) === 'weg') this.#ergebnis('weg');
    if (!this.angelt && this.#nah() && this.spiel.aufgaben.erstesMal('hinweis:aquarium')) this.spiel.meldung('🐟 Am Aquarium: Pfote drücken = Fische angeln!');
    this.#fischImMaul(dt, zeit);
    for (const aq of this.aquarien) this.#becken(aq, dt, zeit);
  }

  // ---------- Angeln ----------
  #ergebnis(erg) {
    const { katze, tropfen, schalk, meldung, aufgaben, aergern } = this.spiel, aq = this.angeln.aq; aq.warte = 2;
    if (erg === 'treffer') {
      const fische = aq.obj.userData.fische || [], f = fische[Math.floor(Math.random() * fische.length)];
      if (f) { f.userData.weg = true; this.maul = { f, aq, zeit: 2 }; }
      ton.platsch(); ton.juhu();
      tropfen.spritzen(katze.pos, 10, 1.2);
      schalk(15, '🐟 Fisch geangelt!'); aufgaben.melde('fisch');
      aergern(katze.fuesse, 25, false);
    } else if (erg === 'daneben') {
      ton.platsch();
      katze.nass = 10;
      tropfen.spritzen(katze.pos, 24, 2.2);
      meldung('💦 PLATSCH! Ins Wasser gefallen – 10 Sekunden nass und langsam.');
      aergern(katze.fuesse, 40, true);
    } else meldung('🐟 Der Fisch ist weggeschwommen.');
  }
  #fischImMaul(dt, zeit) {
    if (!this.maul) return;
    const { katze, meldung } = this.spiel, { f, aq } = this.maul, p = katze.pos;
    this.maul.zeit -= dt;
    f.position.copy(f.parent.worldToLocal(new T.Vector3(p.x + Math.sin(katze.yaw) * 0.3, p.y + 0.08, p.z + Math.cos(katze.yaw) * 0.3)));
    f.rotation.y = katze.yaw - aq.rot + Math.PI / 2 + Math.sin(zeit * 30) * 0.4;   // zappelt
    if (this.maul.zeit <= 0) { f.userData.weg = false; this.maul = null; ton.platsch(); meldung('🐟 Platsch – der Fisch springt zurück ins Wasser!'); }
  }

  // ---------- Umwerfen (3× von oben schubsen) ----------
  #schubsen(aq) {
    const { schalk, meldung, aufgaben, aergern } = this.spiel;
    aq.schubs = (aq.schubs || 0) + 1; aq.wackeln = 0.5;
    ton.hops();
    if (aq.schubs < 3) { meldung(`🐾 Schubs! (${aq.schubs}/3)`); return; }
    this.#kippen(aq);
    this.spiel.umgekippt?.(this.aquarien.indexOf(aq));
    aergern({ x: aq.x, y: aq.y, z: aq.z }, 100, true);
    schalk(50, '🌊 SPLASCH! Das Aquarium ist umgekippt – alle kommen angerannt!');
    aufgaben.melde('aquarium');
  }
  // Was man sieht und hört, wenn es kippt
  #kippen(aq, rest = AUFRAEUMEN) {
    const { scene, tropfen } = this.spiel;
    if (this.angelt && this.angeln.aq === aq) this.angeln.stop();
    aq.schubs = 0; aq.umgekippt = true; aq.kipp = 0; aq.aufraeumen = rest;
    aq.cols.slice(1).forEach(c => c.setEnabled(false));   // nur das Becken – der Schrank bleibt stehen
    // Pfütze vor dem Aquarium
    const vorn = { x: aq.x + Math.sin(aq.rot) * 1.0, z: aq.z + Math.cos(aq.rot) * 1.0 };
    const p = new T.Mesh(new T.CircleGeometry(1, 28), mat('#5BB8F0', { op: 0.55, r: 0.05 }));
    p.rotation.x = -Math.PI / 2; p.position.set(vorn.x, aq.y + 0.012, vorn.z); p.scale.setScalar(0.01); scene.add(p);
    aq.pfuetze = p;
    // Fische zappeln auf dem Boden
    aq.zappler = (aq.obj.userData.fische || []).map((f, i) => {
      f.userData.weg = true;
      const a = i * 2.1; return { f, w: new T.Vector3(vorn.x + Math.cos(a) * 0.5, aq.y + 0.04, vorn.z + Math.sin(a) * 0.5) };
    });
    ton.krach(1.3); setTimeout(ton.platsch, 250);
    tropfen.spritzen({ x: vorn.x, y: aq.y + 0.4, z: vorn.z }, 24, 3);
  }
  #becken(aq, dt, zeit) {
    if (aq.warte > 0) aq.warte -= dt;
    let kipp = 0;
    if (aq.umgekippt) {
      aq.kipp = Math.min(1, aq.kipp + dt * 2.5);
      kipp = aq.kipp * aq.kipp * Math.PI / 2;
      if (aq.pfuetze) aq.pfuetze.scale.setScalar(Math.min(1.4, aq.pfuetze.scale.x + dt * 2));
      for (const z of aq.zappler) {                        // Fische springen auf dem Boden
        const w = z.w.clone(); w.y += Math.abs(Math.sin(zeit * 9 + z.w.x * 7)) * 0.12;
        z.f.position.copy(z.f.parent.worldToLocal(w)); z.f.rotation.set(Math.PI / 2, zeit * 3, Math.sin(zeit * 20) * 0.5);
      }
    } else if (aq.wackeln > 0) { aq.wackeln -= dt; kipp = Math.sin(aq.wackeln * 40) * 0.05 * aq.wackeln; }
    // Becken kippt nach vorn über die untere Vorderkante und rutscht auf den Boden
    const becken = aq.obj.userData.becken; if (!becken) return;
    const kq = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), kipp), pivot = new T.Vector3(0, 0.7, 0.225);
    becken.quaternion.copy(kq);
    becken.position.copy(pivot).sub(pivot.clone().applyQuaternion(kq));
    if (aq.umgekippt) becken.position.y -= aq.kipp * aq.kipp * 0.25;
  }
  #aufraeumen(aq) {
    aq.umgekippt = false;
    aq.cols.slice(1).forEach(c => c.setEnabled(true));
    this.spiel.scene.remove(aq.pfuetze); aq.pfuetze = null;
    for (const z of aq.zappler) { z.f.rotation.set(0, 0, 0); z.f.userData.weg = false; }
    this.spiel.meldung('🧽 Oma hat aufgeräumt. Das Aquarium steht wieder, die Fische schwimmen.');
  }
}

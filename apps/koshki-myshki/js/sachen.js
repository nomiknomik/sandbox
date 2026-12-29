// Zusammen spielen: verschobene und getragene Sachen liegen bei allen am selben Platz.
// Jedes Gerät rechnet seine Physik selbst. Wer etwas bewegt hat, sagt den anderen, wo es ist:
// einmal beim Losfliegen (mit Schwung) und einmal, wenn es wieder ruhig liegt.
// Der Gastgeber meldet alles, was sich bei ihm bewegt; ein Mitspieler nur, was seine Katze angefasst hat.
import { maulOrt } from './tragen.js';

const WEIT = 0.05;       // so weit (Meter) verschoben lohnt sich eine Nachricht
const RUHIG = 0.3;       // so lange (Sekunden) still = liegt

const drehung = yaw => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
const abstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const ort = d => { const p = d.body.translation(); return { x: p.x, y: p.y, z: p.z }; };
const tempo = d => { const v = d.body.linvel(); return Math.hypot(v.x, v.y, v.z); };

export class Sachen {
  // c = { dyn, R, katze, maul, andere (die fremden Katzen), nr() = meine Nummer, stelle(typ, x, y, z), sende(m), baue() = Planet bauen }
  constructor(c) {
    this.c = c; this.gast = false;
    for (const d of c.dyn) this.#merke(d, true);
  }
  #merke(d, vonAnfang) {
    d.lage = ort(d);                       // so kennen es alle
    if (vonAnfang) { const q = d.body.rotation(); d.start = { p: d.lage, q: { x: q.x, y: q.y, z: q.z, w: q.w } }; }
    d.still = 0;
  }
  // Gerade wurde ein Planet gebaut: seine Sachen stehen am Anfangsplatz, das ist für niemanden neu
  anfang(liste) { for (const d of liste) this.#merke(d, true); }
  // Meine Katze hat es geschubst oder abgelegt: jetzt erzähle ich davon
  angefasst(d) { d.fremd = false; d.meins = d.sagen = true; d.still = 0; }
  // War ich das? Nur dann gibt es hier Punkte und Scherben
  meins(d) { return d.traeger === undefined && !d.fremd && (!this.gast || !!d.meins); }
  getragen() { return this.c.maul.beute?.id; }

  beginne(rolle) {
    this.gast = rolle === 'gast';
    for (const d of this.c.dyn) { if (!d.lage) this.#merke(d); d.meins = d.fremd = d.rollt = d.sagen = false; d.abgelegt = undefined; d.still = 0; }
  }
  ende() {
    for (const d of this.c.dyn) { if (d.traeger !== undefined) this.#fallen(d); d.fremd = false; }
    this.gast = false;
  }

  // Einmal pro Bild
  schritt(dt) {
    this.#maeuler();
    const k = this.c.katze;
    for (const d of this.c.dyn) {
      if (d.weg || d.traeger !== undefined || this.c.maul.beute === d) continue;
      if (!d.lage) { this.#merke(d); d.meins = d.sagen = true; }      // hier neu dazugekommen (Glücksstern): allen zeigen
      const v = tempo(d);
      // mit der Katze dagegengelaufen?
      if (v > 0.15 && k.tempo > 0.3 && abstand(k.pos, d.body.translation()) < 0.6) this.angefasst(d);
      d.still = v < 0.05 ? d.still + dt : 0;
      if (d.fremd || (this.gast && !d.meins)) {
        if (d.still > RUHIG) { d.fremd = false; d.lage = ort(d); }
        continue;
      }
      const weit = abstand(ort(d), d.lage) > WEIT;
      if (!d.rollt && weit && v > 0.3) { d.rollt = true; this.#melde(d); }
      if (d.still > RUHIG) {
        if (weit || d.rollt || d.sagen) this.#melde(d);
        d.rollt = d.meins = d.sagen = false;
      }
    }
  }
  // Die anderen Katzen halten ihre Sachen im Maul
  #maeuler() {
    const { dyn, maul, andere, nr, R } = this.c, halter = new Map();
    for (const [n, k] of andere) if (k.stand?.g) halter.set(k.stand.g, { nr: Number(n), k });
    for (const id of halter.keys()) this.#finde(id);       // z. B. ein Glücksstern, den ich noch nicht kenne
    for (const d of dyn) {
      if (d.weg) continue;
      let h = halter.get(d.id);
      // «abgelegt» kam schon an, der Katzen-Zettel hinkt noch nach
      if (h && d.abgelegt === h.nr) h = null; else d.abgelegt = undefined;
      // Zwei gleichzeitig zugepackt? Die kleinere Nummer behält es
      if (h && maul.beute === d) { if (h.nr > nr()) h = null; else maul.loslassen(); }
      if (!h) { if (d.traeger !== undefined) this.#fallen(d); continue; }
      if (d.traeger === undefined) { d.col.setSensor(true); d.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true); }
      d.traeger = h.nr; d.gezaehlt = true; d.prev = 0;
      const p = maulOrt(h.k.pos, h.k.yaw), q = drehung(h.k.yaw);
      d.body.setTranslation(p, true); d.body.setRotation(q, true);
      d.body.setNextKinematicTranslation(p); d.body.setNextKinematicRotation(q);
    }
  }
  // Nicht mehr im Maul: wieder ganz normal. Wo es landet, sagt der Träger.
  #fallen(d) {
    d.traeger = undefined; d.fremd = true; d.still = 0;
    d.body.setBodyType(this.c.R.RigidBodyType.Dynamic, true);
    d.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    d.col.setSensor(false);
  }

  // ---------- Nachrichten ----------
  #zettel(d) {
    const p = d.body.translation(), q = d.body.rotation(), v = d.body.linvel();
    return { e: 'sache', id: d.id, p: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w], v: d.still > RUHIG ? [0, 0, 0] : [v.x, v.y, v.z], t: !!d.trophae };
  }
  #melde(d) { d.lage = ort(d); this.c.sende(this.#zettel(d)); }
  // Jemand hat etwas bewegt: bei mir genauso hinlegen
  hoere(m) {
    const d = this.#finde(m.id);
    if (!d) return;
    if (this.c.maul.beute === d) return;                        // ich habe es gerade selbst im Maul
    if (d.traeger !== undefined) { d.abgelegt = d.traeger; this.#fallen(d); }
    const [x, y, z] = m.p, [qx, qy, qz, qw] = m.q, [vx, vy, vz] = m.v;
    this.#setze(d, { x, y, z }, { x: qx, y: qy, z: qz, w: qw }, { x: vx, y: vy, z: vz });
    if (m.t) d.trophae = true;
  }
  #finde(id) {
    // eine Sache von einem Planeten (weit weg vom Dorf): erst den bauen, sonst gäbe es sie später doppelt
    if (Number(id.split(':')[1]) > 250) this.c.baue?.();
    const da = this.c.dyn.find(d => d.id === id);
    if (da) return da.weg ? null : da;                          // weg = bei mir schon kaputt
    const [typ, ...xyz] = id.split(':'), d = this.c.stelle(typ, ...xyz.map(Number));
    if (d) this.#merke(d);
    return d;
  }
  #setze(d, p, q, v) {
    d.body.setTranslation(p, true); d.body.setRotation(q, true);
    d.body.setLinvel(v, true); d.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    // das hat jemand anderes getan: keine Punkte, nicht zerbrechen, nicht zurückmelden
    d.fremd = true; d.meins = d.rollt = d.sagen = false; d.prev = 0; d.still = 0; d.lage = p;
  }
  // Für Nachzügler: alles, was nicht mehr am Anfangsplatz liegt
  stand() {
    return this.c.dyn.filter(d => !d.weg && d.traeger === undefined && this.c.maul.beute !== d && (!d.start || d.trophae || abstand(ort(d), d.start.p) > WEIT))
      .map(d => this.#zettel(d));
  }
  // Beim Dazukommen: erst alles an den Anfangsplatz, dann so wie beim Gastgeber
  uebernimm(liste) {
    for (const d of this.c.dyn) {
      if (d.weg || !d.start || this.c.maul.beute === d || d.traeger !== undefined) continue;
      if (abstand(ort(d), d.start.p) > WEIT) this.#setze(d, d.start.p, d.start.q, { x: 0, y: 0, z: 0 });
      d.trophae = false;
    }
    for (const m of liste) this.hoere(m);
  }
}

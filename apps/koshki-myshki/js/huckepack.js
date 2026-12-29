// Zusammen spielen: Eine Katze trägt eine andere im Maul (Maul-Knopf). Springen befreit.
// Jedes Gerät bewegt nur seine eigene Katze: Die Trägerin sagt «ich habe Katze 2»,
// und das Gerät von Katze 2 setzt sich selbst an ihr Maul. So sehen alle dasselbe.
import { maulOrt } from './tragen.js';

// Wo die getragene Katze baumelt: quer vor der Schnauze
const platz = (p, yaw) => { const m = maulOrt(p, yaw); return { x: m.x, y: m.y + 0.12, z: m.z, yaw: yaw + Math.PI / 2 }; };
const MITTE = 0.18;            // von den Pfoten bis zur Körpermitte

export class Huckepack {
  // c = { katze (meine), andere() = Nummer → fremde Katze (nur die, die gerade da sind), nr(), ort(), frei() = nicht in der Rakete,
  //       tragbar() = darf man mich gerade hochheben?, meldung }
  constructor(c) { this.c = c; this.wen = null; this.von = null; this.los = null; this.zuletzt = null; }
  get getragen() { return this.von !== null; }
  // steht 20-mal in der Sekunde im Zettel meiner Katze
  melden() { return { h: this.wen ?? undefined, los: this.los ?? undefined, tb: this.c.tragbar() }; }

  // Maul-Knopf: absetzen oder die Katze vor mir packen. false = hier ist keine, dann sind Sachen dran
  maulKnopf() {
    if (this.wen !== null) { this.wen = null; return true; }
    const { katze, meldung } = this.c, p = katze.pos, fx = Math.sin(katze.yaw), fz = Math.cos(katze.yaw);
    for (const [nr, k] of this.c.andere()) {
      const dx = k.pos.x - p.x, dz = k.pos.z - p.z, d = Math.hypot(dx, dz);
      if (d > 0.65 || Math.abs(k.pos.y - p.y) > 0.4 || (dx * fx + dz * fz) / (d || 1) < 0.2 || !this.#nehmbar(Number(nr), k)) continue;
      this.wen = Number(nr); meldung('👄 Du trägst eine Katze!');
      return true;
    }
    return false;
  }
  #nehmbar(nr, k) {
    const s = k.stand;
    return s.tb && s.s && s.o === this.c.ort() && s.h === undefined && s.los !== this.c.nr() && this.#traeger(nr) === null;
  }
  // Wer (außer mir) hat Katze «nr» im Maul? Wollen mehrere, gewinnt die kleinste Nummer
  #traeger(nr) {
    let best = null;
    for (const [n, k] of this.c.andere()) if (k.stand.h === nr && (best === null || Number(n) < best)) best = Number(n);
    return best;
  }

  // Einmal pro Bild
  schritt() {
    const andere = this.c.andere(), ich = this.c.nr();
    let von = this.#traeger(ich);
    if (this.los !== null) {                            // meine Befreiung ist noch nicht angekommen
      if (andere.get(this.los)?.stand.h !== ich) this.los = null;
      else if (von === this.los) von = null;
    }
    // Zwei packen sich gegenseitig: die kleinere Nummer trägt
    if (von !== null && von === this.wen && von > ich) von = null;
    if (von !== null) {
      this.wen = null;
      if (!this.c.tragbar() || !this.c.frei() || andere.get(von).stand.o !== this.c.ort()) { this.los = von; von = null; }
      else if (this.von === null) this.c.meldung('🙀 Du wirst getragen! Spring, um dich loszustrampeln.');
    }
    // Neu gepackt wird nur aus der Nähe: nach einer Funkpause bin ich vielleicht längst weitergelaufen
    if (von !== null && this.von === null) {
      const p = andere.get(von).pos, m = this.c.katze.pos;
      if (Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z) > 1.5) { this.los = von; this.wen = null; von = null; }
    }
    if (von !== null) { const k = andere.get(von); this.zuletzt = { x: k.pos.x, y: k.pos.y, z: k.pos.z, yaw: k.yaw }; }
    else if (this.von !== null) this.#absetzen();
    this.von = von;
    if (this.wen === null) return;
    const k = andere.get(this.wen), s = k?.stand;
    // weg, in der Rakete, im Krankenhaus, losgestrampelt oder jemand mit kleinerer Nummer war schneller
    const anderer = this.#traeger(this.wen);
    if (!s || !s.tb || !s.s || s.o !== this.c.ort() || !this.c.frei() || s.los === ich || (anderer !== null && anderer < ich)) this.wen = null;
  }

  // Jeden Physik-Schritt, solange ich getragen werde: ich hänge am Maul
  haenge() {
    const k = this.c.andere().get(this.von); if (!k) return;
    const p = platz(k.pos, k.yaw), katze = this.c.katze;
    katze.teleport({ x: p.x, y: p.y - MITTE, z: p.z });
    Object.assign(katze, { yaw: p.yaw, tempo: 0, amBoden: false });
  }
  // Losstrampeln
  springen() {
    if (this.von === null) return;
    this.los = this.von; this.von = null; this.#absetzen();
    const k = this.c.katze;
    k.vy = 5; k.miauZeit = 0.6;
  }
  // Wieder auf eigene Pfoten: dort, wo die Trägerin steht (vor ihrer Schnauze könnte eine Wand sein)
  #absetzen() {
    const z = this.zuletzt, k = this.c.katze;
    if (!z || !this.c.frei()) return;
    k.teleport({ x: z.x, y: z.y - MITTE, z: z.z });
    k.schub = { x: Math.sin(z.yaw) * 1.5, z: Math.cos(z.yaw) * 1.5 };
  }
  // Ich bin umgefallen oder das Zusammenspielen ist vorbei: alle loslassen
  loslassen() {
    this.wen = null;
    if (this.von !== null) { this.los = this.von; this.von = null; }
  }
  ende() {
    if (this.von !== null) { this.von = null; this.#absetzen(); }
    this.wen = this.los = null;
  }

  // Bei den fremden Katzen: wer getragen wird, hängt am Maul (ohne hinterherzuhinken)
  zeige(andere) {
    const meine = this.c.katze, ich = this.c.nr();
    const haenge = (nr, traegerPos, yaw) => {
      const k = andere.get(nr); if (!k) return;
      const p = platz(traegerPos, yaw);
      Object.assign(k.pos, { x: p.x, y: p.y, z: p.z }); k.yaw = p.yaw; k.amBoden = false; k.tempo = 0;
    };
    for (const [n, k] of andere) {
      const h = k.stand.h;
      if (h !== undefined && h !== ich && andere.get(h)?.stand.los !== Number(n)) haenge(h, k.pos, k.yaw);
    }
    if (this.wen !== null) haenge(this.wen, meine.pos, meine.yaw);
  }
}

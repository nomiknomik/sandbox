// Zusammen spielen: die gemeinsame Welt. Der Gastgeber hat recht:
// er rechnet Oma und Opa und führt Aufgaben und die Liste der zerbrochenen Sachen.
const MITTE = 0.18;            // von den Pfoten bis zur Körpermitte

export class Welt {
  // c = { zusammen, bewohner, bau, scherben, aufgaben, katze, raum, ton, meldung, getroffen }
  constructor(c) {
    Object.assign(this, { c, kaputt: new Set(), rolle: null, stand: '' });
    const vorher = c.aufgaben.geaendert;
    c.aufgaben.geaendert = () => { vorher(); if (this.rolle === 'wirt') this.sende({ e: 'stand', stand: c.aufgaben.stand }); };
  }
  get wirt() { return this.rolle === 'wirt'; }
  get gast() { return this.rolle === 'gast'; }
  sende(m, nr) { this.c.zusammen.ereignis(m, nr); }

  beginne(rolle) { this.rolle = rolle; }
  ende() {
    this.rolle = null; this.c.aufgaben.allein();
    for (const b of this.c.bewohner) { b.wen = 0; b.sagtGehoert = 0; }
  }
  // Ein Mitspieler ist da: ihm die Welt erzählen
  dazu(nr) { this.sende({ e: 'welt', kaputt: [...this.kaputt], stand: this.c.aufgaben.stand }, nr); }

  // ---------- Zerbrochene Sachen ----------
  zerbrochen(d) { this.kaputt.add(d.id); this.sende({ e: 'scherbe', id: d.id }); }
  zerstoere(id, laut) {
    this.kaputt.add(id);
    const d = this.c.bau.dyn.find(d => d.id === id && !d.weg); if (!d) return;
    const p = this.c.scherben.zerspringen(d), k = this.c.katze.fuesse;
    if (laut && Math.hypot(p.x - k.x, p.y - k.y, p.z - k.z) < 9) this.c.ton.krach(0.5);
  }

  // ---------- Oma und Opa ----------
  // Unsinn! «wer» = Nummer der Katze (0 = Gastgeber). Gejagt wird, wer es war.
  aergern(wo, plus, laut, wer = 0) {
    if (this.gast) return this.sende({ e: 'aerger', wo: { x: wo.x, y: wo.y, z: wo.z }, plus, laut });
    for (const b of this.c.bewohner) {
      const jagtSchon = b.zustand === 'jagd' || b.zustand === 'schlag';
      if (b.aergern(wo, plus, laut) && !jagtSchon) b.wen = wer;
    }
  }
  // Diese Katze ist ohnmächtig oder gerettet: Wer sie jagt, beruhigt sich
  ruhig(wer = 0) {
    if (this.gast) return this.sende({ e: 'ruhig' });
    for (const b of this.c.bewohner) if ((b.wen || 0) === wer) { b.wut = 0; b.zustand = 'ruhe'; b.weg = null; b.warte = 3; }
  }
  // so sieht die Katze eines Mitspielers für Oma aus
  ziel(nr) {
    const k = nr && this.c.zusammen.andere.get(nr);
    if (!k) return this.c.katze;
    const s = k.stand, p = k.pos;
    return { pos: p, fuesse: { x: p.x, y: p.y - MITTE, z: p.z }, versteckt: s.v || !s.s || s.o !== 'erde', gesundheit: { verwundbar: s.vw } };
  }
  // Ein Physik-Schritt für Oma und Opa (nur beim Gastgeber)
  bewohnerSchritt(dt) {
    for (const b of this.c.bewohner) {
      const nr = b.wen && this.c.zusammen.andere.has(b.wen) ? b.wen : 0;
      if (b.schritt(dt, this.ziel(nr)) === 'treffer') {
        if (!nr) this.c.getroffen(b);
        else { b.wut = Math.max(0, b.wut - 35); this.sende({ e: 'treffer', b: this.c.bewohner.indexOf(b) }, nr); }
      }
      if (b.spruch) { b.sagt = { n: (b.sagt?.n || 0) + 1, t: b.spruch }; if (this.c.raum.ort !== 'erde') b.spruch = ''; }
    }
  }
  // Was der Gastgeber 20-mal in der Sekunde über Oma und Opa erzählt
  omas() {
    return this.c.bewohner.map(b => { const p = b.body.translation(); return { p: [p.x, p.y, p.z], y: b.yaw, w: b.wut, z: b.zustand, t: b.tempo, s: b.schlagZeit, sagt: b.sagt }; });
  }
  omasHoeren(liste) {
    liste?.forEach((o, i) => {
      const b = this.c.bewohner[i]; if (!b) return;
      const p = { x: o.p[0], y: o.p[1], z: o.p[2] };
      b.body.setTranslation(p, true); b.body.setNextKinematicTranslation(p);
      Object.assign(b, { yaw: o.y, wut: o.w, zustand: o.z, tempo: o.t, schlagZeit: o.s });
      if (o.sagt && o.sagt.n !== b.sagtGehoert) { if (b.sagtGehoert !== undefined && this.c.raum.ort === 'erde') b.spruch = o.sagt.t; b.sagtGehoert = o.sagt.n; }
    });
  }

  // ---------- Anstupsen ----------
  stups() {
    const { katze, zusammen, raum } = this.c, p = katze.pos, fx = Math.sin(katze.yaw), fz = Math.cos(katze.yaw);
    for (const [nr, k] of zusammen.andere) {
      const dx = k.pos.x - p.x, dz = k.pos.z - p.z, d = Math.hypot(dx, dz);
      if (k.stand.o !== raum.ort || !k.stand.s || d > 0.65 || Math.abs(k.pos.y - p.y) > 0.4 || (dx * fx + dz * fz) / (d || 1) < 0.2) continue;
      this.sende({ e: 'stups', an: Number(nr), dx: fx, dz: fz }, this.wirt ? nr : undefined);
      return true;
    }
    return false;
  }
  angestupst(m) {
    const k = this.c.katze;
    k.schub = { x: m.dx * 2.5, z: m.dz * 2.5 }; k.vy = 2.2; k.miauZeit = 0.6; this.c.ton.miau(); this.c.meldung('🐾 Angestupst!');
  }

  // ---------- Nachrichten ----------
  hoere(nr, m) {
    const { aufgaben } = this.c;
    if (this.wirt) {
      if (m.e === 'scherbe') { this.zerstoere(m.id, true); for (const n of this.c.zusammen.andere.keys()) if (n !== nr) this.sende(m, n); }
      else if (m.e === 'aufgabe' && ['melde', 'einmal'].includes(m.art)) aufgaben[m.art](...m.w);
      else if (m.e === 'aerger') this.aergern(m.wo, m.plus, m.laut, nr);
      else if (m.e === 'ruhig') this.ruhig(nr);
      else if (m.e === 'stups') { if (m.an === 0) this.angestupst(m); else this.sende(m, m.an); }
      return;
    }
    if (m.e === 'welt') {
      this.rolle = 'gast';
      aufgaben.gemeinsam((art, ...w) => this.sende({ e: 'aufgabe', art, w }));
      aufgaben.uebernimm(m.stand);
      for (const id of m.kaputt) this.zerstoere(id, false);
    }
    else if (m.e === 'stand') aufgaben.uebernimm(m.stand);
    else if (m.e === 'scherbe') this.zerstoere(m.id, true);
    else if (m.e === 'treffer') { if (this.c.raum.frei && this.c.raum.ort === 'erde') this.c.getroffen(this.c.bewohner[m.b]); }
    else if (m.e === 'stups') this.angestupst(m);
  }
}

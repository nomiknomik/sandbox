// Zusammen spielen: die gemeinsame Welt. Der Gastgeber hat recht:
// er rechnet Oma, Opa, Maus, Hund und Staubsauger – und auf Glibbon die Aliens mit ihren Mäusen und Hunden.
// Er führt Aufgaben, die Liste der zerbrochenen Sachen und den weggenommenen Goldschmuck.
// Das Kind rechnet immer das Gerät, dessen Katze es zuletzt gerufen hat (nur dort gibt es den Weg,
// die Rakete und den Planeten). Wem es gehört, bestimmt der Gastgeber; sonst passt er selbst darauf auf.
// Verschobene und getragene Sachen (js/sachen.js) und das Aquarium gehen über ihn an alle.
const MITTE = 0.18;            // von den Pfoten bis zur Körpermitte
// Ist keine Katze da, schauen die Tiere ins Leere
export const WEIT_WEG = { x: 0, y: -99, z: 0 };
export const NIEMAND = { pos: WEIT_WEG, fuesse: WEIT_WEG, yaw: 0, versteckt: true };

export class Welt {
  // c = { kind, kindRufen, zusammen, sachen, aquarium, bewohner, maeuse, hunde, sauger, bau, scherben, aufgaben, katze, raum, ton,
  //       meldung, getroffen, gefangen, mausRaus, hundBellt, pause }
  // raum.planeten = die schon gebauten Planeten, raum.baue(id) = einen bauen, ohne hinzufliegen
  // pause() = der Gastgeber spielt gerade nicht (Krankenhaus, Klötzchen …)
  constructor(c) {
    Object.assign(this, { c, kaputt: new Set(), rolle: null, stand: '', kindWen: 0, schmuck: null });
    const vorher = c.aufgaben.geaendert;
    c.aufgaben.geaendert = () => { vorher(); if (this.rolle === 'wirt') this.sende({ e: 'stand', stand: c.aufgaben.stand }); };
  }
  get wirt() { return this.rolle === 'wirt'; }
  get gast() { return this.rolle === 'gast'; }
  get pause() { return !!this.c.pause?.(); }
  sende(m, nr) { this.c.zusammen.ereignis(m, nr); }
  get nr() { return this.gast ? this.c.zusammen.nr : 0; }

  beginne(rolle) { this.rolle = rolle; this.schmuck = null; this.jemandDort = false; this.c.sachen.beginne(rolle); }
  ende() {
    if (this.rolle) { this.tiereZurueck(); this.kindZurueck(); this.c.sachen.ende(); }
    const ich = this.nr;
    this.rolle = null; this.schmuck = null; this.c.aufgaben.allein();
    for (const ort of this.orte()) for (const b of this.leben(ort).bewohner) {
      // wer eine andere Katze jagte, soll nicht auf meine losgehen
      if ((b.wen || 0) !== ich) Object.assign(b, { wut: 0, zustand: 'ruhe', weg: null });
      b.wen = 0; b.sagtGehoert = 0;
    }
  }
  // Ein Mitspieler ist da: ihm die Welt erzählen
  dazu(nr) { this.sende({ e: 'welt', kaputt: [...this.kaputt], sachen: this.c.sachen.stand(), aquarien: this.c.aquarium.umgekippte(), stand: this.c.aufgaben.stand, kind: { wen: this.kindWen, kd: this.kindStand() }, schmuck: this.schmuck }, nr); }
  // Eine Sache wurde bewegt (js/sachen.js)
  sache(m) { if (this.rolle) this.sende(m); }
  getragen() { return this.c.sachen.getragen(); }
  // Was ein Mitspieler getan hat, erfahren auch die anderen
  weitersagen(m, von) { for (const n of this.c.zusammen.andere.keys()) if (n !== von) this.sende(m, n); }
  aquariumUm(i) { if (this.rolle) this.sende({ e: 'aquarium', i }); }

  // ---------- Zerbrochene Sachen ----------
  zerbrochen(d) { this.kaputt.add(d.id); this.sende({ e: 'scherbe', id: d.id }); }
  // Ein Planet wurde gerade gebaut: Was dort schon zerbrochen ist, gleich zerbrechen
  neueSachen(liste) { if (this.rolle) for (const d of liste) if (this.kaputt.has(d.id)) this.zerstoere(d.id, false); }
  zerstoere(id, laut) {
    this.kaputt.add(id);
    const d = this.c.bau.dyn.find(d => d.id === id && !d.weg); if (!d) return;
    const p = this.c.scherben.zerspringen(d), k = this.c.katze.fuesse;
    if (laut && Math.hypot(p.x - k.x, p.y - k.y, p.z - k.z) < 9) this.c.ton.krach(0.5);
  }

  // ---------- Das Kind ----------
  // So wie es gerade ist (20-mal in der Sekunde vom Gerät, das es rechnet)
  kindStand() {
    const k = this.c.kind; if (!k) return;
    const p = k.pos, r = v => Math.round(v * 1000) / 1000;
    return { p: [r(p.x), r(p.y), r(p.z)], y: r(k.yaw), t: r(k.tempo), a: k.art, o: k.ort, s: r(k.m.wurzel.scale.x), w: r(Math.max(0, k.winken)) };
  }
  kindMelden() { return this.rolle && !this.c.kind?.fremd ? this.kindStand() : undefined; }
  kindZeigen(kd, dt = 1) {
    const k = this.c.kind; if (!k || !kd) return;
    const [x, y, z] = kd.p, weit = Math.hypot(x - k.pos.x, y - k.pos.y, z - k.pos.z) > 2, a = weit ? 1 : Math.min(1, dt * 15);
    k.pos.set(k.pos.x + (x - k.pos.x) * a, k.pos.y + (y - k.pos.y) * a, k.pos.z + (z - k.pos.z) * a);
    Object.assign(k, { yaw: kd.y, tempo: kd.t, art: kd.a, ort: kd.o, winken: Math.max(k.winken, kd.w), weg: null, rampe: null });
    k.m.wurzel.scale.setScalar(kd.s); k.anzug.setze(kd.o !== 'erde');
  }
  // Jetzt rechnet Katze «wen» das Kind
  kindGehoert(wen, kd) {
    const k = this.c.kind; if (!k) return;
    this.kindWen = wen; this.kindZeigen(kd);
    k.fremd = wen !== this.nr;
  }
  // 📣 Meine Katze ruft ein Kind, das gerade jemand anderes rechnet
  kindUebernehmen() { if (this.gast) this.sende({ e: 'kindruf' }); else this.kindGeben(0); }
  // Nur der Gastgeber: das Kind weitergeben und allen Bescheid sagen
  kindGeben(wen) {
    const k = this.c.kind, o = wen ? this.c.zusammen.andere.get(wen)?.stand.o : this.c.raum.ort;
    if (!k || k.art === 'bord' || k.art === 'rampe' || k.ort !== o) return;
    const kd = this.kindStand();
    this.kindAnsagen(wen, kd);
    if (!wen) this.kindMitnehmen();
  }
  kindAnsagen(wen, kd) { this.kindGehoert(wen, kd); this.sende({ e: 'kindwen', wen, kd }); }
  // Gerade gerufen: auch wenn es eben noch einer anderen Katze folgte
  kindMitnehmen() { const k = this.c.kind; if (k.art === 'folgt') k.art = 'wartet'; this.c.kindRufen(); }
  // Einmal pro Bild
  kindSchritt(dt) {
    const k = this.c.kind; if (!k || !this.rolle) return;
    // Die Katze, der es folgte, ist gegangen
    if (this.wirt && this.kindWen && !this.c.zusammen.andere.has(this.kindWen)) {
      // Sitzt es in der Rakete, kümmert sich eine Katze, die auch drinsitzt
      const neu = k.art === 'bord' || k.art === 'rampe' ? this.anBord() : undefined;
      if (neu === undefined) { this.kindAbsetzen(); return this.kindAnsagen(0, this.kindStand()); }
      return this.kindAnsagen(neu, { ...this.kindStand(), a: 'bord' });
    }
    if (k.fremd) return this.kindZeigen(this.c.zusammen.andere.get(this.kindWen)?.stand.kd, dt);
    // wieder zu Hause → der Gastgeber passt auf
    if (this.gast && k.art === 'zuhause') { this.sende({ e: 'kindfrei', kd: this.kindStand() }); this.kindGehoert(0); }
  }
  // Das gemeinsame Spiel ist vorbei
  kindZurueck() {
    const k = this.c.kind; if (!k) return;
    // der Mitspieler bekommt sein eigenes Kind zurück; der Gastgeber behält es, wenn er mit ihm in der Rakete sitzt
    if (this.gast) k.heimsetzen(); else if (k.fremd && !(k.art === 'bord' && !this.c.raum.frei)) this.kindAbsetzen();
    k.fremd = false; this.kindWen = 0;
  }
  // Niemand kümmert sich mehr: auf der Erde geht es heim, auf einem Planeten wartet es
  kindAbsetzen() {
    const k = this.c.kind;
    if (k.ort === 'erde') return k.heimsetzen();
    k.art = 'wartet'; k.weg = null; k.pos.y = 0; k.m.wurzel.scale.setScalar(1); k.anzug.setze(true);
  }
  // Nummer einer Katze, die in der Rakete sitzt (der Gastgeber zuerst)
  anBord() {
    if (!this.c.raum.frei) return 0;
    return [...this.c.zusammen.andere].find(([, k]) => !['frei', 'raus'].includes(k.stand.r?.z ?? 'frei'))?.[0];
  }

  // ---------- Wer lebt wo? ----------
  // Zu Hause ('erde') oder auf einem Planeten, der schon gebaut ist
  leben(ort) {
    const { bewohner, maeuse, hunde, raum } = this.c;
    return ort === 'erde' ? { bewohner, maeuse, hunde } : raum.planeten[ort];
  }
  orte() { return ['erde', ...Object.keys(this.c.raum.planeten)]; }
  // Wo ist meine Katze / die Katze «nr»?
  get hier() { return this.c.raum.ort; }
  jemandAuf(ort) { return [...this.c.zusammen.andere.values()].some(k => k.stand.o === ort); }
  ortVon(nr) { return nr ? this.c.zusammen.andere.get(nr)?.stand.o : this.hier; }

  // ---------- Oma, Opa und die Aliens ----------
  // Wer jagt gerade meine Katze? (nur vor dem rettet mich das Kind)
  meineJaeger() { return this.leben(this.hier).bewohner.filter(b => (b.wen || 0) === this.nr); }
  // Unsinn! «wer» = Nummer der Katze (0 = Gastgeber). Gejagt wird, wer es war.
  aergern(wo, plus, laut, wer = 0, ort = this.ortVon(wer)) {
    if (this.gast) return this.sende({ e: 'aerger', wo: { x: wo.x, y: wo.y, z: wo.z }, plus, laut, o: this.hier });
    for (const b of this.leben(ort)?.bewohner ?? []) {
      const jagtSchon = b.zustand === 'jagd' || b.zustand === 'schlag';
      if (b.aergern(wo, plus, laut) && !jagtSchon) b.wen = wer;
    }
  }
  // Diese Katze ist ohnmächtig oder gerettet: Wer sie jagt, beruhigt sich
  ruhig(wer = 0, ort = this.ortVon(wer)) {
    if (this.gast) return this.sende({ e: 'ruhig', o: this.hier });
    for (const b of this.leben(ort)?.bewohner ?? []) if ((b.wen || 0) === wer) { b.wut = 0; b.zustand = 'ruhe'; b.weg = null; b.warte = 3; }
  }
  // so sieht die Katze eines Mitspielers für die aus, die an diesem Ort leben
  ziel(nr, ort = 'erde') {
    const k = nr && this.c.zusammen.andere.get(nr);
    if (!k) return this.pause || this.hier !== ort ? NIEMAND : this.c.katze;
    const s = k.stand, p = k.pos;
    return { pos: p, fuesse: { x: p.x, y: p.y - MITTE, z: p.z }, yaw: k.yaw, versteckt: s.v || !s.s || s.o !== ort, gesundheit: { verwundbar: s.vw } };
  }
  // Ein Physik-Schritt für alle, die irgendwo wohnen (nur beim Gastgeber)
  bewohnerSchritt(dt) {
    for (const ort of this.orte()) this.leben(ort).bewohner.forEach((b, i) => {
      // Wer gejagt wurde, ist gegangen: beruhigen, nicht auf eine andere Katze losgehen
      if (b.wen && !this.c.zusammen.andere.has(b.wen)) { this.ruhig(b.wen, ort); b.wen = 0; }
      const nr = b.wen || 0;
      if (b.schritt(dt, this.ziel(nr, ort)) === 'treffer') {
        if (!nr) this.c.getroffen(b);
        else { b.wut = Math.max(0, b.wut - 35); this.sende({ e: 'treffer', o: ort, b: i }, nr); }
      }
      if (b.spruch) { b.sagt = { n: (b.sagt?.n || 0) + 1, t: b.spruch }; if (this.hier !== ort) b.spruch = ''; }
    });
  }
  // Was der Gastgeber 20-mal in der Sekunde über Oma und Opa (oder die Aliens) erzählt
  omas(bewohner) {
    return bewohner.map(b => { const p = b.body.translation(); return { p: [p.x, p.y, p.z], y: b.yaw, w: b.wut, z: b.zustand, t: b.tempo, s: b.schlagZeit, u: b.pusteZeit, wen: b.wen || 0, sagt: b.sagt }; });
  }
  omasHoeren(liste, ort) {
    liste?.forEach((o, i) => {
      const b = this.leben(ort).bewohner[i]; if (!b) return;
      const p = { x: o.p[0], y: o.p[1], z: o.p[2] };
      b.body.setTranslation(p, true); b.body.setNextKinematicTranslation(p);
      Object.assign(b, { yaw: o.y, wut: o.w, zustand: o.z, tempo: o.t, schlagZeit: o.s, pusteZeit: o.u, wen: o.wen });
      if (o.sagt && o.sagt.n !== b.sagtGehoert) { if (b.sagtGehoert !== undefined && this.hier === ort) b.spruch = o.sagt.t; b.sagtGehoert = o.sagt.n; }
    });
  }

  // ---------- Maus, Hund und Staubsauger ----------
  // Welche Katzen laufen gerade an diesem Ort herum? Nummer → so wie die Tiere sie sehen
  katzen(ort = 'erde') {
    const { raum, katze, zusammen } = this.c, da = new Map();
    if (raum.frei && raum.ort === ort && !this.pause) da.set(0, katze);
    for (const [nr, k] of zusammen.andere) if (k.stand.s && k.stand.o === ort) da.set(Number(nr), this.ziel(nr, ort));
    return da;
  }
  // Einmal pro Bild. Der Gastgeber rechnet die Tiere, Mitspieler zeigen sie nur.
  tiereSchritt(dt) {
    const { sauger, raum, katze, zusammen } = this.c;
    if (this.gast) {
      if (this.hier === 'erde') for (const s of sauger) s.folge(dt);
      // die Maus in meinem eigenen Maul soll nicht hinterherhinken
      for (const m of this.leben(this.hier)?.maeuse ?? []) if (m.zustand === 'gefangen' && m.wen === zusammen.nr) m.insMaul(katze);
      return;
    }
    if (!this.wirt) return;
    // Ein Mitspieler ist auf Glibbon und ich war noch nie dort: erst bauen
    if (this.jemandAuf('glibbon')) raum.baue('glibbon');
    for (const ort of this.orte()) this.lebenSchritt(dt, ort);
    for (const s of sauger) s.fahre(dt);
  }
  // Mäuse und Hunde an einem Ort
  lebenSchritt(dt, ort) {
    const { maeuse, hunde } = this.leben(ort), { raum, aufgaben } = this.c;
    const katzen = this.katzen(ort);
    const naechste = p => [...katzen.keys()].sort((a, b) => p.distanceTo(katzen.get(a).pos) - p.distanceTo(katzen.get(b).pos));
    for (const m of maeuse) {
      m.stumm = raum.ort !== ort;
      if (m.zustand === 'gefangen' && !katzen.has(m.wen)) m.warte = 0;      // der Fänger ist weg
      const wer = m.zustand === 'gefangen' ? m.wen : naechste(m.pos)[0];
      const e = m.schritt(dt, katzen.get(wer) ?? NIEMAND);
      if (e === 'gefangen') { m.wen = wer; this.fuerKatze(wer, { e }); }
      else if (e === 'entwischt') this.fuerKatze(wer, { e });
      else if (e === 'raus' && ort === 'erde') this.c.mausRaus(m);
    }
    for (const h of hunde) {
      // Wen er jagt, den jagt er weiter. Sonst: die nächste Katze, die er sieht
      const nah = naechste(h.pos);
      h.wen = h.zustand === 'jagd' && katzen.has(h.wen) ? h.wen : nah.find(n => h.siehtKatze(katzen.get(n))) ?? nah[0];
      if (h.schritt(dt, katzen.get(h.wen) ?? NIEMAND) !== 'wuff') continue;
      this.aergern(h.pos, 12, true, h.wen, ort); aufgaben.melde('hund'); if (ort !== 'erde') aufgaben.melde('alienhund');
      if (raum.ort === ort) this.c.hundBellt(h);
    }
  }
  // Die Pfote: eine Maus erwischt? Als Mitspieler fragt man erst den Gastgeber.
  fange() {
    const maeuse = this.leben(this.hier)?.maeuse ?? [], i = maeuse.findIndex(m => m.erreicht(this.c.katze));
    if (i < 0) return false;
    if (this.gast) this.sende({ e: 'fang', m: i, o: this.hier }); else this.packe(maeuse[i], 0);
    return true;
  }
  packe(m, wer) { m.packe(); m.wen = wer; this.fuerKatze(wer, { e: 'gefangen' }); }
  // Etwas, das nur eine Katze angeht: selbst erleben oder ihr schicken
  fuerKatze(nr, m) { if (nr === 0) this.erlebe(m); else this.sende(m, nr); }
  erlebe(m) {
    if (m.e === 'gefangen') this.c.gefangen();
    else this.c.meldung('🐭 Die Maus ist entwischt!');
  }
  // Das gemeinsame Spiel ist vorbei: Tiere, die nur gezeigt wurden, fangen sauber neu an
  tiereZurueck() {
    for (const ort of this.orte()) {
      const { maeuse, hunde } = this.leben(ort);
      for (const m of maeuse) if (this.gast || (m.zustand === 'gefangen' && m.wen)) m.insLoch();
      if (this.gast) for (const h of hunde) h.zurRunde();
    }
  }

  // Was der Gastgeber 20-mal in der Sekunde über alle Figuren erzählt
  figuren() {
    const punkt = p => [p.x, p.y, p.z];
    const erzaehle = ({ bewohner, maeuse, hunde }) => ({
      omas: this.omas(bewohner),
      maeuse: maeuse.map(m => ({ p: punkt(m.pos), y: m.yaw, z: m.zustand, t: m.tempo, wen: m.wen, s: m.schutz > 0, pieps: m.pieps })),
      hunde: hunde.map(h => ({ p: punkt(h.pos), y: h.yaw, z: h.zustand, t: h.tempo, w: h.gebellt })),
    });
    // Planeten nur, solange dort jemand ist (spart Funk)
    const belebt = this.orte().slice(1).filter(o => this.jemandAuf(o));
    return { ...erzaehle(this.leben('erde')), sauger: this.c.sauger.map(s => ({ p: punkt(s.pos), r: s.richtung })),
      planeten: Object.fromEntries(belebt.map(o => [o, erzaehle(this.leben(o))])) };
  }
  figurenHoeren(f) {
    if (!f) return;
    this.lebenHoeren(f, 'erde');
    for (const [o, g] of Object.entries(f.planeten ?? {})) if (this.leben(o)) this.lebenHoeren(g, o);
    f.sauger.forEach((o, i) => this.c.sauger[i]?.hoere(o));
  }
  lebenHoeren(f, ort) {
    const da = this.hier === ort, { maeuse, hunde } = this.leben(ort);
    this.omasHoeren(f.omas, ort);
    f.maeuse.forEach((o, i) => {
      const m = maeuse[i]; if (!m) return;
      if (da && m.zustand === 'loch' && o.z === 'raus') this.c.mausRaus(m);
      if (da && m.gehoert !== undefined && o.pieps !== m.gehoert) { m.piepWarte = 0; m.piep(); }
      m.gehoert = o.pieps;
      m.pos.set(...o.p); Object.assign(m, { yaw: o.y, zustand: o.z, tempo: o.t, wen: o.wen, schutz: o.s ? 1 : 0 });
    });
    f.hunde.forEach((o, i) => {
      const h = hunde[i]; if (!h) return;
      h.pos.set(...o.p); Object.assign(h, { yaw: o.y, zustand: o.z, tempo: o.t });
      if (h.gehoert !== undefined && o.w !== h.gehoert) { h.bellAnim = 0.6; if (da) this.c.hundBellt(h); }
      h.gehoert = o.w;
    });
  }
  // Freundliche Aliens: stehen bleiben und streicheln (laufen lässt sie der Gastgeber)
  streicheln(b) {
    if (this.gast) return this.sende({ e: 'streichel', o: this.hier, b: this.leben(this.hier).bewohner.indexOf(b) });
    b.warte = 3; b.weg = null;
  }

  // ---------- Goldschmuck ----------
  // Der Gastgeber merkt sich, was weg ist. «runde» bestimmt, welches Stück wo liegt.
  schmuckGenommen(i) {
    if (!this.rolle) return;
    const runde = this.c.raum.planeten.aurelia.runde;
    if (this.gast) return this.sende({ e: 'genommen', i, runde });
    this.nimmWeg(i, this.schmuck?.runde);
  }
  nimmWeg(i, runde) {
    if (!this.schmuck || runde !== this.schmuck.runde || this.schmuck.weg.includes(i)) return;
    this.schmuck.weg.push(i); this.sende({ e: 'schmuck', schmuck: this.schmuck });
  }
  // Einmal pro Bild
  schmuckSchritt() {
    if (!this.rolle) return;
    if (this.wirt) {
      // Kommt die erste Katze auf den Goldplaneten, liegt wieder überall etwas
      const jemand = this.hier === 'aurelia' || this.jemandAuf('aurelia');
      if (jemand && !this.jemandDort) { this.schmuck = { runde: 1 + Math.floor(Math.random() * 1e6), weg: [] }; this.sende({ e: 'schmuck', schmuck: this.schmuck }); }
      this.jemandDort = jemand;
    }
    const p = this.c.raum.planeten.aurelia, s = this.schmuck;
    if (!p || !s) return;
    if (p.runde !== s.runde) p.verteilen(s.runde);
    for (const i of s.weg) if (p.schatz[i]?.da) p.nehmen(p.schatz[i]);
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
      if (m.e === 'scherbe') { this.zerstoere(m.id, true); this.weitersagen(m, nr); }
      else if (m.e === 'sache' || m.e === 'aquarium') {                  // bei mir zeigen und weitersagen
        if (m.e === 'sache') this.c.sachen.hoere(m); else this.c.aquarium.kippe(m.i);
        this.weitersagen(m, nr);
      }
      else if (m.e === 'aufgabe' && ['melde', 'einmal'].includes(m.art)) aufgaben[m.art](...m.w);
      else if (m.e === 'aerger') this.aergern(m.wo, m.plus, m.laut, nr, m.o);
      else if (m.e === 'ruhig') this.ruhig(nr, m.o);
      else if (m.e === 'streichel') { const b = this.leben(m.o)?.bewohner[m.b]; if (b) this.streicheln(b); }
      else if (m.e === 'genommen') this.nimmWeg(m.i, m.runde);
      else if (m.e === 'kindruf') this.kindGeben(Number(nr));
      else if (m.e === 'kindfrei') { if (this.kindWen === Number(nr)) this.kindAnsagen(0, m.kd); }
      else if (m.e === 'fang') { const maus = this.leben(m.o)?.maeuse[m.m]; if (maus?.fangbar) this.packe(maus, nr); }
      else if (m.e === 'stups') { if (m.an === 0) this.angestupst(m); else this.sende(m, m.an); }
      return;
    }
    if (m.e === 'welt') {
      this.rolle = 'gast';
      aufgaben.gemeinsam((art, ...w) => this.sende({ e: 'aufgabe', art, w }));
      aufgaben.uebernimm(m.stand);
      for (const id of m.kaputt) this.zerstoere(id, false);
      this.c.sachen.uebernimm(m.sachen);
      if (m.kind) this.kindGehoert(m.kind.wen, m.kind.kd);
      this.schmuck = m.schmuck;
      for (const a of m.aquarien) this.c.aquarium.kippe(a.i, a.rest);
    }
    else if (m.e === 'stand') aufgaben.uebernimm(m.stand);
    else if (m.e === 'schmuck') this.schmuck = m.schmuck;
    else if (m.e === 'kindwen') { this.kindGehoert(m.wen, m.kd); if (m.wen === this.nr) this.kindMitnehmen(); }
    else if (m.e === 'scherbe') this.zerstoere(m.id, true);
    else if (m.e === 'sache') this.c.sachen.hoere(m);
    else if (m.e === 'aquarium') this.c.aquarium.kippe(m.i);
    else if (m.e === 'treffer') { if (this.c.raum.frei && this.hier === m.o) this.c.getroffen(this.leben(m.o).bewohner[m.b]); }
    else if (m.e === 'stups') this.angestupst(m);
    else if (m.e === 'gefangen' || m.e === 'entwischt') this.erlebe(m);
  }
}

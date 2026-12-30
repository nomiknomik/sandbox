// Raumfahrt: verbindet Landeplatz, Rakete, Weltall, Planeten, Atemanzug und das mitreisende Kind.
//   zustand: frei (Katze läuft herum) → rein → drin (sitzt in der Rakete) → start → flug → landung → drin → raus → frei
import * as THREE from '../vendor/three.js';
import * as ton from './ton.js';
import { baueRakete, baueLandefeld, baueSchacht, Rauch, PLATZ, RAMPE, ROT_KNOPF, PLATTE, GROESSE, katzenFarben } from './rakete.js';
import { Weltall, ZIELE } from './weltall.js';
import { baueGlibbon, baueAurelia } from './planeten.js';
import { katzenAnzug } from './anzug.js';
import { SCHMUCK } from './schmuck.js';
import { baueWegnetz } from './wege.js';

const T = THREE, $ = id => document.getElementById(id);
const START = 5.2, LANDUNG = 5.5, HOCH = 95;

export class Raumfahrt {
  // c = alles, was wir aus main.js brauchen (scene, world, R, bau, katze, kind, tasche, meldung, schalk, aufgaben, …)
  constructor(c) {
    Object.assign(this, { c, ort: 'erde', zustand: 'frei', planet: null, planeten: {}, t: 0, weltall: null });
    this.feld = baueLandefeld(c.scene, c.bau, PLATZ.x, PLATZ.z, { schacht: true }); this.schacht = baueSchacht(c.scene, c.bau);
    this.rakete = baueRakete(); c.scene.add(this.rakete.wurzel); this.rauch = new Rauch(c.scene);
    this.anzug = katzenAnzug(c.katze.modell);
    this.raketenKol = {}; this.kolliderFuer('erde', PLATZ.x, PLATZ.z);
    this.gedrueckt = false; this.hinweis = {};
    // Zusammen spielen (js/mitfliegen.js): Stand vom roten Knopf, Pilot bei dem man mitfliegt, Abflug ohne mich
    this.knopf = { n: 0, z: 0 }; this.mit = null; this.abflug = null;
    // Knöpfe
    $('aktion').onclick = e => { e.stopPropagation(); this.tun(e.target.closest('button')?.dataset.tu); };
    $('ziele').onclick = e => { const b = e.target.closest('button'); if (b) this.zielWaehlen(b.dataset.ziel); };
    for (const id of ['aktion', 'ziele']) for (const ev of ['pointerdown', 'touchstart']) $(id).addEventListener(ev, e => e.stopPropagation());
    $('ziele').innerHTML = Object.entries(ZIELE).map(([id, z]) => `<button data-ziel="${id}">${z.emoji} ${z.name}<small></small></button>`).join('');
    $('schilder').innerHTML = Object.entries(ZIELE).map(([id, z]) => `<span data-id="${id}">${z.emoji} ${z.name}</span>`).join('');
    this.schacht.schritt(0, 0);
    c.kind.hofBauen = () => { const n = baueWegnetz({ groesse: [46, 26], ursprung: [-24, -5.75], etagen: [{ y: 0, objekte: [] }] }, c.world, c.R); n.sperren(PLATZ.x, PLATZ.z, 1.25); return n; };
  }
  get imFlug() { return this.zustand === 'flug'; }
  get frei() { return this.zustand === 'frei'; }
  get platz() { return this.planet ? this.planet.pad : PLATZ; }
  get kind() { return this.c.kind; }
  punkt(r) { return { x: this.platz.x + r, y: PLATTE, z: this.platz.z }; }
  // Hier wacht die Katze auf, wenn sie auf einem fremden Planeten keine Herzen mehr hat
  get aufwachen() { const p = this.punkt(RAMPE.fuss + 0.8); return p; }

  kolliderFuer(id, x, z) {
    const { world, R } = this.c, l = [world.createCollider(R.ColliderDesc.cylinder(4 * GROESSE, 1.1 * GROESSE).setTranslation(x, 5.2 * GROESSE, z))];
    for (let i = 0; i < 4; i++) { const w = Math.PI / 4 + i * Math.PI / 2; l.push(world.createCollider(R.ColliderDesc.cuboid(0.18, 0.4, 0.05).setTranslation(x + Math.cos(w) * 1.5 * GROESSE, 0.4, z - Math.sin(w) * 1.5 * GROESSE).setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), w)))); }
    const dx = RAMPE.fuss - 0.525, dy = RAMPE.hoch;            // die Rampe: man kann hochlaufen, und die Kamera schaut nicht durch sie durch
    l.push(world.createCollider(R.ColliderDesc.cuboid(Math.hypot(dx, dy) / 2, 0.03, 0.2).setTranslation(x + 0.525 + dx / 2, PLATTE + dy / 2, z).setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -Math.atan2(dy, dx)))));
    for (const k of l) k.setEnabled(false); this.raketenKol[id] = l;
  }
  kolliderAn(an) { for (const [id, l] of Object.entries(this.raketenKol)) for (const k of l) { const soll = an && id === this.ort; if (k.isEnabled() !== soll) k.setEnabled(soll); } }

  // ---------- Roter Knopf ----------
  amKnopf(k) { return this.ort === 'erde' && Math.hypot(k.x - ROT_KNOPF.x, k.z - ROT_KNOPF.z) < 1.15 && k.y < 1.3; }
  druecken() {
    const s = this.schacht, k = this.c.katze.fuesse; s.druck = 1; ton.bong();
    if (s.bewegt) return this.c.meldung('🚨 Achtung, die Rakete bewegt sich gerade!');
    if (s.soll === 1) {
      const nah = p => Math.hypot(p.x - PLATZ.x, p.z - PLATZ.z) < 2;
      if (this.kind.art === 'bord' || this.kind.ort === 'erde' && nah(this.kind.pos) || nah(k) || this.c.andereNah?.(nah)) return this.c.meldung('✋ Da ist noch jemand an der Rakete!');
      s.soll = 0; this.c.meldung('🔴 Die Rakete fährt wieder in den Boden.');
    } else { s.soll = 1; this.c.meldung('🚨 Achtung! Der Boden öffnet sich … die Reiserakete kommt!'); this.c.aufgaben.melde('rakete'); }
    this.knopf = { n: this.knopf.n + 1, z: s.soll };
    ton.alarm(); ton.brummen(9, 0.5, 160);
  }
  // Eine andere Katze hat den roten Knopf gedrückt. «vorrang» = das sagt der Gastgeber
  knopfVonAussen(kn, vorrang) {
    if (!(kn.n > this.knopf.n || vorrang && kn.n === this.knopf.n && kn.z !== this.knopf.z)) return;
    this.knopf = { n: kn.n, z: kn.z }; const s = this.schacht; if (s.soll === kn.z) return;
    s.soll = kn.z; s.druck = 1; ton.alarm(); ton.brummen(9, 0.5, 160);
    this.c.meldung(kn.z ? '🚨 Eine Katze hat den roten Knopf gedrückt – die Rakete kommt!' : '🔴 Die Rakete fährt wieder in den Boden.');
  }

  // Pfote (🐾/E): gehört sie der Raumfahrt?
  pfote() {
    const k = this.c.katze.fuesse;
    if (this.amKnopf(k)) { this.druecken(); return true; }
    if (this.anRampe(k)) { this.einsteigen(); return true; }
    return this.schmuckNehmen(true);
  }
  steht() { return !this.abflug && (this.ort !== 'erde' || this.schacht.t === 1); }
  anRampe(k) { const p = this.platz; return this.frei && this.steht() && k.y < 1.4 && Math.hypot(k.x - p.x - 1.5, k.z - p.z) < 1.2; }

  // ---------- Ein- und Aussteigen ----------
  einsteigen() {
    if (!this.frei) return; const k = this.c.katze;
    if (this.c.wasser?.()) return;
    this.zustand = 'rein'; this.t = 0; this.von = k.fuesse; document.exitPointerLock?.();       // am Computer: Maus frei für die Knöpfe
    ton.hops(); this.kPos = null;
  }
  // Punkt auf der Rampe: u = 0 Fuß, 1 = in der Tür
  aufRampe(u) { const p = this.platz; return { x: p.x + RAMPE.fuss + (RAMPE.tuer - RAMPE.fuss) * u, y: PLATTE + RAMPE.hoch * Math.max(0, Math.min(1, u * 1.05)), z: p.z }; }
  aussteigen() {
    this.zustand = 'raus'; this.t = 0; ton.zisch(); this.rakete.soll = 1;
    if (this.planet) { this.anzug.setze(true); this.c.garderobeAus(true); }
  }
  tun(was) {
    if (was === 'rein') this.einsteigen(); if (was === 'raus' && this.zustand === 'drin') this.aussteigen();
    if (was === 'start' && this.zustand === 'drin') this.starten(); if (was === 'land' && this.imFlug && this.nah) this.landen(this.nah.id);
    if (was === 'knopf') this.druecken();
  }
  kindHier() { return this.kind.ort === this.ort; }
  starten() {
    this.mit = null; this.zustand = 'start'; this.t = 0; this.rakete.soll = 0; this.runter = 3; this.abgehoben = false;
    const k = this.kind; if (k.art === 'rampe' && !k.fremd) { k.art = 'bord'; this.kindSitzt(true); }
    this.zurueck = this.kindHier() && k.art !== 'bord' && !(k.fremd && k.art === 'rampe') && (this.planet || k.art === 'folgt');
    if (this.zurueck && !k.fremd) { k.rampe = null; k.art = this.planet ? 'wartet' : 'heim'; k.weg = null; }
    ton.zisch();
  }
  landen(id) {
    this.zustand = 'landung'; this.t = -0.9; this.zielId = id; this.nah = null; $('blende').textContent = `${ZIELE[id].emoji} Landeanflug auf ${ZIELE[id].name} …`; $('blende').classList.add('zeig'); this.gebaut = false;
  }
  // Einen Planeten bauen, falls es ihn noch nicht gibt – auch ohne hinzufliegen (js/welt.js)
  baue(id) {
    if (this.planeten[id]) return this.planeten[id];
    const c = this.c, vorher = c.bau.dyn.length, p = this.planeten[id] = (id === 'glibbon' ? baueGlibbon : baueAurelia)(c);
    this.kolliderFuer(id, p.pad.x, p.pad.z); p.env = c.umgebungBauen(p.licht.umgebung); c.neuerPlanet(p, c.bau.dyn.slice(vorher));
    if (p.gras) p.gras.halme.visible = p.gras.blumen.visible = false;
    return p;
  }
  // Während der Bildschirm dunkel ist: Planet bauen (nur beim ersten Mal) und hinstellen
  ankommen(id) {
    const c = this.c; this.ort = id; const alt = this.planet;
    if (alt) { alt.himmel.visible = false; if (alt.gras) alt.gras.halme.visible = alt.gras.blumen.visible = false; }
    if (id === 'erde') this.planet = null;
    else {
      this.planet = this.baue(id); this.planet.himmel.visible = true; this.planet.verteilen?.();
    }
    c.katze.schwerkraft = this.planet?.schwerkraft || 1; c.ortswechsel(this.planet);
    c.scene.add(this.rakete.wurzel); if (this.kind.art === 'bord' && !this.kind.fremd) { this.kind.ort = id; this.kind.planet = this.planet; }
    this.katzeRein();
  }
  katzeRein() { const p = this.platz; this.c.katze.teleport({ x: p.x, y: 0.8, z: p.z }); }
  zielWaehlen(id) {
    if (!this.imFlug) return; if (this.mit !== null) return this.c.meldung('🐱 Die andere Katze steuert.'); const w = this.weltall; if (id === this.ort && !w.weg) return this.c.meldung(`${ZIELE[id].emoji} Von hier kommst du gerade! Wähle einen anderen Planeten.`);
    w.ziel = w.ziel === id ? null : id; ton.pieps(w.ziel ? 880 : 440); this.c.meldung(w.ziel ? `🛰️ Autopilot: Kurs auf ${ZIELE[id].name}!` : '🕹️ Autopilot aus – du lenkst selbst.');
  }

  // ---------- Das Kind ----------
  kindRufen() {
    const { meldung } = this.c, k = this.kind;
    if (k.art === 'bord') return meldung('🧒 Das Kind sitzt schon in der Rakete.');
    if (k.ort !== this.ort) return meldung(`😢 Das Kind ist noch auf ${ZIELE[k.ort].name}! Flieg hin und hol es ab.`);
    if (k.art === 'rampe') return;
    if (k.fremd) return this.c.uebernehmen();               // eine andere Katze hat es: erst her damit
    k.planet = this.planet;
    if (k.art === 'folgt') { k.folge(false); return meldung(this.planet ? '🧒 „Okay, ich warte hier.“ (Nicht vergessen!)' : '🧒 „Tschüss, Mieze! Ich gehe wieder spielen.“'); }
    k.folge(true); ton.miau(); this.c.katze.miauZeit = 0.6; meldung('🧒 „Ich komme, Mieze! Warte auf mich!“'); this.c.aufgaben.melde('rufen');
  }
  kindSitzt(an) { this.rakete.fenster[1].visible = an; }
  kindSchritt(dt, e) {
    const k = this.kind, { meldung } = this.c;
    if (e.kommNicht) meldung('🧒 „Da komme ich nicht hin! Komm zurück zu mir!“');
    if (e.staunt) meldung('🧒 „Ooooh, guck mal da!“ Das Kind ist stehen geblieben. Ruf es mit 📣!');
    k.rampe = !k.fremd && k.ort === this.ort && k.art === 'folgt' && this.zustand === 'drin' ? this.punkt(RAMPE.fuss + 0.3) : null;
    if (e.anRampe && !k.fremd && this.zustand === 'drin') { k.art = 'rampe'; k.rt = 0; k.richtung = 1; k.rVon = k.pos.clone(); }
    if (k.art === 'rampe' && !k.fremd) {                       // läuft die Rampe hoch (oder runter)
      k.rt += dt / 1.7; const u = Math.min(1, k.rt), a = this.aufRampe(k.richtung > 0 ? u : 1 - u);
      if (k.richtung > 0 && u < 0.2) k.pos.lerpVectors(k.rVon, new T.Vector3(a.x, a.y, a.z), u / 0.2); else k.pos.set(a.x, a.y, a.z);
      k.yaw = k.richtung > 0 ? -Math.PI / 2 : Math.PI / 2; k.tempo = 1.4; const tief = Math.max(0, Math.min(1, ((k.richtung > 0 ? u : 1 - u) - 0.45) / 0.5)); k.m.wurzel.scale.setScalar(1 - 0.5 * tief);      // macht sich klein, um durch die Tür zu passen
      if (u >= 1) { if (k.richtung > 0) { k.art = 'bord'; this.kindSitzt(true); ton.juhu(); meldung('🧒 Das Kind ist eingestiegen!'); } else { k.art = 'folgt'; k.weg = null; k.planZeit = 0; } }
    }
    // Steht das Kind genau zwischen Kamera und Katze? Dann kurz ausblenden, sonst sieht man nichts
    const kam = this.c.kamera.position, kf = this.c.katze.fuesse, vx = kf.x - kam.x, vz = kf.z - kam.z, l2 = vx * vx + vz * vz || 1, u = Math.max(0, Math.min(1, ((k.pos.x - kam.x) * vx + (k.pos.z - kam.z) * vz) / l2));
    const davor = this.frei && k.art === 'folgt' && l2 < 16 && u < 0.85 && Math.hypot(kam.x + vx * u - k.pos.x, kam.z + vz * u - k.pos.z) < 0.42;
    k.m.wurzel.visible = k.ort === this.ort && k.art !== 'bord' && !davor;
    // Kind an Bord: unten im Fenster zeigen (ein fremdes nur, solange seine Rakete noch da ist)
    this.kindSitzt(k.art === 'bord' && k.ort === this.ort && (!k.fremd || !this.frei || !!this.abflug || !!this.c.kindParkt?.()));
    const knopf = $('bKind'), t = k.art === 'folgt' && !k.fremd ? '✋' : '📣'; if (knopf.textContent !== t) knopf.textContent = t;
  }

  // ---------- Goldschmuck ----------
  schmuckNehmen(mitPfote) {
    if (!this.planet?.schatz.length || !this.frei) return false;
    const { katze, tasche, meldung, schalk, aufgaben } = this.c, k = katze.fuesse, s = this.planet.schatz.find(s => s.da && Math.hypot(k.x - s.x, k.z - s.z) < (mitPfote ? 0.75 : 0.42) && Math.abs(k.y - s.y) < 0.8);
    if (!s) { this.vollGesagt = null; return false; } if (!mitPfote && this.vollGesagt === s) return false;
    const e = tasche.einpacken(s.id), w = SCHMUCK.find(q => q.id === s.id);
    if (e === 'ok') { this.planet.nehmen(s); this.c.genommen?.(s.i); ton.juhu(); schalk(w.punkte, `${w.emoji} ${w.name} eingepackt!`); aufgaben.melde('gold'); }
    else { this.vollGesagt = s; if (e === 'keine') { tasche.zeig(true); meldung('🎒 Du brauchst eine Tasche! Such dir links eine aus.'); } else meldung('🎒 Die Tasche ist voll! Bring den Schmuck nach Hause in die Geheimkammer.'); }
    return true;
  }

  // ---------- Jeden Bild-Schritt ----------
  schritt(dt, zeit) {
    const { katze, meldung, aufgaben } = this.c, k = katze.fuesse, r = this.rakete; this.t += dt;
    katzenFarben.fell.color.copy(katze.modell.stoff.fell.color); katzenFarben.hell.color.copy(katze.modell.stoff.hell.color);
    r.schritt(dt, zeit); this.rauch.schritt(dt); this.planet?.schritt(zeit);
    // Landeplatz zu Hause
    const y = this.schacht.schritt(dt, zeit); this.feld.blinken(zeit, this.schacht.bewegt || this.zustand === 'start');
    const p = this.platz; let hoch = this.planet ? PLATTE : y;
    if (this.schacht.bewegt || this.schacht.t < 1) r.soll = 0;
    if (this.schacht.t === 1 && !this.war1) meldung('🚀 WOW! Die Reiserakete ist da! Geh zur Rampe und steig ein.'); this.war1 = this.schacht.t === 1;
    // auf den Knopf gesprungen?
    const drauf = this.ort === 'erde' && this.frei && katze.amBoden && Math.hypot(k.x - ROT_KNOPF.x, k.z - ROT_KNOPF.z) < 0.42 && k.y > ROT_KNOPF.h + 0.02;
    if (drauf && !this.gedrueckt) this.druecken(); this.gedrueckt = drauf;
    if (!this.hinweis.knopf && this.amKnopf(k)) { this.hinweis.knopf = true; if (!drauf) meldung('🔴 Ein großer roter Knopf! Spring drauf oder drück 🐾.'); }

    if (this.zustand === 'frei') { if (this.steht() && !this.schacht.bewegt) r.soll = Math.hypot(k.x - p.x, k.z - p.z) < 12 || this.planet ? 1 : 0; this.schmuckNehmen(false); r.fenster[0].visible = false; }
    if (this.zustand === 'rein') {
      const u = Math.min(1, this.t / 1.5), a = this.aufRampe(Math.max(0, (u - 0.25) / 0.75)); const q = u < 0.25 ? { x: this.von.x + (a.x - this.von.x) * u * 4, y: this.von.y + (a.y - this.von.y) * u * 4, z: this.von.z + (a.z - this.von.z) * u * 4 } : a;
      katze.teleport({ x: q.x, y: q.y - 0.05, z: q.z }); katze.yaw = -Math.PI / 2; katze.tempo = 2.6; katze.amBoden = true;
      if (u >= 1) { this.zustand = 'drin'; this.t = 0; this.katzeRein(); r.fenster[0].visible = true; ton.zisch(); if (this.planet) this.anzugAus(); const kd = this.kind; meldung(this.kindHier() && kd.art === 'folgt' ? '🚀 Eingestiegen! Warte, bis das Kind auch drin ist!' : this.kindHier() && kd.art === 'wartet' ? '😱 Das Kind steht noch draußen! Ruf es mit 📣!' : '🚀 Eingestiegen! Bereit zum Start?'); }
    }
    if (this.zustand === 'drin') { r.soll = 1; r.feuerAn = 0; katze.tempo = 0; }
    if (this.zustand === 'raus') {
      const u = Math.min(1, this.t / 1.6), a = this.aufRampe(1 - Math.max(0, (u - 0.2) / 0.8)); r.fenster[0].visible = false;
      katze.teleport({ x: a.x + (u >= 1 ? 0.5 : 0), y: a.y - 0.05, z: a.z }); katze.yaw = Math.PI / 2; katze.tempo = 2; katze.amBoden = true;
      if (u >= 1) this.draussen();
    }
    if (this.zustand === 'start') {
      const cd = 3 - Math.floor(this.t); if (cd !== this.runter && cd >= 0) { this.runter = cd; ton.pieps(cd ? 520 : 1040, cd ? 0.12 : 0.4); } if (this.t < 3) this.zahl(String(Math.min(3, 3 - Math.floor(this.t)))); else this.zahl(this.t < 4 ? 'Los!' : '');
      const u = Math.max(0, this.t - 3); r.feuerAn = this.t > 2 ? Math.min(1.15, (this.t - 2) * 1.2) : 0; if (this.t > 2 && !this.abgehoben) { this.abgehoben = true; ton.brummen(START + 1, 0.95, 420); }
      if (this.t > 2 && u < 2.2) for (let i = 0; i < 2; i++) this.rauch.puff(p.x, 0.25, p.z, 2.6);
      hoch += HOCH * Math.pow(u / START, 2.4);
      if (u > START - 1) { $('blende').textContent = ''; $('blende').classList.add('zeig'); }
      if (u >= START) { this.weltall ??= new Weltall(r, this.c.umgebung.draussen); this.zustand = 'flug'; this.weltall.beginne(this.ort); aufgaben.melde('flug'); $('blende').classList.remove('zeig');
        meldung(this.zurueck ? `😱 Oh nein! Das Kind ist noch auf ${ZIELE[this.ort].name}!` : this.hinweis.flug ? '🌌 Wohin fliegen wir?' : '🌌 Im Weltall! Lenke mit dem Joystick – oder tippe unten einen Planeten an.'); this.hinweis.flug = true; this.anzeige(); return; }
    }
    if (this.zustand === 'landung') {
      if (this.t > -0.25 && !this.gebaut) { this.gebaut = true; this.ankommen(this.zielId); this.t = -0.2; this.kPos = null; $('blende').classList.remove('zeig'); ton.brummen(LANDUNG, 0.85, 380); }
      if (this.gebaut) {
        const q = this.platz, u = Math.max(0, Math.min(1, this.t / LANDUNG)); hoch = PLATTE + HOCH * 0.55 * Math.pow(1 - u, 2.2); r.feuerAn = u < 1 ? 0.55 + (1 - u) * 0.4 : 0; if (u > 0.55 && u < 0.98) this.rauch.puff(q.x, 0.25, q.z, 2.4);
        if (u >= 1) { this.zustand = 'drin'; this.t = 0; r.feuerAn = 0; ton.plopp(1); const z = ZIELE[this.ort]; meldung(this.ort === 'erde' ? '🌍 Zu Hause gelandet!' : `${z.emoji} Gelandet auf ${z.name}! Hier gibt es keine Luft – der Atemanzug geht beim Aussteigen von selbst an.`); if (this.ort !== 'erde') aufgaben.einmal('planeten', this.ort);
          if (this.ort === 'erde') { if (this.kind.ort !== 'erde') meldung(`😢 Zu Hause … aber das Kind ist noch auf ${ZIELE[this.kind.ort].name}! Flieg zurück und hol es ab!`); else if (this.kind.art === 'bord') aufgaben.melde('kindmit'); } }
      }
    }
    if (this.gebaut !== false || this.zustand !== 'landung') r.wurzel.position.set(this.platz.x, hoch, this.platz.z);
    r.wurzel.visible = this.planet ? true : this.schacht.t > 0;
    this.abflugSchritt(dt, p, hoch);
    this.kolliderAn(this.frei && this.steht());
    if (!this.frei) { katze.versteckt = true; katze.gesundheit.schonen(0.05); }
    this.anzeige();
  }
  // Eine andere Katze startet und ich bin nicht eingestiegen: zuschauen, danach steht wieder eine Rakete da
  abflugSchritt(dt, p, hoch) {
    const a = this.abflug; if (!a) return;
    if (!this.frei) { this.abflug = null; return; }
    a.t += dt; const u = Math.max(0, a.t - 3), r = this.rakete; r.soll = 0; r.fenster[0].visible = true;
    r.feuerAn = a.t > 2 && u < START ? Math.min(1.15, (a.t - 2) * 1.2) : 0;
    if (a.t > 2 && !a.laut) { a.laut = true; ton.brummen(START + 1, 0.95, 420); }
    if (a.t > 2 && u < 2.2) this.rauch.puff(p.x, 0.25, p.z, 2.6);
    r.wurzel.position.y = hoch + HOCH * Math.pow(Math.min(u, START) / START, 2.4);
    if (u >= START) r.wurzel.visible = false;
    if (a.t > START + 9) { this.abflug = null; r.fenster[0].visible = false; this.c.meldung('🚀 Eine neue Rakete steht bereit.'); }
  }
  anzugAus() { this.anzug.setze(false); this.c.garderobeAus(false); }
  draussen() {
    const { meldung, katze } = this.c, k = this.kind; this.zustand = 'frei'; katze.versteckt = false;
    if (k.art === 'bord' && !k.fremd) { this.kindSitzt(false); k.art = 'rampe'; k.richtung = -1; k.rt = -0.8; k.pos.set(this.platz.x, 0.7, this.platz.z); k.anzug.setze(!!this.planet); k.staunZeit = 25 + Math.random() * 20; }
    if (!this.planet) return meldung('🏡 Wieder zu Hause!');
    meldung(this.ort === 'glibbon' ? '👽 Willkommen auf Glibbon! Schau dir die Alienhäuser an. Und wer quiekt da?' : '👑 Aurelia, der Goldplanet! Hier bist du ganz leicht. Such den Goldschmuck!');
  }
  zahl(t) { const z = $('zahl'); if (z.textContent !== t) z.textContent = t; }

  // ---------- Der Flug ----------
  flugSchritt(dt, ein, zeit) {
    const w = this.weltall; this.rakete.schritt(dt, zeit); this.zahl('');
    if (this.mit !== null) ein = { x: 0, z: 0, mit: true };   // Mitfliegen: der Pilot lenkt
    if (ein.pfote && this.nah) { this.landen(this.nah.id); return; }
    const e = w.schritt(dt, ein, zeit); if (this.mit !== null) e.nah = null; if (e.text) this.c.meldung(e.text); if (e.auto) this.c.meldung('🕹️ Autopilot aus – du lenkst selbst.');
    if (e.nah && !this.nah) ton.pieps(990, 0.2); this.nah = e.nah; if (this.nah?.id === w.ziel) w.tempoZiel = 4;
    for (const s of $('schilder').children) { const q = w.schild(s.dataset.id), an = q.vor && q.x > 0.02 && q.x < 0.98 && q.y > 0.02 && q.y < 0.95 && q.weit > 25; s.style.display = an ? '' : 'none'; if (an) s.style.transform = `translate(${q.x * innerWidth}px, ${q.y * innerHeight}px) translate(-50%, -100%)`; }
    for (const b of $('ziele').children) { const t = Math.round(w.schild(b.dataset.ziel).weit * 1000).toLocaleString('de-DE') + ' km'; const s = b.querySelector('small'); if (s.textContent !== t) s.textContent = t; b.classList.toggle('an', w.ziel === b.dataset.ziel); }
    this.anzeige();
  }

  // Knöpfe unten in der Mitte und Kind-Anzeige
  anzeige() {
    const k = this.kind, kf = this.c.katze.fuesse; let html = '', wer = '';
    if (this.zustand === 'frei') { if (this.anRampe(kf)) html = '<button data-tu="rein">🚀 Einsteigen</button>'; else if (this.amKnopf(kf) && !this.schacht.bewegt) html = '<button data-tu="knopf" class="rot">🔴 Drücken</button>'; }
    if (this.zustand === 'drin') html = '<button data-tu="raus">🚪 Aussteigen</button><button data-tu="start" class="rot">🔥 Starten</button>';
    if (this.imFlug && this.nah) html = `<button data-tu="land" class="rot">🛬 Auf ${this.nah.name} landen</button>`;
    if (this.zustand === 'drin' || this.imFlug) wer = k.art === 'bord' ? '🧒 Kind ist an Bord ✓' : k.ort !== this.ort || this.imFlug && k.ort !== 'erde' ? `😱 Kind ist noch auf ${ZIELE[k.ort].name}!` : k.art === 'folgt' || k.art === 'rampe' ? '⏳ Kind steigt noch ein … warte!' : k.ort !== 'erde' ? '😱 Kind ist noch draußen! Ruf es mit 📣' : '🏡 Kind bleibt zu Hause';
    if (wer.startsWith('⏳') && k.fremd && !this.c.kindSteigtEin?.()) wer = '🧒 Kind ist bei einer anderen Katze';
    const bord = this.c.anBord?.() || 0;
    if (bord && (this.zustand === 'drin' || this.imFlug)) wer = `🐱 ${bord + 1} Katzen an Bord${this.mit !== null ? ' · die andere steuert' : ''}`;
    const s = html + wer; if (s === this.alt) return; this.alt = s; $('aktion').innerHTML = html; $('kindInfo').textContent = wer; $('kindInfo').classList.toggle('alarm', wer.startsWith('😱') || wer.startsWith('⏳'));
    document.body.classList.toggle('flug', this.imFlug); document.body.classList.toggle('rakete', !this.frei);
  }
  // Kamera, solange die Katze in der Rakete ist. Gibt true zurück, wenn wir sie steuern
  kameraSetzen(kam, yaw, pitch, dt) {
    if (this.frei) return false;
    const r = this.rakete.wurzel.position, n = this.zustand, ein = n === 'rein' || n === 'raus', h = Math.max(0, r.y);
    const ab = ein ? 4.2 : innerWidth < innerHeight ? 9.5 : 6.8, w = Math.max(-0.5, Math.min(-0.02, pitch)), ziel = new T.Vector3(r.x + (ein ? 0.8 : 0), ein ? 0.9 : 2.2 + h * 0.96, r.z);
    const s = new T.Vector3(ziel.x - Math.sin(yaw) * Math.cos(w) * ab, Math.max(0.5, ziel.y - Math.sin(w) * ab - h * 0.8), ziel.z - Math.cos(yaw) * Math.cos(w) * ab);
    if (!this.kPos) this.kPos = s.clone(); this.kPos.lerp(s, Math.min(1, dt * 3)); kam.position.copy(this.kPos);
    if (n === 'start' && this.t > 2 || n === 'landung') { const z = n === 'start' ? Math.max(0, 1 - (this.t - 3) / 4) : 0.4; kam.position.x += (Math.random() - 0.5) * 0.05 * z; kam.position.y += (Math.random() - 0.5) * 0.05 * z; }
    kam.lookAt(ziel); return true;
  }
}

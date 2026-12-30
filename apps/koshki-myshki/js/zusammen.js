// „Zusammen spielen“: die Katzen der anderen Geräte zeigen.
// Jedes Gerät bewegt seine eigene Katze und sagt 20-mal in der Sekunde, wo sie ist.
// Der Gastgeber sammelt das ein und schickt jedem die Katzen der anderen.
import { Katze } from './katze.js';
import { baueFellkatze } from './fell.js';
import { kleide } from './garderobe.js';
import { schnalleUm } from './schmuck.js';
import { eroeffnen, beitreten, nochmal } from './netz.js';
import { dreheZu } from './laeufer.js';
import { katzenAnzug } from './anzug.js';
import { meineRakete, raketeSchritt } from './mitfliegen.js';

const SPEICHER = 'km-familie';          // Familien-Passwort, bleibt nur auf diesem Gerät
const STILL = 3000;                     // so lange nichts gehört → Katze verstecken
const STAND = { weg: '📡 Verbindung weg – ich verbinde neu …', belegt: '📡 Der Gastgeber-Platz ist besetzt. Neue Katzen können nicht dazu – ich versuche es weiter.', da: '📡 Wieder verbunden!' };

export class Zusammen {
  constructor({ scene, katze, raum, garderobe, tasche, ton, meldung }) {
    Object.assign(this, { scene, katze, raum, garderobe, tasche, ton, meldung });
    this.andere = new Map();            // Nummer → fremde Katze
    this.leitung = null; this.gastgeber = false; this.miaus = 0;
    this.stoerung = null;               // 'weg' | 'belegt', solange etwas mit der Verbindung nicht stimmt
    this.anlauf = 0;                     // zählt hoch, wenn etwas Älteres nicht mehr gelten soll
    this.baueFenster();
    setInterval(() => this.senden(), 50);
    this.welt = null;                    // setzt main.js (js/welt.js)
    this.huckepack = null;               // setzt main.js (js/huckepack.js)
    // Seite verlassen (z. B. weggewischt): ordentlich abmelden, damit der Platz sofort frei ist …
    addEventListener('pagehide', () => {
      if (!this.leitung && !this.stoerung) return;
      this.vorher = this.gastgeber; this.beenden();
    });
    // … und wenn dieselbe Seite wiederkommt, von selbst weitermachen
    addEventListener('pageshow', e => {
      const gastgeber = this.vorher; this.vorher = undefined;
      if (!e.persisted || gastgeber === undefined) return;
      if (gastgeber) this.los(true); else this.wiederkommen();
    });
  }
  // Etwas Wichtiges weitersagen. Mitspieler → Gastgeber, Gastgeber → «nr» oder alle
  ereignis(m, nr) {
    if (!this.leitung) return;
    if (!this.gastgeber) return this.leitung.sende(m, true);
    for (const n of nr === undefined ? this.leitung.gaeste() : [Number(nr)]) this.leitung.sende(n, m, true);
  }

  miau() { this.miaus++; }

  // ---------- Was ich über meine Katze erzähle ----------
  meine() {
    const k = this.katze, p = k.body.translation(), r = v => Math.round(v * 1000) / 1000;
    return { p: [r(p.x), r(p.y), r(p.z)], y: r(k.yaw), t: r(k.tempo), b: k.amBoden, w: k.wasser ? (k.unterWasser ? 2 : 1) : 0,
      o: this.raum.ort, s: this.raum.frei, m: this.miaus, f: k.pfoteZeit > 0, a: this.garderobe.aussehen(), ta: this.tasche.d.art, r: meineRakete(this.raum), v: k.versteckt, vw: k.gesundheit.verwundbar, bl: k.gesundheit.blinkt, g: this.welt.getragen(), kd: this.welt.kindMelden(),
      ...this.huckepack.melden() };
  }
  senden() {
    if (!this.leitung) return;
    if (!this.gastgeber) return this.leitung.sende({ s: this.meine() });
    const jetzt = performance.now(), ich = this.meine();
    for (const nr of this.leitung.gaeste()) {
      const alle = { 0: ich };
      for (const [n, k] of this.andere) if (n !== nr && jetzt - k.gehoert < STILL) alle[n] = k.stand;
      this.leitung.sende(nr, { du: nr, alle, figuren: this.welt.figuren() });
    }
  }

  // Die Katzen, von denen ich gerade noch höre
  da() { const jetzt = performance.now(); return new Map([...this.andere].filter(([, k]) => jetzt - k.gehoert < STILL)); }

  // ---------- Fremde Katzen ----------
  hoere(nr, s) {
    let k = this.andere.get(nr);
    if (!k) {
      const modell = baueFellkatze(); this.scene.add(modell.wurzel);
      // eine „Puppe“: sieht aus und bewegt die Beine wie die eigene Katze, hat aber keine Physik
      const pos = { x: s.p[0], y: s.p[1], z: s.p[2] };
      k = { modell, pos, body: { translation: () => pos }, yaw: s.y, phase: 0, vy: 0, pfoteZeit: 0, miauZeit: 0, miaus: s.m, gesundheit: { blinkt: false } };
      k.anzug = katzenAnzug(modell);
      this.andere.set(nr, k);
    }
    if (s.m > k.miaus) { k.miauZeit = 0.6; if (s.o === this.raum.ort && this.abstand(k) < 9) this.ton.miau(); }
    k.miaus = s.m;
    if (s.f && !k.stand?.f) k.pfoteZeit = 0.35;
    const aussehen = JSON.stringify(s.a);
    if (aussehen !== k.aussehen) { k.aussehen = aussehen; k.sache = kleide(k.modell, s.a, k.sache); }
    // nur welche Tasche – was drin ist, bleibt auf dem Gerät dieser Katze
    if (s.ta !== k.taArt) { k.taArt = s.ta; k.tasche = schnalleUm(k.modell, s.ta, k.tasche); }
    const anzug = s.s && s.o !== 'erde';
    if (anzug !== k.anzugAn) { k.anzugAn = anzug; k.anzug.setze(anzug); if (k.sache) k.sache.visible = !anzug; }
    k.gesundheit.blinkt = !!s.bl;
    k.stand = s; k.gehoert = performance.now();
  }

  // ---------- Die gemeinsame Rakete ----------
  rakete(dt) {
    if (!this.andere.size) { this.raum.mit = null; return; }
    const jetzt = performance.now(), andere = new Map();
    for (const [n, k] of this.andere) andere.set(String(n), { stand: k.stand, da: jetzt - k.gehoert < STILL });
    raketeSchritt(this.raum, andere, dt, this.gastgeber, this.nr);
  }
  // Sitzt oder steht jemand bei der Rakete? (dann darf sie nicht in den Boden)
  nahDran(nah) { return [...this.andere.values()].some(k => k.stand.o === 'erde' && (k.stand.r.z !== 'frei' || nah(k.pos))); }
  anBord() { return [...this.andere.values()].filter(k => k.stand.r.z !== 'frei' && k.stand.r.z !== 'raus' && (k.stand.o === this.raum.ort || this.raum.mit !== null)).length; }
  // Wo ist die Katze, die gerade das Kind hat? frei | rein | drin | …
  raketeVon(nr) { return this.andere.get(nr)?.stand.r.z; }
  abstand(k) { const p = this.katze.body.translation(); return Math.hypot(p.x - k.pos.x, p.y - k.pos.y, p.z - k.pos.z); }
  weg(nr) {
    const k = this.andere.get(nr); if (!k) return;
    k.modell.wurzel.removeFromParent(); this.andere.delete(nr);
    this.meldung('👋 Eine Katze ist gegangen.'); this.anzeigen();
  }

  zeichne(dt, zeit) {
    const jetzt = performance.now();
    for (const k of this.andere.values()) {
      const s = k.stand, ziel = { x: s.p[0], y: s.p[1], z: s.p[2] };
      const weit = Math.hypot(ziel.x - k.pos.x, ziel.y - k.pos.y, ziel.z - k.pos.z) > 2;     // gebeamt: nicht hinrutschen
      const a = weit ? 1 : Math.min(1, dt * 15);
      for (const i of ['x', 'y', 'z']) k.pos[i] += (ziel[i] - k.pos[i]) * a;
      k.yaw = dreheZu(k.yaw, s.y, dt * 14);
      k.tempo = s.t; k.amBoden = s.b; k.wasser = s.w > 0; k.unterWasser = s.w === 2;
    }
    this.huckepack.zeige(this.da());                      // getragene Katzen ans Maul hängen
    for (const k of this.andere.values()) {
      const s = k.stand;
      Katze.prototype.zeichne.call(k, dt, zeit, s.s && s.o === this.raum.ort && jetzt - k.gehoert < STILL);
    }
  }

  // ---------- Fenster „Zusammen spielen“ (eine Karte, Schritt für Schritt) ----------
  baueFenster() {
    const $ = id => document.getElementById(id);
    const stil = document.createElement('style');
    stil.textContent = `#zusammen{position:fixed;inset:0;z-index:11;display:none;overflow-y:auto;touch-action:pan-y;background:#3a1e0acc;padding:12px}
      #zusammen.zeig{display:flex}
      #zusammen .karte{margin:auto;width:min(420px,100%);background:#fff8ef;color:#4a2a12;border-radius:22px;padding:16px 18px;text-align:center;box-shadow:0 12px 40px #0006;display:flex;flex-direction:column;gap:10px}
      #zusammen h2{margin:0;font-size:22px}
      #zusammen section{display:none;flex-direction:column;gap:10px} #zusammen section.zeig{display:flex}
      #zusammen button{font:inherit;font-size:19px;font-weight:700;padding:13px;border:0;border-radius:14px;background:#C2581B;color:#fff;cursor:pointer}
      #zusammen button small{display:block;font-size:13px;font-weight:400;opacity:.9}
      #zusammen button:disabled{opacity:.5}
      #zusammen button.leise{background:none;color:#8a5a36;font-size:15px;font-weight:400;padding:6px}
      #zusammen input{font:inherit;font-size:20px;padding:11px;border-radius:12px;border:2px solid #d9b896;background:#fff;color:#4a2a12;text-align:center;width:100%;-webkit-user-select:text;user-select:text}
      #zStatus{font-size:15px;font-weight:700;min-height:1.3em;color:#a3341a}
      #zusammen .klein{font-size:12px;opacity:.7}
      #zInfo{position:fixed;bottom:calc(22px + env(safe-area-inset-bottom));left:8px;font-size:13px;background:#0004;padding:4px 10px;border-radius:12px;display:none}`;
    document.head.append(stil);
    const f = $('zusammen');
    f.innerHTML = `<div class="karte"><h2>👥 Zusammen spielen</h2>
      <section id="zsPasswort"><div>Gib einmal das Familien-Passwort ein.</div>
        <input id="zPasswort" type="password" placeholder="Familien-Passwort" autocomplete="current-password">
        <button id="zWeiter">Weiter</button></section>
      <section id="zsWahl">
        <button id="zNeu">🏠 Neues Spiel<small>Die anderen tippen dann auf „Mitmachen“.</small></button>
        <button id="zDazuWahl">🐾 Mitmachen<small>Ein anderes Gerät hat schon ein Spiel.</small></button>
        <button class="leise" id="zAendern">Passwort ändern</button></section>
      <section id="zsBelegt"><div>Es läuft schon ein Spiel.</div>
        <button id="zMit">🐾 Mitmachen</button>
        <button id="zErsetzen">🔁 Das alte ersetzen<small>Das alte Spiel ist dann zu Ende.</small></button></section>
      <section id="zsHost"><div>✅ Dein Spiel ist offen. Die anderen tippen auf „Mitmachen“.</div></section>
      <section id="zsDa"><div>✅ Verbunden!</div></section>
      <section id="zsNeuVerbinden"><div>📡 Die Verbindung ist weg. Ich verbinde neu …</div></section>
      <div id="zStatus"></div>
      <button id="zLos">▶ Spielen</button>
      <button class="leise" id="zZurueck">← Zurück</button>
      <div class="klein">Gemeinsam: alle Sachen, Aufgaben, Oma und Opa, das Kind, Maus, Hund, Staubsauger, die Rakete, die Planeten. Mit 👄 kannst du eine andere Katze tragen.</div></div>`;
    // damit Tippen nicht die Katze steuert
    f.addEventListener('keydown', e => e.stopPropagation());
    try { $('zPasswort').value = localStorage.getItem(SPEICHER) || ''; } catch {}
    const info = document.createElement('div'); info.id = 'zInfo'; info.className = 'hud'; document.body.append(info);
    $('bZusammen').onclick = () => {
      f.classList.add('zeig');
      this.seite(this.leitung ? (this.gastgeber ? 'zsHost' : 'zsDa') : this.stoerung ? 'zsNeuVerbinden' : $('zPasswort').value ? 'zsWahl' : 'zsPasswort');
    };
    $('zWeiter').onclick = () => { if ($('zPasswort').value.trim()) this.seite('zsWahl'); };
    $('zAendern').onclick = () => this.seite('zsPasswort');
    $('zNeu').onclick = () => this.los(true);
    $('zDazuWahl').onclick = $('zMit').onclick = () => this.los(false);
    $('zErsetzen').onclick = () => this.los(true, true);
    $('zLos').onclick = () => { f.classList.remove('zeig'); $('start').click(); };
    // Zurück bricht eine bestehende Verbindung ab
    $('zZurueck').onclick = () => { if (this.seiteJetzt === 'zsWahl' || this.seiteJetzt === 'zsPasswort') return f.classList.remove('zeig'); this.beenden(); this.seite('zsWahl'); };
  }
  seite(id) {
    const $ = i => document.getElementById(i);
    this.seiteJetzt = id; $('zStatus').textContent = '';
    for (const s of $('zusammen').querySelectorAll('section')) s.classList.toggle('zeig', s.id === id);
    $('zLos').style.display = (id === 'zsHost' || id === 'zsDa') && this.leitung ? '' : 'none';
  }

  async los(gastgeber, ersetzen) {
    const $ = id => document.getElementById(id), sag = t => { $('zStatus').textContent = t; };
    const pw = $('zPasswort').value.trim();
    const sperren = zu => { for (const id of ['zNeu', 'zDazuWahl', 'zMit', 'zErsetzen']) $(id).disabled = zu; };
    this.beenden(); sperren(true); sag('Verbinde …');
    try {
      await this.verbinde(pw, gastgeber, ersetzen);
      try { localStorage.setItem(SPEICHER, pw); } catch {}
      this.seite(gastgeber ? 'zsHost' : 'zsDa');
    } catch (e) {
      if (e.passwort) this.seite('zsPasswort');
      if (e.belegt) this.seite('zsBelegt');
      sag(e.message);
    }
    sperren(false);
  }

  async verbinde(pw, gastgeber, ersetzen) {
    const anlauf = this.anlauf;
    let leitung;
    if (gastgeber) {
      leitung = await eroeffnen(pw, {
        ersetzen,
        onErsetzt: () => this.vorbei('📡 Ein anderes Gerät hat das Spiel übernommen.', 'Du kannst dort mitmachen.'),
        onAus: () => this.vorbei('📡 Das gemeinsame Spiel ist zu Ende.', 'Die Verbindung war zu lange weg. Du kannst ein neues Spiel öffnen.'),
        onStand: stand => { this.stoerung = stand === 'da' ? null : stand; this.meldung(STAND[stand]); this.anzeigen(); },
        onDa: nr => { this.meldung('🐱 Eine Katze ist dazugekommen!'); setTimeout(() => { this.welt.dazu(nr); this.anzeigen(); }, 100); },
        onNachricht: (nr, m) => { if (m.e) return this.welt.hoere(nr, m); if (m.s) { const neu = !this.andere.has(nr); this.hoere(nr, m.s); if (neu) this.anzeigen(); } },
        onWeg: nr => this.weg(nr),
      });
    } else {
      leitung = await beitreten(pw, {
        onNachricht: m => {
          if (m.e) return this.welt.hoere(0, m);
          if (!m.alle) return;
          this.nr = m.du; this.welt.figurenHoeren(m.figuren);
          for (const [name, s] of Object.entries(m.alle)) { const nr = Number(name), neu = !this.andere.has(nr); this.hoere(nr, s); if (neu) this.anzeigen(); }
          for (const nr of [...this.andere.keys()]) if (!(nr in m.alle)) this.weg(nr);
        },
        onZu: () => this.wiederkommen(),
      });
    }
    // inzwischen hat jemand abgebrochen oder etwas anderes gewählt
    if (anlauf !== this.anlauf) return leitung.schliessen();
    this.leitung = leitung; this.stoerung = null;
    this.gastgeber = gastgeber; if (gastgeber) this.nr = 0;
    this.welt.beginne(gastgeber ? 'wirt' : 'gast');
    this.anzeigen();
  }

  // Als Mitspieler rausgeflogen: von selbst wieder mitmachen, sobald der Gastgeber da ist
  async wiederkommen() {
    this.beenden(); this.stoerung = 'weg'; this.gastgeber = false;
    const anlauf = this.anlauf, pw = document.getElementById('zPasswort').value.trim();
    const offen = () => document.getElementById('zusammen').classList.contains('zeig');
    this.meldung(STAND.weg); this.anzeigen(); if (offen()) this.seite('zsNeuVerbinden');
    try {
      await nochmal(() => this.verbinde(pw, false), { aus: () => anlauf !== this.anlauf });
      if (anlauf !== this.anlauf) return;
      this.meldung(STAND.da); if (offen()) this.seite('zsDa');
    } catch {
      if (anlauf === this.anlauf) this.vorbei('📡 Das gemeinsame Spiel ist zu Ende.', 'Verbindung weg. Du kannst nochmal mitmachen.');
    }
  }

  // Das gemeinsame Spiel endet, ohne dass dieses Gerät es wollte
  vorbei(meldung, hinweis) {
    this.beenden(); this.meldung(meldung); this.seite('zsWahl');
    document.getElementById('zStatus').textContent = hinweis;
  }

  beenden() {
    this.anlauf++; this.stoerung = null;
    this.leitung?.schliessen(); this.leitung = null; this.welt.ende(); this.huckepack.ende();
    for (const k of this.andere.values()) k.modell.wurzel.removeFromParent();
    this.andere.clear();
    this.anzeigen();
  }

  anzeigen() {
    const i = document.getElementById('zInfo'), n = this.andere.size + 1;
    i.style.display = this.leitung || this.stoerung ? 'block' : 'none';
    i.textContent = this.stoerung === 'weg' ? '📡 verbinde neu …' : this.stoerung ? '📡 Platz besetzt' : `👥 ${n} Katze${n > 1 ? 'n' : ''}`;
  }
}

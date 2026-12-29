// „Zusammen spielen“: die Katzen der anderen Geräte zeigen.
// Jedes Gerät bewegt seine eigene Katze und sagt 20-mal in der Sekunde, wo sie ist.
// Der Gastgeber sammelt das ein und schickt jedem die Katzen der anderen.
import { Katze } from './katze.js';
import { baueFellkatze } from './fell.js';
import { kleide } from './garderobe.js';
import { eroeffnen, beitreten } from './netz.js';
import { dreheZu } from './laeufer.js';

const SPEICHER = 'km-familie';          // Familien-Passwort, bleibt nur auf diesem Gerät
const STILL = 3000;                     // so lange nichts gehört → Katze verstecken

export class Zusammen {
  constructor({ scene, katze, raum, garderobe, ton, meldung }) {
    Object.assign(this, { scene, katze, raum, garderobe, ton, meldung });
    this.andere = new Map();            // Nummer → fremde Katze
    this.leitung = null; this.gastgeber = false; this.miaus = 0;
    this.baueFenster();
    setInterval(() => this.senden(), 50);
  }

  miau() { this.miaus++; }

  // ---------- Was ich über meine Katze erzähle ----------
  meine() {
    const k = this.katze, p = k.body.translation(), r = v => Math.round(v * 1000) / 1000;
    return { p: [r(p.x), r(p.y), r(p.z)], y: r(k.yaw), t: r(k.tempo), b: k.amBoden, w: k.wasser ? (k.unterWasser ? 2 : 1) : 0,
      o: this.raum.ort, s: this.raum.frei, m: this.miaus, f: k.pfoteZeit > 0, a: this.garderobe.aussehen() };
  }
  senden() {
    if (!this.leitung) return;
    if (!this.gastgeber) return this.leitung.sende({ s: this.meine() });
    const jetzt = performance.now(), ich = this.meine();
    for (const nr of this.leitung.gaeste()) {
      const alle = { 0: ich };
      for (const [n, k] of this.andere) if (n !== nr && jetzt - k.gehoert < STILL) alle[n] = k.stand;
      this.leitung.sende(nr, { alle });
    }
  }

  // ---------- Fremde Katzen ----------
  hoere(nr, s) {
    let k = this.andere.get(nr);
    if (!k) {
      const modell = baueFellkatze(); this.scene.add(modell.wurzel);
      // eine „Puppe“: sieht aus und bewegt die Beine wie die eigene Katze, hat aber keine Physik
      const pos = { x: s.p[0], y: s.p[1], z: s.p[2] };
      k = { modell, pos, body: { translation: () => pos }, yaw: s.y, phase: 0, vy: 0, pfoteZeit: 0, miauZeit: 0, miaus: s.m, gesundheit: { verwundbar: true } };
      this.andere.set(nr, k);
    }
    if (s.m > k.miaus) { k.miauZeit = 0.6; if (s.o === this.raum.ort && this.abstand(k) < 9) this.ton.miau(); }
    k.miaus = s.m;
    if (s.f && !k.stand?.f) k.pfoteZeit = 0.35;
    const aussehen = JSON.stringify(s.a);
    if (aussehen !== k.aussehen) { k.aussehen = aussehen; k.sache = kleide(k.modell, s.a, k.sache); }
    k.stand = s; k.gehoert = performance.now();
  }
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
      Katze.prototype.zeichne.call(k, dt, zeit, s.s && s.o === this.raum.ort && jetzt - k.gehoert < STILL);
    }
  }

  // ---------- Fenster auf dem Startbildschirm ----------
  baueFenster() {
    const $ = id => document.getElementById(id);
    const stil = document.createElement('style');
    stil.textContent = `#zusammen{display:none;flex-direction:column;align-items:center;gap:10px}
      #zusammen.zeig{display:flex}
      #zusammen input{font:inherit;font-size:18px;padding:10px 12px;border-radius:12px;border:0;text-align:center;width:min(280px,80vw);-webkit-user-select:text;user-select:text}
      #zCode{font-size:44px;font-weight:800;letter-spacing:8px}
      #zInfo{position:fixed;bottom:calc(22px + env(safe-area-inset-bottom));left:8px;font-size:13px;background:#0004;padding:4px 10px;border-radius:12px;display:none}`;
    document.head.append(stil);
    const f = $('zusammen');
    f.innerHTML = `<input id="zPasswort" type="password" placeholder="Familien-Passwort" autocomplete="current-password">
      <div class="reihe"><button id="zNeu">🏠 Spiel eröffnen</button></div>
      <input id="zZahl" inputmode="numeric" maxlength="4" placeholder="Code (4 Zahlen)">
      <div class="reihe"><button id="zDazu">🐾 Beitreten</button></div>
      <div id="zCode"></div><div id="zStatus"></div>
      <small>Oma, Vasen und Sachen erlebt vorerst noch jedes Gerät für sich.</small>`;
    // damit Tippen nicht die Katze steuert
    f.addEventListener('keydown', e => e.stopPropagation());
    let alt = ''; try { alt = localStorage.getItem(SPEICHER) || ''; } catch {}
    $('zPasswort').value = alt;
    const info = document.createElement('div'); info.id = 'zInfo'; info.className = 'hud'; document.body.append(info);
    $('bZusammen').onclick = () => f.classList.toggle('zeig');
    $('zNeu').onclick = () => this.los(true);
    $('zDazu').onclick = () => this.los(false);
  }

  async los(gastgeber) {
    const $ = id => document.getElementById(id), sag = t => { $('zStatus').textContent = t; };
    const pw = $('zPasswort').value.trim(), code = $('zZahl').value.trim();
    if (!pw) return sag('Bitte erst das Familien-Passwort eintippen.');
    if (!gastgeber && !/^\d{4}$/.test(code)) return sag('Der Code hat vier Zahlen.');
    this.beenden(); $('zNeu').disabled = $('zDazu').disabled = true; sag('Verbinde …');
    try {
      if (gastgeber) {
        this.leitung = await eroeffnen(pw, {
          onDa: () => { this.meldung('🐱 Eine Katze ist dazugekommen!'); setTimeout(() => this.anzeigen(), 100); },
          onNachricht: (nr, m) => { if (m.s) { const neu = !this.andere.has(nr); this.hoere(nr, m.s); if (neu) this.anzeigen(); } },
          onWeg: nr => this.weg(nr),
        });
        $('zCode').textContent = this.leitung.code;
        sag('Sag den Code an. Dann auf „Spielen“ tippen.');
      } else {
        this.leitung = await beitreten(code, pw, {
          onNachricht: m => {
            if (!m.alle) return;
            for (const [nr, s] of Object.entries(m.alle)) { const neu = !this.andere.has(nr); this.hoere(nr, s); if (neu) this.anzeigen(); }
            for (const nr of [...this.andere.keys()]) if (!(nr in m.alle)) this.weg(nr);
          },
          onZu: () => { this.beenden(); this.meldung('📡 Das gemeinsame Spiel ist zu Ende.'); sag('Verbindung weg. Du kannst nochmal beitreten.'); },
        });
        sag('✅ Verbunden! Jetzt auf „Spielen“ tippen.');
      }
      this.gastgeber = gastgeber;
      try { localStorage.setItem(SPEICHER, pw); } catch {}
      this.anzeigen();
    } catch (e) { sag(e.message); }
    $('zNeu').disabled = $('zDazu').disabled = false;
  }

  beenden() {
    this.leitung?.schliessen(); this.leitung = null;
    for (const k of this.andere.values()) k.modell.wurzel.removeFromParent();
    this.andere.clear();
    document.getElementById('zCode').textContent = '';
    this.anzeigen();
  }

  anzeigen() {
    const i = document.getElementById('zInfo'), n = this.andere.size + 1;
    i.style.display = this.leitung ? 'block' : 'none';
    i.textContent = (this.gastgeber ? `👥 Code ${this.leitung?.code} · ` : '👥 ') + `${n} Katze${n > 1 ? 'n' : ''}`;
  }
}

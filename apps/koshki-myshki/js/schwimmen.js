// Schwimmen, Tauchen (mit Luft-Leiste) und die Wasserrutsche.
import * as ton from './ton.js';
import { PLAN } from './plan.js';

const $ = id => document.getElementById(id);
const POOLRAND = { x: (PLAN.pool.x0 + PLAN.pool.x1) / 2, y: PLAN.pool.wasser - 0.25, z: PLAN.pool.z0 + 1 };
const VILLA = ['Gartenpool', 'Hallenbad', 'Dachpool'];

export class Schwimmen {
  // wo = { imWasser(p), rutscheStart, kurve }  (aus draussen.js)
  constructor(spiel, wo) { this.spiel = spiel; this.wo = wo; this.luft = 1; this.rutsche = null; }
  get rutscht() { return !!this.rutsche; }
  // Ortswechsel (Planet): kein Wasser mehr
  trocken() {
    const { katze } = this.spiel; this.luft = 1; katze.wasser = null; katze.unterWasser = false;
    $('luft').classList.remove('zeig'); $('bTauchen').style.display = 'none';
  }

  schritt(dt) {
    const { katze, schaden } = this.spiel;
    if (katze.rausSprung > 0) { katze.rausSprung -= dt; katze.wasser = null; }
    else { const war = katze.wasser; katze.wasser = this.wo.imWasser(katze.pos); this.#gewechselt(war, katze.wasser); }
    if (!katze.wasser) katze.unterWasser = false;
    if (katze.wasser && katze.unterWasser) {
      this.luft -= dt / 9;
      if (Math.random() < dt * 2) ton.blubb();
      if (this.luft <= 0) {
        this.luft = 1; katze.teleport(POOLRAND); katze.wasser = null;
        schaden(1, '🫧 Keine Luft mehr! Schnell auftauchen! −❤️');
      }
    } else this.luft = Math.min(1, this.luft + dt / 1.2);
    this.#anzeige(katze);
    this.#rutscheStarten(katze.fuesse);
  }
  #gewechselt(war, jetzt) {
    const { katze, aufgaben, meldung, tropfen } = this.spiel;
    if (jetzt && !war && !this.rutsche) { ton.platsch(); tropfen.spritzen(katze.pos, 14, 1.6); if (aufgaben.erstesMal('hinweis:schwimmen')) meldung('🏊 Schwimmen! Nach unten schauen + vorwärts (oder 🤿) = tauchen. ⤒ = hoch.'); }
    if (!jetzt && war) katze.nass = 6;
    if (!jetzt || jetzt === war) return;
    if (VILLA.includes(jetzt.name)) aufgaben.einmal('villapools', jetzt.name);
    if (jetzt.name === 'Tunnel' && aufgaben.erstesMal('hinweis:tunnel')) meldung('🫧 Ein geheimer Tunnel! Schnell durch – die Luft wird knapp!');
    if (jetzt.name === 'Schacht' && war?.name === 'Tunnel') meldung('⬆️ Jetzt nach oben! (⤒ gedrückt halten)');
  }
  #anzeige(katze) {
    $('bTauchen').style.display = katze.wasser ? '' : 'none';
    $('luft').classList.toggle('zeig', this.luft < 0.999);
    $('luftBalken').style.width = (this.luft * 100) + '%';
    $('luftBalken').style.background = this.luft < 0.3 ? '#FF5252' : '#4FC3F7';
  }

  // ---------- Rutsche: oben am Turm an die Kante laufen ----------
  #rutscheStarten(k) {
    const r = this.wo.rutscheStart;
    if (this.rutsche || !(k.x > r.x0 - 0.1 && k.x < r.x1 && k.z > r.z0 && k.z < r.z1 && Math.abs(k.y - r.y) < 0.3)) return;
    this.rutsche = { t: 0 }; ton.wiii(); this.spiel.meldung('🛝 Wiiiiieeeee!');
  }
  // Physik-Schritt beim Rutschen: die Katze wird die Kurve entlang geschoben, am Ende fliegt sie ins Wasser
  rutschen(dt) {
    const { katze, schalk, aufgaben, tropfen } = this.spiel, u = this.rutsche; u.t = Math.min(1, u.t + dt * (0.35 + u.t * 1.1));
    const p = this.wo.kurve.getPointAt(u.t), r = this.wo.kurve.getTangentAt(u.t);
    katze.teleport({ x: p.x, y: p.y - 0.04, z: p.z });
    katze.yaw = Math.atan2(r.x, r.z); katze.tempo = 3;
    if (u.t < 1) return;
    this.rutsche = null;
    katze.vy = 2; katze.schub = { x: r.x * 4, z: r.z * 4 };
    ton.platsch(); tropfen.spritzen(katze.pos, 30, 2.5);
    schalk(15, '💦 PLATSCH! Mitten in den Pool!'); aufgaben.melde('rutsche');
  }
}

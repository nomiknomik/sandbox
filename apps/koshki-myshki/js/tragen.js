// Im Maul tragen: kleine Sachen nehmen, herumtragen und ablegen. In einem Geheimraum zu Hause wird Beute zur Trophäe.
import * as THREE from '../vendor/three.js';
import * as ton from './ton.js';

const T = THREE;

// Wo eine Sache im Maul hängt
export const maulOrt = (p, yaw) => ({ x: p.x + Math.sin(yaw) * 0.27, y: p.y + 0.06, z: p.z + Math.cos(yaw) * 0.27 });

export class Maul {
  constructor(spiel) { this.spiel = spiel; this.beute = null; }
  haelt(d) { return this.beute === d; }
  loslassen() { this.beute = null; }      // eine andere Katze war schneller
  umschalten() { if (this.beute) this.ablegen(); else this.nehmen(); }

  nehmen() {
    const { katze, bau, R, meldung } = this.spiel, k = katze.fuesse, fx = Math.sin(katze.yaw), fz = Math.cos(katze.yaw);
    let best = null, bd = 0.5;
    for (const d of bau.dyn) {
      if (d.weg || !d.k.tragbar || d.traeger !== undefined) continue;   // nicht aus einem fremden Maul
      const q = d.body.translation(), dist = Math.hypot(q.x - (k.x + fx * 0.2), q.z - (k.z + fz * 0.2));
      if (dist < bd && q.y - k.y > -0.3 && q.y - k.y < 0.45) { best = d; bd = dist; }
    }
    if (!best) { meldung('👄 Hier ist nichts zum Tragen.'); return; }
    this.beute = best; best.gezaehlt = true;
    best.col.setSensor(true);
    best.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true);
    meldung(best.k.souvenir ? `🎁 ${best.k.emoji} ${best.k.name} – ein Souvenir! Versteck es in einem Geheimraum in deinem Haus!` : `👄 ${best.k.emoji} ${best.k.name} im Maul. Bring es in die Geheimkammer!`);
  }
  ablegen() {
    const { katze, R, landkarte, aufgaben, meldung, schalk } = this.spiel, d = this.beute; this.beute = null;
    d.body.setTranslation(this.#ort(), true);
    d.body.setBodyType(R.RigidBodyType.Dynamic, true);
    d.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    d.col.setSensor(false); d.prev = 0;
    this.spiel.angefasst?.(d);                // zusammen: allen sagen, wo es jetzt liegt
    const daheim = landkarte.geheimDaheim(katze.fuesse);
    if (daheim && d.k.souvenir) { ton.juhu(); aufgaben.einmal('souvenir', d.typ); }
    if (daheim && !d.trophae) {
      d.trophae = true; ton.juhu();
      schalk(10, `🏆 ${d.k.name} ist jetzt eine Trophäe!`); aufgaben.melde('trophae');
    } else meldung(`👄 ${d.k.name} abgelegt.`);
  }
  // Jeden Physik-Schritt: die Beute bleibt vor der Schnauze
  schritt() {
    if (!this.beute) return;
    this.beute.body.setNextKinematicTranslation(this.#ort());
    this.beute.body.setNextKinematicRotation(new T.Quaternion().setFromEuler(new T.Euler(0, this.spiel.katze.yaw, 0)));
  }
  #ort() { const { katze } = this.spiel; return maulOrt(katze.pos, katze.yaw); }
}

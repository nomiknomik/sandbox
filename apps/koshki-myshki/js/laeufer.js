// Wegläufer: gemeinsames Können aller Figuren, die einem Weg folgen (Hund, Maus, Kind, Fußgänger, Kellner).
// Die Figuren selbst entscheiden nur, wohin und wie schnell.  Den Weg sucht wege.js.
import * as THREE from '../vendor/three.js';

// Blickrichtung weich zum Ziel drehen (immer der kürzere Weg herum). staerke = 1 → sofort
export function dreheZu(yaw, ziel, staerke) {
  const d = ziel - yaw;
  return yaw + Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, staerke);
}

// Sieht jemand von «auge» aus die Katze? (nicht im Versteck, nicht zu weit, keine Wand dazwischen)
export function siehtKatze({ world, R }, auge, katze, weit, ich) {
  if (katze.versteckt) return false;
  const k = katze.pos, dx = k.x - auge.x, dy = k.y - auge.y, dz = k.z - auge.z, l = Math.hypot(dx, dy, dz);
  if (l > weit) return false;
  const hit = world.castRay(new R.Ray(auge, { x: dx / l, y: dy / l, z: dz / l }), l + 0.2, true, R.QueryFilterFlags.EXCLUDE_DYNAMIC, undefined, ich);
  if (!katze.col) return !hit || hit.timeOfImpact > l - 0.2;     // Katze eines Mitspielers: nichts im Weg?
  return !!hit && hit.collider.handle === katze.col.handle;
}

export class Laeufer {
  // netz und e (Etage) braucht nur, wer sich Wege suchen lässt
  constructor(pos, netz = null, e = 0) {
    this.pos = new THREE.Vector3(pos.x, pos.y, pos.z); this.netz = netz; this.e = e;
    this.yaw = 0; this.tempo = 0; this.weg = null;       // weg = Liste von Punkten { x, z }
  }
  get unterwegs() { return !!this.weg && this.weg.length > 0; }
  frei(x, z) { const c = this.netz.zelle(this.e, x, z); return c >= 0 && !!this.netz.frei[c]; }
  wegZu(x, z) { const p = this.netz.pfad(this.e, this.pos.x, this.pos.z, this.e, x, z); return p ? p.map(q => ({ x: q.x, z: q.z })) : null; }
  abstand(p) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }

  // Ein Schritt geradeaus zum Punkt.  halt = so weit davor stehen bleiben, weich = langsam drehen (sonst sofort)
  // Gibt zurück, wie weit es vor dem Schritt noch war.
  geheZu(ziel, dt, tempo, { halt = 0, weich = 0 } = {}) {
    const dx = ziel.x - this.pos.x, dz = ziel.z - this.pos.z, l = Math.hypot(dx, dz), s = Math.min(Math.max(0, l - halt), tempo * dt);
    if (l > 0.001) {
      this.pos.x += dx / l * s; this.pos.z += dz / l * s;
      const blick = Math.atan2(dx, dz); this.yaw = weich ? dreheZu(this.yaw, blick, dt * weich) : blick;
    }
    this.tempo = s / dt;
    return l;
  }
  // Dem Weg folgen.  nah = so nah gilt ein Punkt als erreicht.  Gibt den erreichten Punkt zurück (oder null)
  folgeWeg(dt, tempo, { nah = 0.1, weich = 0 } = {}) {
    if (!this.unterwegs) return null;
    return this.geheZu(this.weg[0], dt, tempo, { weich }) < nah ? this.weg.shift() : null;
  }
  // Zu etwas hinschauen
  schauZu(p, staerke = 1) { this.yaw = dreheZu(this.yaw, Math.atan2(p.x - this.pos.x, p.z - this.pos.z), staerke); }
}

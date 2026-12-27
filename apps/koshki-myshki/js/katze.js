// Наша кошка: как она выглядит и как двигается.
import * as THREE from '../vendor/three.js';
import { baueFellkatze, fellZeit } from './fell.js';

const T = THREE;
export const RADIUS = 0.13, HALB = 0.05;          // форма «капсула»: кошка 36 см высотой
const MITTE = RADIUS + HALB;                       // от лап до центра капсулы
export const SPRUNG = 7.2, SCHWERE = 21;          // прыжок ≈ 1,2 м вверх
const GEHEN = 2.4, RENNEN = 4.6;                  // скорость м/с

export class Katze {
  constructor(scene, world, R, start) {
    this.R = R; this.world = world;
    this.body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(start.x, start.y + MITTE + 0.05, start.z));
    this.col = world.createCollider(R.ColliderDesc.capsule(HALB, RADIUS).setFriction(0), this.body);
    const c = world.createCharacterController(0.015);
    c.setUp({ x: 0, y: 1, z: 0 });
    c.setMaxSlopeClimbAngle(52 * Math.PI / 180);
    c.setMinSlopeSlideAngle(60 * Math.PI / 180);
    c.enableAutostep(0.12, 0.08, true);
    c.enableSnapToGround(0.12);
    c.setApplyImpulsesToDynamicBodies(true);
    c.setCharacterMass(4);
    this.ctrl = c;
    this.vy = 0; this.amBoden = false; this.yaw = 0; this.phase = 0; this.tempo = 0;
    this.pfoteZeit = 0; this.miauZeit = 0; this.luftZeit = 0;
    this.schub = { x: 0, z: 0 }; this.unverwundbar = 0;
    this.start = start;
    this.modell = baueFellkatze();
    scene.add(this.modell.wurzel);
  }

  get pos() { return this.body.translation(); }
  get fuesse() { const p = this.pos; return new T.Vector3(p.x, p.y - MITTE, p.z); }

  teleport(p) {
    this.body.setTranslation({ x: p.x, y: p.y + MITTE + 0.05, z: p.z }, true);
    this.body.setNextKinematicTranslation({ x: p.x, y: p.y + MITTE + 0.05, z: p.z });
    this.vy = 0;
  }

  // ein = { x: вправо, z: вперёд (−1..1), rennen, springen }   blick = куда смотрит камера
  schritt(dt, ein, blick, ichSicht) {
    if (this.wasser) return this.schwimmen(dt, ein, blick, ichSicht);
    const fx = Math.sin(blick), fz = Math.cos(blick);
    const rx = -fz, rz = fx;
    let mx = fx * ein.z + rx * ein.x, mz = fz * ein.z + rz * ein.x;
    const st = Math.min(1, Math.hypot(mx, mz));
    if (st > 0.01) { const l = Math.hypot(mx, mz); mx /= l; mz /= l; }
    // nass (ins Aquarium gefallen) = halb so schnell
    if (this.nass > 0) this.nass -= dt;
    // verletztes Bein (Autounfall) = humpeln, kein Rennen
    const humpel = this.langsam || 1;
    const v = st * ((ein.rennen || st > 0.92) && humpel === 1 ? RENNEN : GEHEN) * (this.nass > 0 ? 0.5 : 1) * humpel;
    // Gravitation und Sprung
    this.vy -= SCHWERE * (this.schwerkraft || 1) * dt;      // auf kleinen Planeten springt man höher
    if (ein.springen && (this.amBoden || this.luftZeit < 0.12)) { this.vy = SPRUNG; this.amBoden = false; this.luftZeit = 1; this.gesprungen = true; }
    const want = { x: (mx * v + this.schub.x) * dt, y: this.vy * dt, z: (mz * v + this.schub.z) * dt };
    // steht auf etwas, das fährt (Staubsauger)? Dann fährt sie mit
    if (this.plattform) { want.x += this.plattform.x; want.z += this.plattform.z; if (!ichSicht) this.yaw += this.plattform.dreh || 0; this.plattform = null; }
    const abkl = Math.exp(-4 * dt); this.schub.x *= abkl; this.schub.z *= abkl;
    if (this.unverwundbar > 0) this.unverwundbar -= dt;
    this.ctrl.computeColliderMovement(this.col, want, this.R.QueryFilterFlags.EXCLUDE_SENSORS);
    const m = this.ctrl.computedMovement();
    const p = this.body.translation();
    this.body.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z });
    this.amBoden = this.ctrl.computedGrounded();
    if (this.amBoden) { if (this.vy < 0) this.vy = 0; this.luftZeit = 0; }
    else this.luftZeit += dt;
    if (this.vy > 0 && m.y < want.y * 0.5) this.vy = 0;     // Kopf an der Decke
    this.tempo = Math.hypot(m.x, m.z) / Math.max(dt, 1e-4);
    // Blickrichtung des Körpers
    if (ichSicht) this.yaw = blick;
    else if (st > 0.05) {
      const ziel = Math.atan2(mx, mz);
      let d = ziel - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 12);
    }
  }

  // Im Wasser: in Blickrichtung schwimmen. Nach unten schauen + vorwärts (oder 🤿) = tauchen, ⤒ = hoch.
  schwimmen(dt, ein, blick, ichSicht) {
    const w = this.wasser, p = this.body.translation();
    const fx = Math.sin(blick), fz = Math.cos(blick), rx = -fz, rz = fx;
    let mx = fx * ein.z + rx * ein.x, mz = fz * ein.z + rz * ein.x;
    const st = Math.min(1, Math.hypot(mx, mz));
    if (st > 0.01) { const l = Math.hypot(mx, mz); mx /= l; mz /= l; }
    const v = st * (ein.rennen ? 2.9 : 2.2);
    const oben = w.flaeche - 0.07;                 // so hoch schwimmt der Körper an der Oberfläche
    const unter = p.y < oben - 0.12;
    let soll;
    if (ein.hoch) soll = 2.4;                                                  // nach oben
    else if (ein.tauchen) soll = -2.2;                                         // runter
    else if (ein.z > 0.2 && (ein.pitch || 0) < -0.3) soll = Math.sin(ein.pitch) * v * 1.2;   // schräg runter schwimmen
    else if (w.luft === false) soll = 0;                                       // im Tunnel: schweben
    else soll = unter ? 1.2 : (oben - p.y) * 8;                               // Auftrieb
    if (w.luft === false && ein.z > 0.2 && (ein.pitch || 0) > 0.3) soll = Math.sin(ein.pitch) * v;
    this.vy += (soll - this.vy) * Math.min(1, dt * 5);
    // an der Oberfläche: ⤒ springt raus (an den Rand)
    if (ein.springen && !unter && w.luft !== false) { this.vy = SPRUNG * 0.9; this.wasser = null; this.rausSprung = 0.5; this.gesprungen = true; this.luftZeit = 1; }
    const want = { x: (mx * v + this.schub.x) * dt, y: this.vy * dt, z: (mz * v + this.schub.z) * dt };
    const abkl = Math.exp(-3 * dt); this.schub.x *= abkl; this.schub.z *= abkl;
    if (this.unverwundbar > 0) this.unverwundbar -= dt;
    this.ctrl.computeColliderMovement(this.col, want, this.R.QueryFilterFlags.EXCLUDE_SENSORS);
    const m = this.ctrl.computedMovement();
    this.body.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z });
    this.amBoden = false; this.luftZeit = 0;
    this.tempo = Math.hypot(m.x, m.z) / Math.max(dt, 1e-4);
    this.unterWasser = unter || w.luft === false;
    if (ichSicht) this.yaw = blick;
    else if (st > 0.05) {
      let d = Math.atan2(mx, mz) - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 8);
    }
  }

  // Weggeschleudert (von der Pfanne)
  stoss(dx, dz) { const l = Math.hypot(dx, dz) || 1; this.schub = { x: dx / l * 5, z: dz / l * 5 }; this.vy = 5; this.unverwundbar = 2.5; }

  // Bild aktualisieren (Beine, Schwanz …)
  zeichne(dt, zeit, sichtbar) {
    const md = this.modell, p = this.body.translation();
    md.wurzel.visible = sichtbar && !(this.unverwundbar > 0 && Math.floor(zeit * 10) % 2);
    md.wurzel.position.set(p.x, p.y - MITTE, p.z);
    md.wurzel.rotation.y = this.yaw;
    // platt wie ein Pfannkuchen (vom Auto) – zum Glück nur kurz, wie im Zeichentrick
    if (this.platt > 0) { this.platt -= dt; md.wurzel.scale.set(1.5, 0.18, 1.3); }
    else md.wurzel.scale.set(1, 1, 1);
    fellZeit.value = zeit;
    // beim Schwimmen: Körper etwas nach vorn geneigt, Beine paddeln
    md.koerper.rotation.x = this.wasser ? (this.unterWasser ? 0.35 : 0.15) : 0;
    if (this.wasser) {
      md.beine.forEach((b, i) => { b.rotation.x = Math.sin(zeit * 9 + i * 1.6) * 0.8; md.unten[i].rotation.x = (i < 2 ? 0.5 : -0.4) + Math.sin(zeit * 9 + i * 1.6 + 1) * 0.4; });
      md.schwanz.forEach((s, i) => { s.rotation.set(i ? 0.05 : -1.35, 0, Math.sin(zeit * 4 - i * 0.6) * 0.2); }); return;
    }
    const lauf = Math.min(1, this.tempo / RENNEN), geht = Math.min(1, this.tempo / 1.2);
    this.phase += dt * (4 + this.tempo * 4.2);
    // Beine: oben schwingen, unten knicken sie beim Vorholen ein (wie bei echten Katzen)
    md.beine.forEach((b, i) => {
      const u = md.unten[i], vorn = i < 2;
      if (this.amBoden) {
        const w = this.phase + ((i === 0 || i === 3) ? 0 : Math.PI);
        b.rotation.x = Math.sin(w) * 0.62 * geht;
        const heben = Math.max(0, -Math.cos(w)) * geht;
        u.rotation.x = vorn ? heben * 0.95 : heben * -0.55 + geht * 0.08;
        if (vorn) b.rotation.x -= heben * 0.3;
      } else { b.rotation.x = vorn ? -0.95 : 0.75; u.rotation.x = vorn ? 0.55 : 0.35; }
    });
    const atem = Math.sin(zeit * 2.4) * (1 - geht);
    md.koerper.position.y = this.amBoden ? Math.abs(Math.sin(this.phase)) * 0.012 * lauf + atem * 0.0012 : 0;
    md.koerper.rotation.x = this.amBoden ? Math.sin(this.phase * 2) * 0.025 * geht : Math.max(-0.35, Math.min(0.3, -this.vy * 0.05));
    md.koerper.rotation.z = Math.sin(this.phase) * 0.03 * geht;
    md.koerper.scale.set(1 + atem * 0.006, 1, 1);
    // Pfote heben
    if (this.pfoteZeit > 0) { this.pfoteZeit -= dt; const h = Math.sin(Math.min(1, this.pfoteZeit / 0.35) * Math.PI); md.beine[0].rotation.x = -1.6 * h; md.unten[0].rotation.x = -0.2 * h; }
    // Kopf beim Miauen, sonst schaut sie sich ein bisschen um
    if (this.miauZeit > 0) { this.miauZeit -= dt; const h = Math.sin(Math.min(1, this.miauZeit / 0.6) * Math.PI); md.kopf.rotation.x = -0.35 * h; md.maul.scale.y = 1 + 2 * h; }
    else { md.kopf.rotation.x = -md.koerper.rotation.x * 0.8 + geht * 0.05; md.maul.scale.y = 1; }
    md.kopf.rotation.y = Math.sin(zeit * 0.55) * Math.sin(zeit * 0.23) * 0.45 * (1 - geht);
    md.kopf.rotation.z = Math.sin(zeit * 0.4) * 0.06 * (1 - geht);
    // Schwanz: in einem schönen S, die Spitze wedelt
    const SX = [-0.95, 0.28, 0.32, 0.22, -0.05, -0.32, -0.42];
    md.schwanz.forEach((s, i) => { s.rotation.set(SX[i] * (1 - lauf * 0.35) - (i === 0 ? lauf * 0.35 : 0) + Math.sin(zeit * 1.6 - i * 0.7) * 0.035 * i, 0, Math.sin(zeit * 2.1 - i * 0.55) * 0.05 * (i + 0.5)); });
    // Blinzeln
    const blink = (zeit % 4) < 0.12 ? 0.1 : 1;
    md.augen.forEach(a => a.scale.y = blink);
  }
}

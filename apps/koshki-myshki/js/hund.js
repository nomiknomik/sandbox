// Der Hund (Shiba Inu, 3D-Modell von Quaternius, CC0).
// Läuft seine Runde. Sieht er die Katze: bellt (weckt Oma und Opa!) und rennt hinterher.
// Er tut der Katze nichts – aber er ist laut. Auf Schränke springen kann er nicht.
import * as THREE from '../vendor/three.js';
import { GLTFLoader } from '../vendor/three.js';
import { hundeFell } from './fell.js';
import { Laeufer, siehtKatze } from './laeufer.js';

const T = THREE;
const LAUF = 1.1, RENNEN = 3.4;

export class Hund extends Laeufer {
  constructor(scene, world, R, netz, haus, def) {
    const e = haus.etagen.findIndex(x => x.id === def.etage), y = haus.etagen[e].y;
    super({ x: def.x, y, z: def.z }, netz, e);
    this.world = world; this.R = R; this.def = def; this.y = y;
    this.zustand = 'runde'; this.runde = 0; this.warte = 2;
    this.bellWarte = 0; this.jagdZeit = 0; this.gebellt = 0; this.anim = 'Idle';
    this.wurzel = new T.Group(); scene.add(this.wurzel);
    new GLTFLoader().load('modelle/hund.glb', g => {
      const m = g.scene;
      // auf 45 cm Höhe bringen, Füße auf den Boden
      const box = new T.Box3().setFromObject(m), gr = box.getSize(new T.Vector3());
      const s = 0.45 / gr.y; m.scale.setScalar(s);
      m.position.y = -box.min.y * s;
      m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
      if (def.umbau) def.umbau(m);                       // Alienhund: andere Farbe, Fühler …
      this.wurzel.add(m); hundeFell(m, gr.y);
      this.mixer = new T.AnimationMixer(m);
      this.clips = {};
      for (const c of g.animations) this.clips[c.name] = this.mixer.clipAction(c);
      this.spiele('Idle');
    });
  }

  spiele(name) {
    if (!this.clips || this.anim === name && this.aktion) return;
    const neu = this.clips[name]; if (!neu) return;
    neu.reset().fadeIn(0.2).play();
    if (this.aktion && this.aktion !== neu) this.aktion.fadeOut(0.2);
    this.aktion = neu; this.anim = name;
  }

  siehtKatze(katze) {
    return Math.abs(katze.fuesse.y - this.y) <= 1.6 && siehtKatze(this, { x: this.pos.x, y: this.pos.y + 0.35, z: this.pos.z }, katze, 7);
  }

  zurRunde() { this.zustand = 'runde'; this.warte = 1; this.weg = null; }

  // Gibt 'wuff' zurück, wenn er gerade bellt (dann ärgern sich die Menschen)
  schritt(dt, katze) {
    let ergebnis = null, tempo = 0;
    this.bellWarte -= dt;
    const k = katze.fuesse, dxz = this.abstand(k);
    const sieht = this.siehtKatze(katze);
    const bellen = () => { if (this.bellWarte <= 0) { this.bellWarte = 1.4; ergebnis = 'wuff'; this.gebellt++; this.bellAnim = 0.6; } };

    if (this.zustand === 'runde') {
      if (sieht) { this.zustand = 'jagd'; this.jagdZeit = 0; this.weg = null; bellen(); }
      else if (this.warte > 0) this.warte -= dt;
      else if (!this.unterwegs) {
        const r = this.def.runde[this.runde++ % this.def.runde.length];
        this.weg = this.wegZu(r[0], r[1]);
        this.warte = this.unterwegs ? 0 : 1;
      }
      tempo = LAUF;
    } else if (this.zustand === 'jagd') {
      this.jagdZeit += dt;
      tempo = RENNEN;
      if (sieht && Math.random() < dt * 1.2) bellen();
      // Planen: immer zur Katze (auf dem eigenen Stockwerk)
      this.planZeit = (this.planZeit || 0) - dt;
      if (this.planZeit <= 0) { this.planZeit = 0.6; this.weg = this.wegZu(k.x, k.z); }
      if (dxz < 0.7) { tempo = 0; this.weg = null; bellen(); }          // steht vor der Katze und bellt
      if (this.jagdZeit > 7 || (!sieht && this.jagdZeit > 2.5)) { this.zustand = 'muede'; this.warte = 4; this.weg = null; }
    } else if (this.zustand === 'muede') {
      this.warte -= dt;
      if (this.warte <= 0) { this.zustand = 'runde'; this.warte = 1; }
    }
    // Wegpunkte abgehen
    if (this.unterwegs && tempo > 0) this.folgeWeg(dt, tempo, { weich: 10 });
    else { this.tempo = 0; if (this.zustand === 'jagd') this.schauZu(k, dt * 8); }
    return ergebnis;
  }

  zeichne(dt) {
    this.wurzel.position.copy(this.pos);
    this.wurzel.rotation.y = this.yaw;
    if (this.bellAnim > 0) { this.bellAnim -= dt; this.spiele('Attack'); }
    else this.spiele(this.tempo > 2 ? 'Gallop' : this.tempo > 0.2 ? 'Walk' : 'Idle');
    if (this.mixer) this.mixer.update(dt);
  }
}

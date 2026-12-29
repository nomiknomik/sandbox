// Scherben: zerbricht etwas, fliegen kleine Stücke herum und bleiben liegen (bis der Staubsauger kommt).
import * as THREE from '../vendor/three.js';

const T = THREE, MAX = 300;

export class Scherben {
  constructor({ scene, world, R }) {
    this.scene = scene; this.world = world; this.R = R; this.liste = [];
    this.form = new T.TetrahedronGeometry(0.045);
  }
  // d = ein Gegenstand mit Physik (aus baukasten.stelle)
  zerspringen(d) {
    const { scene, world, R } = this, p = d.body.translation(), v = d.body.linvel();
    const mats = []; d.obj.traverse(m => { if (m.isMesh && !m.material.transparent) mats.push(m.material); });
    world.removeRigidBody(d.body);
    scene.remove(d.obj);
    d.weg = true;
    const hit = world.castRay(new R.Ray({ x: p.x, y: p.y + 0.05, z: p.z }, { x: 0, y: -1, z: 0 }), 4, true, R.QueryFilterFlags.EXCLUDE_DYNAMIC | R.QueryFilterFlags.EXCLUDE_KINEMATIC);
    const bodenY = hit ? p.y + 0.05 - hit.timeOfImpact : p.y - 0.2;
    for (let i = 0; i < 12; i++) {
      const m = new T.Mesh(this.form, mats[i % mats.length] || mats[0]);
      const s = 0.5 + Math.random() * 0.9; m.scale.set(s, s * 0.5, s);
      m.position.set(p.x, Math.max(p.y, bodenY + 0.02), p.z);
      m.castShadow = true; scene.add(m);
      const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 1.6;
      this.liste.push({ m, v: new T.Vector3(Math.cos(a) * sp + v.x * 0.2, 1 + Math.random() * 2, Math.sin(a) * sp + v.z * 0.2), boden: bodenY + 0.01, dreh: new T.Vector3(Math.random() * 9, Math.random() * 9, 0) });
    }
    while (this.liste.length > MAX) scene.remove(this.liste.shift().m);
    return p;
  }
  schritt(dt) {
    for (const s of this.liste) {
      if (s.ruhe) continue;
      s.v.y -= 9.81 * dt;
      s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.x += s.dreh.x * dt; s.m.rotation.y += s.dreh.y * dt;
      if (s.m.position.y < s.boden) {
        s.m.position.y = s.boden; s.v.y *= -0.3; s.v.x *= 0.6; s.v.z *= 0.6; s.dreh.multiplyScalar(0.5);
        if (Math.abs(s.v.y) < 0.3) s.ruhe = true;
      }
    }
  }
}

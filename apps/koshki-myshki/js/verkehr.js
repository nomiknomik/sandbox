// Autos und Ampel.
// Die Autos halten an der roten Ampel und am Zebrastreifen, wenn jemand drauf ist.
// Überall sonst halten sie NICHT rechtzeitig – sie hupen nur. Also: aufpassen!
import * as THREE from '../vendor/three.js';
import { mat } from './modelle.js';
import { PLAN } from './draussen.js';

const T = THREE;
const VON = -48, BIS = 68, LANG = BIS - VON;                 // Autos fahren von hier bis da und kommen dann wieder
const BREMSEN = 6, GAS = 2.5;                                // m/s²
// Ampel für die Autos: grün → gelb → rot → rot-gelb → grün …   (Sekunden)
const PHASEN = [['gruen', 10], ['gelb', 2], ['rot', 9], ['rotgelb', 1.5]];

export class Verkehr {
  constructor(scene) {
    const S = PLAN.strasse;
    // Zwei Spuren: nach Osten (näher an unserem Haus) und nach Westen
    this.spuren = [{ dir: 1, z: S.z1 - 1.75 }, { dir: -1, z: S.z0 + 1.75 }];
    this.autos = [];
    const FARBEN = ['#E74C3C', '#3498DB', '#F1C40F', '#2ECC71', '#9B59B6', '#ECF0F1', '#E67E22', '#1ABC9C', '#34495E', '#FF7EB6'];
    let n = 0;
    for (const sp of this.spuren) for (let i = 0; i < 5; i++) {
      const art = (n % 4 === 3) ? 'lieferwagen' : 'auto';
      const a = { sp, x: VON + (i + 0.3 * (sp.dir < 0)) * LANG / 5 + Math.random() * 6, v: 0, max: 6.5 + Math.random() * 2.5, art, lang: art === 'auto' ? 4 : 5, hupe: 0, m: baueAuto(art, FARBEN[n % FARBEN.length]) };
      a.v = a.max; scene.add(a.m.wurzel); this.autos.push(a); n++;
    }
    this.phase = 0; this.phasenZeit = 0;
    this.ampeln = [];
    const A = PLAN.ampel;
    // Auto-Ampeln (an der Haltelinie) und Fußgänger-Ampeln (an den Enden des Übergangs)
    this.ampeln.push(autoAmpel(scene, A.x0 - 1.2, S.z1 + 0.4, -Math.PI / 2));
    this.ampeln.push(autoAmpel(scene, A.x1 + 1.2, S.z0 - 0.4, Math.PI / 2));
    this.fuss = [fussAmpel(scene, A.x1 + 0.4, S.z1 + 0.4, Math.PI), fussAmpel(scene, A.x0 - 0.4, S.z0 - 0.4, 0)];
    zebraSchild(scene, PLAN.zebra.x0 - 0.5, S.z1 + 0.5); zebraSchild(scene, PLAN.zebra.x1 + 0.5, S.z0 - 0.5);
    this.zeigAmpel();
  }
  get ampel() { return PHASEN[this.phase][0]; }
  get fussGruen() { return this.ampel === 'rot' && this.phasenZeit > 0.8 && this.phasenZeit < PHASEN[2][1] - 1.2; }

  zeigAmpel() {
    const a = this.ampel;
    for (const am of this.ampeln) {
      am.rot.material.emissiveIntensity = (a === 'rot' || a === 'rotgelb') ? 2.5 : 0.05;
      am.gelb.material.emissiveIntensity = (a === 'gelb' || a === 'rotgelb') ? 2.5 : 0.05;
      am.gruen.material.emissiveIntensity = a === 'gruen' ? 2.5 : 0.05;
    }
    for (const f of this.fuss) { f.rot.material.emissiveIntensity = this.fussGruen ? 0.05 : 2.2; f.gruen.material.emissiveIntensity = this.fussGruen ? 2.2 : 0.05; }
  }

  // Ist jemand auf dem Zebrastreifen?  wer = Liste von Punkten {x, z}
  zebraBelegt(wer) {
    const Z = PLAN.zebra, S = PLAN.strasse;
    return wer.some(p => p.x > Z.x0 - 0.3 && p.x < Z.x1 + 0.3 && p.z > S.z0 - 0.4 && p.z < S.z1 + 0.4);
  }
  // Kommt gleich ein schnelles Auto an Stelle x vorbei?
  autoNahe(x, weit = 14) {
    return this.autos.some(a => { const d = (x - a.x) * a.sp.dir; return d > -2 && d < weit && a.v > 2; });
  }

  // katze = Position der Katze (Füße), leute = Punkte von Fußgängern auf der Straße
  schritt(dt, katze, leute) {
    const aus = {};
    this.phasenZeit += dt;
    if (this.phasenZeit > PHASEN[this.phase][1]) { this.phasenZeit = 0; this.phase = (this.phase + 1) % PHASEN.length; }
    this.zeigAmpel();
    const S = PLAN.strasse, Z = PLAN.zebra, A = PLAN.ampel;
    // unachtsam = die Katze hat vorher nicht nach links und rechts geschaut → die Autos sehen sie zu spät
    const zebraVoll = this.zebraBelegt(this.unachtsam ? leute : [...leute, katze]);
    const katzeAufStrasse = katze.z > S.z0 - 0.1 && katze.z < S.z1 + 0.1 && katze.y < 0.8;
    // Auf dem Zebrastreifen und bei Grün an der Ampel hupt keiner (dort halten die Autos ja)
    const geschuetzt = (!this.unachtsam && this.zebraBelegt([katze])) || (this.fussGruen && katze.x > A.x0 - 0.5 && katze.x < A.x1 + 0.5);
    for (const sp of this.spuren) {
      const hier = this.autos.filter(a => a.sp === sp).sort((a, b) => (a.x - b.x) * sp.dir);
      hier.forEach((a, i) => {
        const vorn = a.x + sp.dir * a.lang / 2;       // Stoßstange vorn
        let soll = a.max;
        const halt = (stelle, ab = BREMSEN) => {      // vor «stelle» anhalten (in Fahrtrichtung)
          const d = (stelle - vorn) * sp.dir;
          if (d < -0.5) return;
          soll = Math.min(soll, Math.sqrt(2 * ab * Math.max(0, d - 0.4)));
        };
        // Vorderes Auto (im Kreis)
        const vor = hier[(i + 1) % hier.length];
        if (vor !== a) {
          let gap = (vor.x - a.x) * sp.dir; if (gap < 0) gap += LANG;
          gap -= (a.lang + vor.lang) / 2;
          soll = Math.min(soll, Math.sqrt(2 * BREMSEN * Math.max(0, gap - 1.8)), gap < 1.5 ? 0 : 99);
        }
        // Ampel
        const linie = sp.dir > 0 ? A.x0 - 0.75 : A.x1 + 0.75;
        const bisLinie = (linie - vorn) * sp.dir;
        if (this.ampel === 'rot' || this.ampel === 'rotgelb' || (this.ampel === 'gelb' && bisLinie > 7)) halt(linie);
        // Zebrastreifen: halten, wenn jemand drauf ist
        if (zebraVoll) halt(sp.dir > 0 ? Z.x0 - 0.7 : Z.x1 + 0.7);
        // Katze irgendwo sonst auf der Straße: hupen und bremsen – aber zu spät!
        const zuKatze = (katze.x - vorn) * sp.dir;
        let schreck = false;
        if (katzeAufStrasse && !geschuetzt && Math.abs(katze.z - sp.z) < 1.4 && zuKatze > -0.5 && zuKatze < 16) {
          if (a.hupe <= 0 && a.v > 2) { a.hupe = 2.5; aus.hupe = true; }
          schreck = zuKatze < 8;
        }
        a.hupe -= dt;
        // Gas geben / bremsen
        if (a.v < soll && !schreck) a.v = Math.min(soll, a.v + GAS * dt); else a.v = Math.max(soll, a.v - 9 * dt);
        if (schreck) a.v = Math.max(0, a.v - 2.5 * dt);      // Vollbremsung reicht nicht mehr
        a.x += sp.dir * a.v * dt;
        if (sp.dir > 0 && a.x > BIS) a.x -= LANG;
        if (sp.dir < 0 && a.x < VON) a.x += LANG;
        // Erwischt? (Katze unter dem Auto)
        if (Math.abs(katze.x - a.x) < a.lang / 2 + 0.15 && Math.abs(katze.z - sp.z) < 1.05 && katze.y < 0.9 && a.v > 0.8) aus.ueberfahren = a;
      });
    }
    return aus;
  }

  zeichne(dt) {
    for (const a of this.autos) {
      const m = a.m;
      m.wurzel.position.set(a.x, 0, a.sp.z);
      m.wurzel.rotation.y = a.sp.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      for (const r of m.raeder) r.rotation.x += a.v * dt / 0.33;
      m.bremse.material.emissiveIntensity = a.v < a.max - 0.5 ? 2.5 : 0.4;
    }
  }
}

// ---------- Aussehen ----------
// Reifen mit runder Kante, Felge mit fünf Speichen
const reifenGeo = new T.LatheGeometry([[0.2, -0.1], [0.3, -0.115], [0.33, -0.08], [0.335, 0], [0.33, 0.08], [0.3, 0.115], [0.2, 0.1]].map(q => new T.Vector2(...q)), 32);
const felgenGeo = T.mergeGeometries([new T.CylinderGeometry(0.21, 0.21, 0.16, 28), new T.TorusGeometry(0.2, 0.018, 8, 32).rotateX(Math.PI / 2).translate(0, 0.1, 0), new T.TorusGeometry(0.2, 0.018, 8, 32).rotateX(Math.PI / 2).translate(0, -0.1, 0), new T.CylinderGeometry(0.05, 0.05, 0.23, 16),
  ...[0, 1, 2, 3, 4].map(i => new T.BoxGeometry(0.05, 0.215, 0.19).translate(0, 0, 0.1).rotateY(i * 1.2566))]);
const lacke = {};
const lackMat = f => lacke[f] || (lacke[f] = new T.MeshPhysicalMaterial({ color: f, roughness: 0.45, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06 }));
function baueAuto(art, farbe) {
  const wurzel = new T.Group(), lack = lackMat(farbe);
  const add = (geo, m, x, y, z) => { const me = new T.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; wurzel.add(me); return me; };
  const L = art === 'auto' ? 4 : 5, B = 1.8;
  const glas = mat('#2C3E50', { r: 0.1, m: 0.5 });
  // Seitenansicht als Umriss zeichnen (vorne = +z) und zu einem Auto „ausziehen“
  const zieh = (punkte, breite, rund, m) => {
    const k = new T.Shape(); punkte.forEach(([z, y, cz, cy], i) => i ? (cz === undefined ? k.lineTo(z, y) : k.quadraticCurveTo(cz, cy, z, y)) : k.moveTo(z, y));
    const geo = new T.ExtrudeGeometry(k, { depth: breite - 2 * rund, bevelEnabled: true, bevelSize: rund, bevelThickness: rund, bevelSegments: 4, curveSegments: 8 }).translate(0, 0, -(breite - 2 * rund) / 2).rotateY(-Math.PI / 2);
    return add(geo, m, 0, 0, 0);
  };
  const dunkel = mat('#26282C', { r: 0.7 }), chrom = mat('#E3E6E8', { m: 0.95, r: 0.15 });
  if (art === 'auto') {
    zieh([[-1.88, 0.42], [-1.9, 0.86, -1.95, 0.6], [-1.72, 0.93, -1.86, 0.92], [0.75, 0.95], [1.62, 0.8, 1.3, 0.9], [1.88, 0.6, 1.88, 0.76], [1.86, 0.36], [-1.8, 0.34]], B, 0.09, lack);
    zieh([[-1.55, 0.92], [-1.18, 1.36, -1.42, 1.3], [0.05, 1.4, -0.6, 1.45], [0.92, 0.94, 0.35, 1.34]], B - 0.26, 0.06, glas);
    zieh([[-1.2, 1.37], [-0.55, 1.47, -1.0, 1.46], [0.08, 1.4, -0.2, 1.47]], B - 0.3, 0.05, lack);
    for (const z of [-0.52, -1.12]) for (const x of [-1, 1]) { const st = add(new T.BoxGeometry(0.03, 0.5, 0.09), lack, x * (B / 2 - 0.1), 1.16, z); st.rotation.x = z < -1 ? 0.35 : 0; }
    for (const x of [-1, 1]) { add(new T.RoundedBoxGeometry(0.16, 0.12, 0.1, 3, 0.04), lack, x * (B / 2 + 0.04), 1.02, 0.62); for (const z of [0.05, -0.85]) add(new T.CapsuleGeometry(0.014, 0.13, 4, 8).rotateX(Math.PI / 2), chrom, x * (B / 2 + 0.005), 0.84, z); }
  } else {
    zieh([[-2.42, 0.42], [-2.42, 1.86, -2.46, 1.1], [-2.3, 1.98, -2.42, 1.98], [1.0, 1.98], [1.72, 1.12, 1.4, 1.95], [2.3, 0.9, 2.2, 1.05], [2.38, 0.42, 2.42, 0.7]], B, 0.09, lack);
    zieh([[0.35, 1.18], [0.35, 1.78], [0.98, 1.8], [1.6, 1.18, 1.32, 1.72]], B + 0.02, 0.01, glas);
    const wind = add(new T.PlaneGeometry(B - 0.3, 0.82), glas, 0, 1.52, 1.545); wind.rotation.x = -0.66;
    add(new T.BoxGeometry(B + 0.012, 0.34, 2.3), mat('#FFFFFF', { r: 0.4 }), 0, 1.3, -1.1);
  }
  add(new T.RoundedBoxGeometry(B - 0.08, 0.16, L - 0.14, 3, 0.05), dunkel, 0, 0.36, 0);
  add(new T.RoundedBoxGeometry(0.62, 0.12, 0.05, 3, 0.02), dunkel, 0, 0.58, L / 2 - 0.03); add(new T.BoxGeometry(0.44, 0.1, 0.012), mat('#F8F8F2', { r: 0.4 }), 0, 0.46, L / 2);
  const front = L / 2 - 0.02;
  for (const s of [-0.6, 0.6]) {
    add(new T.SphereGeometry(0.12, 20, 14).scale(1.35, 0.85, 0.5), mat('#FFF7D0', { e: 0xFFF2B0, ei: 1.1, r: 0.1 }), s, 0.66, front - 0.02);
  }
  const bremse = add(new T.BoxGeometry(1.4, 0.1, 0.05), new T.MeshStandardMaterial({ color: '#C0392B', emissive: 0xFF2020, emissiveIntensity: 0.4 }), 0, 0.75, -L / 2 + 0.01);
  const raeder = [];
  const reifen = mat('#1E1E22', { r: 0.9 }), felge = mat('#D0D3D6', { m: 0.7, r: 0.3 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const r = new T.Group(); r.position.set(sx * (B / 2 - 0.05), 0.33, sz * (L / 2 - 0.8)); wurzel.add(r);
    const rr = new T.Mesh(reifenGeo, reifen); rr.rotation.z = Math.PI / 2; rr.castShadow = true; r.add(rr);
    const ff = new T.Mesh(felgenGeo, felge); ff.rotation.z = Math.PI / 2; r.add(ff);
    raeder.push(r);
  }
  return { wurzel, raeder, bremse };
}
function licht(farbe) { return new T.MeshStandardMaterial({ color: farbe, emissive: farbe, emissiveIntensity: 0.05, roughness: 0.3 }); }
function autoAmpel(scene, x, z, dreh) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = dreh; scene.add(g);
  const pfahl = new T.Mesh(new T.CylinderGeometry(0.06, 0.07, 3, 8), mat('#3A3F45', { m: 0.5, r: 0.4 })); pfahl.position.y = 1.5; pfahl.castShadow = true; g.add(pfahl);
  const kasten = new T.Mesh(new T.BoxGeometry(0.34, 0.95, 0.26), mat('#222428')); kasten.position.set(0, 3.0, 0); kasten.castShadow = true; g.add(kasten);
  const k = (f, y) => { const m = new T.Mesh(new T.CircleGeometry(0.1, 16), licht(f)); m.position.set(0, y, 0.135); g.add(m); return m; };
  return { rot: k('#FF2A2A', 3.3), gelb: k('#FFC400', 3.0), gruen: k('#22E05A', 2.7) };
}
function fussAmpel(scene, x, z, dreh) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = dreh; scene.add(g);
  const pfahl = new T.Mesh(new T.CylinderGeometry(0.05, 0.06, 2.3, 8), mat('#3A3F45', { m: 0.5, r: 0.4 })); pfahl.position.y = 1.15; pfahl.castShadow = true; g.add(pfahl);
  const kasten = new T.Mesh(new T.BoxGeometry(0.26, 0.56, 0.2), mat('#222428')); kasten.position.set(0, 2.3, 0); g.add(kasten);
  // kleines Männchen: stehend (rot) und gehend (grün)
  const mann = (f, y, geht) => {
    const gr = new T.Group(); gr.position.set(0, y, 0.105); g.add(gr);
    const m = licht(f);
    const kopf = new T.Mesh(new T.CircleGeometry(0.025, 10), m); kopf.position.y = 0.07; gr.add(kopf);
    const k = new T.Mesh(new T.PlaneGeometry(0.05, 0.08), m); gr.add(k);
    for (const s of [-1, 1]) { const b = new T.Mesh(new T.PlaneGeometry(0.02, 0.07), m); b.position.set(s * 0.015, -0.07, 0); if (geht) b.rotation.z = s * 0.4; gr.add(b); }
    return { material: m };
  };
  return { rot: mann('#FF2A2A', 2.42), gruen: mann('#22E05A', 2.17, true) };
}
function zebraSchild(scene, x, z) {
  const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
  const pfahl = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 2.4, 8), mat('#B0B4B8', { m: 0.5 })); pfahl.position.y = 1.2; g.add(pfahl);
  const s = new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.03), mat('#1E5BD8', { r: 0.4 })); s.position.y = 2.4; g.add(s);
  const d = new T.Mesh(new T.CircleGeometry(0.18, 3), mat('#FFFFFF')); d.position.set(0, 2.38, 0.02); d.rotation.z = Math.PI / 2; g.add(d);
  const d2 = d.clone(); d2.position.z = -0.02; d2.rotation.y = Math.PI; g.add(d2);
}

// Der Baukasten: damit werden ALLE Häuser gebaut – Omas Haus, die Villa, Nachbarhaus, Restaurant, Planeten.
// Kisten, unsichtbare Wände für die Physik (Kollider), Wände mit Öffnungen, Treppen, Satteldächer und Möbel.
import * as THREE from '../vendor/three.js';
import { mergeGeometries } from '../vendor/three.js';
import { KATALOG, OEFFNUNG } from './katalog.js';
import { baueObjekt, mat, holzmat } from './modelle.js';
import { belag } from './texturen.js';
import { meterUV, laengste } from './formen.js';

const T = THREE;
export const DECKE = 0.2;      // so dick sind Boden und Decke

// ---------- Nur rechnen (ohne Bild und Physik – siehe tests/baukasten.test.js) ----------
// Rechtecke minus Loch: aus jedem getroffenen Rechteck werden bis zu 4 kleinere
export function minus(rects, l) {
  const out = [];
  for (const r of rects) {
    if (l.x1 <= r.x0 || l.x0 >= r.x1 || l.z1 <= r.z0 || l.z0 >= r.z1) { out.push(r); continue; }
    if (l.z0 > r.z0) out.push({ ...r, z1: l.z0 });
    if (l.z1 < r.z1) out.push({ ...r, z0: l.z1 });
    const z0 = Math.max(r.z0, l.z0), z1 = Math.min(r.z1, l.z1);
    if (l.x0 > r.x0) out.push({ ...r, x1: l.x0, z0, z1 });
    if (l.x1 < r.x1) out.push({ ...r, x0: l.x1, z0, z1 });
  }
  return out;
}

// Eine gerade Wand von a nach b (entlang x oder z) in Stücke zerlegen: Lücken für Türen, Fenster, Katzenklappen.
// oeffnungen = [{ typ, pos, … }]  – pos = Mitte der Öffnung, in Metern ab Punkt a.  Größen stehen in katalog.js.
// ecke = so weit ragt die Wand an beiden Enden über.
// teile: der Reihe nach { s0, s1, y0, y1 } (Wandstück) oder { oeffnung } (dort kommt der Rahmen hin); s zählt ab s0.
export function wandTeile([ax, az], [bx, bz], hoehe, oeffnungen = [], ecke = 0) {
  const langX = Math.abs(bx - ax) > Math.abs(bz - az);
  const len = Math.abs(langX ? bx - ax : bz - az), rueckwaerts = langX ? bx < ax : bz < az;
  const luecken = oeffnungen.map(o => {
    const def = { ...OEFFNUNG[o.typ], ...o }, mitte = rueckwaerts ? len - o.pos : o.pos;
    return { ...def, s0: mitte - def.breite / 2, s1: mitte + def.breite / 2 };
  }).sort((p, q) => p.s0 - q.s0);
  const teile = [];
  let s = -ecke;
  for (const o of luecken) {
    const oben = o.unten + o.hoehe;
    teile.push({ s0: s, s1: o.s0, y0: 0, y1: hoehe });
    if (o.unten > 0) teile.push({ s0: o.s0, s1: o.s1, y0: 0, y1: o.unten });
    if (oben < hoehe) teile.push({ s0: o.s0, s1: o.s1, y0: oben, y1: hoehe });
    teile.push({ oeffnung: o });
    s = o.s1;
  }
  teile.push({ s0: s, s1: len + ecke, y0: 0, y1: hoehe });
  return { langX, len, s0: langX ? Math.min(ax, bx) : Math.min(az, bz), quer: langX ? az : ax, teile };
}

// ---------- Bauen ----------
export function neuerBaukasten(scene, world, R) {
  const lose = new T.Group(); scene.add(lose);      // Durchsichtiges und Bewegtes – wird nicht zusammengeklebt
  // Listen, die beim Bauen voller werden: Bewegtes, Umwerfbares, Kratzbares, Aquarien, Futternäpfe
  const anim = [], dyn = [], kratz = new Map(), aquarien = [], naepfe = [];
  const boden = world.createRigidBody(R.RigidBodyDesc.fixed());

  // Unsichtbare Wand für die Physik (Mitte + Größe), darf gedreht sein
  function kollider(cx, cy, cz, w, h, d, quat, meta) {
    const desc = R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(cx, cy, cz).setFriction(0.8);
    if (quat) desc.setRotation(quat);
    const c = world.createCollider(desc, boden);
    if (meta) kratz.set(c.handle, meta);
    return c;
  }
  // Kiste: sichtbar + fest.  (x0..x1, y0..y1, z0..z1)
  function block(x0, x1, y0, y1, z0, z1, material, { fest = true, ziel = lose } = {}) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    if (w <= 0.001 || h <= 0.001 || d <= 0.001) return null;
    const m = new T.Mesh(new T.BoxGeometry(w + 0.003, h + 0.003, d + 0.003), material);      // 3 mm größer: keine Ritzen zwischen den Stücken
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    if (material.normalMap) meterUV(m.geometry, laengste(w, h, d), m.position.x, m.position.y, m.position.z);   // Muster läuft überall gleich weiter
    m.castShadow = m.receiveShadow = true;
    ziel.add(m);
    if (fest) kollider(m.position.x, m.position.y, m.position.z, w, h, d);
    return m;
  }

  // ---------- Treppe ----------
  // t = { x0, x1, z0, z1, richtung }: '+x' heißt: nach Osten geht es hoch.  y = Boden unten, rise = Höhe
  // rund = abgerundete Stufen: schöner, aber viele Ecken – nur dort, wo man oft hinschaut
  function treppe(t, y, rise, ziel, { rund = false } = {}) {
    const x0 = Math.min(t.x0, t.x1), x1 = Math.max(t.x0, t.x1), z0 = Math.min(t.z0, t.z1), z1 = Math.max(t.z0, t.z1);
    const richtung = t.richtung || '+x';
    const entlangX = richtung.endsWith('x');
    const L = entlangX ? x1 - x0 : z1 - z0, B = entlangX ? z1 - z0 : x1 - x0;
    const winkel = { '+x': 0, '-x': Math.PI, '+z': -Math.PI / 2, '-z': Math.PI / 2 }[richtung];
    const g = new T.Group();
    g.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    g.rotation.y = winkel;
    const n = Math.max(2, Math.round(rise / 0.18)), run = L / n;
    const stufe = holzmat('#C48A54'), seite = mat('#F4EFE4', { r: 0.5 });
    const lokal = [];   // Kollider in lokalen Koordinaten
    for (let i = 0; i < n; i++) {
      const h = (i + 1) * rise / n;
      const m = new T.Mesh(meterUV(rund ? new T.RoundedBoxGeometry(run + 0.02, 0.04, B, 2, 0.012) : new T.BoxGeometry(run + 0.003, 0.04, B), 2, i * 0.31), stufe);
      m.position.set(-L / 2 + (i + 0.5) * run, h - 0.02, 0); g.add(m);
      const k = new T.Mesh(new T.BoxGeometry(run, h - 0.04, B - 0.02), seite);
      k.position.set(-L / 2 + (i + 0.5) * run, (h - 0.04) / 2, 0); g.add(k);
      if (i > 0) lokal.push([-L / 2 + (i + 0.5) * run, (i * rise / n) / 2, 0, run, i * rise / n, B]);
    }
    for (const m of g.children) { m.castShadow = m.receiveShadow = true; }
    ziel.add(g);
    g.updateMatrixWorld(true);
    const q = new T.Quaternion().setFromEuler(new T.Euler(0, winkel, 0));
    const v = new T.Vector3();
    for (const [cx, cy, cz, w, h, d] of lokal) { v.set(cx, cy, cz).applyMatrix4(g.matrixWorld); kollider(v.x, v.y, v.z, w, h, d, q); }
    // Rampe (glatt, damit die Katze nicht an jeder Stufe hängen bleibt)
    const a = Math.atan2(rise, L), dicke = 0.1, lang = Math.hypot(L, rise);
    const rq = new T.Quaternion().setFromEuler(new T.Euler(0, winkel, a, 'YXZ'));
    v.set(Math.sin(a) * dicke / 2, rise / 2 - Math.cos(a) * dicke / 2, 0).applyMatrix4(g.matrixWorld);
    kollider(v.x, v.y, v.z, lang, dicke, B, rq);
  }

  // ---------- Satteldach mit zwei Giebeln (nur zum Anschauen; Omas Dach zum Drauflaufen baut haus.js) ----------
  function satteldach({ x0, x1, z0, z1 }, y, hoch, ziegel, giebelMat, ziel) {
    const ueber = 0.4, D = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, halb = D / 2 + ueber, dm = belag('dachziegel', null, null, { color: ziegel });
    for (const s of [-1, 1]) {
      const p = new T.Mesh(meterUV(new T.BoxGeometry(x1 - x0 + 2 * ueber, 0.15, Math.hypot(halb, hoch)), 0), dm);
      p.position.set(mx, y + hoch / 2, mz + s * halb / 2);
      p.rotation.x = s * Math.atan2(hoch, halb); p.castShadow = true; ziel.add(p);
    }
    const giebel = new T.Shape([new T.Vector2(-D / 2, 0), new T.Vector2(D / 2, 0), new T.Vector2(0, hoch)]);
    for (const x of [x0, x1]) {
      const m = new T.Mesh(meterUV(new T.ExtrudeGeometry(giebel, { depth: 0.2, bevelEnabled: false })), giebelMat);
      m.rotation.y = Math.PI / 2; m.position.set(x - 0.1, y, mz); m.castShadow = true; ziel.add(m);
    }
  }

  // ---------- Möbel und Sachen ----------
  const tmp = new T.Vector3();
  // Einen Gegenstand aufstellen (auch für draußen: Nachbarhaus, Restaurant …).  basisY = Fußboden
  function stelle(o, basisY, etageNr = -1, ziel = lose) {
      const k = KATALOG[o.typ] || {};
      const teil = baueObjekt(o, anim);
      const rot = (o.rot || 0) * Math.PI / 180;
      if (o.typ === 'napf') naepfe.push({ x: o.x, y: basisY + (o.y || 0), z: o.z, warte: 0 });      // hier gibt es Futter
      if (teil.dynamisch) {
        const h = teil.form === 'ball' ? teil.r * 2 : teil.h;
        const y = basisY + (o.y || 0) + h / 2 + 0.005;
        const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(o.x, y, o.z).setRotation(new T.Quaternion().setFromEuler(new T.Euler(0, rot, 0))).setLinearDamping(0.1).setAngularDamping(teil.form === 'ball' ? 0.3 : 0.6).setCcdEnabled(true));
        const cd = teil.form === 'ball' ? R.ColliderDesc.ball(teil.r) : teil.form === 'zylinder' ? R.ColliderDesc.cylinder(teil.h / 2, teil.r) : R.ColliderDesc.cuboid(teil.w / 2, teil.h / 2, teil.d / 2);
        cd.setMass(k.masse || 0.5).setFriction(teil.form === 'ball' ? 0.9 : 0.6).setRestitution(teil.form === 'ball' ? 0.55 : 0.1);
        const col = world.createCollider(cd, body);
        teil.obj.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
        teil.obj.position.set(o.x, y, o.z);
        scene.add(teil.obj);
        const d = { id: `${o.typ}:${o.x}:${basisY + (o.y || 0)}:${o.z}`,      // gleich auf allen Geräten
          body, col, obj: teil.obj, typ: o.typ, k, prev: 0, ruhig: 0 };
        dyn.push(d);
        return d;
      }
      teil.obj.position.set(o.x, basisY + (o.y || 0), o.z);
      teil.obj.rotation.y = rot;
      // Aquarium & Co. (bewegt / durchsichtig) nicht zusammenkleben
      (anim.length && o.typ === 'aquarium' ? lose : ziel).add(teil.obj);
      const aq = o.typ === 'aquarium' ? { obj: teil.obj, x: o.x, y: basisY + (o.y || 0), z: o.z, rot, etage: etageNr, cols: [] } : null;
      if (aq) aquarien.push(aq);
      teil.obj.updateMatrixWorld(true);
      const q = new T.Quaternion().setFromEuler(new T.Euler(0, rot, 0));
      const meta = { typ: o.typ, name: k.name, kratzbar: k.kratzbar };
      if (!k.flach) for (const [cx, cy, cz, w, h, d] of teil.boxen) {
        tmp.set(cx, cy, cz).applyMatrix4(teil.obj.matrixWorld);
        const c = kollider(tmp.x, tmp.y, tmp.z, w, h, d, q, meta);
        if (aq) aq.cols.push(c);          // zum Umkippen abschaltbar
      }
      return teil;
  }

  return { block, kollider, treppe, satteldach, stelle, lose, anim, dyn, kratz, aquarien, naepfe };
}

// Unbewegliches mit gleichem Material zusammenkleben (weniger Arbeit für die Grafikkarte)
export function verkleben(gruppe) {
  gruppe.updateMatrixWorld(true);
  const proMat = new Map();
  const weg = [];
  gruppe.traverse(m => {
    if (!m.isMesh || Array.isArray(m.material) || m.material.transparent) return;
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    geo.applyMatrix4(m.matrixWorld);
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    geo.clearGroups();
    if (!proMat.has(m.material)) proMat.set(m.material, []);
    proMat.get(m.material).push(geo);
    weg.push(m);
  });
  for (const m of weg) { m.parent.remove(m); m.geometry.dispose(); }
  for (const [material, geos] of proMat) {
    const g = mergeGeometries(geos, false);
    if (!g) continue;
    const m = new T.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    gruppe.add(m);
  }
  // leere Untergruppen bleiben – stören nicht
}

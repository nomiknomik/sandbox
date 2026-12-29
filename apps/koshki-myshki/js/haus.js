// Строит дом из level/haus.json: полы, стены, окна, лестницы, мебель, улицу.
// Коробки, стенки, лестницы и мебель делает baukasten.js.
import * as THREE from '../vendor/three.js';
import { minus, wandTeile, verkleben, DECKE } from './baukasten.js';
import { mat, holzmat, faltenstoff } from './modelle.js';
import { belag, wandbelag } from './texturen.js';
import { meterUV } from './formen.js';
import { ZUHAUSE } from './landkarte.js';

const T = THREE;

export function baueHaus(haus, scene, bau) {
  const statisch = new T.Group();        // всё неподвижное – потом склеим для скорости
  const extra = bau.lose;                // прозрачное (стекло, вода) и анимированное
  scene.add(statisch);
  const lampen = [], fenster = [];
  const GLATT = { keller: ['naturstein', '#D8CDBD'], dg: ['dielen', '#F2DDBD'] };      // Wände ohne Tapete
  const [W, D] = haus.groesse;

  // Alles in Omas Haus kommt (wenn nichts anderes gesagt wird) in die Gruppe «statisch»
  const { kollider } = bau;
  const block = (x0, x1, y0, y1, z0, z1, m, { fest = true, ziel = statisch } = {}) => bau.block(x0, x1, y0, y1, z0, z1, m, { fest, ziel });

  const etagen = haus.etagen;
  const deckeMat = new T.MeshStandardMaterial({ color: '#F6F3EE', roughness: 0.95 });
  const rahmenMat = mat('#FBFAF6', { r: 0.5 });
  const glasMat = new T.MeshStandardMaterial({ color: '#cfeaff', transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false });

  // ---------- Полы (с дырками для лестниц и кошачьих лазов) ----------
  const bodenMats = {};
  etagen.forEach((e, i) => {
    const unten = etagen[i - 1];
    const loecher = [...(e.loecher || [])];
    if (unten) for (const t of unten.objekte.filter(o => o.typ === 'treppe'))
      loecher.push({ x0: Math.min(t.x0, t.x1), x1: Math.max(t.x0, t.x1), z0: Math.min(t.z0, t.z1), z1: Math.max(t.z0, t.z1) });
    for (const raum of e.raeume) {
      const bodenMat = bodenMats[raum.boden] || (bodenMats[raum.boden] = belag(raum.boden));
      let rects = [{ x0: raum.x0, x1: raum.x1, z0: raum.z0, z1: raum.z1 }];
      for (const l of loecher) rects = minus(rects, l);
      for (const r of rects) {
        // Bodenbelag oben, Decke (weiß) unten – UV so, dass das Muster überall gleich läuft
        const m = block(r.x0, r.x1, e.y - 0.02, e.y, r.z0, r.z1, bodenMat, { fest: false });
        if (m) {
          const uv = m.geometry.attributes.uv, f = (r.x1 - r.x0) / (raum.x1 - raum.x0), g = (r.z1 - r.z0) / (raum.z1 - raum.z0);
          const ox = (r.x0 - raum.x0) / (raum.x1 - raum.x0), oz = (r.z0 - raum.z0) / (raum.z1 - raum.z0);
          for (let k = 0; k < uv.count; k++) uv.setXY(k, ox + uv.getX(k) * f, 1 - (oz + (1 - uv.getY(k)) * g));
        }
        block(r.x0, r.x1, e.y - DECKE, e.y - 0.02, r.z0, r.z1, i === 0 ? mat('#8C877F') : deckeMat, { fest: false });
        kollider((r.x0 + r.x1) / 2, e.y - DECKE / 2, (r.z0 + r.z1) / 2, r.x1 - r.x0, DECKE, r.z1 - r.z0);
      }
    }
  });
  // Крыша-потолок над чердаком
  const top = etagen[etagen.length - 1], dachY = top.y + top.hoehe;
  const luke = haus.dachluke;   // Loch in der Decke der Geheimkammer → aufs Dach
  for (const r of luke ? minus([{ x0: 0, x1: W, z0: 0, z1: D }], luke) : [{ x0: 0, x1: W, z0: 0, z1: D }]) block(r.x0, r.x1, dachY - DECKE, dachY, r.z0, r.z1, deckeMat);

  // ---------- Стены ----------
  const aussenMat = belag('fassade', null, null, { color: '#F3DDB4' }), sockelMat = belag('naturstein');   // Fassade: heller Putz, unten Steinsockel
  const leisteMat = mat('#F7F2E6', { r: 0.4 });
  for (const e of etagen) {
    const tapete = e.id === 'eg' || e.id === 'og';
    const innen = tapete ? wandbelag('tapete_' + e.id) : belag(GLATT[e.id][0], null, null, { color: GLATT[e.id][1] });
    const wh = e.hoehe - DECKE;   // высота стены до потолка
    for (const w of e.waende) {
      const t = w.aussen ? 0.25 : 0.15, ext = w.aussen ? t / 2 : 0;   // Außenwände ragen an den Ecken etwas über
      const { langX, s0: s0g, quer, len, teile } = wandTeile(w.a, w.b, wh, w.oeffnungen, ext);
      // Außenseite: wo ist «draußen»?
      const aussenSeite = w.aussen ? (quer <= 0.01 ? -1 : 1) : 0;
      const stueck = (s0, s1, y0, y1, materialInnen = innen) => {
        // s entlang der Wand (0..len) → Weltkoordinaten
        const a = s0g + s0, b = s0g + s1;
        const q0 = quer - t / 2, q1 = quer + t / 2;
        const box = (qa, qb, m, fest) => {
          const me = langX ? block(a, b, e.y + y0, e.y + y1, qa, qb, m, { fest }) : block(qa, qb, e.y + y0, e.y + y1, a, b, m, { fest });
          if (me && m === innen && tapete) { const p = me.geometry.attributes.position, uv = me.geometry.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + p.getZ(i) + me.position.x + me.position.z, p.getY(i) + me.position.y - e.y); }
          return me;
        };
        // Fußleisten innen, Steinsockel außen
        if (y0 === 0 && y1 > 0.5) {
          const hoehe = tapete ? 0.11 : 0.07, lm = tapete ? leisteMat : holzmat('#8A6038');
          if (e.id !== 'keller') for (const s of [-1, 1]) if (s !== aussenSeite) { const q = s < 0 ? q0 - 0.016 : q1; const l = langX ? block(a, b, e.y, e.y + hoehe, q, q + 0.016, lm, { fest: false }) : block(q, q + 0.016, e.y, e.y + hoehe, a, b, lm, { fest: false }); if (l) l.castShadow = false; }
          if (aussenSeite && e.id === 'eg') { const q = aussenSeite < 0 ? q0 - 0.05 : q1; langX ? block(a - (s0 < 0 ? 0.05 : 0), b + (s1 > len ? 0.05 : 0), -0.05, 0.5, q, q + 0.05, sockelMat, { fest: false }) : block(q, q + 0.05, -0.05, 0.5, a, b, sockelMat, { fest: false }); }
        }
        if (aussenSeite) {
          const haut = 0.03;
          if (aussenSeite < 0) { box(q0, q0 + haut, aussenMat, false); box(q0 + haut, q1, materialInnen, false); }
          else { box(q1 - haut, q1, aussenMat, false); box(q0, q1 - haut, materialInnen, false); }
          langX ? kollider((a + b) / 2, e.y + (y0 + y1) / 2, quer, b - a, y1 - y0, t) : kollider(quer, e.y + (y0 + y1) / 2, (a + b) / 2, t, y1 - y0, b - a);
        } else box(q0, q1, materialInnen, true);
      };
      for (const teil of teile) {
        if (teil.oeffnung) oeffnungDeko(teil.oeffnung, e, langX, s0g, quer, t);
        else stueck(teil.s0, teil.s1, teil.y0, teil.y1);
      }
    }
  }

  // Рамы окон, стекло, двери
  function oeffnungDeko(o, e, langX, s0g, quer, t) {
    const a = s0g + o.s0, b = s0g + o.s1, y0 = e.y + o.unten, y1 = e.y + o.unten + o.hoehe;
    const r = 0.06;
    const box = (sa, sb, ya, yb, qa, qb, m, fest = false, ziel) => langX ? block(sa, sb, ya, yb, qa, qb, m, { fest, ziel }) : block(qa, qb, ya, yb, sa, sb, m, { fest, ziel });
    const q0 = quer - t / 2 - 0.02, q1 = quer + t / 2 + 0.02;
    if (o.typ === 'fenster') {
      box(a - r, a, y0, y1, q0, q1, rahmenMat); box(b, b + r, y0, y1, q0, q1, rahmenMat);
      box(a - r, b + r, y1, y1 + r, q0, q1, rahmenMat); box(a - r - 0.04, b + r + 0.04, y0 - 0.05, y0, q0 - 0.06, q1 + 0.06, rahmenMat, true);
      box((a + b) / 2 - 0.025, (a + b) / 2 + 0.025, y0, y1, quer - 0.03, quer + 0.03, rahmenMat);
      const g = box(a, b, y0, y1, quer - 0.005, quer + 0.005, glasMat, true, extra);
      if (g) g.castShadow = false;
      box(a, b, (y0 + y1) / 2 - 0.018, (y0 + y1) / 2 + 0.018, quer - 0.025, quer + 0.025, rahmenMat);
      const aussen = quer < 0.1 || quer > (langX ? D : W) - 0.1, nach = quer < 1 ? 1 : -1;
      if (aussen) fenster.push({ langX, a, b, y0, y1, quer: quer + nach * t / 2, boden: e.y });
      // Gardinen an den Seiten (im Erd- und Obergeschoss)
      if (aussen && (e.id === 'eg' || e.id === 'og') && !(e.id === 'eg' && langX && quer > 1 && a > 8 && a < 10)) {
        const m = mat(e.id === 'eg' ? '#D98A80' : '#8FB3CC', { t: 'stoff', r: 0.95, zwei: 1 }); m.side = T.DoubleSide;
        const H = o.hoehe + 0.42, q = quer + nach * (t / 2 + 0.07);
        for (const s of [-1, 1]) { const v = new T.Mesh(faltenstoff(0.3, H, 4, 0.02), m), p = s < 0 ? a + 0.02 : b - 0.02; v.position.set(langX ? p : q, y0 - 0.28, langX ? q : p); v.rotation.y = langX ? 0 : Math.PI / 2; v.castShadow = v.receiveShadow = true; statisch.add(v); }
        const st = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, b - a + 0.5, 10), mat('#C49A4A', { m: 0.8, r: 0.3 })); st.position.set(langX ? (a + b) / 2 : q, y1 + 0.13, langX ? q : (a + b) / 2); st.rotation.set(langX ? 0 : Math.PI / 2, 0, langX ? Math.PI / 2 : 0); statisch.add(st);
      }
    } else if (o.typ === 'tuer' || o.typ === 'haustuer') {
      box(a - r, a, y0, y1, q0, q1, rahmenMat); box(b, b + r, y0, y1, q0, q1, rahmenMat);
      box(a - r, b + r, y1, y1 + r, q0, q1, rahmenMat);
      if (o.typ === 'haustuer') {
        box(a, b, y0, y1, quer - 0.04, quer + 0.04, mat('#8B4A2B', { r: 0.6 }), true);
        const knauf = new T.Mesh(new T.SphereGeometry(0.04, 10, 8), mat('#D4AF37', { m: 0.8, r: 0.3 }));
        knauf.position.set(langX ? b - 0.12 : quer + 0.07, y0 + 1.0, langX ? quer + 0.07 : b - 0.12);
        statisch.add(knauf);
      }
    } else if (o.typ === 'klappe') {
      const orange = mat('#FF8C2B', { r: 0.5 });
      box(a - 0.04, a, y0, y1, q0, q1, orange); box(b, b + 0.04, y0, y1, q0, q1, orange);
      box(a - 0.04, b + 0.04, y1, y1 + 0.04, q0, q1, orange);
    }
  }

  // ---------- Möbel, Treppen und Lampen ----------
  etagen.forEach((e, i) => {
    for (const o of e.objekte) {
      if (o.typ === 'treppe') { bau.treppe(o, e.y, etagen[i + 1].y - e.y, statisch, { rund: true }); continue; }
      bau.stelle(o, e.y, i, statisch);
    }
    // Lampen
    for (const l of e.lampen || []) {
      const p = new T.PointLight('#FFD9A0', 6, 9, 1.6);
      p.position.set(l.x, e.y + l.y, l.z);
      scene.add(p); lampen.push(p);
      const birne = new T.Mesh(new T.SphereGeometry(0.06, 16, 12), mat('#FFF3D6', { e: 0xFFE2A8, ei: 4 }));
      birne.position.copy(p.position); extra.add(birne);
      // Lampenschirm aus Stoff, von innen beleuchtet
      const schirm = new T.Mesh(new T.LatheGeometry([[0.1, 0.17], [0.135, 0.13], [0.2, -0.02], [0.225, -0.1], [0.23, -0.115]].map(q => new T.Vector2(...q)), 40), mat('#F3D9A8', { r: 0.9, e: 0xFFB765, ei: 0.55, zwei: 1 })); schirm.material.side = T.DoubleSide;
      schirm.position.copy(p.position); extra.add(schirm);
      const kabel = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, e.hoehe - DECKE - l.y), mat('#222'));
      kabel.position.set(l.x, e.y + (l.y + e.hoehe - DECKE) / 2, l.z); extra.add(kabel);
    }
  });

  // ---------- Крыша (Garten, Straße & Co. baut draussen.js) ----------
  aussen(scene, statisch, W, D, dachY, block, kollider, luke);

  // ---------- Склеить неподвижное (меньше работы для видеокарты) ----------
  verkleben(statisch);

  // В какой комнате кошка?
  const DACH = { name: 'Auf dem Dach' };
  function raumAn(p) {
    if (p.y > dachY - 0.05 && p.x > -0.6 && p.x < W + 0.6 && p.z > -0.6 && p.z < D + 0.6) return { etage: DACH, raum: null };
    for (let i = etagen.length - 1; i >= 0; i--) {
      const e = etagen[i];
      if (p.y < e.y - 0.3) continue;
      for (const r of e.raeume) if (p.x >= r.x0 && p.x < r.x1 && p.z >= r.z0 && p.z < r.z1) return { etage: e, raum: r };
      return { etage: e, raum: null };
    }
    return { etage: etagen[0], raum: null };
  }
  // Eintrag für die Landkarte
  function ort(p) {
    const { etage, raum } = raumAn(p);
    return { name: raum ? `${etage.name} · ${raum.name}` : etage === DACH ? 'Auf dem Dach' : `${etage.name} · …`, raum, haus: { name: ZUHAUSE }, innen: p.x > 0 && p.x < W && p.z > 0 && p.z < D && p.y < dachY };
  }
  const bodenVon = id => etagen.find(e => e.id === id).y;
  const verstecke = (haus.verstecke || []).map(v => ({ ...v, y: bodenVon(v.etage) + (v.h || 0) }));
  const geheimgaenge = (haus.geheimgaenge || []).map(g => ({ ...g, y0: bodenVon(g.etage) + g.y0, y1: bodenVon(g.etage) + g.y1 }));
  return { ort, verstecke, geheimgaenge, fenster, raumAn, etagen, lampen, mitte: new T.Vector3(W / 2, 2, D / 2) };
}

function aussen(scene, statisch, W, D, dachY, block, kollider, luke) {
  // Satteldach – man kann darauf laufen (schräge Kollider)
  const dachMat = belag('dachziegel', null, null, { color: '#C4603F' });
  const hoch = 2.2, ueber = 0.5, dick = 0.15;
  const schraeg = Math.hypot(D / 2 + ueber, hoch), winkel = Math.atan2(hoch, D / 2 + ueber);
  const cos = Math.cos(winkel), sin = Math.sin(winkel);
  // Ein Stück Dachbrett: x0..x1, u0..u1 = Abstand vom First die Schräge runter
  function brett(s, x0, x1, u0, u1) {
    if (x1 - x0 < 0.01 || u1 - u0 < 0.01) return;
    const lz = (u0 + u1) / 2 - schraeg / 2;                 // Mitte im Brett
    const cy = dachY + hoch / 2 - lz * sin, cz = D / 2 + s * (D / 4 + ueber / 2 + lz * cos);
    const p = new T.Mesh(meterUV(new T.BoxGeometry(x1 - x0, dick, u1 - u0), 0, (x0 + x1) / 2, 0, s * (u0 + u1) / 2), dachMat);
    p.position.set((x0 + x1) / 2, cy, cz); p.rotation.x = s * winkel;
    p.castShadow = p.receiveShadow = true; statisch.add(p);
    p.updateMatrixWorld();
    kollider(p.position.x, cy, cz, x1 - x0, dick, u1 - u0, new T.Quaternion().setFromEuler(p.rotation));
  }
  const dachH = z => dachY + hoch * (D / 2 + ueber - Math.abs(z - D / 2)) / (D / 2 + ueber) + dick / 2 / cos;   // Höhe der Dachfläche
  for (const s of [-1, 1]) {
    if (s === 1 && luke) {          // Südseite mit Dachluke: um das Loch herum
      const u0 = (luke.z0 - D / 2) / cos, u1 = (luke.z1 - D / 2) / cos;
      brett(s, -ueber, luke.x0, 0, schraeg); brett(s, luke.x1, W + ueber, 0, schraeg);
      brett(s, luke.x0, luke.x1, 0, u0); brett(s, luke.x0, luke.x1, u1, schraeg);
    } else brett(s, -ueber, W + ueber, 0, schraeg);
  }
  const giebel = new T.Shape([new T.Vector2(-D / 2, 0), new T.Vector2(D / 2, 0), new T.Vector2(0, hoch)]);
  for (const x of [0, W]) {
    const m = new T.Mesh(meterUV(new T.ExtrudeGeometry(giebel, { depth: 0.25, bevelEnabled: false })), belag('fassade', null, null, { color: '#F3DDB4' }));
    m.rotation.y = Math.PI / 2; m.position.set(x - 0.125, dachY, D / 2);
    m.castShadow = m.receiveShadow = true; statisch.add(m);
  }
  if (!luke) return;
  // Lukenrahmen (Holz) – damit man nicht unters Dach kriecht. Deckel steht offen.
  const holz = holzmat('#8B5A36'), oben = dachH(luke.z0) + 0.04;
  block(luke.x0 - 0.06, luke.x1 + 0.06, dachY, oben, luke.z0 - 0.06, luke.z0, holz);
  block(luke.x0 - 0.06, luke.x1 + 0.06, dachY, dachH(luke.z1) + 0.04, luke.z1, luke.z1 + 0.06, holz);
  block(luke.x0 - 0.06, luke.x0, dachY, oben, luke.z0, luke.z1, holz);
  block(luke.x1, luke.x1 + 0.06, dachY, oben, luke.z0, luke.z1, holz);
  const deckel = new T.Mesh(new T.BoxGeometry(luke.x1 - luke.x0, 0.04, luke.z1 - luke.z0), holz);
  deckel.position.set((luke.x0 + luke.x1) / 2, oben + (luke.z1 - luke.z0) / 2 * 0.7, luke.z0 - 0.1); deckel.rotation.x = 1.2; statisch.add(deckel);

  // Schornstein + Katzen-Unterschlupf daneben (flaches Brett, kleines Dach, Kissen)
  const stein = belag('ziegel'), sx = 12.6, sz = 5.9;
  block(sx - 0.35, sx + 0.35, dachH(sz + 0.35) - 0.3, dachY + hoch + 1.0, sz - 0.35, sz + 0.35, stein);
  block(sx - 0.42, sx + 0.42, dachY + hoch + 1.0, dachY + hoch + 1.12, sz - 0.42, sz + 0.42, mat('#6E3529'));
  const by = dachY + hoch + 0.05;                                  // Boden der Hütte (knapp über dem First)
  const hx0 = 10.6, hx1 = 12.2, hz0 = 5.0, hz1 = 6.5;
  block(hx0, hx1, by - 0.08, by, hz0, hz1, holz);                   // Boden
  for (const [x, z] of [[hx0 + 0.05, hz1 - 0.05], [hx1 - 0.05, hz1 - 0.05]]) block(x - 0.04, x + 0.04, dachH(z) - 0.1, by - 0.08, z - 0.04, z + 0.04, holz, { fest: false });
  block(hx0, hx0 + 0.06, by, by + 0.7, hz0, hz1, holz);             // Rückwand (Westen)
  block(hx0, hx1, by, by + 0.7, hz0, hz0 + 0.06, holz);             // Nordwand
  block(hx0 - 0.1, hx1 + 0.1, by + 0.7, by + 0.76, hz0 - 0.1, hz1 + 0.15, mat('#2E7D5B', { r: 0.8 }));   // Dach (grün)
  block(hx0 + 0.15, hx1 - 0.2, by, by + 0.1, hz0 + 0.15, hz1 - 0.2, mat('#E8A0B8', { r: 1 }), { fest: false });   // Kissen
}

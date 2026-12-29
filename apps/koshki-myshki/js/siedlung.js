// Mehr Häuser! Die große Villa und die Häuser gegenüber – alles steht in level/siedlung.json.
// Jedes Haus: Etagen mit Räumen, Wänden (mit Türen, Fenstern, Katzenklappen), Treppen, Balkonen und Pools.
// Geheimräume haben "geheim": true – hinein kommt man nur durch eine Katzenklappe.
// Koordinaten in der Datei sind "lokal" (0,0 = Ecke des Hauses), hier wird x/z vom Haus dazugezählt.
import * as THREE from '../vendor/three.js';
import { mat } from './modelle.js';
import { belag } from './texturen.js';
import { wasserMat as machWasser, beckenMat } from './garten.js';
import { minus, wandTeile, verkleben, DECKE } from './baukasten.js';

const T = THREE;
const AUSSEN = 0.25, INNEN = 0.15;
const tief = o => JSON.parse(JSON.stringify(o));

// "kopie": ein Haus übernimmt die Etagen eines anderen (plus eigene Extra-Sachen)
function vorbereiten(sd) {
  return sd.haeuser.map(h => {
    if (!h.kopie) return h;
    const v = sd.haeuser.find(x => x.id === h.kopie);
    const etagen = tief(v.etagen);
    for (const e of etagen) e.objekte = [...(h.objekte_ersetzen?.[e.id] || e.objekte || []), ...(h.objekte_extra?.[e.id] || [])];
    return { ...tief(v), ...h, etagen };
  });
}

// Wo im Gras ein Loch sein muss (Keller, Gartenpools) – für draussen.js
export function bodenLoecher(sd) {
  const out = [];
  for (const h of vorbereiten(sd)) {
    const r = AUSSEN / 2;
    out.push({ x0: h.x - r, x1: h.x + h.w + r, z0: h.z - r, z1: h.z + h.d + r });
    for (const p of h.gartenpools || []) out.push({ x0: h.x + p.x0 - 0.2, x1: h.x + p.x1 + 0.2, z0: h.z + p.z0 - 0.2, z1: h.z + p.z1 + 0.2 });
  }
  return out;
}

export function baueSiedlung(sd, scene, bau, wasserListe) {
  const g = new T.Group(); scene.add(g);            // alles Feste – wird am Ende zusammengeklebt
  const lose = new T.Group(); scene.add(lose);      // Glas und Wasser (durchsichtig)
  const verstecke = [], gaenge = [], raeder = [], haeuser = vorbereiten(sd), balkone = [];
  const glasMat = new T.MeshStandardMaterial({ color: '#cfeaff', transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false });
  const wasserMat = machWasser();
  const deckeMat = mat('#F6F3EE', { r: 0.95 }), fliese = beckenMat(), randMat = mat('#E9E4DA', { r: 0.7 });
  const kiste = (x0, x1, y0, y1, z0, z1, m, fest = true) => bau.block(x0, x1, y0, y1, z0, z1, typeof m === 'string' ? mat(m) : m, { fest, ziel: g });
  const glas = (x0, x1, y0, y1, z0, z1) => { const m = bau.block(x0, x1, y0, y1, z0, z1, glasMat, { fest: true, ziel: lose }); if (m) m.castShadow = false; };
  const bodenMats = new Map();
  const bodenMat = name => {
    if (!bodenMats.has(name)) bodenMats.set(name, belag(name));
    return bodenMats.get(name);
  };

  // Ein Becken mit Wasser (Boden bei y0, Wasser bis flaeche)
  function becken(name, x0, x1, z0, z1, y0, oben, flaeche) {
    const w = 0.15;
    kiste(x0 - w, x1 + w, y0 - 0.2, y0, z0 - w, z1 + w, fliese);
    kiste(x0 - w, x0, y0, oben, z0 - w, z1 + w, fliese); kiste(x1, x1 + w, y0, oben, z0 - w, z1 + w, fliese);
    kiste(x0, x1, y0, oben, z0 - w, z0, fliese); kiste(x0, x1, y0, oben, z1, z1 + w, fliese);
    kiste(x0 - w - 0.1, x1 + w + 0.1, oben, oben + 0.05, z0 - w - 0.1, z0 - w, randMat);
    kiste(x0 - w - 0.1, x1 + w + 0.1, oben, oben + 0.05, z1 + w, z1 + w + 0.1, randMat);
    kiste(x0 - w - 0.1, x0 - w, oben, oben + 0.05, z0 - w, z1 + w, randMat);
    kiste(x1 + w, x1 + w + 0.1, oben, oben + 0.05, z0 - w, z1 + w, randMat);
    const wa = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), wasserMat);
    wa.rotation.x = -Math.PI / 2; wa.position.set((x0 + x1) / 2, flaeche, (z0 + z1) / 2); lose.add(wa);
    wasserListe.push({ name, x0, x1, z0, z1, y0, flaeche });
  }

  // Wand von a nach b (gerade entlang x oder z) mit Öffnungen
  function wand(ax, az, bx, bz, y, h, t, oeffnungen, innenMat, aussenMat, aussenSeite) {
    const { langX, s0: s0g, quer, teile } = wandTeile([ax, az], [bx, bz], h, oeffnungen, aussenMat ? t / 2 : 0);
    const stueck = (s0, s1, y0, y1) => {
      const a = s0g + s0, b = s0g + s1, q0 = quer - t / 2, q1 = quer + t / 2;
      const box = (qa, qb, m, fest) => langX ? kiste(a, b, y + y0, y + y1, qa, qb, m, fest) : kiste(qa, qb, y + y0, y + y1, a, b, m, fest);
      if (aussenMat) {
        const haut = 0.03;
        if (aussenSeite < 0) { box(q0, q0 + haut, aussenMat, false); box(q0 + haut, q1, innenMat, false); }
        else { box(q1 - haut, q1, aussenMat, false); box(q0, q1 - haut, innenMat, false); }
        langX ? bau.kollider((a + b) / 2, y + (y0 + y1) / 2, quer, b - a, y1 - y0, t) : bau.kollider(quer, y + (y0 + y1) / 2, (a + b) / 2, t, y1 - y0, b - a);
      } else box(q0, q1, innenMat, true);
    };
    for (const teil of teile) {
      const o = teil.oeffnung;
      if (!o) { stueck(teil.s0, teil.s1, teil.y0, teil.y1); continue; }
      if (o.typ === 'fenster') {            // Glasscheibe: man sieht raus, fällt aber nicht runter
        const a = s0g + o.s0, b = s0g + o.s1;
        langX ? glas(a, b, y + o.unten, y + o.unten + o.hoehe, quer - 0.02, quer + 0.02) : glas(quer - 0.02, quer + 0.02, y + o.unten, y + o.unten + o.hoehe, a, b);
        const r = mat('#FBFAF6', { r: 0.5 });
        langX ? kiste(a - 0.05, b + 0.05, y + o.unten - 0.05, y + o.unten, quer - t / 2 - 0.04, quer + t / 2 + 0.04, r, false)
              : kiste(quer - t / 2 - 0.04, quer + t / 2 + 0.04, y + o.unten - 0.05, y + o.unten, a - 0.05, b + 0.05, r, false);
      }
      if (o.typ === 'klappe') {   // kleiner Rahmen um die Katzenklappe
        const a = s0g + o.s0, b = s0g + o.s1, r = mat('#E8A85C');
        langX ? kiste(a - 0.03, b + 0.03, y + o.hoehe, y + o.hoehe + 0.04, quer - t / 2 - 0.01, quer + t / 2 + 0.01, r, false)
              : kiste(quer - t / 2 - 0.01, quer + t / 2 + 0.01, y + o.hoehe, y + o.hoehe + 0.04, a - 0.03, b + 0.03, r, false);
      }
    }
  }

  // Fenster automatisch verteilen (nicht auf Türen und nicht dort, wo innen eine Wand anstößt)
  function autoFenster(laenge, belegt, klein) {
    const out = [];
    for (let p = 1.6; p < laenge - 1.2; p += 3.0) {
      if (belegt.some(b => Math.abs(b - p) < 1.3)) continue;
      out.push(klein ? { typ: 'fenster', pos: p, breite: 0.8, hoehe: 0.8, unten: 0.9 } : { typ: 'fenster', pos: p });
    }
    return out;
  }

  for (const h of haeuser) {
    const X = h.x, Z = h.z, W = h.w, D = h.d;
    const fassade = belag('fassade', null, null, { color: h.farbe || '#EAD9BC' });
    const L = (x, z) => [X + x, Z + z];
    const etagenOut = [];
    h.etagen.forEach((e, i) => {
      const y = e.y, hoch = e.h || 2.8, wh = hoch - DECKE, unten = h.etagen[i - 1];
      const innen = mat(e.wand || '#F3E6CF', { r: 0.92, t: 'putz' });
      // --- Boden (mit Löchern für Treppen und Pools) ---
      const loecher = [...(e.loecher || [])];
      if (unten?.treppe) loecher.push(unten.treppe);
      for (const p of e.pools || []) if (!p.erhoeht) loecher.push(p);
      for (const r of e.raeume) {
        let rects = [{ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1 }];
        for (const l of loecher) rects = minus(rects, l);
        const bm = bodenMat(r.boden || e.boden || 'holz');
        for (const q of rects) {
          kiste(X + q.x0, X + q.x1, y - 0.02, y, Z + q.z0, Z + q.z1, bm, false);
          kiste(X + q.x0, X + q.x1, y - DECKE, y - 0.02, Z + q.z0, Z + q.z1, deckeMat, false);
          bau.kollider(X + (q.x0 + q.x1) / 2, y - DECKE / 2, Z + (q.z0 + q.z1) / 2, q.x1 - q.x0, DECKE, q.z1 - q.z0);
        }
      }
      // --- Außenwände (oder Geländer auf der Dachterrasse) ---
      if (e.offen) {
        const gl = 1.0, r = mat('#FBFAF6', { r: 0.5 });
        for (const [x0, x1, z0, z1] of [[0, W, -0.08, 0.08], [0, W, D - 0.08, D + 0.08], [-0.08, 0.08, 0, D], [W - 0.08, W + 0.08, 0, D]]) {
          kiste(X + x0, X + x1, y, y + 0.15, Z + z0, Z + z1, r);
          glas(X + x0, X + x1, y + 0.15, y + gl, Z + z0, Z + z1);
          kiste(X + x0, X + x1, y + gl, y + gl + 0.05, Z + z0, Z + z1, r, false);
        }
      } else {
        const a = e.aussen || {}, innenW = (e.waende || []);
        // wo innen Wände an die Außenwand stoßen (dort kein Fenster)
        const stoss = seite => innenW.flatMap(w => [w.a, w.b]).filter(([x, z]) => seite === 'n' ? z === 0 : seite === 's' ? z === D : seite === 'w' ? x === 0 : x === W).map(([x, z]) => (seite === 'n' || seite === 's') ? x : z);
        const seiten = { n: [0, 0, W, 0, -1], s: [0, D, W, D, 1], w: [0, 0, 0, D, -1], o: [W, 0, W, D, 1] };
        for (const [k, [ax, az, bx, bz, aus]] of Object.entries(seiten)) {
          const oe = a[k] || [], len = k === 'n' || k === 's' ? W : D;
          const fe = e.fenster === false ? [] : autoFenster(len, [...oe.map(o => o.pos), ...stoss(k)], e.kleineFenster);
          wand(X + ax, Z + az, X + bx, Z + bz, y, wh, AUSSEN, [...oe, ...fe], innen, fassade, aus);
        }
      }
      // --- Innenwände ---
      for (const w of e.waende || []) {
        const [ax, az] = L(...w.a), [bx, bz] = L(...w.b);
        wand(ax, az, bx, bz, y, wh, INNEN, w.o, innen, null, 0);
      }
      // --- Treppe nach oben ---
      if (e.treppe && h.etagen[i + 1]) { const t = e.treppe; bau.treppe({ x0: X + t.x0, x1: X + t.x1, z0: Z + t.z0, z1: Z + t.z1 }, y, h.etagen[i + 1].y - y, g); }
      // --- Pools ---
      for (const p of e.pools || []) {
        if (p.erhoeht) becken(p.name, X + p.x0, X + p.x1, Z + p.z0, Z + p.z1, y, y + 0.6, y + 0.5);
        else becken(p.name, X + p.x0, X + p.x1, Z + p.z0, Z + p.z1, y - p.tiefe, y, y - 0.15);
      }
      // --- Balkone ---
      for (const b of e.balkone || []) {
        const n = b.seite === 'n', t = b.tiefe || 1.6, r = mat('#FBFAF6', { r: 0.5 });
        const z0 = n ? -AUSSEN / 2 - t : D + AUSSEN / 2, z1 = n ? -AUSSEN / 2 : D + AUSSEN / 2 + t;
        kiste(X + b.von, X + b.bis, y - 0.2, y, Z + z0, Z + z1, mat('#D9C7A8', { r: 0.8 }));
        const zr = n ? z0 : z1 - 0.08;
        for (const [x0, x1, zz0, zz1] of [[b.von, b.bis, zr, zr + 0.08], [b.von, b.von + 0.08, z0, z1], [b.bis - 0.08, b.bis, z0, z1]]) {
          glas(X + x0, X + x1, y, y + 1.0, Z + zz0, Z + zz1);
          kiste(X + x0, X + x1, y + 1.0, y + 1.05, Z + zz0, Z + zz1, r, false);
        }
        balkone.push({ haus: h, x0: X + b.von, x1: X + b.bis, z0: Z + z0, z1: Z + z1, y });
      }
      // --- Möbel und Sachen ---
      for (const o of e.objekte || []) {
        if (o.typ === 'gluecksrad') { raeder.push({ x: X + o.x, y, z: Z + o.z, rot: o.rot || 0 }); continue; }
        bau.stelle({ ...o, x: X + o.x, z: Z + o.z }, y, -1, g);
      }
      etagenOut.push({ e, y, top: i === h.etagen.length - 1 });
    });
    // Gartenpools (im Boden)
    for (const p of h.gartenpools || []) becken(p.name, X + p.x0, X + p.x1, Z + p.z0, Z + p.z1, -p.tiefe, 0, -0.15);
    // Dach
    const oben = h.etagen[h.etagen.length - 1], dachY = oben.y + (oben.h || 2.8);
    if (!oben.offen) {
      kiste(X - AUSSEN / 2, X + W + AUSSEN / 2, dachY - DECKE, dachY, Z - AUSSEN / 2, Z + D + AUSSEN / 2, deckeMat);
      if (h.dach === 'sattel') bau.satteldach({ x0: X, x1: X + W, z0: Z, z1: Z + D }, dachY, 2.0, h.dachfarbe || '#B5523B', fassade, g);
    }
    h._etagen = etagenOut;
    for (const v of h.verstecke || []) verstecke.push({ ...v, x0: X + v.x0, x1: X + v.x1, z0: Z + v.z0, z1: Z + v.z1, y: h.etagen.find(e => e.id === v.etage).y });
  }

  // ---------- Maulwurfgang: unterirdischer Tunnel von unserem Keller zur Villa ----------
  const MG = sd.maulwurfgang;
  if (MG) {
    const erde = mat('#6B4A2E', { r: 1 }), erdeHell = mat('#8A6440', { r: 1 }), y = MG.y, b = MG.breite / 2, hoch = 0.65;
    const z0 = MG.z - b, z1 = MG.z + b;
    kiste(MG.x0, MG.x1, y - 0.2, y, z0 - 0.2, z1 + 0.2, erdeHell);
    kiste(MG.x0, MG.x1, y + hoch, y + hoch + 0.2, z0 - 0.2, z1 + 0.2, erde);
    kiste(MG.x0, MG.x1, y, y + hoch, z0 - 0.2, z0, erde); kiste(MG.x0, MG.x1, y, y + hoch, z1, z1 + 0.2, erde);
    // Wurzeln, Steine und leuchtende Pilze (damit man etwas sieht)
    const pilzMat = mat('#B8F5A0', { e: 0x8CFF6A, ei: 1.2 }), stein = mat('#9A948A');
    for (let x = MG.x0 + 1; x < MG.x1 - 0.5; x += 1.3) {
      const s = (x * 7.3) % 1 > 0.5 ? 1 : -1;
      const p = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), pilzMat); p.scale.y = 0.6; p.position.set(x, y + 0.03, MG.z + s * (b - 0.06)); lose.add(p);
      const w = new T.Mesh(new T.CylinderGeometry(0.012, 0.02, 0.35, 5), erdeHell); w.position.set(x + 0.5, y + hoch - 0.15, MG.z - s * 0.15); w.rotation.z = 0.4; g.add(w);
      if ((x * 3.1) % 1 > 0.6) { const st = new T.Mesh(new T.DodecahedronGeometry(0.06), stein); st.position.set(x + 0.3, y + 0.04, MG.z + s * 0.2); g.add(st); }
    }
    for (const x of [MG.x0 + (MG.x1 - MG.x0) / 3, MG.x0 + 2 * (MG.x1 - MG.x0) / 3]) {
      const l = new T.PointLight('#C8FFB0', 1.6, 6, 1.6); l.position.set(x, y + 0.5, MG.z); scene.add(l);
    }
    // Ein freundlicher Maulwurf mit Sonnenbrille, ungefähr in der Mitte (nur zum Anschauen, in einer Nische)
    const mw = new T.Group(), fell = mat('#3B3330', { r: 1 }), rosa = mat('#F5A7B8');
    const k = new T.Mesh(new T.SphereGeometry(0.12, 12, 10), fell); k.scale.set(1, 0.85, 1.2); mw.add(k);
    const nase = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), rosa); nase.position.set(0, 0.01, 0.15); mw.add(nase);
    for (const s of [-1, 1]) {
      const br = new T.Mesh(new T.BoxGeometry(0.06, 0.03, 0.01), mat('#111')); br.position.set(s * 0.04, 0.05, 0.12); mw.add(br);
      const pf = new T.Mesh(new T.SphereGeometry(0.04, 8, 6), rosa); pf.scale.set(1.3, 0.4, 1); pf.position.set(s * 0.1, -0.07, 0.09); mw.add(pf);
    }
    const mx = (MG.x0 + MG.x1) / 2;
    kiste(mx - 0.3, mx + 0.3, y, y + hoch, z1, z1 + 0.5, erde, false);       // Nische (Erdwand dahinter)
    mw.position.set(mx, y + 0.11, z1 + 0.15); mw.rotation.y = Math.PI; g.add(mw);
    gaenge.push({ name: 'Maulwurfgang zur Villa', x0: mx - 1, x1: mx + 1, z0, z1, y0: y - 0.1, y1: y + 0.5 });
  }

  verkleben(g);

  // Wo ist die Katze?  → { name, raum, haus }  oder null
  function ort(p) {
    if (MG && p.x > MG.x0 && p.x < MG.x1 && Math.abs(p.z - MG.z) < MG.breite && p.y < MG.y + 1) return { name: 'Maulwurfgang' };
    for (const b of balkone) if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y > b.y - 0.5) return { name: `${b.haus.name} · Balkon` };
    for (const h of haeuser) {
      const lx = p.x - h.x, lz = p.z - h.z;
      if (lx < 0 || lz < 0 || lx > h.w || lz > h.d) {
        for (const q of h.gartenpools || []) if (lx > q.x0 - 1 && lx < q.x1 + 1 && lz > q.z0 - 1 && lz < q.z1 + 1) return { name: `${h.name} · ${q.name}` };
        continue;
      }
      let et = h._etagen[0];
      for (const e of h._etagen) if (p.y >= e.y - 0.4) et = e;
      const raum = et.e.raeume.find(r => lx >= r.x0 && lx < r.x1 && lz >= r.z0 && lz < r.z1);
      return { name: `${h.name} · ${et.e.name}${raum ? ' · ' + raum.name : ''}`, raum, haus: h };
    }
    return null;
  }
  return { ort, verstecke, geheimgaenge: gaenge, raeder };
}

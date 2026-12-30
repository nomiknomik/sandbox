// Goldschmuck vom Goldplaneten und die Tasche dafür: Tragetasche oder Rucksack (Auswahl oben links 🎒).
// Was in der Tasche und in der Schatzecke ist, merkt sich das Gerät (localStorage).
import * as THREE from '../vendor/three.js';
import { mat } from './modelle.js';
const T = THREE, SPEICHER = 'km-tasche';
export const PLATZ_IN_TASCHE = 10;

export const SCHMUCK = [
  { id: 'ring', name: 'Goldring mit Rubin', emoji: '💍', punkte: 10 }, { id: 'krone', name: 'Goldene Krone', emoji: '👑', punkte: 25 },
  { id: 'kette', name: 'Goldkette', emoji: '📿', punkte: 15 }, { id: 'muenze', name: 'Riesige Goldmünze', emoji: '🪙', punkte: 5 },
  { id: 'pokal', name: 'Goldpokal', emoji: '🏆', punkte: 15 }, { id: 'reif', name: 'Armreif mit Smaragden', emoji: '⭕', punkte: 10 },
  { id: 'stern', name: 'Goldstern', emoji: '⭐', punkte: 15 }, { id: 'maus', name: 'Goldene Maus', emoji: '🐭', punkte: 20 },
];
const gold = () => mat('#FFC53A', { r: 0.2, m: 0.92, e: 0x6B3E00, ei: 0.5 }), stein = f => mat(f, { r: 0.08, m: 0.1, e: f, ei: 0.35 });
// Jedes Stück ist ungefähr 20 cm groß, Mitte bei 0,0,0
export function baueSchmuck(id) {
  const g = new T.Group(), a = (geo, m, x = 0, y = 0, z = 0) => { const k = new T.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = true; g.add(k); return k; };
  const dreh = (p, m) => a(new T.LatheGeometry(p.map(q => new T.Vector2(...q)), 28), m);
  if (id === 'ring') { a(new T.TorusGeometry(0.065, 0.014, 12, 36), gold()); a(new T.OctahedronGeometry(0.034, 0), stein('#E0203A'), 0, 0.093, 0); a(new T.CylinderGeometry(0.03, 0.016, 0.022, 10), gold(), 0, 0.072, 0); }
  else if (id === 'krone') { const r = a(new T.CylinderGeometry(0.09, 0.078, 0.06, 28, 1, true), gold(), 0, -0.03, 0); r.material.side = T.DoubleSide; for (let i = 0; i < 7; i++) { const w = i / 7 * 6.283, x = Math.cos(w), z = Math.sin(w); a(new T.ConeGeometry(0.022, 0.075, 4), gold(), x * 0.09, 0.035, z * 0.09); a(new T.SphereGeometry(0.0125, 10, 8), gold(), x * 0.09, 0.078, z * 0.09); a(new T.SphereGeometry(0.012, 10, 8), stein(i % 2 ? '#2E7BE8' : '#E0203A'), x * 0.088, -0.03, z * 0.088); } }
  else if (id === 'kette') { for (let i = 0; i < 18; i++) { const w = i / 18 * 6.283 - 1.57; a(new T.SphereGeometry(i ? 0.0145 : 0.02, 12, 10), gold(), Math.cos(w) * 0.085, Math.sin(w) * 0.1, 0); } a(new T.OctahedronGeometry(0.034), stein('#2FBF71'), 0, -0.145, 0); }
  else if (id === 'muenze') { a(new T.CylinderGeometry(0.09, 0.09, 0.016, 36), gold()).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { a(new T.TorusGeometry(0.08, 0.007, 8, 36), gold(), 0, 0, s * 0.008); a(new T.SphereGeometry(0.026, 14, 10), gold(), 0, -0.012, s * 0.006).scale.z = 0.35; for (const [x, y] of [[-0.034, 0.014], [-0.012, 0.03], [0.012, 0.03], [0.034, 0.014]]) a(new T.SphereGeometry(0.011, 10, 8), gold(), x, y, s * 0.006).scale.z = 0.4; } }
  else if (id === 'pokal') { dreh([[0, -0.1], [0.05, -0.1], [0.05, -0.085], [0.014, -0.065], [0.014, -0.02], [0.055, 0.01], [0.07, 0.09], [0.063, 0.09], [0.045, 0.02], [0, 0.0]], gold()).material.side = T.DoubleSide; for (const s of [-1, 1]) a(new T.TorusGeometry(0.03, 0.007, 8, 18), gold(), s * 0.08, 0.045, 0); a(new T.SphereGeometry(0.014, 10, 8), stein('#E0203A'), 0, 0.05, 0.062); }
  else if (id === 'reif') { a(new T.TorusGeometry(0.08, 0.018, 12, 40), gold()); for (let i = 0; i < 8; i++) { const w = i / 8 * 6.283; a(new T.OctahedronGeometry(0.014), stein('#2FBF71'), Math.cos(w) * 0.098, Math.sin(w) * 0.098, 0); } }
  else if (id === 'stern') { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const w = i / 10 * 6.283 + 1.571, r = i % 2 ? 0.045 : 0.105; s[i ? 'lineTo' : 'moveTo'](Math.cos(w) * r, Math.sin(w) * r); } a(new T.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.012, bevelSegments: 3 }).translate(0, 0, -0.01), gold()); }
  else { a(new T.SphereGeometry(0.055, 18, 14), gold(), 0, -0.04, 0).scale.set(0.95, 0.9, 1.35); a(new T.SphereGeometry(0.038, 16, 12), gold(), 0, 0.0, 0.07); for (const s of [-1, 1]) { a(new T.SphereGeometry(0.027, 14, 10), gold(), s * 0.032, 0.036, 0.062).scale.z = 0.4; a(new T.SphereGeometry(0.008, 8, 6), stein('#E0203A'), s * 0.018, 0.01, 0.1); } a(new T.TorusGeometry(0.045, 0.006, 8, 20, 3.4), gold(), 0.03, -0.05, -0.085).rotation.x = Math.PI / 2; }
  return g;
}

function bauTasche(art) {
  const g = new T.Group(), a = (geo, m, x, y, z) => { const k = new T.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; g.add(k); return k; };
  const stoff = mat(art === 'rucksack' ? '#2F6FD0' : '#C0392B', { r: 0.95, t: 'stoff' }), leder = mat('#7A4A24', { r: 0.6 }), messing = mat('#E3B54A', { r: 0.3, m: 0.8 });
  // Riemen rund um den Bauch: so eng wie das Fell, sonst hängt er in der Luft (z: vorne/hinten am Körper)
  const gurt = z => { const r = a(new T.TorusGeometry(0.077, 0.0065, 8, 40), leder, 0, 0.208, z); r.scale.set(1, 1, 1.7); };
  if (art === 'rucksack') {                                       // flach auf dem Rücken, etwas ins Fell gedrückt
    a(new T.RoundedBoxGeometry(0.118, 0.06, 0.15, 4, 0.028), stoff, 0, 0.298, -0.055); a(new T.RoundedBoxGeometry(0.124, 0.024, 0.155, 4, 0.011), leder, 0, 0.324, -0.055);
    a(new T.RoundedBoxGeometry(0.08, 0.036, 0.028, 3, 0.011), stoff, 0, 0.296, -0.138); a(new T.SphereGeometry(0.008, 10, 8), messing, 0, 0.304, -0.153);
    a(new T.TorusGeometry(0.02, 0.0045, 8, 18, Math.PI), leder, 0, 0.335, -0.055).rotation.y = Math.PI / 2;
    gurt(-0.01); gurt(-0.09);
  } else {                                                       // Tragetasche liegt links an der Seite an
    a(new T.RoundedBoxGeometry(0.042, 0.1, 0.14, 4, 0.019), stoff, 0.092, 0.215, -0.045); a(new T.RoundedBoxGeometry(0.048, 0.048, 0.144, 4, 0.015), leder, 0.093, 0.25, -0.045); a(new T.SphereGeometry(0.008, 10, 8), messing, 0.119, 0.23, -0.045);
    gurt(-0.045);
  }
  g.name = 'tasche:' + art;
  return g;
}

// Einer Katze (der eigenen oder einer fremden) die Tasche umschnallen; «alt» wird vorher abgenommen.
// Sie hängt am Körper und macht so jede Bewegung mit. Gibt die neue Tasche zurück (oder null).
export function schnalleUm(modell, art, alt) {
  alt?.removeFromParent();
  if (art !== 'rucksack' && art !== 'tragetasche') return null;
  const g = bauTasche(art); modell.koerper.add(g); return g;
}

export class Tasche {
  // ecke = { x, y, z } in der Geheimkammer: dort liegt der gesammelte Schmuck
  constructor(scene, katze, ecke, meldung) {
    this.katze = katze; this.meldung = meldung; this.d = { art: null, inhalt: [], schatz: [] };
    try { Object.assign(this.d, JSON.parse(localStorage.getItem(SPEICHER)) || {}); } catch {}
    const ok = l => (Array.isArray(l) ? l : []).filter(id => SCHMUCK.some(s => s.id === id)); this.d.inhalt = ok(this.d.inhalt); this.d.schatz = ok(this.d.schatz);
    this.ecke = ecke; this.haufen = new T.Group(); scene.add(this.haufen);
    const k = this.knopf = document.createElement('button'); k.id = 'bTasche'; k.style.display = 'none'; document.body.append(k);
    const l = this.liste = document.createElement('div'); l.id = 'tasche'; document.body.append(l);
    k.onclick = e => { e.stopPropagation(); this.zeig(!l.classList.contains('zeig')); };
    l.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (b) { this.d.art = b.dataset.art; this.speichern(); this.umhaengen(); this.malen(); } else this.zeig(false); };
    for (const ev of ['pointerdown', 'touchstart']) { k.addEventListener(ev, e => e.stopPropagation()); l.addEventListener(ev, e => e.stopPropagation()); }
    this.umhaengen(); this.malen(); this.haufenBauen();
  }
  speichern() { try { localStorage.setItem(SPEICHER, JSON.stringify(this.d)); } catch {} }
  zeig(an) { this.malen(); if (an) document.exitPointerLock?.(); this.liste.classList.toggle('zeig', an); }
  umhaengen() { this.modell = schnalleUm(this.katze.modell, this.d.art, this.modell); }
  malen() {
    const n = this.d.inhalt.length, wahl = [['tragetasche', '👜', 'Tragetasche'], ['rucksack', '🎒', 'Rucksack']];
    this.knopf.textContent = `${this.d.art === 'tragetasche' ? '👜' : '🎒'} ${n}/${PLATZ_IN_TASCHE}`;
    const emo = l => l.map(id => SCHMUCK.find(s => s.id === id).emoji).join(' ');
    this.liste.innerHTML = `<h3>🎒 Tasche</h3><p>Was möchte die Katze tragen?</p><div class="reihe">${wahl.map(([id, e, t]) => `<button data-art="${id}" class="sache ${this.d.art === id ? 'an' : ''}">${e}<small>${t}</small></button>`).join('')}</div>
      <p>Drin (${n} von ${PLATZ_IN_TASCHE}): ${n ? emo(this.d.inhalt) : 'noch nichts'}</p><p>In der Schatzecke zu Hause: ${this.d.schatz.length ? emo(this.d.schatz) : 'noch nichts'}</p>
      <p class="klein">Goldschmuck gibt es auf dem Goldplaneten Aurelia. Zu Hause in der Geheimkammer packt die Katze alles aus.</p>`;
  }
  // Gibt 'ok', 'voll' oder 'keine' zurück
  einpacken(id) {
    if (!this.d.art) return 'keine'; if (this.d.inhalt.length >= PLATZ_IN_TASCHE) return 'voll';
    this.d.inhalt.push(id); this.speichern(); this.malen(); return 'ok';
  }
  auspacken() {
    const l = this.d.inhalt; if (!l.length) return null;
    this.d.schatz.push(...l); this.d.inhalt = []; this.speichern(); this.malen(); this.haufenBauen();
    return { n: l.length, punkte: l.reduce((s, id) => s + SCHMUCK.find(q => q.id === id).punkte, 0) };
  }
  haufenBauen() {
    this.haufen.clear(); const { x, y, z } = this.ecke, l = this.d.schatz.slice(-30); if (!l.length) return;
    const tuch = new T.Mesh(new T.CylinderGeometry(0.62, 0.62, 0.02, 36), mat('#7B2D8E', { r: 0.95, t: 'stoff' })); tuch.position.set(x, y + 0.012, z); tuch.receiveShadow = true; this.haufen.add(tuch);
    l.forEach((id, i) => { const s = baueSchmuck(id), w = i * 2.4, r = 0.1 + 0.45 * Math.sqrt((i % 15) / 15); s.position.set(x + Math.cos(w) * r, y + 0.12 + (i >= 15 ? 0.14 : 0), z + Math.sin(w) * r); s.rotation.y = w; this.haufen.add(s); });
  }
}

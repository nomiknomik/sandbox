// Главный файл: включает 3D, физику, кошку и запускает игровой цикл.
import * as THREE from '../vendor/three.js';
import * as RAPIER from '../vendor/rapier.js';
import { neuerBaukasten } from './baukasten.js';
import { baueHaus } from './haus.js';
import { setzeMoebel } from './modelle.js';
import { Katze } from './katze.js';
import { VOLL } from './gesundheit.js';
import { Babulya } from './bewohner.js';
import { baueWegnetz } from './wege.js';
import { Steuerung } from './steuerung.js';
import { Maus, Tropfen, echteFische } from './tiere.js';
import { Hund } from './hund.js';
import { Sauger } from './sauger.js';
import { Kind } from './kind.js';
import { Fortschritt } from './fortschritt.js';
import { Aufgabenliste, krone } from './aufgaben.js';
import { Landkarte } from './landkarte.js';
import { Aquarium } from './aquarium.js';
import { Maul } from './tragen.js';
import { Huckepack } from './huckepack.js';
import { Sachen } from './sachen.js';
import { Strasse } from './strasse.js';
import { Schwimmen } from './schwimmen.js';
import { Scherben } from './scherben.js';
import * as ton from './ton.js';
import { baueDraussen } from './draussen.js';
import { PLAN } from './plan.js';
import { Verkehr } from './verkehr.js';
import { Mensch, Kellner } from './leute.js';
import { Kloetzchen } from './kloetzchen.js';
import { baueSiedlung, bodenLoecher } from './siedlung.js';
import { Gluecksrad } from './gluecksrad.js';
import { Garderobe } from './garderobe.js';
import { Unfall } from './unfall.js';
import { baueHimmel, baueUmgebung, baueStrahlen, Nachbild } from './bild.js';
import { Gras, gartenZeit } from './garten.js';
import { setzeSchichten } from './fell.js';
import { Raumfahrt } from './raumfahrt.js';
import { landeLoch } from './rakete.js';
import { Tasche } from './schmuck.js';
import { Zusammen } from './zusammen.js';
import { wischschutz } from './wischen.js';
import { Welt, NIEMAND } from './welt.js';
import { folgeBlick, FesteRichtung } from './steuerregeln.js';
import { einstellungen, knopf as einstellKnopf, zeigen as einstellZeigen } from './einstellungen.js';

const T = THREE, R = RAPIER;
const $ = id => document.getElementById(id);
const status = t => { $('laden').textContent = t; };

// ---------- Качество графики ----------
const QUALI = {
  schoen:  { name: 'Schön',   pixel: 2,   schatten: 2048, proben: 4, ecken: true,  fell: 14, gras: 18000 },
  mittel:  { name: 'Mittel',  pixel: 1.5, schatten: 2048, proben: 4, ecken: true,  fell: 10, gras: 9000 },
  schnell: { name: 'Schnell', pixel: 1,   schatten: 1024, proben: 0, ecken: false, fell: 7,  gras: 3500 },
};
let qName = null;
try { qName = localStorage.getItem('km-qualitaet'); } catch {}
if (!QUALI[qName]) qName = 'schoen';                      // wird es ruckelig, schaltet das Spiel selbst herunter (siehe fps)
const Q = QUALI[qName];
for (const b of document.querySelectorAll('[data-q]')) {
  b.classList.toggle('an', b.dataset.q === qName);
  b.onclick = () => { try { localStorage.setItem('km-qualitaet', b.dataset.q); } catch {} location.reload(); };
}

status('Lade Physik …');
await R.init();
status('Baue das Haus …');

const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pixel));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = T.SRGBColorSpace;
if (Q.schatten) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; }
$('spiel').prepend(renderer.domElement);

const scene = new T.Scene();
const himmel = baueHimmel(scene), umgebung = baueUmgebung(renderer);
scene.environment = umgebung.drinnen;
scene.fog = new T.Fog('#C9E2F2', 22, 95);
const nachbild = new Nachbild(renderer, { proben: Q.proben, ecken: Q.ecken });
setzeSchichten(Q.fell);
const kamera = new T.PerspectiveCamera(62, innerWidth / innerHeight, 0.03, 150);

// Свет: небо + солнце (тени через окна!)
const himmelLicht = new T.HemisphereLight('#E8F0FF', '#D9B98C', 0.5);
scene.add(himmelLicht);
const sonne = new T.DirectionalLight('#FFE6BC', 5.2);
scene.add(sonne, sonne.target);

const world = new R.World({ x: 0, y: -9.81, z: 0 });
world.timestep = 1 / 60;
const haus = await (await fetch('level/haus.json')).json();
try { setzeMoebel(await (await fetch('modelle/moebel.json')).json()); } catch {}   // echte 3D-Möbel (sonst die einfachen)
const bau = neuerBaukasten(scene, world, R);          // damit werden alle Häuser gebaut
const omasHaus = baueHaus(haus, scene, bau);
status('Baue die Straße …');
const siedlungDaten = await (await fetch('level/siedlung.json')).json();
const drauss = baueDraussen(scene, world, R, bau, { loecher: [...bodenLoecher(siedlungDaten), landeLoch] });
bau.anim.push(...drauss.anim);
status('Baue die Villa …');
const sied = baueSiedlung(siedlungDaten, scene, bau, drauss.wasser);
// Landkarte: wer zuerst eingetragen ist, wird zuerst gefragt
const landkarte = new Landkarte(bau.naepfe);
landkarte.trageEin(sied, drauss, omasHaus);
const raeder = sied.raeder.map(p => new Gluecksrad(scene, bau, p));
sonne.position.copy(omasHaus.mitte).add(new T.Vector3(-11, 13, 15));
sonne.target.position.copy(omasHaus.mitte);
if (Q.schatten) {
  sonne.castShadow = true;
  sonne.shadow.mapSize.set(Q.schatten, Q.schatten);
  Object.assign(sonne.shadow.camera, { left: -14, right: 14, top: 13, bottom: -13, near: 1, far: 60 });
  sonne.shadow.bias = -0.0003; sonne.shadow.normalBias = 0.025; sonne.shadow.radius = 1.6;
}

const strahlen = baueStrahlen(scene, omasHaus.fenster);
const gras = new Gras(scene, PLAN.welt, drauss.wiese, drauss.grasfrei, Q.gras);

const startEtage = haus.etagen.find(e => e.id === haus.start.etage);
const startPunkt = { x: haus.start.x, y: startEtage.y, z: haus.start.z };
const katze = new Katze(scene, world, R, startPunkt);
const unfall = new Unfall(scene, katze, renderer.domElement);   // Autounfall: Bein, Augen, Krankenhaus
world.step();                                    // einmal rechnen, damit Abfragen gehen
const netz = baueWegnetz(haus, world, R);
const bewohner = (haus.bewohner || []).map(d => new Babulya(scene, world, R, netz, haus, d));
for (const b of bewohner) b.m.kamera = kamera;
// Wer lebt da, wo die Katze gerade ist? (zu Hause oder auf einem Planeten)
let leben = null;
// (zusammen gespielt rechnet der Gastgeber die Figuren zu Hause: js/welt.js)
let welt = null;
// Ein Kind zu Hause läuft auch weiter, wenn meine Katze gerade woanders ist (andere sehen es ja)
function kindDaheim(dt) {
  if (!welt.rolle) return;
  for (const kd of kinder) if (!kd.fremd && kd.ort === 'erde' && (kd.art === 'zuhause' || kd.art === 'heim')) kd.schritt(dt, NIEMAND, [], false);
}
// Zusammen spielen? Dann gehören alle Figuren allen, auch auf den Planeten
const geteilt = () => !!welt?.rolle;
const aergern = (wo, plus, laut) => geteilt() ? welt.aergern(wo, plus, laut) : leben.bewohner.forEach(b => b.aergern(wo, plus, laut));
const beruhigen = () => geteilt() ? welt.ruhig() : leben.bewohner.forEach(b => b.reset());
const maeuse = (haus.maeuse || []).map(d => new Maus(scene, netz, haus, d));
const tropfen = new Tropfen(scene);
const hunde = (haus.hunde || []).map(d => new Hund(scene, world, R, netz, haus, d));
const sauger = (haus.sauger || []).map(d => new Sauger(scene, world, R, netz, haus, d));
leben = { bewohner, maeuse, hunde };
let fahrZeit = 0, fahrSekunde = 0;
const kinder = (haus.kinder || []).map(d => new Kind(scene, netz, haus, d));
// Aufgaben: gezählt wird im Fortschritt, die Pokale stehen in der Geheimkammer
let speicher = null; try { speicher = localStorage; } catch {}
const aufgaben = new Fortschritt(speicher);
aufgaben.geschafft = (a, alle) => {
  setTimeout(() => { ton.juhu(); punkte += 25; hud(); meldung(`🏆 Aufgabe geschafft: ${a.text}! +25`); }, 1300);
  if (alle) setTimeout(() => { kroneAufsetzen(); meldung('👑 ALLE Aufgaben geschafft – du bist die Königskatze!'); }, 4000);
};
const geheimE = haus.etagen.find(e => e.raeume.some(r => r.name === 'Geheimkammer')), geheimR = geheimE.raeume.find(r => r.name === 'Geheimkammer');
const liste = new Aufgabenliste(scene, { ...geheimR, y: geheimE.y }, aufgaben);
liste.knopf.style.display = 'none';
const garderobe = new Garderobe(katze, aufgaben, t => meldung(t)); garderobe.knopf.style.display = 'none';
function kroneAufsetzen() { if (katze.krone) return; katze.krone = krone(); katze.krone.position.set(0, 0.085, -0.01); katze.modell.kopf.add(katze.krone); }
if (aufgaben.alles) kroneAufsetzen();
aufgaben.neuBegonnen = () => { katze.krone?.removeFromParent(); katze.krone = null; };
echteFische(bau.aquarien);
const steuer = new Steuerung(renderer.domElement, { bSprung: 'springen', bPfote: 'pfote', bMiau: 'miau', bKamera: 'kamera', bMaul: 'tragen', bTauchen: 'tauchen', bKind: 'kind' });
// Draußen: Autos, Fußgänger, Nachbarin, Kellner, Klötzchen-Spiel
const verkehr = new Verkehr(scene);
const menschen = [];
for (let i = 0; i < 9; i++) {
  const nord = i % 2 === 0, gw = nord ? PLAN.gehwegN : PLAN.gehwegS;
  menschen.push(new Mensch(scene, { strasse: true, grummel: i === 3 || i === 6, x: -30 + i * 9.5, z: (gw.z0 + gw.z1) / 2 }));
}
const N = PLAN.nachbar;
menschen.push(new Mensch(scene, { innen: { x0: N.x0 + 0.3, x1: N.x1 - 0.3, z0: -27.5, z1: N.z1 - 0.3 }, x: 3, z: -24 },
  { haut: '#F5D0B0', oben: '#F48FB1', unten: '#7E57C2', haar: '#D7D7D7', rock: true, lang: true }));
const kellner = new Kellner(scene, { ...PLAN.restaurant, z0: -27.9 }, drauss.tische);   // bleibt im Gastraum
const klotz = new Kloetzchen();

// ---------- Счёт и сообщения ----------
let punkte = 0;
const gesundheit = katze.gesundheit;
gesundheit.geaendert = () => hud();
function hud() {
  const herzen = gesundheit.herzen;
  $('herzen').textContent = '❤️'.repeat(herzen) + '🤍'.repeat(VOLL - herzen);
  $('punkte').textContent = '😼 ' + punkte;
}
hud();
let meldTimer = 0;
function meldung(text) {
  const m = $('meldung'); m.textContent = text; m.classList.add('zeig');
  clearTimeout(meldTimer); meldTimer = setTimeout(() => m.classList.remove('zeig'), 2200);
}
const tasche = new Tasche(scene, katze, { x: 13.0, y: geheimE.y, z: 8.75 }, t => meldung(t));
// Raumfahrt: Landeplatz, Rakete, Planeten (js/raumfahrt.js)
const nebelErde = { farbe: scene.fog.color.clone(), nah: scene.fog.near, fern: scene.fog.far }, sonneErde = sonne.color.clone();
const raum = new Raumfahrt({ scene, kamera, world, R, bau, katze, kind: kinder[0], tasche, aufgaben, umgebung, Q, meldung: t => meldung(t), schalk: (p, t) => schalk(p, t),
  umgebungBauen: frag => umgebung.mach(frag), wasser: () => katze.wasser,
  garderobeAus: an => { if (garderobe.angezogen) garderobe.angezogen.visible = !an; if (katze.krone) katze.krone.visible = !an; garderobe.knopf.style.display = an ? 'none' : ''; garderobe.liste.classList.remove('zeig'); },
  neuerPlanet: (p, neu) => { sachen.anfang(neu); welt.neueSachen(neu); for (const b of p.bewohner) b.m.kamera = kamera; for (const a of p.bewohner) a.streichelWarte = 0; },
  ortswechsel: p => {
    leben = p || { bewohner, maeuse, hunde }; letzterRaum = ''; landkarte.planet = p;
    Object.assign(nebelNormal, p ? { farbe: new T.Color(p.licht.nebel), nah: p.licht.nah, fern: p.licht.fern } : nebelErde); if (p) sonne.color.set(p.licht.sonne); else sonne.color.copy(sonneErde);
    himmel.netz.visible = !p; umgebungJetzt = p ? p.env : umgebung.draussen; schwimmen.trocken();
  } });
let umgebungJetzt = umgebung.draussen;
function schalk(p, text) { punkte += p; hud(); meldung(text + (p ? ` +${p}` : '')); }

// ---------- Spielideen: jede in ihrer eigenen Datei. «spiel» ist alles, was sie vom Rest brauchen ----------
const spiel = { scene, world, R, bau, katze, landkarte, aufgaben, tropfen, meldung, schalk, schaden, aergern,
  angefasst: d => sachen.angefasst(d), umgekippt: i => welt.aquariumUm(i) };
const aquarium = new Aquarium(spiel, bau.aquarien), maul = new Maul(spiel), schwimmen = new Schwimmen(spiel, drauss), scherben = new Scherben(spiel);
const strasse = new Strasse(spiel, verkehr, angefahren);

function zerbrechen(d) {
  const p = scherben.zerspringen(d);
  welt.zerbrochen(d);
  ton.krach(1);
  aergern(p, 60, true);
  schalk(d.k.punkte || 5, `💥 ${d.k.name} – kaputt!`);
  if (d.typ === 'vase') aufgaben.melde('vase');
  aufgaben.melde('runter');
}

// ---------- Лапа: столкнуть или поцарапать ----------
function pfote() {
  katze.pfoteZeit = 0.35;
  const p = katze.pos, fx = Math.sin(katze.yaw), fz = Math.cos(katze.yaw);
  // Angel-Spiel läuft? Dann zählt die Pfote dort
  if (aquarium.angelt) { aquarium.pfote(); return; }
  // Roter Knopf, Rakete oder Goldschmuck?
  if (raum.pfote()) return;
  if (welt.stups()) return;
  // An der Konsole im Spielzimmer? Dann Klötzchen spielen!
  if (amKonsole()) { kloetzchenStart(); return; }
  // Am Glücksrad? Drehen!
  const rad = raeder.find(r => r.nah(katze.fuesse));
  if (rad) { if (rad.drehen()) { ton.plopp(1); meldung('🎡 Das Glücksrad dreht sich …'); aufgaben.melde('gluecksrad'); } return; }
  // Maus erwischt? (zusammen entscheidet der Gastgeber, wer sie hat)
  if (geteilt()) { if (welt.fange()) return; }
  else for (const m of leben.maeuse) if (m.fangen(katze)) { mausGefangen(); return; }
  // Am Aquarium? Oben drauf = schubsen, davor = angeln!
  if (aquarium.pfote()) return;
  let bester = null, bestD = 0.55;
  for (const d of bau.dyn) {
    if (d.weg || d.traeger !== undefined) continue;
    const q = d.body.translation();
    const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
    const dist = Math.hypot(dx, dy * 0.7, dz);
    if (dist > bestD || dy < -0.4 || dy > 0.6) continue;
    if ((dx * fx + dz * fz) / Math.max(0.01, Math.hypot(dx, dz)) < 0.2 && dist > 0.2) continue;
    bester = d; bestD = dist;
  }
  if (bester) {
    const m = bester.body.mass(), k = 1.6 + Math.random() * 0.6;
    bester.body.applyImpulse({ x: fx * k * m, y: 0.9 * m, z: fz * k * m }, true);
    bester.body.applyTorqueImpulse({ x: (Math.random() - 0.5) * 0.02 * m, y: (Math.random() - 0.5) * 0.02 * m, z: (Math.random() - 0.5) * 0.02 * m }, true);
    sachen.angefasst(bester);
    ton.hops();
    return;
  }
  // nichts zum Schubsen → kratzen?
  for (const h of [0.0, 0.15]) {
    const hit = world.castRay(new R.Ray({ x: p.x, y: p.y + h, z: p.z }, { x: fx, y: 0, z: fz }), 0.45, true, R.QueryFilterFlags.EXCLUDE_DYNAMIC, undefined, katze.col);
    const meta = hit && bau.kratz.get(hit.collider.handle);
    if (meta && meta.kratzbar) {
      ton.kratzen();
      if (meta.kratzbar === 'gut') { katze.zufrieden = (katze.zufrieden || 0) + 1; meldung('😺 Kratz-kratz! Krallen sind scharf.'); setTimeout(ton.schnurren, 450); }
      else { schalk(3, `😾 ${meta.name} zerkratzt!`); aergern(p, 45, false); if (meta.typ === 'sofa' || meta.typ === 'sessel') aufgaben.melde('kratzen'); }
      return;
    }
  }
}

function mausRaus(m) { if (!raum.planet && omasHaus.raumAn(katze.fuesse).etage === omasHaus.etagen[m.e]) meldung('🐭 Piep! Die Maus ist aus ihrem Loch gekommen!'); }
function hundBellt(h) {
  ton.wuff();
  if (!h.gemeldet) { h.gemeldet = true; meldung(raum.planet ? '👽🐶 WUBB-WUBB! Ein Alienhund! Er will spielen – und weckt die Aliens!' : '🐶 WUFF! Der Hund bellt – davon werden Oma und Opa wach!'); }
}
function mausGefangen() {
  ton.juhu(); aufgaben.melde('maus');
  if (raum.planet) aufgaben.melde('alienmaus');
  schalk(20, raum.planet ? '👽🐭 Alienmaus gefangen!' : '🐭 Maus gefangen!');
}

// ---------- Glücksrad: Preis verteilen ----------
function gluecksPreis(rad, p) {
  if (p.herz) { gesundheit.heilen(); ton.mampf(); meldung('🎡 ❤️ Ein Herz gewonnen!'); return; }
  if (p.stern) {
    if (!rad.sternDa) {                 // beim ersten Mal: Glücksstern zum Mitnehmen
      rad.sternDa = true; ton.juhu();
      bau.stelle({ typ: 'gluecksstern', x: rad.vorne.x, z: rad.vorne.z, y: 0.3 }, rad.pos.y, -1);
      meldung('🎡 ⭐ Ein Glücksstern – ein Souvenir! Nimm ihn mit nach Hause.');
    } else { ton.juhu(); schalk(20, '🎡 ⭐ Stern!'); }
    return;
  }
  if (!p.p) { meldung('🎡 😿 Niete! Nochmal versuchen …'); return; }
  ton.juhu(); schalk(p.p, `🎡 ${p.emoji} ${p.text === 'JACKPOT' ? 'JACKPOT!!!' : 'Gewonnen!'}`);
  if (p.text === 'JACKPOT') { sterne(1.6); aufgaben.melde('jackpot'); }
}

// ---------- Сковородкой по голове ----------
function getroffen(b) {
  b.wut = Math.max(0, b.wut - 35);
  if (raum.planet) { ton.klatsch(); schaden(1, '👽 GLIBSCH! Mit der Wabbel-Klatsche! −❤️', b.fuesse, `😿 ${b.def.name} hat dich erwischt!`); return; }
  if (b.opa) ton.klatsch(); else ton.bong();
  schaden(1, b.opa ? '📰 KLATSCH! −❤️' : '🍳 BONG! −❤️', b.fuesse, `😿 ${b.def.name} hat dich erwischt!`);
}
// Aua: n Herzen weg, die Katze fliegt von «von» weg.  Keine Herzen mehr → Geheimkammer
// Krankenhaus: 30 echte Minuten im Krankenzimmer, solange ist Pause
function insKrankenhaus(sofort = false) {
  laeuft = false; steuer.aktiv = false; huckepack.loslassen();
  if (!sofort) meldung('🚑 Tatütata! Die Katze muss ins Krankenhaus!');
  setTimeout(() => { unfall.insBett(katze); imKH = true; }, sofort ? 0 : 1800);
}
function ausDemKrankenhaus() {
  imKH = false; unfall.raus();
  katze.teleport(startPunkt);
  if (welt.rolle) welt.ruhig(); else for (const x of bewohner) x.reset();
  gesundheit.aufwachen(3); laeuft = true; steuer.aktiv = true;
  meldung('💚 Wieder gesund! Und ab jetzt: links und rechts schauen!');
}
function schaden(n, text, von, endeText = '😿 Keine Herzen mehr!') {
  const k = katze.fuesse;
  const wie = gesundheit.treffer(n); if (wie === 'geschont') return;
  if (von) katze.stoss(k.x - von.x, k.z - von.z);
  sterne(1.6);
  if (wie === 'aua') { meldung(text); return; }
  meldung(`${endeText} Die Katze wacht ${raum.planet ? 'neben der Rakete' : 'in der Geheimkammer'} auf …`);
  laeuft = false; huckepack.loslassen();
  setTimeout(() => {
    katze.teleport(raum.planet ? raum.aufwachen : startPunkt);
    beruhigen();
    gesundheit.aufwachen(); laeuft = true;
  }, 1800);
}
// Звёздочки над головой
const sternGruppe = new T.Group(); scene.add(sternGruppe);
for (let i = 0; i < 5; i++) { const s = new T.Mesh(new T.OctahedronGeometry(0.035), new T.MeshBasicMaterial({ color: '#FFD23F' })); sternGruppe.add(s); }
let sternZeit = 0;
function sterne(s) { sternZeit = s; }
function sterneSchritt(dt) {
  sternGruppe.visible = sternZeit > 0;
  if (sternZeit <= 0) return;
  sternZeit -= dt;
  const p = katze.pos;
  sternGruppe.children.forEach((s, i) => { const a = zeit * 5 + i * 1.257; s.position.set(p.x + Math.cos(a) * 0.15, p.y + 0.28 + Math.sin(a * 2) * 0.02, p.z + Math.sin(a) * 0.15); s.rotation.y = a * 2; });
}
// Миска и сон: +❤️
const SCHLAF = new Set(['sofa', 'sessel', 'bett', 'kinderbett', 'katzenkissen', 'kuscheldecke']);
let stillZeit = 0, schlafWarte = 0;
function heilen(dt) {
  const k = katze.fuesse;
  for (const n of landkarte.naepfe) n.warte -= dt;
  const napf = landkarte.napf(k);
  if (napf) { napf.warte = 25; meldung(gesundheit.voll ? '😋 Mampf-mampf!' : '😋 Mampf-mampf! +❤️'); gesundheit.heilen(); ton.mampf(); }
  schlafWarte -= dt;
  if (katze.tempo < 0.05 && katze.amBoden) stillZeit += dt; else stillZeit = 0;
  if (stillZeit > 3 && schlafWarte <= 0) {
    const p = katze.pos;
    const hit = world.castRay(new R.Ray(p, { x: 0, y: -1, z: 0 }), 0.4, true, R.QueryFilterFlags.EXCLUDE_DYNAMIC, undefined, katze.col);
    const meta = hit && bau.kratz.get(hit.collider.handle);
    if (meta && SCHLAF.has(meta.typ)) {
      schlafWarte = 15; stillZeit = 0;
      ton.schnurren();
      meldung(gesundheit.voll ? '😴 Schnurr …' : '😴 Schnurr … ausgeruht. +❤️'); gesundheit.heilen();
      aufgaben.melde('schlafen');
    }
  }
}

// ---------- Камера ----------
let blickYaw = Math.PI, blickPitch = -0.2, ichSicht = false, ruhig = 0;
const richtung = new FesteRichtung();
const kamPos = new T.Vector3();
function kameraSetzen(dt) {
  if (imKH) { unfall.kamera(kamera); return; }
  if (raum.kameraSetzen(kamera, blickYaw, blickPitch, dt)) return;
  const p = katze.pos;
  const dir = new T.Vector3(Math.sin(blickYaw) * Math.cos(blickPitch), Math.sin(blickPitch), Math.cos(blickYaw) * Math.cos(blickPitch));
  if (ichSicht) {
    kamera.position.set(p.x + Math.sin(katze.yaw) * 0.17, p.y + 0.14, p.z + Math.cos(katze.yaw) * 0.17);
    kamera.lookAt(kamera.position.clone().add(dir));
    return;
  }
  const ziel = new T.Vector3(p.x, p.y + 0.22, p.z);
  let abstand = 1.5;
  const hit = world.castRay(new R.Ray(ziel, { x: -dir.x, y: -dir.y, z: -dir.z }), abstand, true, R.QueryFilterFlags.EXCLUDE_DYNAMIC | R.QueryFilterFlags.EXCLUDE_KINEMATIC);
  if (hit) abstand = Math.max(0.12, hit.timeOfImpact - 0.1);
  const soll = ziel.clone().addScaledVector(dir, -abstand);
  kamPos.lerp(soll, Math.min(1, dt * 14));
  if (kamPos.distanceTo(soll) > 2) kamPos.copy(soll);
  // nie hinter einer Wand: wenn der Strahl getroffen hat, sofort
  if (hit) kamPos.copy(soll);
  kamera.position.copy(kamPos);
  kamera.lookAt(ziel);
}

// ---------- Versteck: dort sieht die Katze keiner ----------
function versteckPruefen() {
  const v = landkarte.versteck(katze.fuesse);
  const war = katze.versteckt; katze.versteckt = !!v;
  if (v && !war) {
    const gejagt = leben.bewohner.some(b => b.zustand === 'jagd' || b.zustand === 'schlag');
    const schwanz = v.info === 'Schwanz guckt raus' ? ' (Psst … dein Schwanz guckt raus!)' : '';
    meldung(gejagt ? `🙈 Versteckt ${v.name}! Hier findet dich keiner – warte, bis sie sich beruhigt.` : `🙈 Versteckt ${v.name}.${schwanz || ' Hier sieht dich keiner.'}`);
    if (gejagt) aufgaben.melde('versteck');
    aufgaben.einmal('verstecke', v.name);
    if (v.info === 'auf dem Dach') { setTimeout(ton.schnurren, 400); meldung('🏠 Ganz oben auf dem Dach, warm am Schornstein. Hier sucht dich NIEMAND!'); aufgaben.melde('dach'); }
  }
  $('ort').classList.toggle('versteckt', !!v);
}

// ---------- Geheimgänge: einmal durchkriechen = entdeckt ----------
function gangPruefen() {
  const g = landkarte.gang(katze.fuesse);
  if (!g || !aufgaben.erstesMal('gang:' + g.name)) return;
  meldung(`🕳️ Geheimgang entdeckt: ${g.name}!`);
  aufgaben.einmal('geheimgang', g.name);
}

// ---------- Где кошка ----------
let letzterRaum = '';
function ortZeigen() {
  const { name, raum: zimmer, haus: wo } = landkarte.wo(katze.fuesse);
  if (name === letzterRaum) return;
  letzterRaum = name; $('ort').textContent = '📍 ' + name;
  if (zimmer?.name === 'Geheimkammer') auspacken();
  if (!zimmer?.geheim || !wo || !aufgaben.erstesMal(`raum:${wo.name}:${zimmer.name}`)) return;
  meldung(zimmer.name === 'Geheimkammer' ? '🤫 Geheimkammer! Hier findet dich niemand.' : `🤫 Geheimraum entdeckt: ${zimmer.name}!`);
  aufgaben.einmal('geheimraum', wo.name + ':' + zimmer.name);
}

// Goldschmuck zu Hause in die Schatzecke legen
function auspacken() {
  const a = tasche.auspacken(); if (!a) return;
  setTimeout(() => { ton.juhu(); schalk(a.punkte, `💰 ${a.n} Schmuckstück${a.n > 1 ? 'e' : ''} in die Schatzecke gelegt!`); aufgaben.melde('schatz', a.n); }, 900);
}
// Freundliche Aliens: Miau in der Nähe → sie streicheln die Katze (außer sie sind gerade sauer)
function alienStreicheln() {
  const k = katze.fuesse, b = leben.bewohner.find(b => b.zustand === 'ruhe' && b.wut < 25 && !(b.streichelWarte > 0) && Math.hypot(b.fuesse.x - k.x, b.fuesse.z - k.z) < 2.4);
  if (!b) return; b.streichelWarte = 15; welt.streicheln(b); setTimeout(ton.schnurren, 300); gesundheit.heilen();
  schalk(5, `👽 ${b.def.name}: „Blubb! So ein weiches Erdentier!“ 💕 +❤️`); aufgaben.melde('alienfreund');
}

// ---------- Draußen ----------
let imKH = false;
// Ein Auto hat die Katze erwischt
function angefahren(auto) {
  const k = katze.fuesse, art = unfall.passiert(auto.v);
  katze.platt = 1.6; ton.bong(); setTimeout(ton.hupe, 150);
  if (art === 'kh') insKrankenhaus();
  else schaden(1, art === 'bein' ? '🚗 BUMM! Das Bein tut weh – 20 Minuten nur humpeln. 🩼 −❤️' : '🚗 BUMM! Kopf gestoßen – 10 Minuten siehst du alles verschwommen. 🤕 −❤️',
    { x: k.x, z: auto.sp.z }, '🚗 Vom Auto erwischt!');
}
function draussenSchritt(dt, ein) {
  const k = katze.fuesse;
  // getragen wird man übers Wasser: nicht schwimmen, nicht tauchen
  if (zusammen.huckepack.getragen) schwimmen.trocken(); else schwimmen.schritt(dt);
  strasse.schritt(dt, zeit, blickYaw, menschen.filter(m => m.aufStrasse).map(m => m.pos));
  // --- Leute ---
  for (const m of menschen) {
    const e = m.schritt(dt, katze, ein.miau, verkehr);
    if (e.gestreichelt) { setTimeout(ton.schnurren, 200); schalk(5, e.spruch); aufgaben.melde('streicheln'); }
    if (e.futter) setTimeout(() => { ton.mampf(); gesundheit.heilen(); meldung(e.futter + ' 😋 +❤️'); }, 1600);
    if (e.gehauen) { ton.klatsch(); schaden(1, e.spruch + ' −❤️', m.pos); }
  }
  const kel = kellner.schritt(dt, katze);
  if (kel.spruch && !kel.treffer) meldung(kel.spruch);
  if (kel.treffer) { ton.krach(0.5); schaden(1, kel.spruch, kellner.pos); }
  // --- Restaurant: Reste vom Teller futtern ---
  for (const t of drauss.tische) {
    if (!t.voll) { t.warte -= dt; if (t.warte <= 0) { t.voll = true; t.rest.visible = true; } continue; }
    if (Math.hypot(k.x - t.x - 0.1, k.z - t.z) < 0.45 && Math.abs(k.y - t.top) < 0.2) {
      t.voll = false; t.rest.visible = false; t.warte = 40;
      ton.mampf(); gesundheit.heilen();
      schalk(10, `😋 Mampf! Reste: ${t.name}! +❤️`); aufgaben.melde('reste');
    }
  }
  // --- Spielzimmer ---
  if (drauss.drin(k, drauss.konsole.raum) && k.y > -0.3 && aufgaben.erstesMal('spielzimmer')) {
    ton.juhu(); aufgaben.melde('spielzimmer');
    meldung('🎮 Das geheime Spielzimmer! Geh zum Fernseher oder aufs Sofa und drück 🐾 – dann spielst du Klötzchen!');
  }
}
function amKonsole() {
  const k = katze.fuesse, ko = drauss.konsole;
  if (!drauss.drin(k, ko.raum) || k.y < -0.3) return false;
  return Math.hypot(k.x - ko.x, k.z - ko.z) < 1.6 || Math.hypot(k.x - ko.sofa.x, k.z - ko.sofa.z) < 1.3;
}
function kloetzchenStart() {
  laeuft = false; steuer.aktiv = false;
  if (document.exitPointerLock) document.exitPointerLock();
  meldung('');
  klotz.onReihe = n => aufgaben.melde('kloetzchen', n);
  klotz.start((p, reihen) => {
    steuer.holen(); laeuft = true; steuer.aktiv = true;
    const bonus = Math.round(p / 20);
    if (bonus) schalk(bonus, `🧱 Klötzchen: ${reihen} Reihen, ${p} Punkte!`); else meldung('🛋️ Zurück auf dem Sofa.');
    ton.schnurren();
  });
}
// Unter Wasser: alles wird blau
const nebelNormal = { farbe: scene.fog.color.clone(), nah: scene.fog.near, fern: scene.fog.far };
function unterwasserBild() {
  const w = drauss.imWasser(kamera.position);
  const unter = !!w && kamera.position.y < w.flaeche;
  $('unterwasser').classList.toggle('zeig', unter);
  if (unter) { scene.fog.color.set('#1B6F9A'); scene.fog.near = 0.5; scene.fog.far = 9; }
  else { scene.fog.color.copy(nebelNormal.farbe); scene.fog.near = nebelNormal.nah; scene.fog.far = nebelNormal.fern; }
}

// ---------- Zusammen spielen: die Katzen der anderen Geräte ----------
const zusammen = new Zusammen({ scene, katze, raum, garderobe, tasche, ton, meldung });
raum.c.uebernehmen = () => welt.kindUebernehmen();
raum.c.genommen = i => welt.schmuckGenommen(i);
// Die Katze, der das Kind folgt: sitzt sie in der Rakete?
raum.c.kindSteigtEin = () => !['frei', 'raus'].includes(zusammen.raketeVon(welt.kindWen));
raum.c.kindParkt = () => zusammen.raketeVon(welt.kindWen) === 'drin';
raum.c.andereNah = nah => zusammen.nahDran(nah); raum.c.anBord = () => zusammen.anBord();
// Eine Katze trägt die andere
wischschutz(renderer.domElement, () => $('titel').style.display === 'none', meldung);
const huckepack = zusammen.huckepack = new Huckepack({ katze, andere: () => zusammen.da(), nr: () => zusammen.nr, ort: () => raum.ort, frei: () => raum.frei,
  tragbar: () => laeuft && !unfall.aktiv('kh') && !aquarium.angelt && !schwimmen.rutscht, meldung });
// Verschobene und getragene Sachen gehören beim Zusammenspielen allen
const sachen = new Sachen({ dyn: bau.dyn, R, katze, maul, andere: zusammen.andere, nr: () => zusammen.nr,
  stelle: (typ, x, y, z) => { const n = bau.dyn.length; bau.stelle({ typ, x, z, y: 0 }, y, -1); return bau.dyn[n]; }, sende: m => welt.sache(m), baue: () => raum.baue('glibbon') });
welt = zusammen.welt = new Welt({ kind: kinder[0], kindRufen: () => raum.kindRufen(), zusammen, sachen, aquarium, bewohner, maeuse, hunde, sauger, bau, scherben, aufgaben, katze, raum, ton, meldung, getroffen, gefangen: mausGefangen, mausRaus, hundBellt, pause: () => !laeuft });

// ---------- Игровой цикл ----------
let laeuft = false, uhr = performance.now() / 1000, rest = 0, zeit = 0;
const SCHRITT = 1 / 60;
function frame() {
  requestAnimationFrame(frame);
  const jetzt = performance.now() / 1000;
  let dt = Math.min(0.1, jetzt - uhr); uhr = jetzt;
  zeit += dt;
  const ein = steuer.holen();
  if (laeuft) zusammen.rakete(dt);
  aquarium.uhr(dt);
  if (laeuft && raum.imFlug) {                       // im Weltall: eigene Szene
    raum.flugSchritt(dt, { ...ein, x: ein.x || ein.dreh, z: ein.z || ein.neig }, zeit);      // im All lenkt auch WASD
    if (welt.wirt) { welt.bewohnerSchritt(dt); welt.tiereSchritt(dt); world.step(); }       // zu Hause geht es weiter
    kindDaheim(dt); welt.kindSchritt(dt); welt.schmuckSchritt();
    if (raum.imFlug) { nachbild.mEnde.uniforms.uHell.value = 1; nachbild.male(raum.weltall.szene, raum.weltall.kamera); fps(dt); return; }
  }
  if (laeuft) {
    const empf = (steuer.touch ? 0.0045 : 0.0028) * einstellungen.tempo;
    blickYaw -= ein.dx * empf + ein.dreh * 2.4 * einstellungen.tempo * dt; blickPitch -= ein.dy * empf - ein.neig * 1.6 * einstellungen.tempo * dt;
    // Beim Laufen schwenkt die Kamera von selbst hinter die Katze (einstellbar unter ⚙️)
    ruhig = ein.dx || ein.dy || ein.dreh || ein.neig ? 0 : ruhig + dt;
    // von hier aus zählen die Pfeile; mit Katzenaugen, getragen oder sitzend immer von der Kamera aus
    const sitzt = ichSicht || !raum.frei || aquarium.angelt || huckepack.getragen;
    const laufBlick = richtung.lenken(sitzt ? 0 : ein.x, sitzt ? 0 : ein.z, blickYaw);
    if (!ichSicht && raum.frei && !aquarium.angelt) {
      const neu = folgeBlick({ blick: blickYaw, katze: katze.yaw, x: ein.x, z: ein.z, ruhig, stufe: einstellungen.folgen, dt });
      if (neu !== blickYaw) { richtung.mitgedreht(neu - blickYaw); blickYaw = neu; blickPitch += (-0.2 - blickPitch) * Math.min(1, dt); }
    }
    blickPitch = Math.max(ichSicht ? -1.35 : -1.2, Math.min(ichSicht ? 1.35 : 0.7, blickPitch));
    if (ein.kamera) { ichSicht = !ichSicht; $('bKamera').textContent = ichSicht ? '🎥' : '👁️'; meldung(ichSicht ? '👁️ Mit Katzenaugen' : '🎥 Von hinten'); }
    if (ein.kind) raum.kindRufen();
    if (!raum.frei) { ein.x = ein.z = 0; ein.springen = ein.pfote = ein.tragen = ein.miau = ein.kamera = false; }
    // wer getragen wird, kann nur miauen, sich umschauen – und sich mit Springen losstrampeln
    if (huckepack.getragen) {
      if (ein.springen) huckepack.springen();
      ein.x = ein.z = 0; ein.springen = ein.pfote = ein.tragen = false;
    }
    if (ein.miau) { ton.miau(); katze.miauZeit = 0.6; zusammen.miau(); aergern(katze.fuesse, 4, false); }
    if (ein.pfote) pfote();
    // Maul-Knopf: erst die Sache im Maul ablegen, sonst eine Katze nehmen oder absetzen, sonst eine Sache
    if (ein.tragen && (maul.beute || !huckepack.maulKnopf())) maul.umschalten();
    if (ein.liste) liste.umschalten();
    if (welt.rolle) welt.tiereSchritt(dt);
    if (!geteilt()) for (const h of leben.hunde) if (h.schritt(dt, katze) === 'wuff') {
      aergern(h.pos, 12, true); aufgaben.melde('hund'); if (raum.planet) aufgaben.melde('alienhund');
      hundBellt(h);
    }
    for (const b of bewohner) if (b.opa && !welt.gast) { if (b.zustand === 'puste' && !b.pusteGemeldet) aufgaben.melde('opa'); b.pusteGemeldet = b.zustand === 'puste'; }
    for (const kd of kinder) {
      if (kd.ort !== raum.ort) { kindDaheim(dt); raum.kindSchritt(dt, {}); continue; }
      // gerettet wird nur, wer selbst gejagt wird
      const jaeger = geteilt() ? welt.meineJaeger() : leben.bewohner;
      const e = kd.schritt(dt, katze, jaeger, ein.miau); raum.kindSchritt(dt, e);
      if (e.leckerli) {
        ton.mampf(); setTimeout(ton.schnurren, 600);
        gesundheit.heilen();
        schalk(5, '🧒 „Na, Mieze? Hier, ein Leckerli!“ 😋 +❤️'); aufgaben.melde('leckerli');
      }
      if (e.rettet) {
        if (welt.gast) welt.ruhig();
        const b = e.rettet; b.wut = 5; b.zustand = 'ruhe'; b.weg = null; b.warte = 4;
        meldung(`🧒 „${b.def.name}, guck mal – draußen ist ein Eichhörnchen!“ 🐿️ Gerettet!`);
        ton.juhu(); aufgaben.melde('retten');
      }
    }
    raum.schritt(dt, zeit);
    if (raum.planet && ein.miau) alienStreicheln();
    if (!raum.planet) for (const s of sauger) {
      // zusammen fährt ihn der Gastgeber (welt.tiereSchritt), hier zählt nur die eigene Katze
      const e = welt.rolle ? s.beruehre(dt, katze, scherben.liste, scene) : s.schritt(dt, katze, scherben.liste, scene);
      if (e.schreck) {
        katze.vy = 6.5; katze.schub = { x: e.weg.x * 3, z: e.weg.z * 3 }; ton.miau();
        meldung('😱 Huch! Der Staubsauger! Spring oben drauf und fahr mit!');
      }
      if (e.fahren) {
        if (fahrZeit === 0) meldung('🤖 Wiiieee! Die Katze fährt Staubsauger!');
        fahrZeit += dt; fahrSekunde += dt;
        if (fahrSekunde >= 1) { fahrSekunde = 0; aufgaben.melde('sauger'); }   // Aufgabe: 5 Sekunden
      } else fahrZeit = 0;
      if (e.gesaugt && !s.gesaugtGesagt) { s.gesaugtGesagt = true; meldung('🤖 Der Staubsauger saugt die Scherben weg.'); }
    }
    for (const b of leben.bewohner) if (b.streichelWarte > 0) b.streichelWarte -= dt;
    if (!raum.planet && raum.frei) draussenSchritt(dt, ein);
    for (const r of raeder) { const p = r.schritt(dt); if (p) gluecksPreis(r, p); }
    if (raeder.some(r => r.nah(katze.fuesse)) && aufgaben.erstesMal('hinweis:gluecksrad')) meldung('🎡 Ein Glücksrad! Drück 🐾 zum Drehen.');
    // beim Angeln sitzt die Katze still
    if (aquarium.angelt) { ein.x = 0; ein.z = 0; ein.springen = false; }
    if (!raum.planet) aquarium.schritt(dt, zeit);
    if (!geteilt()) for (const m of leben.maeuse) {
      const e = m.schritt(dt, katze);
      if (e === 'entwischt') meldung('🐭 Die Maus ist entwischt!');
      if (e === 'gefangen') mausGefangen();
      if (e === 'raus') mausRaus(m);
    }
    rest += dt;
    let n = 0, springen = ein.springen;
    while (rest >= SCHRITT && n < 5) {
      if (huckepack.getragen) { huckepack.haenge(); katze.gesundheit.schritt(SCHRITT); }
      else if (schwimmen.rutscht) schwimmen.rutschen(SCHRITT); else if (raum.frei) katze.schritt(SCHRITT, { ...ein, springen, pitch: blickPitch }, laufBlick, ichSicht);
      else katze.gesundheit.schritt(SCHRITT);     // in der Rakete läuft die Schonzeit weiter
      maul.schritt();
      springen = false;
      // Zusammen: Oma und Opa rechnet nur der Gastgeber – auch wenn er gerade auf einem Planeten ist
      if (welt.wirt) welt.bewohnerSchritt(SCHRITT);
      if (!geteilt()) for (const b of leben.bewohner) if (b.schritt(SCHRITT, katze) === 'treffer') getroffen(b);
      world.step();
      rest -= SCHRITT; n++;
    }
    if (katze.gesprungen) { katze.gesprungen = false; }
    // Gefallen ins Nichts? Zurück in die Geheimkammer
    if (katze.pos.y < -6) { katze.teleport(raum.planet ? raum.aufwachen : startPunkt); meldung(raum.planet ? '🐱 Hoppla!' : '🐱 Hoppla! Die Katze ist wieder zu Hause.'); }
    ortZeigen();
    if (raum.frei) { versteckPruefen(); gangPruefen(); }
    heilen(dt);
    katze.langsam = unfall.tempoFaktor();
    for (const b of leben.bewohner) if (b.spruch) { meldung(b.emoji + ' ' + b.spruch); b.spruch = ''; }
  }
  // Macht der Gastgeber Pause (Krankenhaus, Klötzchen), geht die Welt für die anderen weiter
  else if (welt.wirt) {
    kindDaheim(dt);
    for (rest += dt; rest >= SCHRITT; rest -= SCHRITT) { welt.bewohnerSchritt(SCHRITT); world.step(); }
    welt.tiereSchritt(dt);
  }
  unfall.schritt(katze);
  if (imKH && !unfall.aktiv('kh')) ausDemKrankenhaus();
  if (welt.rolle) { huckepack.schritt(); if (huckepack.getragen && maul.beute) maul.ablegen(); sachen.schritt(dt); }
  welt.kindSchritt(dt); welt.schmuckSchritt();
  // Bewegliche Sachen nachziehen + zerbrechen?
  for (const d of bau.dyn) {
    if (d.weg) continue;
    const p = d.body.translation(), q = d.body.rotation();
    d.obj.position.set(p.x, p.y, p.z); d.obj.quaternion.set(q.x, q.y, q.z, q.w);
    const v = d.body.linvel(), sp = Math.hypot(v.x, v.y, v.z);
    if (d.startY === undefined) d.startY = p.y;
    // im Maul (meinem oder fremdem) oder von jemand anderem bewegt: nichts zählen, nichts zerbrechen
    if (maul.haelt(d)) { d.prev = 0; continue; }
    if (!sachen.meins(d)) { if (p.y < d.startY - 0.4) d.gezaehlt = true; d.prev = 0; continue; }
    if (d.prev > 2.3 && d.prev - sp > 1.6) {
      if (d.k.zerbrechlich) { zerbrechen(d); continue; }
      ton.plopp(d.prev / 4);
    }
    if (!d.gezaehlt && p.y < d.startY - 0.4) { d.gezaehlt = true; if (!d.k.zerbrechlich && d.k.punkte) { schalk(d.k.punkte, `${d.k.emoji} ${d.k.name} fällt runter!`); aergern(p, 15, true); aufgaben.melde('runter'); } }
    if (p.y < -8) { world.removeRigidBody(d.body); scene.remove(d.obj); d.weg = true; }
    d.prev = sp;
  }
  scherben.schritt(dt);
  for (const a of bau.anim) a(zeit);
  katze.zeichne(dt, zeit, raum.frei ? !ichSicht : raum.zustand === 'rein' || raum.zustand === 'raus');
  for (const b of leben.bewohner) b.zeichne(dt, zeit);
  zusammen.zeichne(dt, zeit);
  for (const m of leben.maeuse) m.zeichne(dt, zeit);
  for (const h of leben.hunde) h.zeichne(dt);
  for (const kd of kinder) if (kd.ort === raum.ort) kd.zeichne(dt, zeit);
  if (!raum.planet) {
    for (const s of sauger) s.zeichne(dt, zeit);
    verkehr.zeichne(dt);
    for (const m of menschen) m.zeichne(dt, zeit);
    kellner.zeichne(dt);
  }
  // Die Sonne wandert mit der Katze (damit es überall Schatten gibt)
  const kp = katze.pos;
  // (in kleinen Schritten, sonst flimmern die Schattenränder)
  const st = 28 / 2048 * 24, sx = Math.round(kp.x / st) * st, sy = Math.round(kp.y / st) * st, sz = Math.round(kp.z / st) * st;
  sonne.position.set(sx - 11, sy + 13, sz + 15); sonne.target.position.set(sx, sy, sz);
  unterwasserBild();
  tropfen.schritt(dt, katze);
  sterneSchritt(dt);
  kameraSetzen(dt);
  licht(dt);
  himmel.schritt(zeit); gartenZeit.value = zeit;
  strahlen.schritt(zeit, kamera, drinnen > 0.5, renderer.domElement.height / 390);
  gras.schritt(kamera, katze.fuesse); if (raum.planet?.gras) raum.planet.gras.schritt(kamera, katze.fuesse);
  gras.halme.visible = gras.blumen.visible = !raum.planet && drinnen < 0.5 || (kamera.position.y > 0 && kamera.position.y < 2.8);   // oben im Haus sieht man das Gras nicht: sparen
  bildNr++; if (bildNr % 2 === 0 || dt > 0.03) renderer.shadowMap.needsUpdate = true;      // Schatten nur bei jedem zweiten Bild neu
  nachbild.male(scene, kamera);
  fps(dt);
}

// Drinnen ist das Licht wärmer und dunkler als draußen – die Augen „gewöhnen“ sich langsam um
let drinnen = 1, bildNr = 0;
function licht(dt) {
  const ziel = landkarte.wo(kamera.position).innen ? 1 : 0;
  drinnen += (ziel - drinnen) * Math.min(1, dt * 3);
  scene.environment = drinnen > 0.5 ? umgebung.drinnen : umgebungJetzt;
  scene.environmentIntensity = drinnen > 0.5 ? 0.4 : 0.75;
  himmelLicht.intensity = 0.35 - drinnen * 0.1;
  nachbild.mEnde.uniforms.uHell.value = 0.95 + drinnen * (raum.planet ? 0.75 : kamera.position.y > 5.6 && kamera.position.y < 9 ? 0.95 : 0.5);   // auf dem Dachboden ist nur ein kleines Fenster
}

let fz = 0, fs = 0, langsam = 0, stufe = 0;
function fps(dt) {
  fz++; fs += dt; if (fs < 1) return;
  const f = fz / fs; $('fps').textContent = Math.round(f) + ' fps'; fz = fs = 0;
  // Ruckelt es länger? Dann Schritt für Schritt einfacher malen
  langsam = laeuft && f < 40 && !document.hidden ? langsam + 1 : 0;
  if (langsam >= 3 && stufe < 4) {
    stufe++; langsam = 0;
    if (stufe === 3) nachbild.ecken = false; else renderer.setPixelRatio(renderer.getPixelRatio() * 0.8);
    if (stufe === 4) gras.halme.geometry.instanceCount *= 0.4;
    nachbild.groesse();
  }
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight); nachbild.groesse();
  kamera.aspect = innerWidth / innerHeight; kamera.updateProjectionMatrix(); raum.weltall?.groesse();
});

kamPos.copy(katze.pos);
frame();
status('');
$('start').disabled = false;
$('start').textContent = '▶ Spielen';
$('start').onclick = () => {
  ton.tonStart();
  $('titel').style.display = 'none';
  laeuft = true; steuer.aktiv = true;
  liste.knopf.style.display = ''; garderobe.knopf.style.display = tasche.knopf.style.display = '';
  einstellKnopf.style.display = 'block';
  if (!matchMedia('(pointer: coarse)').matches && renderer.domElement.requestPointerLock) { try { renderer.domElement.requestPointerLock(); } catch {} }
  meldung('🐱 Du bist in der Geheimkammer auf dem Dachboden. Los, mach Unfug!');
  if (unfall.aktiv('kh')) insKrankenhaus(true);      // noch im Krankenhaus (auch nach Neuladen)
};
$('bEinstellTitel').onclick = e => { e.stopPropagation(); einstellZeigen(); };
// Für Tests im Browser
window.__km = { welt, zusammen, raum, tasche, unfall, insKrankenhaus, drauss, sied, raeder, verkehr, menschen, kellner, klotz, landkarte, aquarium, maul, strasse, schwimmen, scherben, liste, kinder, sauger, hunde, aufgaben, maeuse, nachbild, renderer, sonne, scene, katze, bewohner, netz, bau, world, kamera, setBlick: (y, p) => { blickYaw = y; blickPitch = p; }, setIch: v => { ichSicht = v; } };

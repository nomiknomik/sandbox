// Die fremden Planeten. Gebaut werden sie erst, wenn man das erste Mal hinfliegt (spart Zeit beim Start).
//   Glibbon – fast wie bei uns, aber mit Alienhäusern, Aliens, Alienmäusen und Alienhunden
//   Aurelia – der Goldplanet: überall liegt Goldschmuck
// Sie stehen weit weg vom Dorf in derselben Welt (x = 300 und x = 600), von dort sieht man das Dorf nicht.
import * as THREE from '../vendor/three.js';
import { mat } from './modelle.js';
import { belag } from './texturen.js';
import { meterUV, knetfigur } from './formen.js';
import { arm as baueArm, bein, fussGelenk, doppelt } from './figur.js';
import { verkleben } from './baukasten.js';
import { baueWegnetz } from './wege.js';
import { Babulya } from './bewohner.js';
import { Maus } from './tiere.js';
import { Hund } from './hund.js';
import { Gras } from './garten.js';
import { baueLandefeld, FELD, glasMat } from './rakete.js';
import { SCHMUCK, baueSchmuck } from './schmuck.js';

const T = THREE;
const zufall = saat => () => { saat = (saat * 16807) % 2147483647; return saat / 2147483647; };      // immer dieselbe „Zufalls“-Welt

// ---------- Himmel ohne Luft: Sterne, Farbschimmer am Horizont, Monde ----------
export const STERNE_GLSL = `
  float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fb3(vec3 p) { float a = 0., g = .5; for (int i = 0; i < 4; i++) { a += n3(p) * g; p = p * 2.03 + 7.1; g *= .5; } return a; }
  vec3 sterne(vec3 d) { vec3 c = vec3(0.); for (int k = 0; k < 2; k++) { vec3 p = d * (k == 0 ? 60. : 130.), i = floor(p), f = fract(p) - .5; float h = h3(i + float(k) * 17.); vec3 o = (vec3(h3(i + 1.3), h3(i + 2.7), h3(i + 4.1)) - .5) * .5;
    float s = step(k == 0 ? .955 : .93, h) * smoothstep(.16, 0., length(f - o)); c += s * mix(vec3(.7, .82, 1.), vec3(1., .85, .65), h3(i + 9.)) * (k == 0 ? 2.6 : 1.1); } return c; }
  vec3 weltraum(vec3 d) { float n = fb3(d * 2.6), m = fb3(d * 5.3 + 4.); vec3 c = vec3(.006, .008, .022); c += vec3(.16, .05, .3) * smoothstep(.5, .85, n) * .55 + vec3(.03, .14, .26) * smoothstep(.5, .85, m) * .5; return c + sterne(d); }`;
const v3 = f => new T.Color(f);
function planetenHimmel(scene, { oben, mitte, horizont, monde }) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { uO: { value: v3(oben) }, uM: { value: v3(mitte) }, uH: { value: v3(horizont) }, uP: { value: monde.map(q => new T.Vector4(...new T.Vector3(...q.d).normalize().toArray(), q.r)) }, uF: { value: monde.map(q => v3(q.f)) } },
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 50., 1.); gl_Position = p.xyww; }',
    fragmentShader: STERNE_GLSL + `varying vec3 vD; uniform vec3 uO, uM, uH; uniform vec4 uP[${monde.length}]; uniform vec3 uF[${monde.length}];
      void main() { vec3 d = normalize(vD); float h = max(d.y, 0.); vec3 c = mix(uH, uM, smoothstep(0., .28, h)); c = mix(c, uO, smoothstep(.15, .8, h)); c += sterne(d) * smoothstep(.05, .5, h) + weltraum(d) * .5 * h;
        for (int i = 0; i < ${monde.length}; i++) { vec3 z = uP[i].xyz, r = normalize(cross(z, vec3(0., 1., 0.))), o = cross(r, z); vec2 q = vec2(dot(d, r), dot(d, o)) / uP[i].w; float l = length(q);
          if (dot(d, z) > 0.) { c += uF[i] * .22 * smoothstep(1.7, 1., l); if (l < 1.) { vec3 n = vec3(q, sqrt(1. - l * l)); float li = clamp(dot(n, normalize(vec3(-.5, .55, .6))), 0., 1.), k = fb3(n * 3.5 + float(i) * 9.); c = mix(c, uF[i] * (.12 + li * 1.15) * (.55 + k * .8), smoothstep(1., .97, l)); } } }
        gl_FragColor = vec4(c, 1.); }` });
  const k = new T.Mesh(new T.SphereGeometry(1, 32, 20), m); k.frustumCulled = false; k.renderOrder = -10; k.visible = false; scene.add(k); return k;
}
const umgebungsBild = (boden, unten, oben, licht) => `float h = d.y; c = mix(vec3(${boden}), vec3(${unten}), smoothstep(-.06, .04, h)); c = mix(c, vec3(${oben}), smoothstep(.1, .8, h)); c += vec3(${licht}) * pow(max(dot(d, uSonne), 0.), 12.) * 3.;`;

// ---------- Gemeinsames Gerüst: Boden, Rand, Landefeld ----------
function gelaende(ctx, { x, z, halb, boden }) {
  const { scene, bau } = ctx, W = { x0: x - halb, x1: x + halb, z0: z - halb, z1: z + halb };
  const geo = new T.PlaneGeometry(halb * 2 + 220, halb * 2 + 220).rotateX(-Math.PI / 2); geo.translate(x, -0.005, z);
  meterUV(geo); const m = new T.Mesh(geo, boden); m.receiveShadow = true; scene.add(m);
  bau.kollider(x, -0.5, z, halb * 2 + 4, 0.99, halb * 2 + 4);
  for (const [a, b, w, d] of [[-halb, 0, 0.4, halb * 2], [halb, 0, 0.4, halb * 2], [0, -halb, halb * 2, 0.4], [0, halb, halb * 2, 0.4]]) bau.kollider(x + a, 4, z + b, w, 12, d);
  return W;
}
const imKreis = (p, k) => Math.hypot(p.x - k.x, p.z - k.z) < k.r;
// Kreis als Streifen (für „hier kein Gras“)
const kreisStreifen = (x, z, r, n = 10) => Array.from({ length: n }, (_, i) => { const a = -r + 2 * r * i / n, b = a + 2 * r / n, m = Math.min(Math.abs(a), Math.abs(b)), w = Math.sqrt(Math.max(0, r * r - (a * b < 0 ? 0 : m * m))); return { x0: x - w, x1: x + w, z0: z + a, z1: z + b }; });
// unregelmäßiger Stein
function steinGeo(r, saat, fein = 1) { const k = new T.IcosahedronGeometry(r, fein), p = k.attributes.position, rnd = new Map(), z = zufall(saat); for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map(q => q.toFixed(3)).join(); if (!rnd.has(key)) rnd.set(key, 0.78 + z() * 0.4); const f = rnd.get(key); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.8, p.getZ(i) * f); } k.computeVertexNormals(); return k; }

// ---------- Aliens ----------
const ALIEN_ARTEN = [
  { haut: '#7ED957', bauch: '#C9F29B', anzug: '#6A4BC4', gurt: '#FFC93C', schuh: '#3A2A78', augen: 2 },
  { haut: '#5CC9E8', bauch: '#C5F1FA', anzug: '#E0568A', gurt: '#FFF2B0', schuh: '#8A2450', augen: 3 },
  { haut: '#F59A3D', bauch: '#FFDDA6', anzug: '#1F8F86', gurt: '#FF5C8A', schuh: '#0F4F4A', augen: 1 },
];
const vf = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });
export function baueAlien(art) {
  const A = ALIEN_ARTEN[art % ALIEN_ARTEN.length];
  return anzeige => {
    const wurzel = new T.Group(), koerper = new T.Group(); wurzel.add(koerper);
    const add = (geo, m, x, y, z, e = koerper) => { const k = new T.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; e.add(k); return k; };
    const G = new T.Color(A.gurt), AN = new T.Color(A.anzug), HE = new T.Color('#FFFFFF');
    add(knetfigur([{ a: [0, 0.62, 0], r: [0.19, 0.17, 0.165], f: A.anzug }, { a: [0, 0.88, 0], r: [0.165, 0.2, 0.135], f: A.anzug, weich: 0.08 }, { a: [-0.09, 1.02, 0], b: [0.09, 1.02, 0], r: 0.06, f: A.anzug, weich: 0.06 }], 0.018, 0.004, (x, y, z, c) => { c.copy(AN); if (Math.abs(y - 0.7) < 0.028) c.copy(G); if (z > 0 && Math.hypot(x, y - 0.89) < 0.055) c.copy(HE); if (z > 0 && Math.hypot(x, y - 0.89) < 0.038) c.copy(G); }), vf, 0, 0, 0);
    const kopf = new T.Group(); kopf.position.set(0, 1.27, 0); koerper.add(kopf);
    add(knetfigur([{ a: [0, 0.07, -0.01], r: [0.225, 0.185, 0.185], f: A.haut }, { a: [0, -0.08, 0.03], r: [0.13, 0.1, 0.12], f: A.bauch, weich: 0.09 }, { a: [0, -0.12, 0], b: [0, -0.24, 0], r: 0.05, r2: 0.06, f: A.haut, weich: 0.04 }, ...doppelt([{ a: [0.21, 0.02, 0], b: [0.3, 0.07, -0.02], r: 0.03, r2: 0.014, f: A.haut, weich: 0.03 }]), ...doppelt([{ a: [0.07, 0.22, 0], b: [0.12, 0.38, -0.01], r: 0.016, r2: 0.012, f: A.haut, weich: 0.03 }])], 0.0125, 0.012), vf, 0, 0, 0, kopf);
    const kugel = mat(A.gurt, { e: A.gurt, ei: 1.3, r: 0.3 }); for (const s of [-1, 1]) add(new T.SphereGeometry(0.036, 18, 14), kugel, s * 0.125, 0.4, -0.01, kopf);
    const schwarz = mat('#0C0A18', { r: 0.06, m: 0.1 }), weiss = mat('#ffffff', { e: 0xffffff, ei: 0.5 });
    const auge = (x, y, r, dreh) => { const z = 0.175 * Math.sqrt(Math.max(0.1, 1 - (x / 0.225) ** 2 - ((y - 0.07) / 0.185) ** 2)) - 0.012; const a = add(new T.SphereGeometry(r, 26, 20), schwarz, x, y, z, kopf); a.scale.set(0.82, 1.15, 0.6); a.rotation.set(0, x * 2.6, dreh); add(new T.SphereGeometry(r * 0.22, 10, 8), weiss, x - r * 0.25, y + r * 0.45, z + r * 0.56, kopf); add(new T.SphereGeometry(r * 0.1, 8, 6), weiss, x + r * 0.25, y - r * 0.35, z + r * 0.57, kopf); };
    if (A.augen === 1) auge(0, 0.075, 0.098, 0); else for (const s of [-1, 1]) auge(s * 0.092, 0.055, 0.066, s * 0.35);
    if (A.augen === 3) auge(0, 0.165, 0.042, 0);
    const mund = add(new T.TorusGeometry(0.036, 0.007, 8, 20, Math.PI * 0.8), mat('#7A2A3A', { r: 0.4 }), 0, -0.07, 0.138, kopf); mund.rotation.z = Math.PI + 0.314;
    const arm = x => { const g = new T.Group(); g.position.set(x, 1.0, 0); koerper.add(g); const a = baueArm(A.haut, A.anzug, 0.86); a.rotation.z = Math.sign(x) * 0.17; g.add(a); return g; };
    const armL = arm(-0.155), armR = arm(0.155);
    // Wabbel-Klatsche: ein Stiel mit einer Hand aus Glibber
    const kl = new T.Group(); kl.position.set(0.07, -0.47, 0.04); armR.add(kl); const glib = new T.MeshPhysicalMaterial({ color: '#FF6FB5', roughness: 0.12, clearcoat: 1, emissive: '#C0206A', emissiveIntensity: 0.25 });
    add(new T.CapsuleGeometry(0.014, 0.3, 6, 12), mat('#E8ECF2', { r: 0.3, m: 0.6 }), 0, 0, 0.14, kl).rotation.x = Math.PI / 2; add(new T.SphereGeometry(0.085, 20, 14), glib, 0, 0, 0.37, kl).scale.set(1, 0.35, 1);
    for (let i = -2; i <= 2; i++) add(new T.CapsuleGeometry(0.018, 0.06, 6, 10), glib, i * 0.036, 0, 0.47 - Math.abs(i) * 0.014, kl).rotation.set(Math.PI / 2, 0, -i * 0.16);
    const fuesse = [-0.085, 0.085].map(x => { const b = bein(A.anzug, A.schuh, 0.55, 0.066); b.position.set(x, 0.55, 0); wurzel.add(b); return fussGelenk(b, 0.55); });
    const az = anzeige(wurzel, add); az.wutAnzeige.position.y = 1.86; az.ausruf.position.y = 2.1;
    return { wurzel, koerper, kopf, armL, armR, fuesse, ...az };
  };
}
const ALIEN_SPRUCH = { jagd: 'Blibb-blabb! Bleib stehen, Erdenkatze! 🖐️', ruhig: 'Blubb … schon gut.', mimo: 'Glibsch! Daneben!', wo: 'Blorp? Wo ist das Erdentier?', runter: 'Komm runter, blibb!' };

// Alienhund: grün-lila, drittes Auge, leuchtende Fühler
function alienHund(m) {
  const farben = ['#5FD6A8', '#C7F7DF', '#8A5BE0']; let i = 0; const da = new Set();
  m.traverse(o => { if (!o.isMesh || da.has(o.material) || /Eyes|Black/.test(o.material.name)) return; da.add(o.material); o.material.color.set(farben[i++ % 3]); });
  let kopf = null; m.traverse(o => { if (!kopf && o.isBone && /head/i.test(o.name)) kopf = o; });
  if (!kopf) return;
  m.updateMatrixWorld(true); const box = new T.Box3().setFromObject(m), h = box.max.y - box.min.y, p = kopf.getWorldPosition(new T.Vector3()), s = kopf.getWorldScale(new T.Vector3()).x, q = kopf.getWorldQuaternion(new T.Quaternion()).invert();
  const g = new T.Group(); g.quaternion.copy(q); g.scale.setScalar(1 / s); kopf.add(g);
  const leucht = mat('#FFD23F', { e: 0xFFC21F, ei: 1.6 });
  for (const x of [-1, 1]) { const st = new T.Mesh(new T.CylinderGeometry(0.004, 0.006, 0.13, 8), mat('#8A5BE0')); st.position.set(x * 0.03, box.max.y - p.y + 0.02, 0.01); st.rotation.z = -x * 0.3; g.add(st); const k = new T.Mesh(new T.SphereGeometry(0.017, 14, 10), leucht); k.position.set(x * 0.052, box.max.y - p.y + 0.09, 0.01); g.add(k); }
}
const alienMaus = m => {
  const leucht = mat('#FFE14D', { e: 0xFFD21F, ei: 1.5 }), st = mat('#5FE0C0');
  for (const s of [-1, 1]) { const a = new T.Mesh(new T.CylinderGeometry(0.0022, 0.003, 0.05, 6), st); a.position.set(s * 0.012, 0.05, 0.012); a.rotation.z = -s * 0.35; m.kopf.add(a); const k = new T.Mesh(new T.SphereGeometry(0.0085, 12, 8), leucht); k.position.set(s * 0.021, 0.075, 0.012); m.kopf.add(k); }
  const auge = new T.Mesh(new T.SphereGeometry(0.0085, 12, 10), mat('#111', { r: 0.1 })); auge.position.set(0, 0.022, 0.027); m.kopf.add(auge);
};

// ---------- Planet Glibbon ----------
export function baueGlibbon(ctx) {
  const { scene, world, R, bau, Q } = ctx, X = 300, Z = 0, HALB = 27, g = new T.Group(), lose = new T.Group(); scene.add(g, lose);
  const anim = [], z0 = zufall(77);
  const W = gelaende(ctx, { x: X, z: Z, halb: HALB, boden: belag('putz', null, null, { color: '#2F7F86', roughness: 1 }) });
  const pad = { x: X, z: Z + 15 }, feld = baueLandefeld(scene, bau, pad.x, pad.z);
  const HAEUSER = [
    { name: 'Blubbs Haus', x: X - 14, z: Z - 5, farbe: '#C98BE8', dach: '#6A3FC0', neon: '#FF7BE5', boden: 'teppich' },
    { name: 'Weltraum-Café Zwirbel', x: X, z: Z - 12, farbe: '#7FD8E8', dach: '#E0568A', neon: '#FFE14D', boden: 'fliesen' },
    { name: 'Labor von Professor Knorps', x: X + 14, z: Z - 5, farbe: '#F2B45C', dach: '#1F8F86', neon: '#6DFFB0', boden: 'mosaik' },
  ].map(h => ({ ...h, r: 4.7 }));
  // Wege: Platz in der Mitte, von dort zu jeder Tür
  const wegM = belag('pflaster', null, null, { color: '#C9A5E8' }), flaeche = geo => { const m = new T.Mesh(meterUV(geo), wegM); m.receiveShadow = true; g.add(m); };
  const wege = [{ x0: X - 1, x1: X + 1, z0: Z - 8, z1: Z + 15 - FELD }, { x0: X - 14.9, x1: X + 14.9, z0: Z + 1.2, z1: Z + 2.8 }, { x0: X - 14.8, x1: X - 13.2, z0: Z - 1, z1: Z + 1.2 }, { x0: X + 13.2, x1: X + 14.8, z0: Z - 1, z1: Z + 1.2 }];
  wege.forEach((w, i) => flaeche(new T.PlaneGeometry(w.x1 - w.x0, w.z1 - w.z0).rotateX(-Math.PI / 2).translate((w.x0 + w.x1) / 2, 0.004 + i * 0.001, (w.z0 + w.z1) / 2)));

  const H = 2.7, DICK = 0.24, N = 12;
  function haus(h) {
    const wand = belag('fassade', null, null, { color: h.farbe }), dachA = mat(h.dach, { r: 0.3, m: 0.15 }), neon = mat(h.neon, { e: h.neon, ei: 1.5 }), hell = mat('#FFF7EC', { r: 0.9, zwei: 2 }); hell.side = T.BackSide;
    const L = 2 * (h.r + DICK / 2) * Math.tan(Math.PI / N), q = new T.Quaternion(), oben = new T.Vector3(0, 1, 0);
    const setz = (geo, m, a, y, quer = 0, ziel = g, vor = 0) => { const k = new T.Mesh(geo, m); k.position.set(h.x + Math.sin(a) * (h.r + vor) + Math.cos(a) * quer, y, h.z + Math.cos(a) * (h.r + vor) - Math.sin(a) * quer); k.rotation.y = a; k.castShadow = k.receiveShadow = true; ziel.add(k); return k; };
    const fest = (a, y, b, ho, quer = 0) => bau.kollider(h.x + Math.sin(a) * h.r + Math.cos(a) * quer, y, h.z + Math.cos(a) * h.r - Math.sin(a) * quer, b, ho, DICK, q.setFromAxisAngle(oben, a));
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2;
      if (i === 0) {                                    // Tür nach Süden: oben rund
        const s = new T.Shape(); s.moveTo(-L / 2, 0); s.lineTo(-0.7, 0); s.lineTo(-0.7, 1.55); s.absarc(0, 1.55, 0.7, Math.PI, 0, true); s.lineTo(0.7, 0); s.lineTo(L / 2, 0); s.lineTo(L / 2, H); s.lineTo(-L / 2, H);
        setz(meterUV(new T.ExtrudeGeometry(s, { depth: DICK, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -DICK / 2)), wand, a, 0);
        const w = L / 2 - 0.7; for (const k of [-1, 1]) fest(a, H / 2, w, H, k * (0.7 + w / 2)); fest(a, (2.2 + H) / 2, 1.4, H - 2.2);
        setz(new T.TorusGeometry(0.74, 0.045, 10, 30, Math.PI), neon, a, 1.55, 0, g, DICK / 2); for (const k of [-1, 1]) setz(new T.CylinderGeometry(0.045, 0.045, 1.55, 10), neon, a, 0.775, k * 0.74, g, DICK / 2);
      } else if (i % 2 === 0 && i !== 6) {              // rundes Fenster
        const s = new T.Shape([[-L / 2, 0], [L / 2, 0], [L / 2, H], [-L / 2, H]].map(p => new T.Vector2(...p))), r = 0.62, l = new T.Path(); l.absarc(0, 1.5, r, 0, Math.PI * 2, true); s.holes.push(l);
        setz(meterUV(new T.ExtrudeGeometry(s, { depth: DICK, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -DICK / 2)), wand, a, 0); fest(a, H / 2, L, H);
        setz(new T.TorusGeometry(r, 0.05, 10, 40), neon, a, 1.5, 0, g, DICK / 2); const gl = setz(new T.CircleGeometry(r, 36), glasMat(0.08), a, 1.5, 0, lose); gl.castShadow = false;
      } else { setz(meterUV(new T.BoxGeometry(L, H, DICK), 0, i), wand, a, H / 2); fest(a, H / 2, L, H); }
    }
    const boden = new T.Mesh(meterUV(new T.CircleGeometry(h.r, 48).rotateX(-Math.PI / 2)), belag(h.boden)); boden.position.set(h.x, 0.012, h.z); boden.receiveShadow = true; g.add(boden);
    // Kuppel-Dach (innen hohl)
    const kr = h.r + 0.5, kuppel = new T.SphereGeometry(kr, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1);
    const k1 = new T.Mesh(kuppel, dachA); k1.position.set(h.x, H, h.z); k1.castShadow = k1.receiveShadow = true; g.add(k1);
    const k2 = new T.Mesh(kuppel.clone().scale(0.985, 0.98, 0.985), hell); k2.position.copy(k1.position); lose.add(k2);
    const kante = new T.Mesh(new T.TorusGeometry(kr, 0.09, 12, 64).rotateX(Math.PI / 2), neon); kante.position.copy(k1.position); g.add(kante);
    { const grob = new T.SphereGeometry(kr, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1); world.createCollider(R.ColliderDesc.trimesh(new Float32Array(grob.attributes.position.array), new Uint32Array(grob.index.array)).setTranslation(h.x, H, h.z)); }
    for (let i = 0; i < 9; i++) { const w = i * 2.4, e = 0.35 + (i % 3) * 0.3, r = 0.28 + (i % 4) * 0.09, b = new T.Mesh(new T.SphereGeometry(r, 18, 10), neon); b.position.set(h.x + Math.cos(w) * Math.cos(e) * kr, H + Math.sin(e) * kr * 0.62, h.z + Math.sin(w) * Math.cos(e) * kr); b.scale.setScalar(1); b.scale.y = 0.45; b.lookAt(h.x, H - 3, h.z); b.rotateX(Math.PI / 2); g.add(b); }
    const mast = new T.Mesh(new T.CylinderGeometry(0.03, 0.06, 1.3, 10), mat('#D5DAE2', { r: 0.3, m: 0.8 })); mast.position.set(h.x, H + kr * 0.62 + 0.6, h.z); mast.castShadow = true; g.add(mast);
    const ball = new T.Mesh(new T.SphereGeometry(0.16, 20, 14), neon); ball.position.set(h.x, H + kr * 0.62 + 1.35, h.z); lose.add(ball); anim.push(t => { ball.scale.setScalar(1 + 0.15 * Math.sin(t * 3 + h.x)); });
    // Schwebende Lampe
    const lampe = new T.Mesh(new T.TorusGeometry(0.42, 0.06, 12, 40), mat('#FFF1C4', { e: 0xFFE2A0, ei: 2.2 })); lampe.rotation.x = Math.PI / 2; lose.add(lampe); anim.push(t => { lampe.position.set(h.x, 3.3 + Math.sin(t * 1.2 + h.x) * 0.12, h.z); lampe.rotation.z = t; });
  }
  HAEUSER.forEach(haus);

  // Blubberlampe: Glasröhre, in der bunte Kugeln steigen
  function blubber(x, z, f, y = 0) {
    const fuss = mat('#4A4470', { r: 0.4, m: 0.5 }), a = (geo, m, yy, e = g) => { const k = new T.Mesh(geo, m); k.position.set(x, y + yy, z); k.castShadow = true; e.add(k); return k; };
    a(new T.CylinderGeometry(0.17, 0.22, 0.2, 24), fuss, 0.1); a(new T.CylinderGeometry(0.1, 0.17, 0.12, 24), fuss, 1.36); const r = a(new T.CylinderGeometry(0.15, 0.15, 1.1, 24, 1, true), glasMat(0.1), 0.75, lose); r.castShadow = false;
    const m = mat(f, { e: f, ei: 1.2 }), kg = [0, 1, 2, 3].map(i => a(new T.SphereGeometry(0.05 + (i % 3) * 0.018, 16, 12), m, 0.5, lose)); anim.push(t => kg.forEach((k, i) => { const u = (t * 0.12 * (1 + i * 0.2) + i * 0.27) % 1; k.position.set(x + Math.sin(t + i * 2) * 0.045, y + 0.26 + u * 0.98, z + Math.cos(t * 0.8 + i) * 0.045); k.scale.y = 1.1 + Math.sin(t * 2 + i) * 0.2; }));
    bau.kollider(x, y + 0.7, z, 0.34, 1.4, 0.34);
  }
  const [A, B, C] = HAEUSER, sachen = (h, l) => { for (const o of l) bau.stelle({ ...o, x: h.x + o.x, z: h.z + o.z }, 0, -1, g); };
  sachen(A, [
    { typ: 'sofa', x: -2.7, z: -1.8, rot: 60 }, { typ: 'couchtisch', x: -1.0, z: -0.9 }, { typ: 'vase', x: -1.2, z: -0.9, y: 0.45 }, { typ: 'tasse', x: -0.7, z: -0.8, y: 0.45 }, { typ: 'teppich', x: -0.6, z: -0.4, farbe: '#8A5BB5', breite: 3, tiefe: 2.4 },
    { typ: 'esstisch', x: 2.4, z: 0.3, rot: 90 }, { typ: 'stuhl', x: 3.3, z: 0.3, rot: 270 }, { typ: 'stuhl', x: 1.5, z: 0.3, rot: 90 }, { typ: 'teller', x: 2.4, z: 0.6, y: 0.75 }, { typ: 'glas', x: 2.5, z: -0.1, y: 0.75 },
    { typ: 'regal', x: 0.0, z: -4.15, rot: 0 }, { typ: 'wecker', x: -0.25, z: -4.15, y: 1.8 }, { typ: 'vase', x: 0.25, z: -4.15, y: 1.8 }, { typ: 'kommode', x: 2.05, z: -3.4, rot: 330 }, { typ: 'vase', x: 2.05, z: -3.4, y: 0.85 }, { typ: 'napf', x: -2.8, z: 1.8 }, { typ: 'ball', x: 0.8, z: 1.6 }, { typ: 'katzenkissen', x: -1.9, z: 2.9 },
  ]); blubber(A.x - 3.6, A.z + 0.6, '#FF7BE5'); blubber(A.x + 3.1, A.z - 2.4, '#7BE0FF');
  sachen(B, [
    { typ: 'kuechenzeile', x: 0, z: -3.2, rot: 0 }, { typ: 'topf', x: -0.8, z: -3.2, y: 0.9 }, { typ: 'tasse', x: 0.6, z: -3.15, y: 0.9 }, { typ: 'tasse', x: 0.8, z: -3.2, y: 0.9 }, { typ: 'glas', x: 1.6, z: -3.2, y: 0.9 },
    { typ: 'esstisch', x: -2.3, z: 0.2, rot: 90 }, { typ: 'stuhl', x: -1.4, z: 0.2, rot: 270 }, { typ: 'stuhl', x: -3.2, z: 0.2, rot: 90 }, { typ: 'teller', x: -2.3, z: -0.1, y: 0.75 }, { typ: 'vase', x: -2.3, z: 0.4, y: 0.75 },
    { typ: 'esstisch', x: 2.3, z: 0.2, rot: 90 }, { typ: 'stuhl', x: 1.4, z: 0.2, rot: 90 }, { typ: 'stuhl', x: 3.2, z: 0.2, rot: 270 }, { typ: 'teller', x: 2.3, z: 0.4, y: 0.75 }, { typ: 'glas', x: 2.3, z: -0.1, y: 0.75 }, { typ: 'napf', x: 2.4, z: 2.6 },
  ]); blubber(B.x - 3.0, B.z + 2.6, '#FFB52E'); blubber(B.x + 3.65, B.z - 1.4, '#6DFFB0');
  // Labor: vorne der Arbeitsraum, hinten eine Geheimkammer hinter einer Katzenklappe
  const tw = C.z - 1.6, wm = mat('#FFE9C8', { r: 0.9, t: 'putz' }), kl = C.x + 2.4, tb = Math.sqrt((C.r - 0.05) ** 2 - 1.6 ** 2), kiste = (x0, x1, y0, y1, za, zb, m, fest = true) => bau.block(x0, x1, y0, y1, za, zb, m, { fest, ziel: g });
  kiste(C.x - tb, kl - 0.19, 0, H, tw - 0.08, tw + 0.08, wm); kiste(kl + 0.19, C.x + tb, 0, H, tw - 0.08, tw + 0.08, wm); kiste(kl - 0.19, kl + 0.19, 0.42, H, tw - 0.08, tw + 0.08, wm); kiste(kl - 0.22, kl + 0.22, 0.42, 0.46, tw - 0.1, tw + 0.1, mat('#6DFFB0', { e: '#6DFFB0', ei: 1.2 }), false);
  { const s = new T.Shape(); const n = 24, dh = z => (C.r + 0.5) * 0.61 * Math.sqrt(Math.max(0, 1 - (z * z + 1.6 * 1.6) / (C.r + 0.5) ** 2)); s.moveTo(-tb, 0); for (let i = 0; i <= n; i++) { const x = -tb + 2 * tb * i / n; s.lineTo(x, dh(x)); } s.lineTo(tb, 0); const m = new T.Mesh(meterUV(new T.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false })), wm); m.position.set(C.x, H, tw - 0.08); m.castShadow = m.receiveShadow = true; g.add(m); bau.kollider(C.x, H + 1, tw, 2 * tb, 2, 0.16); }
  sachen(C, [
    { typ: 'werkbank', x: -2.2, z: -1.0, rot: 0 }, { typ: 'glas', x: -2.8, z: -1.0, y: 0.9 }, { typ: 'glas', x: -2.4, z: -1.0, y: 0.9 }, { typ: 'glas', x: -1.6, z: -1.0, y: 0.9 }, { typ: 'schreibtisch', x: 3.2, z: 1.2, rot: 270 }, { typ: 'wecker', x: 3.2, z: 1.4, y: 0.75 }, { typ: 'buch', x: 3.2, z: 0.9, y: 0.75 },
    { typ: 'vase', x: 3.3, z: 1.0, y: 0.75 }, { typ: 'kiste', x: -3.3, z: 1.6 }, { typ: 'sessel', x: 1.8, z: 2.6, rot: 215 },
    { typ: 'truhe', x: 0, z: -3.9, rot: 0 }, { typ: 'schneekugel', x: 0, z: -3.9, y: 0.6 }, { typ: 'katzenkissen', x: -1.7, z: -2.9 }, { typ: 'wollknaeuel', x: 1.1, z: -3.2 }, { typ: 'vase', x: -0.7, z: -3.6 },
  ]); blubber(C.x + 0.4, C.z - 1.2, '#6DFFB0'); blubber(C.x - 2.9, C.z + 2.4, '#B78BFF'); blubber(C.x + 2.0, C.z - 3.4, '#FF7BE5');

  // ---------- Natur ----------
  const kristall = (x, z, s, f) => { const m = mat(f, { r: 0.12, m: 0.1, e: f, ei: 0.35, flach: 1 }); for (let i = 0; i < 6; i++) { const w = i * 1.05 + x, h = s * (0.6 + z0() * 0.9), k = new T.Mesh(new T.CylinderGeometry(0.01, 0.16 * s, h, 6).translate(0, h / 2, 0), m); k.position.set(x + Math.cos(w) * 0.2 * s, -0.03, z + Math.sin(w) * 0.2 * s); k.rotation.set(Math.sin(w) * 0.35, 0, -Math.cos(w) * 0.35); k.castShadow = true; g.add(k); } bau.kollider(x, s * 0.4, z, 0.6 * s, 0.8 * s, 0.6 * s); };
  const pilz = (x, z, h, r, f) => {
    const st = new T.Mesh(new T.LatheGeometry([[0.2, 0], [0.14, 0.25], [0.11, 0.6], [0.13, 1]].map(([a, b]) => new T.Vector2(a * (0.6 + r * 0.5), b * h)), 20), mat('#EFE3F7', { r: 0.7 })); st.position.set(x, 0, z); st.castShadow = st.receiveShadow = true; g.add(st);
    const hut = new T.Mesh(new T.LatheGeometry([[0, -0.03], [0.7, -0.08], [1, -0.06], [1.02, 0.02], [0.9, 0.2], [0.62, 0.38], [0.3, 0.47], [0, 0.5]].map(([a, b]) => new T.Vector2(a * r, b * r * 0.75)), 36), mat(f, { r: 0.35 })); hut.position.set(x, h, z); hut.castShadow = hut.receiveShadow = true; g.add(hut);
    const pm = mat('#FFF7C9', { e: 0xFFF0A0, ei: 0.9 }); for (let i = 0; i < 9; i++) { const w = i * 2.4, e = 0.25 + (i % 3) * 0.24, a = r * (1 - e * e * 0.9), p = new T.Mesh(new T.SphereGeometry(r * (0.07 + (i % 3) * 0.025), 12, 8), pm); p.position.set(x + Math.cos(w) * a * 0.93, h + r * 0.75 * (0.08 + e * 0.5), z + Math.sin(w) * a * 0.93); g.add(p); }
    bau.kollider(x, h / 2, z, 0.3 * r + 0.14, h, 0.3 * r + 0.14);
    // Hut: drei Stufen übereinander → man kann draufspringen
    for (const [a, y0, y1] of [[0.98, -0.06, 0.13], [0.74, 0.13, 0.3], [0.45, 0.3, 0.38]]) world.createCollider(R.ColliderDesc.cylinder((y1 - y0) * r * 0.75 / 2, a * r).setTranslation(x, h + (y0 + y1) / 2 * r * 0.75, z));
  };
  // Pilz-Treppe: immer höher hüpfen
  for (const [x, z, h, r, f] of [[8, 7, 0.65, 0.8, '#FF5C8A'], [9.9, 8.3, 1.4, 0.95, '#FFB52E'], [12, 7.6, 2.15, 1.15, '#8A5BE0'], [14.2, 9.4, 2.95, 1.5, '#FF5C8A'], [-8.5, 7.5, 0.7, 0.9, '#8A5BE0'], [-11, 9.6, 1.5, 1.2, '#FF5C8A'], [-20, 6, 3.2, 1.9, '#FFB52E'], [22, -16, 3.6, 2.1, '#FF5C8A'], [-7, -17, 2.6, 1.5, '#FFB52E'], [8, -19, 3.0, 1.7, '#8A5BE0'], [-22, -15, 2.8, 1.7, '#8A5BE0'], [21, 4, 1.2, 1.0, '#FFB52E'], [-6.5, 21, 2.2, 1.3, '#FF5C8A'], [18, 20, 3.2, 1.8, '#8A5BE0']]) pilz(X + x, Z + z, h, r, f);
  for (const [x, z, s, f] of [[-7.5, -1.5, 1.2, '#59E0FF'], [7.4, -1.6, 1.1, '#FF7BE5'], [-23, -2, 1.8, '#59E0FF'], [23, 12, 1.7, '#B78BFF'], [-16, 17, 1.6, '#FF7BE5'], [6, 22, 1.3, '#59E0FF'], [-13, -20, 1.8, '#B78BFF'], [16, -22, 1.6, '#59E0FF'], [-20, 21, 1.2, '#6DFFB0'], [4.6, -20.5, 1, '#FF7BE5']]) kristall(X + x, Z + z, s, f);
  // Kristall-Höhle: ein Versteck
  const hx = X - 21, hz = Z + 13; for (const [dx, dz, s] of [[-0.9, 0, 1.6], [0, -0.95, 1.7], [0.95, -0.2, 1.5], [-0.7, 0.8, 1.2]]) kristall(hx + dx, hz + dz, s, '#6DFFB0');
  // Laternen am Weg
  for (const [x, z] of [[-1.7, 8.5], [1.7, 5], [-6, 3.4], [6, 3.4], [-11.6, 3.4], [11.6, 3.4], [1.7, -5.5]]) { const st = new T.Mesh(new T.CylinderGeometry(0.035, 0.06, 2, 10), mat('#4A4470', { r: 0.4, m: 0.5 })); st.position.set(X + x, 1, Z + z); st.castShadow = true; g.add(st); const l = new T.Mesh(new T.SphereGeometry(0.17, 20, 14), mat('#B8FFF0', { e: 0x7DFFE4, ei: 1.8 })); l.position.set(X + x, 2.12, Z + z); g.add(l); bau.kollider(X + x, 1, Z + z, 0.12, 2, 0.12); }
  // Ringe am Horizont: Hügel, die man nur sieht
  for (let i = 0; i < 26; i++) { const w = i / 26 * 6.283, r = 46 + z0() * 22, s = 7 + z0() * 9, m = new T.Mesh(steinGeo(s, 100 + i, 2), mat(['#5B3F9E', '#3A5F9E', '#2F7F86'][i % 3], { r: 1 })); m.position.set(X + Math.cos(w) * r, -s * 0.35, Z + Math.sin(w) * r); g.add(m); }
  // UFOs: eins parkt, eins fliegt herum
  const ufo = () => { const u = new T.Group(), a = (geo, m, y) => { const k = new T.Mesh(geo, m); k.position.y = y; k.castShadow = true; u.add(k); return k; }; a(new T.LatheGeometry([[0, -0.22], [0.5, -0.2], [1.25, 0], [1.3, 0.05], [1.2, 0.1], [0.55, 0.26], [0, 0.28]].map(p => new T.Vector2(...p)), 44), mat('#C9D2E0', { r: 0.2, m: 0.85 }), 0); a(new T.SphereGeometry(0.52, 28, 14, 0, 6.2832, 0, 1.571), glasMat(0.15), 0.24).castShadow = false; for (let i = 0; i < 10; i++) { const w = i / 10 * 6.283, l = a(new T.SphereGeometry(0.075, 12, 8), mat(['#FF5C8A', '#FFE14D', '#6DFFB0'][i % 3], { e: ['#FF5C8A', '#FFE14D', '#6DFFB0'][i % 3], ei: 2 }), 0.06); l.position.x = Math.cos(w) * 1.13; l.position.z = Math.sin(w) * 1.13; } lose.add(u); return u; };
  const u1 = ufo(), u2 = ufo(); u1.position.set(X - 6.2, 0.62, Z - 13.4); bau.kollider(u1.position.x, 0.6, u1.position.z, 1.9, 0.4, 1.9); anim.push(t => { u1.position.y = 0.62 + Math.sin(t * 1.5) * 0.03; u1.rotation.y = t * 0.3; const w = t * 0.16; u2.position.set(X + Math.cos(w) * 23, 9 + Math.sin(t * 0.7) * 1.2, Z + Math.sin(w) * 21); u2.rotation.set(Math.sin(w) * 0.2, t, -Math.cos(w) * 0.2); });
  verkleben(g);
  const gras = new Gras(scene, W, [W], [...wege, { x0: pad.x - FELD, x1: pad.x + FELD, z0: pad.z - FELD, z1: pad.z + FELD }, ...HAEUSER.flatMap(h => kreisStreifen(h.x, h.z, h.r + 0.1))], Q.gras, ['0.03, 0.10, 0.16', '0.30, 0.16, 0.46']);

  world.step();
  const P = { groesse: [2 * HALB, 2 * HALB], ursprung: [W.x0, W.z0], etagen: [{ id: 'boden', name: 'Glibbon', y: 0, objekte: [], raeume: [] }] };
  const netz = baueWegnetz(P, world, R); netz.sperren(pad.x, pad.z, 1.1);
  const al = (art, name, h, runde) => new Babulya(scene, world, R, netz, P, { typ: 'alien', emoji: '👽', name, etage: 'boden', x: h.x + 0.4, z: h.z + 1.4, runde: runde.map(([x, z]) => ['boden', X + x, Z + z]), modell: baueAlien(art), sprueche: ALIEN_SPRUCH });
  const bewohner = [al(0, 'Blubb', A, [[-14, -4], [-13.6, 2], [-15.5, -6.5], [0, 2]]), al(1, 'Zwirbel', B, [[0, -13.6], [0.6, -10.4], [0, -2], [1.4, -14]]), al(2, 'Professor Knorps', C, [[13.6, -3.4], [15.6, -3], [14, 2], [4, 2]])];
  const maeuse = [new Maus(scene, netz, P, { etage: 'boden', x: A.x - 0.9, z: A.z - 4.57, rot: 0, farben: ['#4FC9B0', '#D6FFF2'], umbau: alienMaus }), new Maus(scene, netz, P, { etage: 'boden', x: B.x + 4.84, z: B.z, rot: 90, farben: ['#B678F0', '#F3DCFF'], umbau: alienMaus })];
  const hunde = [new Hund(scene, world, R, netz, P, { etage: 'boden', x: X + 4, z: Z + 4, runde: [[4, 4], [-5, 4.5], [0, -3], [9, 1.8], [-9, 1.8]].map(([x, z]) => [X + x, Z + z]), umbau: alienHund }), new Hund(scene, world, R, netz, P, { etage: 'boden', x: X - 12, z: Z + 4, runde: [[-12, 4], [-17, 2], [-4, 11], [-8, -10]].map(([x, z]) => [X + x, Z + z]), umbau: alienHund })];
  const himmel = planetenHimmel(scene, { oben: '#0B0824', mitte: '#3A1F6E', horizont: '#E58AC0', monde: [{ d: [-0.55, 0.42, -0.72], r: 0.17, f: '#FFB37A' }, { d: [0.5, 0.62, -0.6], r: 0.07, f: '#8FE8FF' }, { d: [0.8, 0.35, 0.5], r: 0.05, f: '#5FA8FF' }] });
  return {
    id: 'glibbon', x: X, z: Z, pad, feld, netz, bewohner, maeuse, hunde, himmel, gras, schwerkraft: 0.8,
    licht: { sonne: '#FFE3F2', nebel: '#8E5FA8', nah: 26, fern: 105, umgebung: umgebungsBild('.05, .16, .19', '.95, .6, .85', '.3, .24, .62', '1., .9, .95') },
    verstecke: [{ name: 'in der Kristall-Höhle', x0: hx - 0.6, x1: hx + 0.6, z0: hz - 0.6, z1: hz + 0.8, y: 0 }],
    schatz: [],
    ort(p) {
      const h = HAEUSER.find(h => imKreis(p, h) && p.y < H + 0.3);
      if (h === C && p.z < tw) return { name: 'Glibbon · Knorps’ Geheimlabor', raum: { name: 'Knorps’ Geheimlabor', geheim: true }, haus: { name: 'Glibbon' } };
      if (h) return { name: 'Glibbon · ' + h.name, raum: { name: h.name }, haus: { name: 'Glibbon' } };
      return { name: 'Glibbon · ' + (Math.max(Math.abs(p.x - pad.x), Math.abs(p.z - pad.z)) < FELD ? 'Landeplatz' : 'Lila Wiese') };
    },
    schritt(zeit) { for (const a of anim) a(zeit); feld.blinken(zeit, false); },
  };
}

// ---------- Goldplanet Aurelia ----------
export function baueAurelia(ctx) {
  const { scene, world, R, bau } = ctx, X = 600, Z = 0, HALB = 25, g = new T.Group(); scene.add(g);
  const z0 = zufall(4711), anim = [];
  const goldM = (f = '#F2B233', r = 0.32, m = 0.85) => mat(f, { r, m, e: 0x5A3200, ei: 0.35 }), fels = mat('#D9962B', { r: 0.38, m: 0.75, e: 0x4A2800, ei: 0.4, flach: 1 }), hell = goldM('#FFD562', 0.2, 0.95), dunkel = goldM('#B87420', 0.45, 0.7);
  const W = gelaende(ctx, { x: X, z: Z, halb: HALB, boden: belag('naturstein', null, null, { color: '#FFC24A', metalness: 0.55, roughness: 0.42, emissive: '#3A2000', emissiveIntensity: 0.6 }) });
  const pad = { x: X, z: Z + 14 }, feld = baueLandefeld(scene, bau, pad.x, pad.z), orte = [];       // orte = hier kann Schmuck liegen
  const add = (geo, m, x, y, z) => { const k = new T.Mesh(geo, m); k.position.set(X + x, y, Z + z); k.castShadow = k.receiveShadow = true; g.add(k); return k; };
  // Tempel: Stufen, Säulen, Dach, in der Mitte ein Podest
  const TZ = -11, K = (x0, x1, y0, y1, za, zb, m) => bau.block(X + x0, X + x1, y0, y1, Z + za, Z + zb, m, { ziel: g });
  for (let i = 0; i < 3; i++) K(-5 + i * 0.45, 5 - i * 0.45, i * 0.16, (i + 1) * 0.16, TZ - 4 + i * 0.45, TZ + 4 - i * 0.45, i % 2 ? dunkel : goldM());
  const saeule = (x, z, h, y = 0, r = 0.26) => { add(new T.CylinderGeometry(r, r * 1.12, h, 20), hell, x, y + h / 2, z); for (const yy of [0.08, h - 0.08]) add(new T.CylinderGeometry(r * 1.5, r * 1.5, 0.16, 24), goldM(), x, y + yy, z); bau.kollider(X + x, y + h / 2, Z + z, r * 1.8, h, r * 1.8); };
  for (const x of [-3.4, -1.15, 1.15, 3.4]) for (const z of [-2.7, 2.7]) saeule(x, TZ + z, 3, 0.48); for (const x of [-3.4, 3.4]) saeule(x, TZ, 3, 0.48);
  K(-4.1, 4.1, 3.48, 3.75, TZ - 3.3, TZ + 3.3, goldM());
  { const s = new T.Shape([[-4.3, 0], [4.3, 0], [0, 1.7]].map(p => new T.Vector2(...p))); add(new T.ExtrudeGeometry(s, { depth: 6.8, bevelEnabled: false }), hell, 0, 3.75, TZ - 3.4); }
  K(-0.8, 0.8, 0.48, 1.1, TZ - 0.8, TZ + 0.8, dunkel); orte.push([0, 1.1, TZ, 'krone'], [-2.4, 0.48, TZ - 1.6], [2.5, 0.48, TZ + 1.2], [2.3, 0.48, TZ - 1.8]);
  // Goldene Katzenstatue vor dem Tempel
  const kz = -4.8; K(-0.7, 0.7, 0, 0.7, kz - 0.7, kz + 0.7, goldM()); { const k = (r, x, y, z, sx = 1, sy = 1, sz = 1) => { add(new T.SphereGeometry(r, 28, 20), hell, x, y, kz + z).scale.set(sx, sy, sz); }; k(0.42, 0, 1.1, -0.08, 0.95, 1.1, 1); k(0.3, 0, 1.5, 0.05, 0.9, 1.15, 0.9); k(0.32, 0, 2.05, 0.1, 1.05, 0.95, 0.95); for (const s of [-1, 1]) { const o = add(new T.ConeGeometry(0.12, 0.26, 4), hell, s * 0.2, 2.38, kz + 0.08); o.rotation.z = -s * 0.25; k(0.045, s * 0.12, 2.1, 0.38); add(new T.SphereGeometry(0.05, 14, 10), mat('#1FBF6A', { r: 0.08, e: '#1FBF6A', ei: 0.7 }), s * 0.12, 2.1, kz + 0.38); k(0.1, s * 0.16, 0.8, 0.36, 1, 0.8, 1.4); } bau.kollider(X, 1.5, Z + kz, 0.8, 1.7, 0.8); }
  // Felsen, Münzstapel und Kristalle
  const FELS = [[-9, 3, 1.4], [9.5, 1, 1.7], [-14, -6, 2.2], [14, -9, 2.3], [-17, 8, 1.9], [17, 9, 1.8], [-8, -18, 2], [9, -20, 1.8], [-20, -16, 2.4], [20, -18, 2.2], [-10, 18, 1.5], [11, 19, 1.6], [21, -3, 1.6], [-21, 0, 1.4]];
  FELS.forEach(([x, z, s], i) => { add(steinGeo(s, 300 + i), fels, x, s * 0.35, z); add(steinGeo(s * 0.45, 340 + i), fels, x + s * 1.05, s * 0.15, z + s * 0.5); world.createCollider(R.ColliderDesc.ball(s * 0.86).setTranslation(X + x, s * 0.3, Z + z)); });
  // hinter jedem zweiten Felsen versteckt sich etwas
  for (const i of [0, 2, 3, 5, 6, 8, 9, 11]) { const [x, z, s] = FELS[i], l = Math.hypot(x, z - 14), q = (s + 0.75) / l; orte.push([x + x * q, 0, z + (z - 14) * q]); }
  const stapel = (x, z, n) => { for (let i = 0; i < n; i++) add(new T.CylinderGeometry(0.55, 0.55, 0.13, 32), i % 2 ? hell : goldM(), x + (z0() - 0.5) * 0.1, 0.07 + i * 0.14, z + (z0() - 0.5) * 0.1); bau.kollider(X + x, n * 0.07, Z + z, 0.95, n * 0.14, 0.95); };
  // Münztürme zum Hochspringen (auf Aurelia ist man leicht!)
  for (const [x, z, n] of [[6, 6, 5], [7.7, 5, 11], [9.6, 5.8, 17], [11.4, 4.6, 24], [-6, 7, 4], [-7.6, 6, 9], [-13, 1.5, 6], [15, 0, 5], [4, -17, 6], [-3.6, 4, 3]]) stapel(x, z, n);
  orte.push([11.4, 24 * 0.14, 4.6, 'stern'], [-7.6, 9 * 0.14, 6]);
  // Goldbäume mit Münzen statt Blättern
  const muenze = new T.CylinderGeometry(0.17, 0.17, 0.025, 18);
  for (const [x, z, h] of [[-5, 0.5, 2.6], [5, 0, 2.9], [-16, 14, 3.2], [15, 15, 3], [-12, -13, 3.3], [13, -15, 3], [0, -20, 3.2], [-20, -8, 2.8]]) { add(new T.CylinderGeometry(0.09, 0.17, h, 12), dunkel, x, h / 2, z); bau.kollider(X + x, h / 2, Z + z, 0.28, h, 0.28); for (let i = 0; i < 46; i++) { const y = 1 - 2 * (i + 0.5) / 46, w = i * 2.4, r = Math.sqrt(1 - y * y); const m = add(muenze, i % 3 ? hell : goldM(), x + Math.cos(w) * r * 1.05, h + 0.3 + y * 0.85, z + Math.sin(w) * r * 1.05); m.rotation.set(z0() * 3, z0() * 3, z0() * 3); } }
  for (let i = 0; i < 40; i++) { const w = z0() * 6.283, r = 6 + z0() * 18, x = Math.cos(w) * r, z = Math.sin(w) * r; if (Math.max(Math.abs(x), Math.abs(z - 14)) < FELD + 1 || (Math.abs(x) < 5.5 && Math.abs(z - TZ) < 4.6)) continue; const m = add(muenze, hell, x, 0.03, z); m.rotation.set(z0() * 0.5, 0, z0() * 0.5); }
  for (let i = 0; i < 24; i++) { const w = i / 24 * 6.283, r = 44 + z0() * 20, s = 6 + z0() * 10; add(steinGeo(s, 500 + i, 2), fels, Math.cos(w) * r, -s * 0.3, Math.sin(w) * r); }
  verkleben(g);
  orte.push([-3, 0, 1.5, 'ring'], [3.2, 0, 8.4, 'muenze'], [-18, 0, 3], [18.5, 0, 4.5], [0, 0, -17.6], [-2, 0, -22]);

  // Der Schmuck: dreht sich und funkelt. Bei jeder Landung liegt wieder überall etwas
  const lose = new T.Group(); scene.add(lose); let schatz = [];
  const strahlM = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying float vY; void main() { vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vY; void main() { gl_FragColor = vec4(vec3(1., .82, .4) * pow(1. - vY, 1.6) * .13, 1.); }' });
  const strahlG = new T.CylinderGeometry(0.13, 0.2, 1.7, 20, 1, true).translate(0, 0.85, 0);
  // zusammen gespielt: mit derselben «runde» liegt auf jedem Gerät dasselbe (js/welt.js)
  let runde;
  function verteilen(neueRunde) {
    runde = neueRunde; const los = runde ? zufall(runde) : Math.random; if (runde) los();   // der erste Wurf ist zu vorhersehbar
    lose.clear(); schatz = orte.map(([x, y, z, art], i) => {
      const id = art || SCHMUCK[Math.floor(los() * SCHMUCK.length)].id, m = new T.Group(); m.add(baueSchmuck(id)); m.position.set(X + x, y + 0.26, Z + z);
      const s = new T.Mesh(strahlG, strahlM); s.position.set(X + x, y, Z + z); s.renderOrder = 6; lose.add(m, s); return { id, m, s, x: X + x, y, z: Z + z, i, da: true };
    });
  }
  world.step();
  const P = { groesse: [2 * HALB, 2 * HALB], ursprung: [W.x0, W.z0], etagen: [{ id: 'boden', name: 'Aurelia', y: 0, objekte: [], raeume: [] }] };
  const netz = baueWegnetz(P, world, R); netz.sperren(pad.x, pad.z, 1.1);
  const himmel = planetenHimmel(scene, { oben: '#05060F', mitte: '#1E1630', horizont: '#D98A3A', monde: [{ d: [0.35, 0.4, -0.85], r: 0.13, f: '#B78BFF' }, { d: [-0.75, 0.5, -0.4], r: 0.05, f: '#5FA8FF' }] });
  return {
    id: 'aurelia', x: X, z: Z, pad, feld, netz, bewohner: [], maeuse: [], hunde: [], himmel, gras: null, verstecke: [], schwerkraft: 0.5, verteilen,
    licht: { sonne: '#FFE9C0', nebel: '#A8703A', nah: 30, fern: 110, umgebung: umgebungsBild('.5, .3, .08', '1.15, .72, .3', '.12, .1, .2', '1.3, 1.1, .8') },
    get schatz() { return schatz; }, get runde() { return runde; },
    nehmen(s) { s.da = false; lose.remove(s.m, s.s); },
    ort(p) { const r = Math.abs(p.x - X) < 4.2 && Math.abs(p.z - Z - TZ) < 3.6; return { name: 'Aurelia · ' + (r ? 'Goldtempel' : Math.max(Math.abs(p.x - pad.x), Math.abs(p.z - pad.z)) < FELD ? 'Landeplatz' : 'Goldwüste') }; },
    schritt(zeit) { for (const s of schatz) if (s.da) { s.m.rotation.y = zeit * 1.4 + s.i; s.m.position.y = s.y + 0.26 + Math.sin(zeit * 2 + s.i) * 0.04; } feld.blinken(zeit, false); },
  };
}

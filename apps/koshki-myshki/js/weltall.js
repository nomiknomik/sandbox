// Der Flug: ein eigener kleiner Weltraum mit Erde, Glibbon, Aurelia, Sonne, Jupiter und Saturn.
// Joystick lenkt, ⤒ = Turbo. Tippt man unten einen Planeten an, fliegt der Autopilot hin.
import * as THREE from '../vendor/three.js';
import { mat } from './modelle.js';
import { STERNE_GLSL } from './planeten.js';
import { UMLAUF, neuerUmlauf, umlaufRegel, kreisen } from './umlauf.js';
import { TOTE_ZONE } from './steuerregeln.js';
const T = THREE;

// art: 0 = Land und Meer, 1 = Streifen (Gasplanet), 2 = Gold
export const ZIELE = {
  erde:    { name: 'Erde', emoji: '🌍', p: [0, 0, 0], r: 44, f: ['#0E3F9C', '#2E9A3E', '#D9C98A'], art: 0, wolken: 0.9, luft: '#6FB8FF' },
  glibbon: { name: 'Glibbon', emoji: '👽', p: [150, 18, -110], r: 38, f: ['#5A2FB0', '#20B8A0', '#FF7BC8'], art: 0, wolken: 0.35, luft: '#E07BFF' },
  aurelia: { name: 'Aurelia', emoji: '👑', p: [-135, -12, -150], r: 34, f: ['#8A5208', '#F2AE2E', '#FFE79A'], art: 2, wolken: 0, luft: '#FFC04D' },
};
const DEKO = [
  { name: 'Jupiter', p: [60, 60, -330], r: 80, f: ['#B9794E', '#F0DDBE', '#D8A070'], art: 1, wolken: 0, luft: '#FFD9A8', text: '🪐 Das ist Jupiter. Er ist ganz aus Gas – da kann man nicht landen!' },
  { name: 'Saturn', p: [-250, 45, 60], r: 58, f: ['#C9A66B', '#F3E2B8', '#DDBF85'], art: 1, wolken: 0, luft: '#FFEFC0', ring: true, text: '🪐 Das ist Saturn mit seinen Ringen aus Eis. Auch er ist aus Gas – landen geht nicht!' },
  { name: 'Sonne', p: [330, 130, 240], r: 95, sonne: true, text: '☀️ Autsch, heiß! Das ist die Sonne – lieber nicht näher ran!' },
];
const SONNE = new T.Vector3(330, 130, 240).normalize();

function kugel(z) {
  const m = new T.ShaderMaterial({ uniforms: { uZeit: { value: 0 }, u1: { value: new T.Color(z.f[0]) }, u2: { value: new T.Color(z.f[1]) }, u3: { value: new T.Color(z.f[2]) }, uL: { value: new T.Color(z.luft) }, uS: { value: SONNE }, uW: { value: z.wolken }, uNah: { value: 0 } },
    vertexShader: 'varying vec3 vN, vO, vP; void main() { vO = normalize(position); vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: STERNE_GLSL + `varying vec3 vN, vO, vP; uniform float uZeit, uW, uNah; uniform vec3 u1, u2, u3, uL, uS;
      void main() { vec3 n = normalize(vN), v = normalize(cameraPosition - vP), o = normalize(vO); float glanz = 0.; vec3 c;
        ${z.art === 1 ? `float w = fb3(vec3(o.x * 3., o.y * 7., o.z * 3.) + vec3(uZeit * .01, 0., 0.)); float b = sin(o.y * 24. + w * 5.) * .5 + .5; c = mix(u1, u2, smoothstep(.15, .85, b)); c = mix(c, u3, fb3(o * vec3(5., 22., 5.)) * .7);
          float fl = length((o - normalize(vec3(.55, -.32, .77))) * vec3(1., 2., 1.)); c = mix(c, vec3(.62, .2, .1), smoothstep(.24, .16, fl) * ${z.ring ? '0.' : '1.'});`
        : `float h = fb3(o * 2.3 + 3.) * .75 + fb3(o * 7.) * .25; float fein = 0.; if (uNah > 0.) { fein = fb3(o * 24.) - .47; h += fein * .07 * uNah; }   // nah dran: zerfranste Küsten und kleine Inseln
          float land = smoothstep(.485, .505, h); c = mix(u1 * (.7 + h * .7), mix(u2, u3, smoothstep(.53, .68, h)), land); glanz = ${z.art === 2 ? '1.3' : '(1. - land) * .7'};
          c = mix(c, vec3(${z.art === 2 ? '1., .93, .7' : '.95'}), smoothstep(.8, .9, abs(o.y) + (h - .5) * .5));
          if (uNah > 0.) {
            float berg = fb3(o * 15.), schatten = (berg - fb3((o + vec3(.012, .008, 0.)) * 15.)) * 5.;          // Berge: eine Seite hell, eine dunkel
            float wald = smoothstep(.5, .56, fb3(o * 42. + 9.)), fluss = smoothstep(.018, .004, abs(fb3(o * 9. + 21.) - .47));
            vec3 nahland = c * (1. + clamp(schatten, -.55, .55) + fein * .9) * mix(1., .62, wald);
            nahland = mix(nahland, u1 * 1.3, fluss * ${z.art === 2 ? '.5' : '.85'}); nahland = mix(nahland, vec3(.93, .95, 1.), smoothstep(.62, .68, berg) * .8);   // Flüsse und Schneegipfel
            vec3 p = o * 17., i = floor(p); float zu = h3(i + 5.), rk = length(fract(p) - .5 - (vec3(h3(i + 1.), h3(i + 2.), h3(i + 3.)) - .5) * .3) / (.12 + zu * .2);
            float krater = step(.55, zu) * ${z === ZIELE.erde ? '0.' : '1.'}; nahland *= 1. - krater * .4 * smoothstep(1., .6, rk); nahland += krater * u3 * .35 * smoothstep(.25, 0., abs(rk - 1.));
            vec3 nahmeer = c * (1. + (fb3(o * 70. + vec3(uZeit * .08)) - .47) * .9) + u2 * .2 * smoothstep(.44, .485, h);                  // Wellen und helles flaches Wasser
            c = mix(c, mix(nahmeer, nahland, land), uNah);
          }
          float k = fb3(o * 3.1 + vec3(uZeit * .02, 0., 5.)) * .6 + fb3(o * 9. + vec3(uZeit * .03)) * .4; c = mix(c, vec3(1.), smoothstep(.5, .68, k + (uNah > 0. ? (fb3(o * 34.) - .47) * .22 : 0.)) * uW * (1. - .3 * uNah));`}
        float li = max(dot(n, uS), 0.); vec3 r = reflect(-uS, n); c = c * (li * (1.5 - .35 * uNah) + .11 + .25 * uNah) + vec3(1., .92, .75) * pow(max(dot(r, v), 0.), 26.) * glanz * step(.001, li) * (1. - .65 * uNah);
        ${z.art === 0 ? `if (uNah > 0.) { vec3 p = o * 190.; p += n3(p * .7) * 1.3; float stadt = step(.68, h3(floor(p))) * smoothstep(.42, .12, length(fract(p) - .5)) * smoothstep(.5, .56, fb3(o * 13. + 2.)) * step(.5, fb3(o * 2.3 + 3.)); c += vec3(1.3, .9, .4) * stadt * smoothstep(.15, 0., li) * uNah; }   // Lichter in der Nacht` : ''}
        float ra = pow(1. - max(dot(n, v), 0.), 2.6); c += uL * ra * (li * 1.5 + .12); gl_FragColor = vec4(c, 1.); }` });
  return new T.Mesh(new T.SphereGeometry(z.r, 128, 96), m);
}
// Heiligenschein (Luft-Hülle) um eine Kugel
function schein(r, farbe, staerke, weit) {
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: { uF: { value: new T.Color(farbe).multiplyScalar(staerke) } },
    vertexShader: 'varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 vN, vV; uniform vec3 uF; void main() { float a = pow(max(-dot(normalize(vN), normalize(vV)), 0.), 2.4); gl_FragColor = vec4(uF * a, 1.); }' });
  return new T.Mesh(new T.SphereGeometry(r * weit, 48, 32), m);
}

export class Weltall {
  constructor(rakete, umgebung) {
    const s = this.szene = new T.Scene(); this.kamera = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.5, 1500);
    this.rakete = rakete; this.halter = new T.Group(); this.halter.scale.setScalar(0.84); s.add(this.halter);
    s.environment = umgebung; s.environmentIntensity = 0.7;
    const l = new T.DirectionalLight('#FFF1DA', 4.2); l.position.copy(SONNE); s.add(l, new T.HemisphereLight('#7F9BFF', '#2A1E50', 0.7));
    this.hm = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 50., 1.); gl_Position = p.xyww; }', fragmentShader: STERNE_GLSL + 'varying vec3 vD; void main() { gl_FragColor = vec4(weltraum(normalize(vD)), 1.); }' });
    const h = new T.Mesh(new T.SphereGeometry(1, 32, 20), this.hm); h.frustumCulled = false; h.renderOrder = -10; s.add(h);
    this.orte = [...Object.entries(ZIELE).map(([id, z]) => ({ id, ...z })), ...DEKO].map(z => {
      const p = new T.Vector3(...z.p); let k;
      if (z.sonne) { k = new T.Mesh(new T.SphereGeometry(z.r, 48, 32), new T.MeshBasicMaterial({ color: new T.Color(9, 6.2, 2.6) })); const g = schein(z.r, '#FFB347', 1.6, 1.7); g.position.copy(p); s.add(g); }
      else { k = kugel(z); const g = schein(z.r, z.luft, 0.55, z.id ? 1.07 : 1.13); g.position.copy(p); s.add(g); }
      k.position.copy(p); k.rotation.z = 0.25; s.add(k);
      if (z.ring) { const g = new T.RingGeometry(z.r * 1.3, z.r * 2.2, 120, 1), q = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, (Math.hypot(q.getX(i), q.getY(i)) / z.r - 1.3) / 0.9, 0);
        const m = new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: STERNE_GLSL + 'varying vec2 vU; void main() { float a = n3(vec3(vU.x * 26., 1., 2.)) * .7 + n3(vec3(vU.x * 90., 3., 2.)) * .3; a *= smoothstep(0., .05, vU.x) * smoothstep(1., .93, vU.x) * (1. - smoothstep(.025, .01, abs(vU.x - .62))); gl_FragColor = vec4(vec3(.95, .82, .6) * (.5 + a), a * .85); }' });
        const r = new T.Mesh(g, m); r.position.copy(p); r.rotation.set(1.25, 0.25, 0); s.add(r); }
      return { ...z, p, k };
    });
    // Asteroiden und Staubteilchen (damit man das Tempo spürt)
    const st = mat('#8A8078', { r: 1, flach: 1 }), ag = new T.IcosahedronGeometry(1, 0), im = new T.InstancedMesh(ag, st, 90), M = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), e = new T.Vector3();
    for (let i = 0; i < 90; i++) { const w = i * 2.4, r = 70 + (i * 37 % 100); v.set(10 + Math.cos(w) * r, (i * 53 % 40) - 20, -75 + Math.sin(w) * r); for (const o of this.orte) if (v.distanceTo(o.p) < o.r + 14) v.y += 45; q.setFromEuler(new T.Euler(i, i * 2, i * 3)); const g = 0.5 + (i * 29 % 20) / 9; e.set(g, g * 0.75, g * 1.2); im.setMatrixAt(i, M.compose(v, q, e)); } im.frustumCulled = false; s.add(im);
    const N = 500, sp = new Float32Array(N * 3).map(() => Math.random()), sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
    this.staubM = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uM: { value: new T.Vector3() }, uG: { value: 2 } }, vertexShader: 'uniform vec3 uM; uniform float uG; varying float vA; void main() { vec3 g = vec3(90.); vec3 p = mod(position * g - uM, g) - g * .5 + uM; vec4 k = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * k; float d = -k.z; vA = smoothstep(45., 20., d) * smoothstep(1., 5., d); gl_PointSize = uG * clamp(26. / max(d, 1.), 1., 4.); }', fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(vec3(.65, .78, 1.) * smoothstep(.5, .1, length(gl_PointCoord - .5)) * vA * .7, 1.); }' });
    const staub = new T.Points(sg, this.staubM); staub.frustumCulled = false; s.add(staub);
    this.pos = new T.Vector3(); this.dir = new T.Quaternion(); this.kPos = new T.Vector3(); this.ziel = null; this.tempo = 0; this.gesagt = {}; this.roll = 0;
  }
  groesse() { this.kamera.aspect = innerWidth / innerHeight; this.kamera.fov = innerWidth < innerHeight ? 78 : 60; this.kamera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * (innerWidth < innerHeight ? 0.12 : 0.23), innerWidth, innerHeight); }   // Bild nach oben schieben, damit die Knöpfe die Rakete nicht verdecken
  // Abheben von einem Planeten: ein Stück darüber, Nase zur Mitte des Sonnensystems
  beginne(id) {
    const o = this.orte.find(q => q.id === id), weg = new T.Vector3(8, 6, -75).sub(o.p).setY(0).normalize();
    this.pos.copy(o.p).addScaledVector(weg, o.r + 13).add(new T.Vector3(0, 6, 0)); this.gier = Math.atan2(weg.x, weg.z); this.nick = 0; this.roll = 0; this.ziel = null; this.tempo = 12; this.von = id; this.weg = false; this.umlauf = neuerUmlauf(id); this.oben = new T.Vector3(0, 1, 0); this.bahnBlick = 0;
    this.halter.add(this.rakete.wurzel); this.rakete.wurzel.position.set(0, -2.3, 0); this.rakete.wurzel.visible = true; this.rakete.soll = 0; this.rakete.feuerAn = 0.7; this.groesse(); this.kSprung = true;
  }
  vorn() { return new T.Vector3(Math.sin(this.gier) * Math.cos(this.nick), Math.sin(this.nick), Math.cos(this.gier) * Math.cos(this.nick)); }
  // Gibt { nah: Planet zum Landen, text } zurück
  schritt(dt, ein, zeit) {
    const aus = { nah: null, text: null }, hand = Math.hypot(ein.x, ein.z) > TOTE_ZONE;
    let dg = -ein.x * 1.15, dn = ein.z * 0.8, turbo = ein.hoch;
    // Umlaufbahn (js/umlauf.js) – beim Mitfliegen entscheidet der Pilot
    if (!ein.mit) {
      if (this.umlauf.id && this.ziel === this.umlauf.id) this.ziel = null;          // schon da – sonst lenkt der Autopilot beim Wegfliegen wieder hinein
      const was = umlaufRegel(this.umlauf, this.orte, this.pos, { lenkt: hand, turbo, ziel: this.ziel });
      if (was === 'verlassen') {                                  // Nase ein Stück vom Planeten weg, sonst flöge man hinein
        const o = this.orte.find(o => o.id === this.umlauf.gesperrt), f = this.vorn().addScaledVector(this.pos.clone().sub(o.p).normalize(), 0.6).normalize();
        this.gier = Math.atan2(f.x, f.z); this.nick = Math.asin(f.y);
      }
      if (was === 'beginnt') { this.ziel = null; aus.text = '🛰️ Wir kreisen um den Planeten. Lande, wann du willst – Lenken oder Turbo fliegt weiter.'; }
    }
    const bahn = this.umlauf.id && this.orte.find(o => o.id === this.umlauf.id);
    const z = this.ziel && this.orte.find(o => o.id === this.ziel);
    if (z && hand) { this.handZeit = (this.handZeit || 0) + dt; if (this.handZeit > 0.6) { this.ziel = null; aus.auto = 'aus'; } } else this.handZeit = 0;
    if (z && !hand) {                                          // Autopilot – fliegt um andere Planeten herum
      const v = z.p.clone().sub(this.pos), d = v.length(), n = v.clone().normalize();
      for (const o of this.orte) if (o !== z) { const zu = o.p.clone().sub(this.pos), l = zu.dot(n); if (l < 0 || l > d) continue; const ab = n.clone().multiplyScalar(l).sub(zu), a = ab.length(), noetig = o.r + 14; if (a < noetig) { if (a < 1) ab.set(1, 0.4, 0); v.addScaledVector(ab.normalize(), (noetig - a) * 2.2 * Math.max(1, d / Math.max(l, 20))); } }
      const wg = Math.atan2(v.x, v.z), wn = Math.asin(T.MathUtils.clamp(v.y / v.length(), -1, 1)); let a = wg - this.gier; a = Math.atan2(Math.sin(a), Math.cos(a));
      dg = T.MathUtils.clamp(a * 2.5, -1.3, 1.3); dn = T.MathUtils.clamp((wn - this.nick) * 2.5, -1, 1); turbo = turbo || (Math.abs(a) < 0.35 && d > z.r + 45);
      if (d < z.r + 24) { this.tempoZiel = 5; } else this.tempoZiel = null;
    } else this.tempoZiel = null;
    if (bahn) { dg = 0; dn = 0; } else { this.gier += dg * dt; this.nick = T.MathUtils.clamp(this.nick + dn * dt, -1.1, 1.1); if (!hand && !z) this.nick *= Math.exp(-0.5 * dt); }
    this.roll += (dg * 0.45 - this.roll) * Math.min(1, dt * 3);
    const soll = bahn ? UMLAUF.tempo * (bahn.r + UMLAUF.hoehe) : this.tempoZiel ?? (turbo ? 42 : 17); this.tempo += (soll - this.tempo) * Math.min(1, dt * 1.8);
    if (bahn && !ein.mit) { const k = kreisen(this.pos, this.vorn(), bahn.p, bahn.r, dt); this.pos.copy(k.pos); this.gier = Math.atan2(k.blick.x, k.blick.z); this.nick = Math.asin(T.MathUtils.clamp(k.blick.y, -1, 1)); }
    const f = this.vorn(); if (!bahn || ein.mit) this.pos.addScaledVector(f, this.tempo * dt);
    this.rakete.feuerAn = 0.35 + this.tempo / 42 * 0.75;
    for (const o of this.orte) {
      const v = this.pos.clone().sub(o.p), d = v.length();
      if (d < o.r + 5) this.pos.copy(o.p).addScaledVector(v, (o.r + 5) / d);
      if (o.id && d < o.r + 26 && (this.weg || o.id !== this.von)) aus.nah = o;
      if (o.id === this.von && d > o.r + 27) this.weg = true;
      if (o.text && d < o.r + 40 && !this.gesagt[o.name]) { this.gesagt[o.name] = true; aus.text = o.text; }
      if (o.text && d > o.r + 90) this.gesagt[o.name] = false;
      o.k.rotation.y = zeit * 0.02; const u = o.k.material.uniforms; if (u) { u.uZeit.value = zeit; u.uNah.value = 1 - T.MathUtils.smoothstep(d, o.r + 8, o.r + 45); }
    }
    if (this.pos.length() > 480) { this.ziel = 'erde'; aus.text = '🛰️ Zu weit draußen! Der Autopilot fliegt zurück Richtung Erde.'; }
    // In der Umlaufbahn ist „oben“ weg vom Planeten, sonst wie gewohnt. Weich umschalten.
    const hinauf = bahn ? this.pos.clone().sub(bahn.p).normalize() : new T.Vector3(0, 1, 0);
    this.oben.lerp(hinauf, Math.min(1, dt * 2)).normalize(); this.bahnBlick += ((bahn ? 1 : 0) - this.bahnBlick) * Math.min(1, dt * 1.2);
    // Rakete ausrichten: Nase nach vorn, Bullaugen nach oben zur Kamera
    const seite = this.oben.clone().cross(f).normalize(), oben = f.clone().cross(seite).applyAxisAngle(f, -this.roll);
    this.halter.position.copy(this.pos); this.halter.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(oben, f, oben.clone().cross(f)));
    const w = this.oben, k = this.pos.clone().addScaledVector(f, -8.5).addScaledVector(w, 4.6);
    if (this.kSprung) { this.kPos.copy(k); this.kSprung = false; } else this.kPos.lerp(k, Math.min(1, dt * 5));
    if (this.kPos.distanceTo(this.pos) > 13) this.kPos.sub(this.pos).setLength(13).add(this.pos);
    // beim Kreisen schaut die Kamera tiefer: dann liegt der Planet mit rundem Horizont unter uns
    this.kamera.position.copy(this.kPos); this.kamera.up.copy(w); this.kamera.lookAt(this.pos.clone().addScaledVector(f, 9 - 2 * this.bahnBlick).addScaledVector(w, 1 - 4 * this.bahnBlick)); this.kamera.updateMatrixWorld();
    this.staubM.uniforms.uM.value.copy(this.kPos);
    return aus;
  }
  // Wo auf dem Bildschirm ist ein Planet? (für die Namensschilder)
  schild(id) { const o = this.orte.find(q => q.id === id), v = o.p.clone().add(new T.Vector3(0, o.r * 1.15, 0)).project(this.kamera), vor = o.p.clone().applyMatrix4(this.kamera.matrixWorldInverse).z < 0; return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, vor, weit: Math.max(0, this.pos.distanceTo(o.p) - o.r) }; }
}

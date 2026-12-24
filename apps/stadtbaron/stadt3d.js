// Stadtbaron in 3D: Das Brett ist eine kleine Insel-Stadt im Meer.
// Die Spielregeln stehen alle in index.html – hier wird nur gemalt.
// Maße: Das Brett ist 12 × 12 groß, die Mitte ist (0, 0). Höhe geht nach oben (Y).
import * as THREE from './vendor/three.js';
import * as M from './modelle3d.js';
const { PI, klemm, klebe, wuerfler } = M, V3 = THREE.Vector3;
const weich = t => t * t * (3 - 2 * t), F3 = f => new THREE.Color(f);
const OBEN = 0.2;                                   // Höhe der Spielfelder

// ---------- Wo liegt welches Feld? ----------
// w = Drehung: Die Schrift schaut immer nach außen
export function feldOrt(i) {
  const s = Math.floor(i / 10), k = i % 10, w = -s * PI / 2;
  if (!k) return { x: [5.25, -5.25, -5.25, 5.25][s], z: [5.25, 5.25, -5.25, -5.25][s], w: w + PI / 4, ecke: true };
  const a = 4 - (k - 1);                            // längs, von rechts nach links
  return { x: a * Math.cos(w) + 5.25 * Math.sin(w), z: -a * Math.sin(w) + 5.25 * Math.cos(w), w, ecke: false };
}
// Punkt auf Feld i: quer = nach rechts, raus = nach außen (vom Feld aus gesehen)
function aufFeld(i, quer, raus) { const o = feldOrt(i), c = Math.cos(o.w), s = Math.sin(o.w); return [o.x + quer * c + raus * s, o.z - quer * s + raus * c]; }

// Wo stehen die Wahrzeichen? Platz längs der Seite (−4 … 4 in Laufrichtung)
const PLATZ = { 1: -3, 3: -2, 5: 0, 6: 1, 8: 2.9, 9: 3.9, 11: -3, 12: -2.05, 13: -1.15, 14: -0.25, 15: 0.7, 16: 1.7, 18: 2.75, 19: 3.9, 21: -2.95, 23: -2, 24: -1, 25: 0, 26: 1, 27: 2, 28: 2.95, 29: 3.9, 31: -2.9, 32: -1.9, 34: -0.95, 35: 0.1, 37: 2, 39: 3.9 };

export async function starte(canvas, { F, GRUPPEN, BILDER, tippFeld, tippStapel }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const szene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(32, 1, 1, 260);
  const LUFT = F3('#BDEBFA'); szene.background = LUFT;

  // Himmel nur für Spiegelungen
  {
    const s = new THREE.Scene(), a = F3('#EAF7FF'), b = F3('#63B2F0'), c = F3('#BFE8EE'), d = F3('#5AB6C4');
    s.add(new THREE.Mesh(M.faerbe(new THREE.SphereGeometry(50, 24, 18), (x, y) => y > 0 ? a.clone().lerp(b, y / 40) : c.clone().lerp(d, klemm(-y / 25, 0, 1))), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const lampe = (x, y, z, g, h) => { const m = new THREE.Mesh(new THREE.SphereGeometry(g, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(h, h * 0.93, h * 0.8) })); m.position.set(x, y, z); s.add(m); };
    lampe(-24, 32, 14, 8, 13); lampe(26, 24, -18, 6, 3);
    const pm = new THREE.PMREMGenerator(renderer); szene.environment = pm.fromScene(s, 0.03).texture; szene.environmentIntensity = 0.5; pm.dispose();
  }
  const sonne = new THREE.DirectionalLight('#FFE9C0', 3.25); sonne.position.set(-11, 19, 8.5); sonne.castShadow = true;
  sonne.shadow.mapSize.set(2048, 2048); sonne.shadow.radius = 2.5; sonne.shadow.bias = -0.0004; sonne.shadow.normalBias = 0.025;
  Object.assign(sonne.shadow.camera, { left: -9.6, right: 9.6, top: 9, bottom: -9, near: 4, far: 42 });
  szene.add(sonne, new THREE.HemisphereLight('#D8EEFF', '#8FB56A', 0.6));

  const fuell = new THREE.DirectionalLight('#EAF4FF', 0.95); szene.add(fuell, fuell.target);           // weiches Licht von der Kamera her

  const matt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
  const lack = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.18 });
  const gold = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.4, emissive: '#FF9A00', emissiveIntensity: 0.28, envMapIntensity: 1.7 });
  const netz = (geo, mat, eltern = szene, wirft = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = wirft; m.receiveShadow = true; eltern.add(m); return m; };
  const viele = (geo, mat, n, wirft = true) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = wirft; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; szene.add(m); return m; };
  const P = new V3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), G = new V3(), MM = new THREE.Matrix4();
  const setze = (m, i, x, y, z, rx, ry, rz, g, gy = g, gz = g) => m.setMatrixAt(i, MM.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), G.set(g, gy, gz)));
  const textur = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
  const leinwand = (b, h) => { const c = document.createElement('canvas'); c.width = b; c.height = h; return [c, c.getContext('2d')]; };

  // ---------- Bilder laden ----------
  const bilder = {};
  const lade = (k, url) => new Promise(ok => { const b = new Image(); b.onload = () => { bilder[k] = b; ok(); }; b.onerror = ok; b.src = url; });
  await Promise.all([...new Set(F.map(f => f.e || f.i))].filter(e => BILDER[e]).map(e => lade(e, `bilder/${BILDER[e]}.webp`)).concat(lade('logo', 'logo.webp')));
  const bildMalen = (c, k, x, y, gr) => { const b = bilder[k]; if (!b) return; const f = gr / Math.max(b.width, b.height); c.drawImage(b, x - b.width * f / 2, y - b.height * f / 2, b.width * f, b.height * f); };
  const SCHRIFT = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", system-ui, sans-serif';

  // ---------- Insel und Meer ----------
  const HALB = 7.45, RUND = 2.6, wobbel = w => 0.16 * Math.sin(w * 5 + 0.6) + 0.1 * Math.sin(w * 9 + 2);
  {
    const s = new THREE.Shape(), n = 120;
    for (let i = 0; i < n; i++) {                       // Rand der Insel: rundes Quadrat mit kleinen Buchten
      const w = i / n * PI * 2, c = Math.cos(w), q = Math.sin(w); let r = 5; const sd = t => { const a = Math.abs(c * t) - HALB + RUND, b = Math.abs(q * t) - HALB + RUND; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - RUND; };
      while (sd(r) < wobbel(w)) r += 0.03;
      s[i ? 'lineTo' : 'moveTo'](c * r, q * r);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelSize: 0.55, bevelOffset: -0.35, bevelThickness: 0.3, bevelSegments: 5 }).rotateX(PI / 2).translate(0, -0.29, 0);
    const hell = F3('#FBE3A6'), nass = F3('#D9B26C'), farbe = (x, y, z) => nass.clone().lerp(hell, klemm((y + 0.28) / 0.22, 0, 1)).multiplyScalar(0.97 + 0.04 * Math.sin(x * 9) * Math.sin(z * 8));
    netz(M.faerbe(g, farbe), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), szene, false);
  }
  const uni = { zeit: { value: 0 }, luft: { value: LUFT }, HALB: { value: HALB }, RUND: { value: RUND } };
  {
    const m = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: 'varying vec2 p; void main(){ vec4 w=modelMatrix*vec4(position,1.); p=w.xz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `
      varying vec2 p; uniform float zeit,HALB,RUND; uniform vec3 luft;
      float zf(vec2 q){ q=fract(q*vec2(123.34,456.21)); q+=dot(q,q+45.32); return fract(q.x*q.y); }
      float rau(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(zf(i),zf(i+vec2(1,0)),f.x),mix(zf(i+vec2(0,1)),zf(i+vec2(1,1)),f.x),f.y); }
      float netz(vec2 q){ float a=rau(q+vec2(zeit*.16,zeit*.1)), b=rau(q*1.3-vec2(zeit*.12,-zeit*.09)+7.); return 1.-abs(a-b)*3.4; }
      void main(){
        float w=atan(p.y,p.x); vec2 a=abs(p)-HALB+RUND;
        float d=length(max(a,0.))+min(max(a.x,a.y),0.)-RUND-(.16*sin(w*5.+.6)+.1*sin(w*9.+2.));
        float n=rau(p*1.1+zeit*.12);
        vec3 c=mix(vec3(.30,.84,.80),vec3(.035,.52,.74),smoothstep(0.,2.6,d+n*.5));
        c=mix(c,vec3(.015,.33,.62),smoothstep(2.,13.,d));
        c+=vec3(.13,.17,.15)*smoothstep(.80,1.,netz(p*.85))*(1.-smoothstep(3.,20.,d)*.75);
        float welle=.5+.5*sin(zeit*.9+n*3.+w*3.);
        float schaum=1.-smoothstep(.02,.16,abs(d-.12-.22*welle)-.03*n);
        schaum+=(1.-smoothstep(.0,.07,abs(d-.75-.3*sin(zeit*.6+w*4.)-n*.4)))*.55*smoothstep(.35,.7,n);
        c=mix(c,vec3(.97,1.,1.),clamp(schaum,0.,1.)*.92);
        c=mix(c,luft,smoothstep(24.,75.,length(p)));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const meer = new THREE.Mesh(new THREE.PlaneGeometry(420, 420).rotateX(-PI / 2), m); meer.position.y = -0.36; szene.add(meer);
  }

  // ---------- Brett: Rahmen, Felder, Mitte ----------
  netz(klebe([M.K(12.36, 0.24, 12.36, '#1F6B4C', 0, -0.1, 0, 0.09), M.K(12.12, 0.02, 12.12, '#174F39', 0, 0.13, 0, 0.01)]), matt);
  const [atlas, A] = leinwand(2304, 1920), ZB = 256, ZH = 384;
  const zelle = i => { const e = i % 10 === 0; if (e) return [i / 10 * 384, 1536, 384, 384]; const n = i - Math.floor(i / 10) - 1; return [n % 9 * ZB, Math.floor(n / 9) * ZH, ZB, ZH]; };
  function schreib(c, text, x, y, breit, gr, farbe = '#1B2A22') {
    let g = gr; do { c.font = `800 ${g}px ${SCHRIFT}`; g -= 1; } while (c.measureText(text).width > breit && g > 14);
    c.fillStyle = farbe; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y);
  }
  F.forEach((f, i) => {
    const [x, y, b, h] = zelle(i), m = x + b / 2; A.save(); A.beginPath(); A.rect(x, y, b, h); A.clip();
    const sonder = { start: '#D9F5DF', ks: '#DDEEFF', er: '#FFECCB', st: '#ECE6F7', b: '#E6EEF2', w: '#E4F4FB', knast: '#E3E6EA', park: '#DFF6CF', gehknast: '#DCE8FF' }[f.t] || '#FFFBF0';
    const v = A.createLinearGradient(0, y, 0, y + h); v.addColorStop(0, sonder); v.addColorStop(1, f.t === 's' ? '#F6EFDC' : sonder); A.fillStyle = v; A.fillRect(x, y, b, h);
    if (i % 10 === 0) {                                // Ecken: diagonal beschriftet
      A.translate(m, y + h / 2); 
      const [z1, z2] = { start: ['START', '+200'], knast: ['GEFÄNGNIS', 'nur zu Besuch'], park: ['PAUSE', 'ausruhen'], gehknast: ['AB INS', 'GEFÄNGNIS'] }[f.t], fa = { start: '#1E7B3A', knast: '#46505C', park: '#3C7A22', gehknast: '#1F4FB0' }[f.t];
      A.rotate(-PI / 4); schreib(A, z1, 0, 98, 250, 46, fa); schreib(A, z2, 0, 142, 170, f.t === 'gehknast' ? 34 : 28, fa);
      A.strokeStyle = fa; A.globalAlpha = 0.25; A.lineWidth = 6; A.beginPath(); A.moveTo(-200, 62); A.lineTo(200, 62); A.stroke();
    } else {
      if (f.t === 's') { const fb = GRUPPEN[f.g][0]; A.fillStyle = fb; A.fillRect(x, y, b, 94); const l = A.createLinearGradient(0, y, 0, y + 94); l.addColorStop(0, '#ffffff55'); l.addColorStop(1, '#00000018'); A.fillStyle = l; A.fillRect(x, y, b, 94); A.fillStyle = '#1B2A2266'; A.fillRect(x, y + 94, b, 4); }
      const oben = f.t === 's' ? 126 : 48;
      schreib(A, f.n, m, y + oben, b - 24, 40);
      bildMalen(A, f.e || f.i, m, y + (f.t === 's' ? 222 : 186), f.t === 's' ? 138 : 188);
      if (f.p || f.b) { const t = (f.b ? '−' : '') + (f.p || f.b), p = f.b ? '#C0392B' : '#2E9D5B'; A.fillStyle = p; A.beginPath(); A.roundRect(m - 62, y + 314, 124, 50, 25); A.fill(); schreib(A, t, m, y + 341, 110, 38, '#FFFFFF'); }
    }
    A.restore();
  });
  const atlasT = textur(atlas);
  {
    const pos = [], uv = [], nor = [], klotz = [];
    F.forEach((f, i) => {
      const o = feldOrt(i), s = Math.floor(i / 10), w = -s * PI / 2, b = o.ecke ? 1.45 : 0.955, h = 1.45, [zx, zy, zb, zh] = zelle(i), c = Math.cos(w), q = Math.sin(w), r = 0.022;
      const e = (a, d) => { pos.push(o.x + a * c + d * q, OBEN + 0.003, o.z - a * q + d * c); nor.push(0, 1, 0); uv.push((zx + 3 + (a / b + 0.5) * (zb - 6)) / 2304, 1 - (zy + 3 + (d / h + 0.5) * (zh - 6)) / 1920); };
      const B = b / 2 - r, H = h / 2 - r; e(-B, -H); e(-B, H); e(B, H); e(-B, -H); e(B, H); e(B, -H);
      klotz.push(M.K(b, 0.14, h, '#F4ECD8', 0, OBEN - 0.14, 0, 0.03).rotateY(w).translate(o.x, 0, o.z));
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    netz(g, new THREE.MeshPhysicalMaterial({ map: atlasT, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3 }), szene, false); netz(klebe(klotz), matt, szene, false);
  }
  // Boden der Stadt: Wiese, Straße, Platz
  {
    const N = 1536, [c, x] = leinwand(N, N), e = N / 9, z = wuerfler(31); x.translate(N / 2, N / 2);
    x.fillStyle = '#86CB58'; x.fillRect(-N, -N, 2 * N, 2 * N);
    for (let i = 0; i < 900; i++) { x.fillStyle = ['#7BC24D55', '#97D86A55', '#6FB64555'][i % 3]; x.beginPath(); x.ellipse((z() - 0.5) * N, (z() - 0.5) * N, 8 + z() * 26, 5 + z() * 14, z() * 3, 0, 7); x.fill(); }
    const ring = (r, breit, farbe, strich) => { x.strokeStyle = farbe; x.lineWidth = breit * e; x.setLineDash(strich || []); x.beginPath(); x.roundRect(-r * e, -r * e, 2 * r * e, 2 * r * e, 0.75 * e); x.stroke(); x.setLineDash([]); };
    ring(3.02, 0.74, '#E5DCC8'); ring(3.02, 0.54, '#6C7785'); ring(3.02, 0.035, '#FFFFFF', [0.2 * e, 0.17 * e]);
    for (let s = 0; s < 4; s++) { x.save(); x.rotate(s * PI / 2); x.fillStyle = '#E5DCC8'; x.fillRect(-0.34 * e, 1.6 * e, 0.68 * e, 1.1 * e); x.fillStyle = '#FFFFFF'; for (let k = -2; k <= 2; k++) x.fillRect((k * 0.13 - 0.04) * e, 2.77 * e, 0.08 * e, 0.5 * e); x.restore(); }
    for (const [r, f] of [[1.98, '#CDBF9F'], [1.9, '#F3E9D2'], [1.62, '#E9DBBB'], [1.56, '#F8F0DD']]) { x.fillStyle = f; x.beginPath(); x.arc(0, 0, r * e, 0, 7); x.fill(); }
    x.strokeStyle = '#CDBF9F88'; x.lineWidth = 2.5; for (let k = 0; k < 32; k++) { const w = k / 32 * PI * 2; x.beginPath(); x.moveTo(Math.cos(w) * 1.62 * e, Math.sin(w) * 1.62 * e); x.lineTo(Math.cos(w) * 1.9 * e, Math.sin(w) * 1.9 * e); x.stroke(); }
    const m = netz(new THREE.PlaneGeometry(9, 9).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: textur(c), roughness: 0.9 }), szene, false); m.position.y = OBEN - 0.03;
    netz(M.K(9.0, 0.1, 9.0, '#6FB645', 0, OBEN - 0.135, 0, 0.01), matt, szene, false);
  }

  // Schriftzug auf dem Platz: dreht sich immer zum Betrachter
  const platzLogo = new THREE.Group(); szene.add(platzLogo);
  if (bilder.logo) { const [c, x] = leinwand(1024, 258); x.drawImage(bilder.logo, 0, 0, 1024, 258); const m = netz(new THREE.PlaneGeometry(2.95, 0.743).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: textur(c), transparent: true, roughness: 0.8 }), platzLogo, false); m.position.set(0, (OBEN - 0.03) + 0.008, -0.55); }

  // ---------- Stadt aufbauen ----------
  const beweg = [], fest = [], BODEN = OBEN - 0.03; let rauchOrt, wasserOrt, lichtOrt, falterOrt, gondel;
  const rein = (g, x, y, z, w, s = 1) => g.scale(s, s, s).rotateY(w).translate(x, y, z);
  for (const [nr, a] of Object.entries(PLATZ)) {
    const i = +nr, w = -Math.floor(i / 10) * PI / 2, W = M.WAHRZEICHEN[F[i].n](), t = 3.93, gr = 1.0;
    const wo = (x, y, z) => { const lx = -a + x * gr, lz = t + z * gr; return [lx * Math.cos(w) + lz * Math.sin(w), BODEN + y * gr, -lx * Math.sin(w) + lz * Math.cos(w)]; };
    const [X, , Z] = wo(0, 0, 0); fest.push(rein(M.erde(klebe(W.fest)), X, BODEN, Z, w, gr));
    for (const e of W.teile || []) { const g = new THREE.Group(), [x, y, z] = wo(...e.ort); g.position.set(x, y, z); g.rotation.y = w; const k = netz(e.geo, e.gold ? gold : matt, g); szene.add(g); beweg.push({ ...e, k, g, y }); }
    if (W.kristall) { const k = netz(rein(W.kristall, X, BODEN, Z, w), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.15, clearcoat: 1, flatShading: true, emissive: '#1478C8', emissiveIntensity: 0.18, envMapIntensity: 1.8 })); k.name = 'kristall'; }
    if (W.gondeln) { const g = new THREE.Group(); g.position.set(...wo(...W.gondeln.ort)); g.rotation.y = w; szene.add(g); gondel = { ...W.gondeln, k: W.gondeln.geos.map(q => netz(q, matt, g)) }; }
    if (W.rauch) rauchOrt = wo(...W.rauch); if (W.wasser) wasserOrt = wo(...W.wasser); if (W.licht) lichtOrt = wo(...W.licht); if (W.falter) falterOrt = wo(...W.falter);
  }
  // Kleine Bauten auf den Ecken
  for (const [i, geo, raus, quer, s] of [[0, M.starttor(), -0.42, 0, 0.95], [10, M.gefaengnis(), -0.42, 0, 0.95], [20, M.picknick(), -0.36, 0, 0.85], [30, M.polizeiauto().rotateY(PI / 2.4), -0.36, 0, 1.25]]) { const [x, z] = aufFeld(i, quer, raus); fest.push(rein(M.erde(geo, 0.15, 0.75), x, OBEN, z, feldOrt(i).w, s)); }
  // Häuserviertel in zwei Park-Ecken, Kartenstapel in den anderen zwei
  const haeuser = [[1.62, -2.18, 0.5, 0.75, 0.44, '#FFD9A0', '#D9573A', 0, 0], [2.2, -1.62, 0.44, 0.98, 0.5, '#BFE3F5', '#3E6FC4', 1, PI / 2], [2.16, -2.2, 0.42, 1.25, 0.42, '#FFF3E0', '#2E9D8B', 2, 0], [-1.62, 2.18, 0.5, 0.78, 0.44, '#F7C6C0', '#8E4FB0', 0, PI], [-2.2, 1.62, 0.44, 0.95, 0.5, '#D7EFC4', '#C9762E', 0, -PI / 2], [-2.16, 2.2, 0.42, 1.18, 0.42, '#FFF3E0', '#D9382F', 2, PI]];
  for (const [x, z, b, h, t, wf, df, art, w] of haeuser) fest.push(rein(M.erde(M.stadthaus(b, h, t, wf, df, art)), x, BODEN, z, w, 0.92));
  const baeume = []; for (let s = 0; s < 4; s++) for (const [a, b, g, f] of [[0.62, 2.35, 0.95, '#5DB544'], [-0.62, 2.35, 0.85, '#7CC23C'], [1.05, 2.28, 0.6, '#4FA83E'], [-1.02, 2.3, 0.62, '#5DB544'], [3.42, 3.42, 0.55, '#6FBF45']]) { const w = s * PI / 2; baeume.push(M.laubbaum(a * Math.cos(w) + b * Math.sin(w), -a * Math.sin(w) + b * Math.cos(w), g, f)); }
  for (let k = 0; k < 12; k++) { const w = (k + 0.5) / 12 * PI * 2; baeume.push(M.busch(Math.cos(w) * 2.06, Math.sin(w) * 2.06, 0.55, k % 2 ? '#4FA83E' : '#6FBF45')); }
  fest.push(M.erde(klebe(baeume), 0.2, 0.75).translate(0, BODEN, 0));
  // Strand
  const strand = []; { const z = wuerfler(12);
    for (const [x, zz, s, n] of [[6.75, 6.2, 1.25, 0.25], [6.3, 6.85, 0.95, -0.2], [-6.8, 6.35, 1.2, -0.22], [-6.75, -6.3, 1.3, -0.2], [-6.2, -6.8, 0.95, 0.2], [6.8, -6.35, 1.15, 0.2], [6.85, 0.8, 0.85, 0.2], [-6.85, -1.6, 0.9, -0.2]]) strand.push(M.palme(x, zz, s, n));
    for (let k = 0; k < 34; k++) { const s = Math.floor(z() * 4) * PI / 2, a = (z() - 0.5) * 12, r = 6.65 + z() * 0.45, x = a * Math.cos(s) + r * Math.sin(s), q = -a * Math.sin(s) + r * Math.cos(s); strand.push(M.fels(0.04 + z() * 0.09, x, 0.02, q, ['#C2C7CC', '#D8CDBB', '#A9AFB6', '#FFB199'][k % 4], 0.6)); }
    const schirm = (x, q, f) => [M.W(0.015, 0.015, 0.62, '#FFFFFF', x, 0, q, 6), M.faerbe(new THREE.ConeGeometry(0.32, 0.17, 16, 1).toNonIndexed().translate(x, 0.66, q), (a, b, c) => Math.floor((Math.atan2(c - q, a - x) / PI + 1) * 4 + 0.001) % 2 ? f : '#FFFFFF'), M.K(0.16, 0.03, 0.42, f, x + 0.3, 0.03, q, 0.012), M.K(0.16, 0.05, 0.1, '#FFFFFF', x + 0.3, 0.05, q - 0.16, 0.02)];
    strand.push(schirm(-2.6, 6.85, '#FF5A4D'), schirm(2.4, 6.9, '#3FA7F0'), schirm(-6.95, 2.6, '#FFC21F'), schirm(3.1, -6.85, '#FF7FBF')); }
  fest.push(klebe(strand));
  netz(klebe(fest), matt);

  // Kartenstapel
  const stapel = {};
  for (const [d, x, z, f1, f2, f3, text, em] of [['er', -1.98, -1.98, '#F39C2B', '#F7B256', '#C97A14', 'ÜBERRASCHUNG', '❓'], ['ks', 1.98, 1.98, '#2E86DE', '#4FA0EC', '#1F62A8', 'STADTKASSE', '💰']]) {
    const [c, k] = leinwand(512, 384); k.fillStyle = f1; k.fillRect(0, 0, 512, 384); k.strokeStyle = f2; k.lineWidth = 34; for (let i = -6; i < 14; i++) { k.beginPath(); k.moveTo(i * 80, 0); k.lineTo(i * 80 + 384, 384); k.stroke(); }
    k.strokeStyle = '#fffffff0'; k.lineWidth = 9; k.beginPath(); k.roundRect(24, 24, 464, 336, 34); k.stroke(); bildMalen(k, em, 256, 158, 210); k.shadowColor = '#0006'; k.shadowOffsetY = 4; schreib(k, text, 256, 312, 420, 54, '#FFFFFF');
    const g = new THREE.Group(); g.position.set(x, BODEN, z); szene.add(g);
    netz(klebe([M.K(1.2, 0.05, 0.94, '#F3E9D2', 0, 0, 0, 0.02), ...Array.from({ length: 6 }, (_, i) => M.K(1.04, 0.026, 0.78, i % 2 ? '#FFFFFF' : f3, (i % 3 - 1) * 0.008, 0.05 + i * 0.027, (i % 2) * 0.008, 0.01))]), lack, g);
    const karte = netz(M.K(1.04, 0.028, 0.78, f1, 0, 0, 0, 0.012), lack, g); const bild = netz(new THREE.PlaneGeometry(1.0, 0.74).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: textur(c), roughness: 0.4 }), karte, false); bild.position.y = 0.03; karte.position.y = 0.212;
    stapel[d] = { g, karte, zieh: false };
  }

  // ---------- Dinge, die sich ändern: Häuser, Fahnen, Rahmen ----------
  const hausM = viele(M.haus(), matt, 32), hotelM = viele(M.hotel(), matt, 12), stangeM = viele(M.wimpel(), lack, 28);
  const rahmenG = (() => { const t = []; for (const s of [-1, 1]) t.push(M.K(0.05, 0.035, 1.45, '#FFFFFF', s * 0.455, 0, 0, 0.012), M.K(0.96, 0.035, 0.05, '#FFFFFF', 0, 0, s * 0.7, 0.012)); return klebe(t); })();
  const rahmenM = viele(rahmenG, new THREE.MeshStandardMaterial({ roughness: 0.4 }), 28);
  const tuchG = new THREE.PlaneGeometry(0.34, 0.21, 10, 1).translate(0.17, 0, 0), tuchU = { zeit: uni.zeit };
  const tuchMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 });
  tuchMat.onBeforeCompile = s => { Object.assign(s.uniforms, tuchU); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float zeit;').replace('#include <begin_vertex>', 'vec3 transformed=position; transformed.z+=sin(position.x*17.-zeit*6.+instanceMatrix[3].x*3.)*.1*position.x*2.; transformed.y*=1.-position.x*.9;'); };
  const tuchM = viele(tuchG, tuchMat, 28), weissF = F3('#fff');
  for (const m of [rahmenM, tuchM]) m.setColorAt(0, weissF);
  const hypM = viele(new THREE.PlaneGeometry(0.93, 1.42).rotateX(-PI / 2), (() => { const [c, x] = leinwand(192, 288); x.fillStyle = '#4a5560b8'; x.fillRect(0, 0, 192, 288); x.strokeStyle = '#E5282B'; x.lineWidth = 12; x.translate(96, 165); x.rotate(-0.3); x.strokeRect(-52, -52, 104, 104); schreib(x, 'H', 0, 5, 100, 96, '#E5282B'); return new THREE.MeshBasicMaterial({ map: textur(c), transparent: true, depthWrite: false }); })(), 28, false); hypM.receiveShadow = false;
  const blinkM = netz(new THREE.PlaneGeometry(0.96, 1.46).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#FFD54A', transparent: true, opacity: 0, depthWrite: false }), szene, false); blinkM.receiveShadow = false;
  // Leuchtring unter der Figur, die dran ist
  const ringT = (() => { const [c, x] = leinwand(256, 256); const g = x.createRadialGradient(128, 128, 50, 128, 128, 126); g.addColorStop(0, '#FFE27000'); g.addColorStop(0.45, '#FFE270ff'); g.addColorStop(0.62, '#FFC928dd'); g.addColorStop(1, '#FFC92800'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return textur(c); })();
  const leucht = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: ringT, transparent: true, depthWrite: false })); leucht.renderOrder = 2; szene.add(leucht); leucht.visible = false;

  // Alles, was schon gebaut/gekauft ist, merken wir uns – Neues poppt auf
  let besitz = {}, spieler = [], bauNeu = [];
  const pop = t => t >= 1 ? 1 : t <= 0 ? 0.001 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;      // federt kurz über
  function stand(st, leise) {
    const neu = {}; for (const [i, b] of Object.entries(st.besitz)) neu[i] = { o: b.o, h: b.h || 0, hyp: !!b.hyp };
    const t = performance.now() / 1000;
    if (!leise) for (const [i, b] of Object.entries(neu)) { const a = besitz[i], o = feldOrt(+i);
      if (!a || a.o !== b.o) { bauNeu.push({ i: +i, art: 'fahne', t }); konfetti(o.x, OBEN + 0.3, o.z, st.spieler[b.o].f, 34); }
      if (b.h > (a ? a.h : 0)) { bauNeu.push({ i: +i, art: 'haus', ab: b.h === 5 ? 0 : a ? a.h : 0, t }); konfetti(...((p) => [p[0], OBEN + 0.15, p[1]])(aufFeld(+i, 0, -0.55)), '#F1E3C2', 26); wunsch({ feld: +i, kurz: true }); } }
    besitz = neu; spieler = st.spieler; malBesitz(t); figuren(st);
  }
  function malBesitz(t) {
    bauNeu = bauNeu.filter(b => t - b.t < 1); let h = 0, ho = 0, r = 0, hy = 0;
    for (const [nr, b] of Object.entries(besitz)) {
      const i = +nr, o = feldOrt(i), fn = bauNeu.find(q => q.i === i && q.art === 'fahne'), hn = bauNeu.find(q => q.i === i && q.art === 'haus'), kf = fn ? pop((t - fn.t) / 0.6) : 1, f = F3(spieler[b.o]?.f || '#fff');
      setze(rahmenM, r, o.x, OBEN - 0.01, o.z, 0, o.w, 0, kf); rahmenM.setColorAt(r, f);
      const [x, z] = aufFeld(i, 0.4, -0.79); setze(stangeM, r, x, BODEN, z, 0, o.w, 0, 1, kf * 1.25, 1); setze(tuchM, r, x, BODEN + 0.53 * kf, z, 0, o.w + PI, 0, kf * 1.15); tuchM.setColorAt(r, f); r++;
      if (b.hyp) setze(hypM, hy++, o.x, OBEN + 0.012, o.z, 0, o.w, 0, 1);
      if (b.h === 5) { const [a, c] = aufFeld(i, 0, -0.56), k = hn ? pop((t - hn.t) / 0.7) : 1; if (ho < 12) setze(hotelM, ho++, a, OBEN, c, 0, o.w, 0, 1.12, 1.12 * k, 1.12); }
      else for (let n = 0; n < b.h; n++) { const [a, c] = aufFeld(i, (n - 1.5) * 0.232, -0.56), k = hn && n >= hn.ab ? pop((t - hn.t - (n - hn.ab) * 0.1) / 0.6) : 1; if (h < 32) setze(hausM, h++, a, OBEN + (1 - Math.min(1, k)) * 0.5, c, 0, o.w, 0, 0.98 * Math.max(k, 0.001)); }
    }
    hausM.count = h; hotelM.count = ho; rahmenM.count = stangeM.count = tuchM.count = r; hypM.count = hy;
    for (const m of [hausM, hotelM, rahmenM, stangeM, tuchM, hypM]) m.instanceMatrix.needsUpdate = true;
    rahmenM.instanceColor.needsUpdate = tuchM.instanceColor.needsUpdate = true;
  }

  // ---------- Figuren ----------
  const figs = []; let dran = 0;
  function figurBauen(p, s) {
    if (figs[p]) szene.remove(figs[p].g);
    const g = new THREE.Group(), k = new THREE.Group(), f = F3(s.f), dk = f.clone().multiplyScalar(0.6);
    netz(klebe([M.W(0.25, 0.27, 0.06, f, 0, 0, 0, 36), M.W(0.21, 0.21, 0.012, f.clone().lerp(weissF, 0.35), 0, 0.055, 0, 36), M.W(0.275, 0.28, 0.025, dk, 0, 0, 0, 36)]), lack, g);
    k.position.y = 0.065; netz(klebe(M.FIGUR[s.fig]()), lack, k); g.add(k); szene.add(g);
    figs[p] = { g, k, fig: s.fig, f: s.f, x: 0, y: OBEN, z: 0, w: 0, zw: 0, druck: 0, gr: 1.14, zg: 1.14, laeuft: false, feld: 0 };
  }
  let posn = [];
  const platzAuf = (i, nr, n) => { const w = nr / n * PI * 2 + 0.4, r = n > 1 ? (feldOrt(i).ecke ? 0.36 : n > 2 ? 0.29 : 0.23) : 0; return aufFeld(i, Math.cos(w) * r, (feldOrt(i).ecke ? 0.16 : 0.2) + Math.sin(w) * r); };
  function figuren(st, pos = posn, hart = false) {
    posn = st.spieler.map((s, p) => pos[p] ?? s.pos); dran = st.dran;
    st.spieler.forEach((s, p) => { if (!figs[p] || figs[p].fig !== s.fig || figs[p].f !== s.f) { figurBauen(p, s); figs[p].neu = true; } figs[p].g.visible = !s.pleite; figs[p].weg = s.pleite; });
    for (let p = st.spieler.length; p < figs.length; p++) szene.remove(figs[p].g); figs.length = st.spieler.length;
    figs.forEach((f, p) => {
      if (f.laeuft) return; const i = posn[p], da = figs.map((_, q) => q).filter(q => !figs[q].weg && !figs[q].laeuft && posn[q] === i); f.feld = i;
      const [x, z] = platzAuf(i, Math.max(0, da.indexOf(p)), da.length); f.ziel = [x, z]; f.zg = da.length > 2 && !feldOrt(i).ecke ? 0.74 : da.length > 1 ? 0.92 : 1.14; f.zw = feldOrt(i).w - 0.45;
      if (hart || f.neu) { f.x = x; f.z = z; f.w = f.zw; f.gr = f.zg; f.neu = false; }
    });
  }

  // ---------- Kleine Animationen ----------
  const anims = new Set();
  const anim = (ms, fn) => new Promise(ok => { const a = { ab: performance.now(), ms, fn, ok: () => { if (anims.delete(a)) { fn(1); ok(); } } }; anims.add(a); setTimeout(a.ok, ms + 350); wach(); });
  async function hupf(p, i, schnell, letzter) {
    const f = figs[p]; f.laeuft = true; wunsch({ figur: p });
    const [x1, z1] = platzAuf(i, 0, 1), x0 = f.x, z0 = f.z; f.zw = Math.atan2(x1 - x0, z1 - z0);
    await anim(schnell ? 105 : 235, t => { f.x = x0 + (x1 - x0) * t; f.z = z0 + (z1 - z0) * t; f.y = OBEN + Math.sin(PI * t) * (schnell ? 0.2 : 0.38); f.druck = t < 0.12 || t > 0.9 ? -0.12 : 0.08; });
    f.y = OBEN; f.feld = i; posn[p] = i; if (letzter) { f.laeuft = false; f.druck = -0.25; staub(f.x, f.z); }
  }
  async function flug(p, i) {
    const f = figs[p]; f.laeuft = true; wunsch({ figur: p }); const [x1, z1] = platzAuf(i, 0, 1), x0 = f.x, z0 = f.z, w0 = f.w;
    await anim(1150, t => { const e = weich(t); f.x = x0 + (x1 - x0) * e; f.z = z0 + (z1 - z0) * e; f.y = OBEN + Math.sin(PI * t) * 2.6; f.w = f.zw = w0 + e * PI * 4; });
    f.y = OBEN; f.feld = i; posn[p] = i; f.laeuft = false; f.druck = -0.35; staub(f.x, f.z);
  }

  // ---------- Würfel ----------
  const SEITE = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0] };
  const wuerfelG = (() => { const t = [M.K(0.66, 0.66, 0.66, '#FFFDF7', 0, -0.33, 0, 0.1)]; const g = new THREE.RoundedBoxGeometry(0.66, 0.66, 0.66, 4, 0.11); t[0] = M.faerbe(g, '#FFFDF7');
    const pos = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
    for (const [n, v] of Object.entries(SEITE)) for (const [a, b] of pos[n]) { const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(...v)); t.push(M.kugel(n === '1' ? 0.088 : 0.062, n === '1' ? '#E5282B' : '#23262E', 0, 0, 0, 1, 0.22, 1, 16).translate(a * 0.17, 0.327, b * 0.17).applyQuaternion(q)); }
    return klebe(t); })();
  const wuerfel = [0, 1].map(k => { const m = netz(wuerfelG, lack); m.position.set(k ? 0.52 : -0.52, BODEN + 0.33, 0.55); return m; });
  const endQ = (n, w) => new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), w).multiply(new THREE.Quaternion().setFromUnitVectors(new V3(...SEITE[n]), new V3(0, 1, 0)));
  async function wurf(w, rollen) {
    const a = cam.az, r = new V3(Math.cos(a), 0, -Math.sin(a)), v = new V3(Math.sin(a), 0, Math.cos(a));       // rechts und „zur Kamera“
    const ziele = [0, 1].map(k => { const s = k ? 0.56 : -0.56; return r.clone().multiplyScalar(s).addScaledVector(v, k ? 0.12 : 0.3); });
    const q1 = w.map((n, k) => endQ(n, a + (k ? 0.32 : -0.26)));
    if (!rollen) { wuerfel.forEach((m, k) => { m.position.set(ziele[k].x, BODEN + 0.33, ziele[k].z); m.quaternion.copy(q1[k]); }); return wach(); }
    wunsch({ wuerfel: true });
    const ax = [0, 1].map(() => new V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()), start = [0, 1].map(k => ziele[k].clone().addScaledVector(v, 1.5).addScaledVector(r, k ? 0.9 : -0.9)), dq = new THREE.Quaternion();
    await anim(1250, t => wuerfel.forEach((m, k) => {
      const s = klemm(t * 1.08 - k * 0.07, 0, 1), e = 1 - (1 - s) ** 2.4, h = s < 0.36 ? 1 - ((s - 0.12) / 0.24) ** 2 : s < 0.64 ? 0.42 * (1 - ((s - 0.5) / 0.14) ** 2) : s < 0.84 ? 0.14 * (1 - ((s - 0.74) / 0.1) ** 2) : 0;
      m.position.lerpVectors(start[k], ziele[k], e); m.position.y = BODEN + 0.33 + Math.max(0, h) * 1.5 + Math.abs(Math.sin((1 - e) * 9)) * 0.12 * (1 - s);
      m.quaternion.copy(dq.setFromAxisAngle(ax[k], (1 - e) * 15)).multiply(q1[k]);
    }));
    ziele.forEach(z => staub(z.x, z.z, 6));
  }

  // ---------- Teilchen: Konfetti, Staub ----------
  const konfM = viele(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.5 }), 260); konfM.setColorAt(0, weissF); let teilchen = [];
  function konfetti(x, y, z, farbe, n) { for (let i = 0; i < n; i++) { const w = Math.random() * PI * 2, v = 0.4 + Math.random() * 1.5; teilchen.push({ x, y, z, vx: Math.cos(w) * v, vz: Math.sin(w) * v, vy: 2 + Math.random() * 3, l: 1, g: 0.03 + Math.random() * 0.045, f: F3(i % 3 ? farbe : i % 2 ? '#FFD54A' : '#FFFFFF'), d: Math.random() * 9 }); } if (teilchen.length > 260) teilchen.splice(0, teilchen.length - 260); wach(); }
  function staub(x, z, n = 9) { for (let i = 0; i < n; i++) { const w = i / n * PI * 2; teilchen.push({ x: x + Math.cos(w) * 0.25, y: OBEN + 0.03, z: z + Math.sin(w) * 0.25, vx: Math.cos(w) * 0.8, vz: Math.sin(w) * 0.8, vy: 0.7, l: 0.45, g: 0.045, f: F3('#FFFFFF'), d: i }); } }

  // ---------- Leben in der Stadt ----------
  const AUTOF = ['#E5282B', '#FFC21F', '#2F8FE0', '#FFFFFF', '#4CB04A', '#FF7FBF'], autos = AUTOF.map((f, i) => ({ m: netz(M.kleinauto(f), lack), s: i / AUTOF.length, v: 0.016 + (i % 2) * 0, richt: i % 2 ? 1 : -1 }));
  const strecke = (t, r, e) => {                          // rundes Quadrat ablaufen, t = 0 … 1
    const g = 2 * (r - e), b = PI / 2 * e, U = 4 * (g + b); let s = ((t % 1) + 1) % 1 * U; const k = Math.floor(s / (g + b)); s -= k * (g + b); let x, z, w;
    if (s < g) { x = -g / 2 + s; z = r; w = PI / 2; } else { const a = (s - g) / e; x = g / 2 + Math.sin(a) * e; z = g / 2 + Math.cos(a) * e; w = PI / 2 + a; }
    const q = k * PI / 2; return [x * Math.cos(q) + z * Math.sin(q), -x * Math.sin(q) + z * Math.cos(q), w + q];
  };
  const rauchM = viele(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, transparent: true, opacity: 0.85 }), 8, false); rauchM.count = 8;
  const tropfM = viele(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: '#BDEFFF', roughness: 0.1, emissive: '#3FA7F0', emissiveIntensity: 0.25 }), 26, false); tropfM.count = 26;
  const flieger = netz(klebe(M.flugzeug()), lack); flieger.scale.setScalar(1.25);
  const ballon = netz(M.ballon(), matt); const boote = ['#E5282B', '#1F5FBF', '#FFC21F'].map((f, i) => { const m = netz(M.segelboot(f), matt); m.scale.setScalar(1.7); m.userData.i = i; return m; });
  const strahlT = (() => { const [c, x] = leinwand(128, 16), g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, '#FFF3A8cc'); g.addColorStop(1, '#FFF3A800'); x.fillStyle = g; x.fillRect(0, 0, 128, 16); return textur(c); })();
  const strahl = new THREE.Group(); for (const s of [0, PI]) { const g = new THREE.PlaneGeometry(1.5, 0.3, 1, 1), p = g.attributes.position; for (let i = 0; i < 4; i++) { if (p.getX(i) < 0) p.setY(i, p.getY(i) * 0.25); } g.translate(0.75, 0, 0).rotateY(s); strahl.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: strahlT, transparent: true, side: THREE.DoubleSide, depthWrite: false }))); } strahl.position.set(...lichtOrt); szene.add(strahl);
  const falter = new THREE.Group(); { const s = new THREE.Shape(); s.moveTo(0, -0.02); s.bezierCurveTo(0.05, -0.14, 0.18, -0.12, 0.15, -0.02); s.bezierCurveTo(0.17, 0.05, 0.1, 0.13, 0.05, 0.1); s.lineTo(0, 0.02); const g = M.faerbe(new THREE.ShapeGeometry(s, 8).rotateX(PI / 2), (x, y, z) => Math.hypot(x, z) > 0.135 ? '#3B2A55' : '#FF9A2E'), m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }); for (const q of [1, -1]) { const f = netz(g, m, falter); f.scale.x = q; } szene.add(falter); }
  const moewen = new THREE.Group(); { const g = klebe([M.kugel(0.06, '#FFFFFF', 0, 0, 0, 0.8, 0.8, 2, 10), M.kugel(0.015, '#FF9A1F', 0, 0, 0.13, 1, 1, 1.6, 6)]), fl = M.faerbe(new THREE.BoxGeometry(0.26, 0.012, 0.09).translate(0.13, 0, 0), x => x > 0.2 ? '#5B6570' : '#FFFFFF'); for (let i = 0; i < 4; i++) { const o = new THREE.Group(); netz(g, matt, o); for (const s of [1, -1]) { const f = netz(fl, matt, o); f.scale.x = s; } moewen.add(o); } szene.add(moewen); }

  function leben(t, dt) {
    for (const b of beweg) { if (b.pendel) b.k.position.x = Math.sin(t * b.tempo) * b.pendel; else b.k.rotation[b.achse] = t * b.tempo; if (b.hops) b.g.position.y = b.y + Math.sin(t * 1.8) * b.hops; }
    if (gondel) gondel.k.forEach((m, i) => { const w = i / gondel.k.length * PI * 2 + t * gondel.tempo; m.position.set(-Math.sin(w) * gondel.r, Math.cos(w) * gondel.r, 0); });
    autos.forEach(a => { a.s += dt * a.v * a.richt; const [x, z, w] = strecke(a.s, 3.02 + a.richt * 0.135, 0.75 + a.richt * 0.135); a.m.position.set(x, BODEN, z); a.m.rotation.y = a.richt > 0 ? w : w + PI; });
    for (let i = 0; i < 8; i++) { const s = (t * 0.22 + i / 8) % 1; setze(rauchM, i, rauchOrt[0] + s * 0.35 + Math.sin(i * 7) * 0.04, rauchOrt[1] + s * 0.95, rauchOrt[2] + Math.cos(i * 5) * 0.05, 0, 0, 0, (0.07 + s * 0.14) * Math.min(1, (1 - s) * 3.5, s * 9 + 0.1)); } rauchM.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 26; i++) { const s = (t * 0.9 + i * 0.381) % 1, w = i * 2.4, r = s * (i % 2 ? 0.28 : 0.15); setze(tropfM, i, wasserOrt[0] + Math.cos(w) * r, wasserOrt[1] + 0.02 + s * 0.55 - s * s * (i % 2 ? 1.0 : 0.82), wasserOrt[2] + Math.sin(w) * r, 0, 0, 0, 0.02, 0.028, 0.02); } tropfM.instanceMatrix.needsUpdate = true;
    { const w = t * 0.16; flieger.position.set(Math.cos(w) * 8.6, 3.1 + Math.sin(t * 0.5) * 0.25, Math.sin(w) * 8.6); flieger.rotation.set(0, -w, -0.28, 'YXZ'); }
    ballon.position.set(-10.5 + Math.sin(t * 0.05) * 1.5, 1.6 + Math.sin(t * 0.4) * 0.2, -9.5 + Math.cos(t * 0.06) * 1.2); ballon.rotation.y = t * 0.1;
    boote.forEach((m, i) => { const w = t * (0.022 + i * 0.004) * (i === 1 ? -1 : 1) + i * 2.2 + 0.9, r = 11 + i * 1.5; m.position.set(Math.cos(w) * r, -0.42 + Math.sin(t * 1.3 + i) * 0.03, Math.sin(w) * r); m.rotation.set(Math.sin(t * 1.1 + i) * 0.05, i === 1 ? -w : PI - w, Math.sin(t * 0.9 + i) * 0.07, 'YXZ'); });
    strahl.rotation.y = t * 0.8;
    { const a = Math.sin(t * 0.7) * 0.4, b = Math.cos(t * 0.9) * 0.3; falter.rotation.y = Math.atan2(falterOrt[0] + a - falter.position.x, falterOrt[2] + b - falter.position.z) + PI; falter.position.set(falterOrt[0] + a, falterOrt[1] + Math.sin(t * 2.3) * 0.12, falterOrt[2] + b); const f = Math.sin(t * 15) * 0.8 + 0.25; falter.children[0].rotation.z = f; falter.children[1].rotation.z = -f; }
    moewen.children.forEach((o, i) => { const w = -t * (0.2 + i * 0.02) + i * 1.7, r = 7.8 + i * 0.7; o.position.set(Math.cos(w) * r, 1.8 + i * 0.35 + Math.sin(t + i) * 0.2, Math.sin(w) * r); o.rotation.set(0, PI - w, 0.3, 'YXZ'); const f = Math.sin(t * 6 + i * 2) * 0.45 + 0.1; o.children[1].rotation.z = f; o.children[2].rotation.z = -f; });
    platzLogo.rotation.y += kurz(cam.az - platzLogo.rotation.y) * Math.min(1, dt * 4);
    for (const s of Object.values(stapel)) { const a = Math.round((cam.az) / 0.01) * 0.01; s.g.rotation.y += kurz(a + 0.12 - s.g.rotation.y) * Math.min(1, dt * 5); const h = s.zieh ? 0.34 + Math.sin(t * 5) * 0.09 : 0.212; s.karte.position.y += (h - s.karte.position.y) * Math.min(1, dt * 8); s.karte.rotation.z = s.zieh ? Math.sin(t * 3.2) * 0.12 : s.karte.rotation.z * 0.9; }
  }

  // ---------- Kamera ----------
  const kurz = w => { w = (w + PI) % (2 * PI); if (w < 0) w += 2 * PI; return w - PI; };       // kürzester Drehweg
  const cam = { x: 0, y: 0, z: 0, az: 0.5, hoch: 0.9, weit: 40 }, soll = {}, hand = { az: 0, hoch: 0, zoom: 1 };
  let art = { menue: true }, ganz = false, W = 1, H = 1, rand = { o: 0, u: 0, r: 0 }, randS = { ...rand }, dpr = 1, kurzBis = 0;
  function wunsch(n) { if (n.kurz) { kurzBis = performance.now() + 1500; art.kurzFeld = n.feld; } else { const g = JSON.stringify(n) !== JSON.stringify(art); art = n; if (g) { hand.az = hand.hoch = 0; hand.zoom = 1; } } wach(); }
  function sollKamera(t) {
    const fb = Math.max(80, W - rand.r), fh = Math.max(80, H - rand.o - rand.u), tv = Math.tan(kamera.fov * PI / 360), th = tv * W / H;
    // so weit weg, dass „breit × hoch“ (in Feldern) in den freien Teil vom Bildschirm passt
    const passt = (b, h) => Math.max(b / 2 / (th * fb / W), h / 2 / (tv * fh / H));
    const quer = fb > fh * 1.2;
    if (art.menue) return Object.assign(soll, { x: 0, y: 0.3, z: 0, az: t * 0.07 + 0.5, hoch: 0.62, weit: passt(14.2, 9.5) });
    const kf = performance.now() < kurzBis ? art.kurzFeld : null;
    if (ganz && kf == null) return Object.assign(soll, { x: 0, y: 0, z: 0, az: 0, hoch: 0.98, weit: passt(13, 12.3) });
    if (art.wuerfel) return Object.assign(soll, { x: 0, y: 0.35, z: 0, az: cam.az, hoch: 0.98, weit: passt(4.1, 3.7) });
    if (art.stapel) { const s = stapel[art.stapel].g.position; return Object.assign(soll, { x: s.x, y: 0.35, z: s.z, az: cam.az, hoch: 0.95, weit: passt(3.4, 3) }); }
    let x, z, f; if (kf != null) { [x, z] = aufFeld(kf, 0, 0); f = feldOrt(kf); } else { const p = figs[art.figur ?? dran]; if (!p) return soll; x = p.x; z = p.z; f = null; }
    // Drehwinkel: gleitet an den Ecken weich um die Kurve
    const n = Math.max(Math.abs(x), Math.abs(z)) || 1, a = f ? f.w : Math.atan2(Math.sign(x) * Math.abs(x / n) ** 7, Math.sign(z) * Math.abs(z / n) ** 7), rein = 0.76;
    Object.assign(soll, { x: x * rein, y: 0.35, z: z * rein, az: a, hoch: 0.8, weit: passt(quer ? 7.5 : 4.9, 4.7) });
  }
  function kameraSetzen(t, dt, hart) {
    sollKamera(t); const k = hart ? 1 : 1 - Math.exp(-dt * (art.wuerfel ? 5.5 : 3.6));
    for (const n of ['x', 'y', 'z', 'hoch', 'weit']) cam[n] += (soll[n] - cam[n]) * k; cam.az += kurz(soll.az - cam.az) * k; for (const n in rand) randS[n] += (rand[n] - randS[n]) * k;
    const az = cam.az + hand.az, ho = klemm(cam.hoch + hand.hoch, 0.3, 1.5), d = cam.weit * hand.zoom;
    kamera.position.set(cam.x + Math.sin(az) * Math.cos(ho) * d, cam.y + Math.sin(ho) * d, cam.z + Math.cos(az) * Math.cos(ho) * d); kamera.lookAt(cam.x, cam.y, cam.z);
    fuell.position.copy(kamera.position); fuell.target.position.set(cam.x, cam.y, cam.z); kamera.near = Math.max(1, d - 18); kamera.far = d + 140; kamera.setViewOffset(W, H, randS.r / 2, (randS.u - randS.o) / 2, W, H); kamera.updateMatrixWorld();
  }
  function groesse(w, h) { W = w; H = h; dpr = Math.min(devicePixelRatio || 1, dprMax); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); kamera.aspect = w / h; kamera.updateProjectionMatrix(); wach(); }
  let dprMax = 2;

  // ---------- Finger: drehen, zoomen, antippen ----------
  const finger = new Map(); let bewegt = 0, abstand = 0;
  canvas.addEventListener('pointerdown', e => { finger.set(e.pointerId, [e.clientX, e.clientY]); if (finger.size === 1) bewegt = 0; else bewegt = 99; abstand = 0; try { canvas.setPointerCapture(e.pointerId); } catch {} });
  canvas.addEventListener('pointermove', e => {
    const f = finger.get(e.pointerId); if (!f || art.menue) return; const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY; wach();
    if (finger.size === 1) { bewegt += Math.hypot(dx, dy); if (bewegt > 8) { hand.az -= dx * 0.006; hand.hoch = klemm(hand.hoch + dy * 0.004, -0.5, 0.6); } }
    else if (finger.size === 2) { const [a, b] = [...finger.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (abstand) hand.zoom = klemm(hand.zoom * abstand / n, 0.45, 2.6); abstand = n; }
  });
  const los = e => { if (!finger.delete(e.pointerId)) return; abstand = 0; if (e.type === 'pointerup' && bewegt <= 8 && !finger.size && !art.menue) tippen(e); };
  canvas.addEventListener('pointerup', los); canvas.addEventListener('pointercancel', los);
  canvas.addEventListener('wheel', e => { e.preventDefault(); hand.zoom = klemm(hand.zoom * Math.exp(e.deltaY * 0.001), 0.45, 2.6); wach(); }, { passive: false });
  function tippen(e) {
    const r = canvas.getBoundingClientRect(), v = new V3((e.clientX - r.left) / W * 2 - 1, 1 - (e.clientY - r.top) / H * 2, 0.5).unproject(kamera).sub(kamera.position), t = (OBEN - kamera.position.y) / v.y, x = kamera.position.x + v.x * t, z = kamera.position.z + v.z * t;
    for (const [d, s] of Object.entries(stapel)) if (Math.hypot(x - s.g.position.x, z - s.g.position.z) < 0.85) return tippStapel(d);
    let best = 0.75, wer = -1; F.forEach((_, i) => { const o = feldOrt(i), a = Math.max(Math.abs(x - o.x), Math.abs(z - o.z)); if (Math.abs(x - o.x) <= (o.ecke || Math.abs(o.x) > 5 ? 0.75 : 0.5) && Math.abs(z - o.z) <= (o.ecke || Math.abs(o.z) > 5 ? 0.75 : 0.5) && a <= best) { best = a; wer = i; } });
    if (wer >= 0) tippFeld(wer);
  }

  // ---------- Bild für Bild ----------
  let an = false, letzte = 0, wachBis = 0, lauf = 0, langsam = 0, zeit = 0;
  const wach = () => { wachBis = performance.now() + 900; };
  function bild(jetzt, hart) {
    const roh = jetzt - letzte, dt = klemm(roh / 1000, 0.001, 0.06); letzte = jetzt; zeit += dt; uni.zeit.value = zeit;
    for (const a of [...anims]) { const t = (performance.now() - a.ab) / a.ms; if (t >= 1) a.ok(); else a.fn(klemm(t, 0, 1)); }
    if (bauNeu.length) malBesitz(performance.now() / 1000);
    leben(zeit, dt);
    figs.forEach((f, p) => { if (!f.laeuft && f.ziel) { const k = 1 - Math.exp(-dt * 9); f.x += (f.ziel[0] - f.x) * k; f.z += (f.ziel[1] - f.z) * k; } f.w += kurz(f.zw - f.w) * (1 - Math.exp(-dt * 12)); f.druck *= Math.exp(-dt * 7); f.gr += ((f.laeuft ? 1.14 : f.zg) - f.gr) * (1 - Math.exp(-dt * 8)); const wipp = p === dran && !f.laeuft ? Math.abs(Math.sin(zeit * 3)) * 0.05 : 0; f.g.position.set(f.x, f.y, f.z); f.g.rotation.y = f.w; f.k.position.y = 0.065 + wipp; f.g.scale.set(f.gr * (1 - f.druck * 0.6), f.gr * (1 + f.druck), f.gr * (1 - f.druck * 0.6)); });
    const d = figs[dran]; leucht.visible = !!d && !d.weg && !art.menue; if (leucht.visible) { leucht.position.set(d.x, OBEN + 0.02, d.z); leucht.scale.setScalar(1.02 + Math.sin(zeit * 3.4) * 0.07); }
    teilchen = teilchen.filter(q => (q.l -= dt * 0.9) > 0); teilchen.forEach((q, i) => { q.x += q.vx * dt; q.z += q.vz * dt; q.y += q.vy * dt; q.vy -= 9 * dt; if (q.y < OBEN + 0.02) { q.y = OBEN + 0.02; q.vy *= -0.35; q.vx *= 0.6; q.vz *= 0.6; } setze(konfM, i, q.x, q.y, q.z, q.d + zeit * 5, q.d * 2, zeit * 4, q.g * Math.min(1, q.l * 3), q.g * 0.4, q.g); konfM.setColorAt(i, q.f); });
    konfM.count = teilchen.length; if (teilchen.length) { konfM.instanceMatrix.needsUpdate = konfM.instanceColor.needsUpdate = true; }
    kameraSetzen(zeit, dt, hart); renderer.render(szene, kamera);
    // Zu langsam? Dann etwas gröber malen, damit es flüssig bleibt
    if (jetzt < wachBis && roh < 200) { langsam = langsam * 0.97 + roh * 0.03; if (langsam > 26 && dprMax > 1.1) { dprMax = Math.max(1.1, dprMax - 0.3); langsam = 14; groesse(W, H); } }
  }
  function schleife(jetzt) { if (!an) return; lauf = requestAnimationFrame(schleife); if (jetzt > wachBis && jetzt - letzte < 30) return; bild(jetzt); }      // wenn nichts los ist: nur 30 Bilder pro Sekunde (spart Akku)

  return {
    groesse, stand, figuren, hupf, flug, wurf, bild, konfetti,
    rahmen(o, u, r) { rand = { o, u, r }; wach(); },
    laeuft(ja) { if (ja === an) return; an = ja; cancelAnimationFrame(lauf); if (an) { letzte = performance.now(); wach(); lauf = requestAnimationFrame(schleife); } },
    menue(ja) { if (ja) wunsch({ menue: true }); else { wunsch({ figur: null }); } figs.forEach(f => f.g.visible = !ja && !f.weg); wuerfel.forEach(m => m.visible = !ja); },
    folge(p) { wunsch({ figur: p }); },
    zieh(d) { for (const k of ['er', 'ks']) stapel[k].zieh = k === d; if (d) wunsch({ stapel: d }); },
    ganz(ja) { if (ja !== undefined) { ganz = ja; hand.az = hand.hoch = 0; hand.zoom = 1; wach(); } return ganz; },
    async blink(i) { const o = feldOrt(i); wunsch({ feld: i, kurz: true }); blinkM.position.set(o.x, OBEN + 0.015, o.z); blinkM.rotation.y = o.w; await anim(1500, t => { blinkM.material.opacity = t >= 1 ? 0 : Math.abs(Math.sin(t * PI * 3)) * 0.75; }); },
    // Wo ist der Stapel auf dem Bildschirm? (für die fliegende Karte)
    stapelRect(d) { const g = stapel[d].g.position, v = new V3(g.x, OBEN + 0.2, g.z).project(kamera), a = new V3(g.x + Math.cos(cam.az) * 0.52, OBEN + 0.2, g.z - Math.sin(cam.az) * 0.52).project(kamera), b = Math.max(30, Math.abs(a.x - v.x) * W), r = canvas.getBoundingClientRect(), x = r.left + (v.x + 1) / 2 * W, y = r.top + (1 - v.y) / 2 * H; return { left: x - b / 2, top: y - b * 0.37, width: b, height: b * 0.74 }; },
    info: () => ({ ...renderer.info.render, dpr }),
  };
}

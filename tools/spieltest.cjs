// Spiele im echten Browser (Chromium) ausprobieren.
//   node tools/spieltest.cjs [spiel …]      öffnet die Spiele, meldet Fehler, macht je ein Bild (Ordner: $BILDER oder /tmp/spieltest)
// Im eigenen Testskript:
//   const { oeffne } = require('/pfad/zu/sandbox/tools/spieltest.cjs');
//   const s = await oeffne('schlange', { touch: true });   // s.seite = Playwright-Seite, s.fehler = Liste
//   await s.bild('name'); await s.ende();
// Mit { uhr: true } läuft das Spiel nur, wenn man will:  await s.lauf(2)  rechnet 2 Spielsekunden.
// Katz und Maus hat einen eigenen Helfer: apps/koshki-myshki/tests/im-browser.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const wurzel = path.resolve(__dirname, '..'), bilder = process.env.BILDER || '/tmp/spieltest';
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/json', '.webp': 'image/webp',
  '.png': 'image/png', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.css': 'text/css' };

async function oeffne(spiel, { touch = false, groesse = { width: 844, height: 390 }, speicher = {}, uhr = false } = {}) {
  const { chromium } = require('playwright');
  const server = http.createServer((q, r) => {
    let f = path.join(wurzel, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith('/')) f += 'index.html';
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYP[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
  });
  await new Promise(k => server.listen(0, '127.0.0.1', k));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ende = async () => { await browser.close(); server.close(); };
  try {
    // Service Worker aus, sonst testet man eine alte Version aus dem Cache
    const seite = await (await browser.newContext({ viewport: groesse, serviceWorkers: 'block', hasTouch: touch, isMobile: touch })).newPage();
    const fehler = [];
    seite.on('pageerror', e => fehler.push(e.message));
    seite.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) fehler.push(`${r.status()} ${r.url()}`); });
    await seite.addInitScript(({ speicher, uhr }) => {
      for (const [k, v] of Object.entries(speicher)) localStorage.setItem(k, v);
      if (!uhr) return;
      let t = 1000, dran = []; performance.now = () => t;
      window.requestAnimationFrame = f => dran.push(f);
      window.__lauf = (sek, dt = 1 / 30) => { for (let i = 0; i < sek / dt; i++) { t += dt * 1000; const jetzt = dran; dran = []; for (const f of jetzt) f(t); } };
    }, { speicher, uhr });
    await seite.goto(`http://127.0.0.1:${server.address().port}/${spiel ? `apps/${spiel}/` : ''}`);
    return {
      seite, fehler, ende,
      // polling als Zahl: mit angehaltener Uhr oder langsamer 3D-Grafik wartet Playwright sonst ewig
      warte: (f, ms = 60000) => seite.waitForFunction(f, null, { timeout: ms, polling: 300 }),
      lauf: sek => seite.evaluate(s => window.__lauf(s), sek),
      bild: async name => { fs.mkdirSync(bilder, { recursive: true }); const p = path.join(bilder, name + '.jpg'); await seite.screenshot({ path: p, type: 'jpeg', quality: 85, timeout: 90000 }); return p; },
    };
  } catch (e) { await ende(); throw e; }
}
module.exports = { oeffne };

if (require.main === module) (async () => {
  const alle = fs.readdirSync(path.join(wurzel, 'apps')).filter(a => a !== '_vorlage' && fs.existsSync(path.join(wurzel, 'apps', a, 'index.html')));
  let schlecht = 0;
  const offen = process.argv.length > 2 ? process.argv.slice(2) : ['', ...alle];
  async function teste(a) {
    const name = a || 'portal'; let s;
    try {
      s = await oeffne(a, { speicher: { 'km-qualitaet': 'schnell' } });
      await s.warte(() => { const k = document.getElementById('start'); return document.readyState === 'complete' && !k?.disabled; });
      await s.seite.waitForTimeout(1000);
      const bild = await s.bild(name);
      if (s.fehler.length) { schlecht++; console.log(`✗ ${name}: ${[...new Set(s.fehler)].join(' | ')}`); } else console.log(`✓ ${name}  ${bild}`);
    } catch (e) { schlecht++; console.log(`✗ ${name}: ${e.message.split('\n')[0]} ${s?.fehler.join(' | ') || ''}`); }
    await s?.ende();
  }
  // Höchstens drei Browser gleichzeitig: ohne Grafikkarte rechnet der Prozessor die 3D-Bilder
  await Promise.all([1, 2, 3].map(async () => { while (offen.length) await teste(offen.shift()); }));
  process.exit(schlecht ? 1 : 0);
})();

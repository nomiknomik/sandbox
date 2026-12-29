// Katz und Maus im Browser testen: Spiel starten, Zeit vorspulen, Katze versetzen, Bilder machen.
//   const s = await require('…/apps/koshki-myshki/tests/im-browser.cjs').starte();
//   await s.seite.evaluate(() => __km.katze.teleport({ x: -9, y: 0.1, z: 13 }));   // __km = das ganze Spiel (Ende von main.js)
//   await s.lauf(2); await s.bild('garten'); await s.ende();
const { oeffne } = require('../../../tools/spieltest.cjs');
exports.starte = async (o = {}) => {
  const s = await oeffne('koshki-myshki', { uhr: true, ...o, speicher: { 'km-qualitaet': 'schnell', ...o.speicher } });
  await s.warte(() => window.__km && !document.getElementById('start').disabled, 100000);
  await s.seite.evaluate(() => {      // beim Vorspulen nicht malen: das ist ohne Grafikkarte viel zu langsam
    const n = __km.nachbild, male = n.male.bind(n); window.__malen = false;
    n.male = (...a) => { if (window.__malen) male(...a); };
    document.getElementById('start').click();
  });
  const bild = s.bild;
  s.bild = async name => { await s.seite.evaluate(() => { window.__malen = true; __km.renderer.shadowMap.needsUpdate = true; __lauf(1 / 30); window.__malen = false; }); return bild(name); };
  return s;
};

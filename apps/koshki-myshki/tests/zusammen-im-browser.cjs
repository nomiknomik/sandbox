// Zusammen spielen mit drei Browsern gegen den Verbindungs-Dienst auf dem eigenen Rechner:
//   node apps/koshki-myshki/tests/zusammen-im-browser.cjs       (lädt wrangler über npx)
const assert = require('node:assert/strict');
const { starte, starteDienst, DIENST } = require('./im-browser.cjs');

(async () => {
  const dienstEnde = await starteDienst();
  const geraete = [];
  try {
    for (let i = 0; i < 3; i++) geraete.push(await starte({ speicher: { 'km-dienst': DIENST, 'km-familie': 'geheim' } }));
    const [wirt, a, b] = geraete, in_ = (g, f, x) => g.seite.evaluate(f, x);
    // im Fenster tippen wie im Spiel (die Verbindung braucht einen Moment)
    const tippe = (g, id) => in_(g, id => { document.getElementById(id).click(); }, id);
    const bis = (g, f, was) => g.seite.waitForFunction(f, null, { timeout: 30000, polling: 100 }).catch(async () => assert.fail(was + ' – Status: ' + await g.seite.evaluate(() => document.getElementById('zStatus').textContent)));
    const mach_mit = async g => { await tippe(g, 'bZusammen'); await tippe(g, 'zDazuWahl'); await bis(g, () => __km.zusammen.leitung, 'Mitmachen klappt nicht'); };
    await tippe(a, 'bZusammen'); await tippe(a, 'zDazuWahl');
    await bis(a, () => document.getElementById('zStatus').textContent.includes('Es läuft noch kein Spiel'), 'keine Meldung ohne Gastgeber');
    await tippe(wirt, 'bZusammen'); await tippe(wirt, 'zNeu');
    await bis(wirt, () => __km.zusammen.leitung, 'Neues Spiel klappt nicht');
    const lauf = async sek => { for (let t = 0; t < sek; t += 0.1) { for (const g of geraete) await g.lauf(0.1); await wirt.seite.waitForTimeout(60); } };
    await mach_mit(a);

    // Die Tasche der anderen: ausgesucht wird wie im Spiel, oben links unter 🎒
    const waehle = (g, art) => in_(g, art => { document.getElementById('bTasche').click(); document.querySelector(`#tasche [data-art="${art}"]`).click(); document.getElementById('tasche').click(); }, art);
    // welche Tasche sieht Gerät g an Katze nr? (nur was wirklich zu sehen ist)
    const tasche = (g, nr) => in_(g, nr => { const m = __km.zusammen.andere.get(nr)?.modell; if (!m) return 'keine Katze';
      const da = m.koerper.children.filter(o => o.name.startsWith('tasche:') && o.visible); return da.map(o => o.name.slice(7)).join('+') || 'ohne'; }, nr);
    await lauf(1);
    await waehle(a, 'rucksack'); await lauf(0.5);
    assert.equal(await tasche(wirt, 1), 'rucksack', 'Gastgeber sieht den Rucksack von A nicht');
    await mach_mit(b); await lauf(1);                            // B kommt erst jetzt dazu
    assert.equal(await tasche(b, 1), 'rucksack', 'B sieht den Rucksack von A nicht');
    assert.equal(await tasche(b, 0), 'ohne');
    await waehle(a, 'tragetasche'); await waehle(wirt, 'rucksack'); await lauf(0.5);
    for (const g of [wirt, b]) assert.equal(await tasche(g, 1), 'tragetasche', 'nach dem Wechsel');
    for (const g of [a, b]) assert.equal(await tasche(g, 0), 'rucksack', 'Tasche des Gastgebers');
    console.log('✓ alle sehen die Taschen der anderen, auch später dazugekommen und nach einem Wechsel');

    const tiere = g => in_(g, () => ({ m: [__km.maeuse[0].zustand, ...__km.maeuse[0].pos.toArray()], h: __km.hunde[0].pos.toArray(), s: __km.sauger[0].pos.toArray() }));
    const gleich = async was => {
      const [w, ...andere] = await Promise.all(geraete.map(tiere));
      for (const o of andere) for (const k of ['m', 'h', 's']) w[k].forEach((v, i) => typeof v === 'number' ? assert(Math.abs(v - o[k][i]) < 0.6, `${was}: ${k} ${w[k]} ≠ ${o[k]}`) : assert.equal(o[k][i], v, `${was}: ${k}`));
    };
    await lauf(3); await gleich('nach 3 Sekunden'); console.log('✓ alle sehen Maus, Hund und Staubsauger an derselben Stelle');

    // Mitspieler A fängt die Maus
    await in_(wirt, () => { const m = __km.maeuse[0]; Object.assign(m, { zustand: 'raus', warte: 99, weg: null, schutz: 0, schreck: 9 }); m.pos.set(m.tuer.x, m.y, m.tuer.z); });
    const stelle = await in_(wirt, () => ({ x: __km.maeuse[0].pos.x, y: __km.maeuse[0].y + 0.05, z: __km.maeuse[0].pos.z }));
    await in_(a, p => __km.katze.teleport(p), stelle);
    await lauf(1);
    assert.equal(await in_(wirt, () => __km.maeuse[0].zustand), 'gefangen', 'Maus nicht gefangen');
    assert.equal(await in_(wirt, () => __km.maeuse[0].wen), 1);
    for (const g of geraete) assert.equal(await in_(g, () => __km.aufgaben.stand.maus), 1, 'Aufgabe Maus');
    await gleich('beim Fangen'); console.log('✓ A fängt die Maus für alle, die Aufgabe zählt einmal');
    await a.bild('zusammen-maus');

    // Der Hund sieht die Katze von B
    const hund = await in_(wirt, () => __km.hunde[0].pos.toArray());
    const vorher = await in_(wirt, () => __km.aufgaben.stand.hund || 0);
    await in_(b, p => __km.katze.teleport({ x: p[0] + 0.8, y: p[1] + 0.1, z: p[2] }), hund);
    await lauf(2);
    const bellen = await in_(wirt, () => __km.aufgaben.stand.hund || 0);
    assert(bellen > vorher, 'Hund bellt nicht');
    for (const g of [a, b]) assert.equal(await in_(g, () => __km.aufgaben.stand.hund), bellen);
    await gleich('beim Bellen'); console.log(`✓ der Hund jagt B, ${bellen}-mal Bellen zählt für alle gleich`);
    await b.bild('zusammen-hund');

    // Der Gastgeber muss ins Krankenhaus: für die anderen geht es weiter
    const ort = g => in_(g, () => __km.sauger[0].pos.toArray());
    await in_(wirt, () => __km.insKrankenhaus(true));
    const frueher = await ort(a); await lauf(4); const jetzt = await ort(a);
    assert(Math.hypot(jetzt[0] - frueher[0], jetzt[2] - frueher[2]) > 0.05, 'Staubsauger steht, solange der Gastgeber Pause macht');
    console.log('✓ macht der Gastgeber Pause, geht die Welt weiter');

    // B trägt etwas fort und legt es ab, dann kippt A das Aquarium um
    const sache = await in_(b, () => { const d = __km.bau.dyn.find(d => !d.weg && d.k.tragbar && !d.k.zerbrechlich), p = d.body.translation(); __km.katze.yaw = 0; __km.katze.teleport({ x: p.x, y: p.y - 0.1, z: p.z - 0.2 }); return d.id; });
    await lauf(0.3); await in_(b, () => __km.maul.nehmen()); await lauf(0.5);
    const lage = g => in_(g, id => { const d = __km.bau.dyn.find(d => d.id === id), p = d.body.translation(); return { p: [p.x, p.y, p.z], nr: d.traeger }; }, sache);
    assert.equal(await in_(b, () => __km.maul.beute?.id), sache, 'B hat nichts im Maul');
    for (const g of [wirt, a]) assert.equal((await lage(g)).nr, 2, 'hängt nicht bei B im Maul');
    await in_(b, () => __km.maul.ablegen()); await lauf(3);
    const [w, ...andere] = await Promise.all(geraete.map(lage));
    for (const o of andere) w.p.forEach((v, i) => assert(Math.abs(v - o.p[i]) < 0.1, `abgelegt: ${w.p} ≠ ${o.p}`));
    console.log(`✓ B trägt ${sache.split(':')[0]}, alle sehen es im Maul und danach am selben Platz`);
    await in_(a, () => __km.welt.c.aquarium.kippe(0) ?? __km.welt.aquariumUm(0)); await lauf(0.5);
    for (const g of geraete) assert.equal(await in_(g, () => __km.aquarium.umgekippte().length), 1, 'Aquarium');
    console.log('✓ das umgekippte Aquarium sehen alle');

    // B trägt A, alle sehen es; A strampelt sich mit Springen los
    const platz = await in_(a, () => __km.katze.teleport({ x: __km.kinder[0].pos.x + 1, y: __km.kinder[0].pos.y + 0.1, z: __km.kinder[0].pos.z }) ?? __km.katze.fuesse);
    await in_(b, p => { __km.katze.yaw = Math.PI / 2; __km.katze.teleport({ x: p.x - 0.4, y: p.y + 0.05, z: p.z }); }, platz);
    await lauf(1); await b.seite.keyboard.press('KeyR'); await lauf(0.5);
    await in_(b, () => { __km.katze.schub = { x: -3, z: 0 }; }); await lauf(1);
    // wo jedes Gerät die Katzen A (1) und B (2) sieht
    const paar = () => Promise.all(geraete.map(g => in_(g, () => [1, 2].map(n => { const p = n === __km.zusammen.nr ? __km.katze.pos : __km.zusammen.andere.get(n).pos; return [p.x, p.y, p.z]; }))));
    const abstand = ([p, q]) => Math.hypot(p[0] - q[0], p[2] - q[2]);
    assert.equal(await in_(a, () => __km.zusammen.huckepack.getragen), true, 'A wird nicht getragen');
    for (const p of await paar()) assert(abstand(p) < 0.45 && p[0][1] > p[1][1] - 0.05, `A hängt nicht an B: ${JSON.stringify(p)}`);
    console.log('✓ B trägt A, alle sehen es');
    await in_(b, () => __km.setBlick(Math.PI / 2 - 1.2, -0.3)); await lauf(0.3); await b.bild('zusammen-tragen');
    await a.seite.keyboard.press('Space'); await lauf(1);
    assert.equal(await in_(a, () => __km.zusammen.huckepack.getragen), false, 'A ist nicht frei');
    assert.equal(await in_(b, () => __km.zusammen.huckepack.melden().h), undefined);
    await in_(b, () => { __km.katze.schub = { x: -4, z: 0 }; }); await lauf(1);
    for (const p of await paar()) assert(abstand(p) > 0.5, `A hängt noch an B: ${JSON.stringify(p)}`);
    console.log('✓ A springt und ist frei');

    // Ein Kind für alle: B ruft es im Kinderzimmer, es läuft bei allen mit
    const kind = g => in_(g, () => { const k = __km.kinder[0]; return { p: k.pos.toArray(), a: k.art, o: k.ort, fremd: k.fremd }; });
    const kindGleich = async was => {
      const [w, ...andere] = await Promise.all(geraete.map(kind));
      for (const o of andere) { assert.equal(o.a, w.a, `${was}: ${o.a} ≠ ${w.a}`); assert.equal(o.o, w.o, was); w.p.forEach((v, i) => assert(Math.abs(v - o.p[i]) < 0.6, `${was}: ${w.p} ≠ ${o.p}`)); }
      return w;
    };
    await kindGleich('am Anfang');
    await in_(b, () => { const k = __km.kinder[0]; __km.katze.teleport({ x: k.pos.x + 0.5, y: k.pos.y + 0.2, z: k.pos.z }); });
    await lauf(0.3); await in_(b, () => __km.raum.kindRufen()); await lauf(1);
    assert.equal((await kindGleich('gerufen')).a, 'folgt');
    assert.deepEqual((await Promise.all(geraete.map(kind))).map(k => k.fremd), [true, true, false]);
    console.log('✓ B ruft das Kind, es folgt B und alle sehen es');

    // Blinken: nur nach einem Treffer, bei der eigenen Katze wie bei den anderen
    const sicht = async () => {      // [bei B selbst, beim Gastgeber] über eine halbe Sekunde
      const alle = [[], []];
      for (let i = 0; i < 6; i++) { await lauf(0.1); alle[0].push(await in_(b, () => __km.katze.modell.wurzel.visible)); alle[1].push(await in_(wirt, () => __km.zusammen.andere.get(2).modell.wurzel.visible)); }
      return alle.map(a => a.includes(true) && a.includes(false) ? 'blinkt' : a[0] ? 'ruhig' : 'weg');
    };
    await in_(wirt, p => __km.katze.teleport(p), platz);
    await in_(b, () => __km.katze.gesundheit.schonen(0.5));
    assert.deepEqual(await sicht(), ['ruhig', 'ruhig'], 'geschützt, aber nicht getroffen');
    await in_(b, () => __km.katze.gesundheit.treffer());
    await lauf(0.1);
    assert.deepEqual(await sicht(), ['blinkt', 'blinkt'], 'nach dem Treffer');
    await lauf(2.5);
    assert.deepEqual(await sicht(), ['ruhig', 'ruhig'], 'Schonzeit vorbei');
    console.log('✓ die Katze blinkt nur nach einem Treffer, das sehen auch die anderen');

    // Mit der Rakete nach Glibbon
    await in_(b, () => __km.raum.druecken()); await lauf(8);
    await in_(b, () => { const p = __km.raum.punkt(2.2), k = __km.kinder[0]; k.pos.set(p.x + 0.6, 0, p.z); k.weg = null; __km.katze.teleport({ x: p.x - 0.6, y: 0.4, z: p.z }); });
    await lauf(0.5); await in_(b, () => __km.raum.einsteigen()); await lauf(8);
    assert.equal((await kindGleich('eingestiegen')).a, 'bord');
    await in_(b, () => __km.raum.tun('start')); await lauf(10);
    await in_(b, () => __km.raum.landen('glibbon')); await lauf(9);
    await in_(b, () => __km.raum.aussteigen()); await lauf(6);
    const dort = await kindGleich('auf Glibbon');
    assert.equal(dort.o, 'glibbon'); assert.notEqual(dort.a, 'bord');
    console.log('✓ das Kind fliegt mit und steigt auf Glibbon aus');
    await b.bild('zusammen-kind');

    // Der Gastgeber holt es dort ab (er hat es vorher nie gerufen) und bringt es heim
    await in_(wirt, () => { __km.raum.starten(); }); await lauf(10);
    await in_(wirt, () => __km.raum.landen('glibbon')); await lauf(9);
    await in_(wirt, () => __km.raum.aussteigen()); await lauf(4);
    await in_(wirt, () => { const k = __km.kinder[0]; __km.katze.teleport({ x: k.pos.x + 0.5, y: k.pos.y + 0.2, z: k.pos.z }); __km.raum.kindRufen(); });
    await lauf(1); await in_(wirt, () => __km.raum.einsteigen()); await lauf(12);
    assert.equal((await kindGleich('Gastgeber eingestiegen')).a, 'bord');
    await in_(wirt, () => __km.raum.tun('start')); await lauf(10);
    await in_(wirt, () => __km.raum.landen('erde')); await lauf(9);
    await in_(wirt, () => __km.raum.aussteigen()); await lauf(6);
    assert.equal((await kindGleich('wieder zu Hause')).o, 'erde');
    console.log('✓ der Gastgeber holt es ab und bringt es heim');

    // Die Planeten: B ist noch auf Glibbon, A kommt nach (ohne Flug: direkt hingestellt)
    const beame = (g, id) => in_(g, id => __km.raum.ankommen(id), id);
    const glibbon = g => in_(g, () => { const p = __km.raum.planeten.glibbon; return [p.bewohner[0].body.translation(), p.maeuse[0].pos, p.hunde[0].pos].flatMap(q => [q.x, q.y, q.z]); });
    await beame(a, 'glibbon'); await lauf(3);
    const [wg, ag, bg] = await Promise.all(geraete.map(glibbon));
    for (const o of [ag, bg]) wg.forEach((v, i) => assert(Math.abs(v - o[i]) < 0.6, `Glibbon: ${wg} ≠ ${o}`));
    console.log('✓ Aliens, Alienmaus und Alienhund stehen überall an derselben Stelle, auch beim Gastgeber zu Hause');

    const doppelt = g => in_(g, () => { const ids = __km.bau.dyn.filter(d => !d.weg).map(d => d.id); return [ids.filter((v, i) => ids.indexOf(v) !== i), ids.filter(v => Number(v.split(':')[1]) > 250).length]; });
    const zahl = await Promise.all(geraete.map(doppelt));
    for (const [d, n] of zahl) { assert.deepEqual(d, [], 'Sachen doppelt'); assert(n > 20 && n === zahl[0][1], `Sachen auf Glibbon: ${zahl.map(z => z[1])}`); }
    console.log('✓ die Sachen auf Glibbon gibt es überall genau einmal');

    // A macht Unsinn neben einem Alien: es jagt A
    await in_(a, () => { const q = __km.raum.planeten.glibbon.bewohner[0].fuesse; __km.katze.teleport({ x: q.x + 1.5, y: 0.3, z: q.z }); });
    await lauf(0.5); await in_(a, () => { __km.welt.aergern(__km.katze.fuesse, 60, true); }); await lauf(0.5);
    const jagd = await Promise.all(geraete.map(g => in_(g, () => { const b = __km.raum.planeten.glibbon.bewohner[0]; return [b.zustand !== 'ruhe', b.wen]; })));
    assert.deepEqual(jagd, [[true, 1], [true, 1], [true, 1]]);
    console.log('✓ die Aliens jagen die Katze, die Unsinn macht');
    await a.bild('zusammen-glibbon');

    // Goldschmuck: A hebt etwas auf, B sieht es nicht mehr
    await beame(a, 'aurelia'); await lauf(0.5); await beame(b, 'aurelia'); await lauf(1);
    const schmuck = g => in_(g, () => __km.raum.planeten.aurelia.schatz.map(s => s.id + (s.da ? '' : ' weg')));
    assert.deepEqual(await schmuck(a), await schmuck(b));
    await in_(a, () => { __km.tasche.d.art = 'rucksack'; const s = __km.raum.planeten.aurelia.schatz[1]; __km.katze.teleport({ x: s.x, y: s.y + 0.2, z: s.z }); });
    await lauf(1);
    const nach = await schmuck(b);
    assert(nach[1].endsWith(' weg'), `bei B liegt es noch: ${nach}`); assert.deepEqual(await schmuck(a), nach);
    await beame(wirt, 'aurelia'); await lauf(0.5);
    assert.deepEqual(await schmuck(wirt), nach, 'Gastgeber landet später');
    console.log('✓ aufgehobener Schmuck verschwindet bei allen');
    // Auf Aurelia tragen alle den Atemanzug, die Tasche bleibt darunter zu sehen wie bei der eigenen Katze
    await waehle(a, 'rucksack'); await lauf(0.5);
    assert.equal(await in_(b, () => __km.zusammen.andere.get(1).anzugAn), true, 'A hat keinen Atemanzug an');
    assert.equal(await tasche(b, 1), 'rucksack', 'Tasche unter dem Atemanzug');
    console.log('✓ auch unter dem Atemanzug sieht man die Tasche');
    await b.bild('zusammen-aurelia');

    // B steigt aus und tippt „Neues Spiel“: es läuft schon eins → mitmachen oder ersetzen
    await in_(b, () => __km.zusammen.beenden());
    await tippe(b, 'bZusammen'); await tippe(b, 'zNeu');
    await bis(b, () => document.getElementById('zsBelegt').classList.contains('zeig'), 'keine Rückfrage');
    assert.equal(await in_(b, () => !!__km.zusammen.leitung), false);
    await tippe(b, 'zErsetzen');
    await bis(b, () => __km.zusammen.leitung && __km.zusammen.gastgeber, 'Ersetzen klappt nicht');
    for (const g of [wirt, a]) await bis(g, () => !__km.zusammen.leitung, 'das alte Spiel läuft weiter');
    // A war beim alten Spiel und findet von selbst ins neue
    await bis(a, () => __km.zusammen.leitung, 'A kommt nicht von selbst ins neue Spiel'); await lauf(1);
    assert.equal(await in_(b, () => __km.zusammen.andere.size), 1, 'A kommt nicht ins neue Spiel');
    console.log('✓ ein laufendes Spiel lässt sich nach Rückfrage ersetzen');

    // Wiederfinden nach einem Rauswurf: B ist Gastgeber, A Mitspieler
    const sehen = async was => { await lauf(1); for (const g of [b, a]) assert.equal(await in_(g, () => __km.zusammen.da().size), 1, was); };
    const lade = async g => { await g.seite.reload(); await g.warte(() => window.__km && !document.getElementById('start').disabled, 100000);
      await in_(g, () => { __km.nachbild.male = () => {}; document.getElementById('start').click(); }); };
    await sehen('vor dem Rauswurf');
    await lade(b);                                             // Gastgeber fliegt raus
    await bis(a, () => !__km.zusammen.leitung && !document.getElementById('zInfo').textContent.includes('Katze'), 'A merkt nichts');
    assert.match(await in_(a, () => document.getElementById('zInfo').textContent), /verbinde neu/);
    await tippe(b, 'bZusammen'); await tippe(b, 'zNeu');
    await bis(b, () => __km.zusammen.leitung, 'Gastgeber kann nicht neu eröffnen');
    await bis(a, () => __km.zusammen.leitung, 'A kommt nicht von selbst wieder');
    await sehen('nach dem Neuladen des Gastgebers');
    console.log('✓ lädt der Gastgeber neu und eröffnet wieder, ist der Mitspieler von selbst zurück');
    await in_(b, () => __km.welt.zerstoere(__km.bau.dyn.find(d => d.k.zerbrechlich && !d.weg).id, false));
    await lade(a); await mach_mit(a); await sehen('nach dem Neuladen des Mitspielers');
    assert.deepEqual(await in_(a, () => [...__km.welt.kaputt]), await in_(b, () => [...__km.welt.kaputt]), 'Welt ist nicht gleich');
    console.log('✓ lädt der Mitspieler neu, sieht er wieder die gemeinsame Welt');
    // „Zurück“ gewischt: man bleibt im Spiel
    await a.seite.mouse.click(400, 200);
    await in_(a, () => { window.__nochDa = true; history.back(); });
    await a.seite.waitForTimeout(1000);
    assert.equal(await in_(a, () => window.__nochDa && !!__km.zusammen.leitung), true, '„Zurück“ wirft aus dem Spiel');
    console.log('✓ „Zurück“ wirft nicht aus dem Spiel');

    for (const g of geraete) assert.deepEqual(g.fehler, []);
  } finally {
    for (const g of geraete) await g.ende();
    dienstEnde();
  }
})().catch(e => { console.error(e.message); process.exitCode = 1; });

// Verbindung zwischen den Geräten: erst über den Verbindungs-Dienst (server/verbinden/) finden,
// dann direkt miteinander reden (WebRTC). Ein Gerät ist Gastgeber, die anderen hängen an ihm.
const DIENST = 'https://spiele-verbinden.leon19.workers.dev';
// zum Testen auf dem eigenen Rechner darf man eine andere Adresse einstellen
const dienst = () => (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && localStorage.getItem('km-dienst')) || DIENST;
const b64 = t => btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Es gibt genau einen Familien-Raum, darum muss niemand Zahlen eintippen
const RAUM = '0000';

export const GRUENDE = { 4001: 'Das Passwort stimmt nicht.', 4003: 'Das Spiel ist schon voll.', 4004: 'Es läuft noch kein Spiel. Erst tippt ein Gerät auf „Neues Spiel“.' };

// Wege holen, auf denen sich die Geräte finden. Prüft dabei gleich das Passwort.
export async function holeWege(passwort) {
  let r;
  try { r = await fetch(dienst() + '/ice', { method: 'POST', body: JSON.stringify({ passwort }) }); }
  catch { throw new Error('Keine Verbindung zum Internet.'); }
  if (r.status === 401) throw Object.assign(new Error(GRUENDE[4001]), { passwort: true });
  if (!r.ok) throw new Error('Der Verbindungs-Dienst antwortet nicht.');
  return (await r.json()).iceServers;
}

// Leitung zum Dienst. Kleine Zettel hin und her; Antworten werden der Reihe nach bearbeitet.
function zettel(wunsch, passwort, onZettel, onZu) {
  const ws = new WebSocket(`${dienst().replace(/^http/, 'ws')}/raum/${RAUM}?${wunsch}`, ['km', b64(passwort)]);
  let reihe = Promise.resolve();
  ws.onmessage = e => { reihe = reihe.then(() => onZettel(JSON.parse(e.data))).catch(() => {}); };
  // Wann war das Gerät zuletzt wach? Nach dem Bildschirm-Aus kommt «zu» erst beim Aufwachen an.
  let tick = Date.now(), davor = 0, seitWach = 0;
  const wach = setInterval(() => {
    const jetzt = Date.now();
    if (jetzt - tick > 60000) { davor = tick; seitWach = jetzt; }
    tick = jetzt;
    if (ws.readyState === 1) ws.send('{}');
  }, 30000);
  ws.onclose = e => {
    clearInterval(wach);
    const jetzt = Date.now();
    onZu(e.code, jetzt - tick > 60000 ? tick : jetzt - seitWach < 30000 ? davor : jetzt);   // 2. Wert: seit wann weg
  };
  return ws;
}
const sende = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
// Für Spielbewegungen: lieber eine Nachricht verlieren als auf sie warten
const KANAL = { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 };
// Für Ereignisse (Vase kaputt, Treffer …): darf nichts verloren gehen
const SICHER = { negotiated: true, id: 1 };

const WARTEN = 5 * 60000;     // so lange wartet man nach einem Abbruch aufeinander
// Nach einem Abbruch: in Ruhe immer wieder probieren, aber nicht ewig. aus() = jemand will nicht mehr
export async function nochmal(versuch, { pause = 3000, dauer = WARTEN, aus = () => false } = {}) {
  const ende = Date.now() + dauer;
  let fehler;
  do {
    await new Promise(r => setTimeout(r, pause));
    if (aus()) return;
    try { return await versuch(); }
    catch (e) { fehler = e; }
  } while (!fehler.passwort && !aus() && Date.now() < ende);
  throw fehler;
}

// Gastgeber: eröffnet das Spiel. onDa(nr) / onNachricht(nr, m) / onWeg(nr) / onErsetzt()
// onAus() = zu lange weg und niemand mehr da: nicht heimlich mit der alten Welt zurückkommen
// onStand('weg' | 'belegt' | 'da') = wie es um die Leitung zum Dienst steht (sie kommt von selbst wieder)
// Läuft schon eins, kommt ein Fehler mit „belegt“; mit «ersetzen» wird das alte beendet.
export async function eroeffnen(passwort, { ersetzen, onDa, onNachricht, onWeg, onErsetzt, onAus = () => {}, onStand = () => {} }) {
  const wege = await holeWege(passwort);
  const gaeste = new Map();          // nr → { pc, kanal }  (eigene Nummer, nicht die vom Dienst)
  let ws, zu = false, naechste = 1, stand = 'da', wegSeit = 0;
  const melde = neu => { if (neu !== stand) onStand(stand = neu); };
  const weg = nr => { const g = gaeste.get(nr); if (!g) return; gaeste.delete(nr); g.pc.close(); onWeg(nr); };

  async function neuerGast(platz, plaetze) {
    const nr = naechste++, pc = new RTCPeerConnection({ iceServers: wege }), kanal = pc.createDataChannel('katze', KANAL), sicher = pc.createDataChannel('ereignis', SICHER);
    gaeste.set(nr, { pc, kanal, sicher });
    plaetze.set(platz, pc);
    pc.onicecandidate = e => e.candidate && sende(ws, { an: platz, d: { ice: e.candidate } });
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) weg(nr); };
    sicher.onopen = () => onDa(nr);
    sicher.onclose = () => weg(nr);
    kanal.onmessage = sicher.onmessage = e => onNachricht(nr, JSON.parse(e.data));
    await pc.setLocalDescription();
    sende(ws, { an: platz, d: { sdp: pc.localDescription } });
  }

  const verbinde = (wunsch = 'rolle=wirt') => new Promise((ok, nein) => {
    const plaetze = new Map();       // Platz beim Dienst → Verbindung
    let offen = false;
    ws = zettel(wunsch, passwort, async m => {
      if (m.t === 'da') return neuerGast(m.nr, plaetze);
      const pc = plaetze.get(m.von); if (!pc || !m.d) return;
      if (m.d.sdp) await pc.setRemoteDescription(m.d.sdp); else if (m.d.ice) await pc.addIceCandidate(m.d.ice);
    }, (grund, seit) => {
      if (!offen) return nein(grund);
      if (grund === 4008) return onErsetzt();      // ein anderes Gerät hat das Spiel übernommen
      if (!zu) { wegSeit = seit; melde(grund === 4009 ? 'belegt' : 'weg'); wieder(); }     // z. B. nach dem Bildschirm-Aus
    });
    // Der Dienst schließt sofort wieder, wenn er nein sagt – kurz abwarten
    ws.onopen = () => setTimeout(() => { if (ws.readyState === 1) { offen = true; ok(); } }, 600);
  });

  // Nie mit „ersetzen“: sonst würden wir beim Wieder-Verbinden andere hinauswerfen
  const wieder = () => setTimeout(() => {
    if (zu) return;
    // Wer noch direkt verbunden ist, spielt weiter mit uns – dann ist nichts veraltet
    if (Date.now() - wegSeit > WARTEN && ![...gaeste.values()].some(g => g.kanal.readyState === 'open')) { zu = true; return onAus(); }
    // 4009 = der Platz ist besetzt: vom eigenen hängengebliebenen Gerät oder einem neuen Spiel
    verbinde().then(() => { if (ws.readyState === 1) melde('da'); }, grund => { melde(grund === 4009 ? 'belegt' : stand); wieder(); });
  }, 2000);

  // ersetzen nur beim ersten Mal – beim Wieder-Verbinden würden wir sonst andere hinauswerfen
  try { await verbinde(ersetzen ? 'rolle=wirt&ersetzen=1' : 'rolle=wirt'); }
  catch (grund) {
    if (grund !== 4009) throw new Error(GRUENDE[grund] || 'Der Verbindungs-Dienst antwortet nicht.');
    // Ein alter Dienst kennt „ersetzen“ noch nicht und sagt trotzdem „belegt“
    throw Object.assign(new Error(ersetzen ? 'Ersetzen geht noch nicht: Der Verbindungs-Dienst muss erst neu veröffentlicht werden. Schließe das Spiel auf dem anderen Gerät oder mach dort mit.' : 'Es läuft schon ein Spiel.'), { belegt: true });
  }
  return {
    sende: (nr, m, wichtig) => { const g = gaeste.get(nr), k = wichtig ? g?.sicher : g?.kanal; if (k?.readyState === 'open') k.send(JSON.stringify(m)); },
    gaeste: () => [...gaeste.keys()].filter(nr => gaeste.get(nr).kanal.readyState === 'open'),
    schliessen: () => { zu = true; ws.close(); for (const nr of [...gaeste.keys()]) weg(nr); },
  };
}

// Mitspieler: dazukommen. onNachricht(m) / onZu()
export async function beitreten(passwort, { onNachricht, onZu }) {
  const wege = await holeWege(passwort);
  const pc = new RTCPeerConnection({ iceServers: wege }), kanal = pc.createDataChannel('katze', KANAL), sicher = pc.createDataChannel('ereignis', SICHER);
  let ws, fertig = false, aus = false;
  const ende = () => { if (aus) return; aus = true; pc.close(); ws.close(); if (fertig) onZu(); };
  await new Promise((ok, nein) => {
    const abbruch = text => { ende(); nein(new Error(text)); };
    const geduld = setTimeout(() => abbruch('Die Geräte finden sich nicht. Nochmal probieren.'), 20000);
    ws = zettel('rolle=gast', passwort, async m => {
      if (!m.d) return;
      if (m.d.ice) return pc.addIceCandidate(m.d.ice);
      await pc.setRemoteDescription(m.d.sdp);
      await pc.setLocalDescription();
      sende(ws, { d: { sdp: pc.localDescription } });
    }, grund => { if (!fertig && !aus) { clearTimeout(geduld); abbruch(GRUENDE[grund] || 'Der Gastgeber ist nicht mehr da.'); } });
    pc.onicecandidate = e => e.candidate && sende(ws, { d: { ice: e.candidate } });
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) ende(); };
    sicher.onopen = () => { fertig = true; clearTimeout(geduld); ok(); };
    sicher.onclose = ende;
    kanal.onmessage = sicher.onmessage = e => onNachricht(JSON.parse(e.data));
  });
  return { sende: (m, wichtig) => { const k = wichtig ? sicher : kanal; if (k.readyState === 'open') k.send(JSON.stringify(m)); }, schliessen: () => { fertig = false; ende(); } };
}

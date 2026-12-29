// Verbindung zwischen den Geräten: erst über den Verbindungs-Dienst (server/verbinden/) finden,
// dann direkt miteinander reden (WebRTC). Ein Gerät ist Gastgeber, die anderen hängen an ihm.
const DIENST = 'https://spiele-verbinden.leon19.workers.dev';
// zum Testen auf dem eigenen Rechner darf man eine andere Adresse einstellen
const dienst = () => (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && localStorage.getItem('km-dienst')) || DIENST;
const b64 = t => btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const GRUENDE = { 4001: 'Das Passwort stimmt nicht.', 4003: 'Das Spiel ist schon voll.', 4004: 'Kein Spiel mit diesem Code.', 4009: 'Code schon vergeben.' };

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
function zettel(code, rolle, passwort, onZettel, onZu) {
  const ws = new WebSocket(`${dienst().replace(/^http/, 'ws')}/raum/${code}?rolle=${rolle}`, ['km', b64(passwort)]);
  let reihe = Promise.resolve();
  ws.onmessage = e => { reihe = reihe.then(() => onZettel(JSON.parse(e.data))).catch(() => {}); };
  const wach = setInterval(() => { if (ws.readyState === 1) ws.send('{}'); }, 30000);
  ws.onclose = e => { clearInterval(wach); onZu(e.code); };
  return ws;
}
const sende = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
// Für Spielbewegungen: lieber eine Nachricht verlieren als auf sie warten
const KANAL = { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 };
// Für Ereignisse (Vase kaputt, Treffer …): darf nichts verloren gehen
const SICHER = { negotiated: true, id: 1 };

// Gastgeber: eröffnet einen Raum. onDa(nr) / onNachricht(nr, m) / onWeg(nr)
export async function eroeffnen(passwort, { onDa, onNachricht, onWeg }) {
  const wege = await holeWege(passwort);
  const gaeste = new Map();          // nr → { pc, kanal }  (eigene Nummer, nicht die vom Dienst)
  let ws, zu = false, naechste = 1, code;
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

  const verbinde = () => new Promise((ok, nein) => {
    const plaetze = new Map();       // Platz beim Dienst → Verbindung
    let offen = false;
    ws = zettel(code, 'wirt', passwort, async m => {
      if (m.t === 'da') return neuerGast(m.nr, plaetze);
      const pc = plaetze.get(m.von); if (!pc || !m.d) return;
      if (m.d.sdp) await pc.setRemoteDescription(m.d.sdp); else if (m.d.ice) await pc.addIceCandidate(m.d.ice);
    }, grund => {
      if (!offen) return nein(grund);
      if (!zu) setTimeout(() => verbinde().catch(() => {}), 2000);     // z. B. nach dem Bildschirm-Aus
    });
    // Der Dienst schließt sofort wieder, wenn er nein sagt – kurz abwarten
    ws.onopen = () => setTimeout(() => { if (ws.readyState === 1) { offen = true; ok(); } }, 600);
  });

  for (let versuch = 0; ; versuch++) {
    code = String(1000 + Math.floor(Math.random() * 9000));
    try { await verbinde(); break; }
    catch (grund) { if (grund !== 4009 || versuch > 5) throw new Error(GRUENDE[grund] || 'Der Verbindungs-Dienst antwortet nicht.'); }
  }
  return {
    code,
    sende: (nr, m, wichtig) => { const g = gaeste.get(nr), k = wichtig ? g?.sicher : g?.kanal; if (k?.readyState === 'open') k.send(JSON.stringify(m)); },
    gaeste: () => [...gaeste.keys()].filter(nr => gaeste.get(nr).kanal.readyState === 'open'),
    schliessen: () => { zu = true; ws.close(); for (const nr of [...gaeste.keys()]) weg(nr); },
  };
}

// Mitspieler: dazukommen. onNachricht(m) / onZu()
export async function beitreten(code, passwort, { onNachricht, onZu }) {
  const wege = await holeWege(passwort);
  const pc = new RTCPeerConnection({ iceServers: wege }), kanal = pc.createDataChannel('katze', KANAL), sicher = pc.createDataChannel('ereignis', SICHER);
  let ws, fertig = false, aus = false;
  const ende = () => { if (aus) return; aus = true; pc.close(); ws.close(); if (fertig) onZu(); };
  await new Promise((ok, nein) => {
    const abbruch = text => { ende(); nein(new Error(text)); };
    const geduld = setTimeout(() => abbruch('Die Geräte finden sich nicht. Nochmal probieren.'), 20000);
    ws = zettel(code, 'gast', passwort, async m => {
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

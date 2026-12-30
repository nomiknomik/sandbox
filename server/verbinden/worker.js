// Verbindungs-Dienst: bringt die Geräte zusammen. Das Spiel selbst läuft danach direkt.
//   POST /ice            {"passwort":"…"}  → Wege, auf denen sich Geräte finden (STUN/TURN)
//   WebSocket /raum/0000?rolle=wirt|gast   → Zettel hin und her reichen, bis die Geräte verbunden sind
//              &ersetzen=1  (nur wirt)     → ein laufendes Spiel beenden und selbst Gastgeber sein
// Das Spiel nimmt immer den Familien-Raum 0000; andere vier Zahlen nutzen nur noch alte Fassungen.
// Geheim (bei Cloudflare gespeichert, nie im Repo): PASSWORT, TURN_KEY_ID, TURN_KEY_API_TOKEN
import { DurableObject } from 'cloudflare:workers';

const SEITEN = /^(https:\/\/nomiknomik\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
const MAX_GAESTE = 2;

export default {
  async fetch(anfrage, env) {
    const url = new URL(anfrage.url);
    const herkunft = anfrage.headers.get('Origin') || '';
    if (herkunft && !SEITEN.test(herkunft)) return new Response('fremde Seite', { status: 403 });
    const kopf = herkunft ? { 'Access-Control-Allow-Origin': herkunft, Vary: 'Origin' } : {};

    if (url.pathname === '/ice' && anfrage.method === 'POST') {
      const { passwort } = await anfrage.json().catch(() => ({}));
      if (!(await stimmt(passwort, env.PASSWORT))) return new Response('falsches Passwort', { status: 401, headers: kopf });
      return wege(env, kopf);
    }

    const raum = url.pathname.match(/^\/raum\/(\d{4})$/);
    if (raum && anfrage.headers.get('Upgrade') === 'websocket') {
      // Browser können bei WebSockets nur das „Protokoll“-Feld füllen, darum reist das Passwort dort
      const [name, geheim] = (anfrage.headers.get('Sec-WebSocket-Protocol') || '').split(',').map(s => s.trim());
      if (name !== 'km' || !(await stimmt(entpacken(geheim), env.PASSWORT))) return ablehnen(4001, 'falsches Passwort');
      return env.RAUM.get(env.RAUM.idFromName(raum[1])).fetch(anfrage);
    }
    return new Response('Verbindungs-Dienst läuft', { headers: kopf });
  },
};

async function wege(env, kopf) {
  const basis = env.TURN_API || 'https://rtc.live.cloudflare.com';
  const antwort = await fetch(`${basis}/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ttl: 6 * 3600 }),
  });
  if (!antwort.ok) return new Response('TURN-Schlüssel stimmt nicht', { status: 502, headers: kopf });
  const { iceServers } = await antwort.json();
  // Anschluss 53 sperren Browser – diese Wege weglassen
  for (const s of iceServers) s.urls = [].concat(s.urls).filter(u => !/:53(\?|$)/.test(u));
  return Response.json({ iceServers }, { headers: { ...kopf, 'Cache-Control': 'no-store' } });
}

// Vergleich, der bei jedem falschen Passwort gleich lang dauert
async function stimmt(gegeben, richtig) {
  if (typeof gegeben !== 'string' || !richtig) return false;
  const [a, b] = await Promise.all([gegeben, richtig].map(t => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))));
  return crypto.subtle.timingSafeEqual(a, b);
}
function entpacken(b64) {
  try { return new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))); } catch { return null; }
}
function ablehnen(code, grund) {
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  server.close(code, grund);
  return new Response(null, { status: 101, webSocket: client, headers: { 'Sec-WebSocket-Protocol': 'km' } });
}

/* Ein Raum pro Nummer. Gastgeber = „wirt“ (Nummer 0), Mitspieler = 1 und 2.
   Wirt schickt {an: 1, d: …}, Gast schickt {d: …} und der Wirt bekommt {von: 1, d: …}. */
export class Raum extends DurableObject {
  nummer(ws) { return ws.deserializeAttachment().nr; }
  finde(nr) { return this.ctx.getWebSockets().find(ws => ws.readyState === 1 && this.nummer(ws) === nr); }

  async fetch(anfrage) {
    const wirt = this.finde(0);
    let nr = 0;
    const wunsch = new URL(anfrage.url).searchParams;
    if (wunsch.get('rolle') === 'wirt') {
      if (wirt) {
        if (!wunsch.has('ersetzen')) return ablehnen(4009, 'es läuft schon ein Spiel');
        this.raeumen();
      }
    } else {
      if (!wirt) return ablehnen(4004, 'es läuft kein Spiel');
      while (++nr <= MAX_GAESTE && this.finde(nr));
      if (nr > MAX_GAESTE) return ablehnen(4003, 'Spiel ist voll');
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);          // darf schlafen, wenn nichts passiert (kostet dann nichts)
    server.serializeAttachment({ nr });
    if (nr) { server.send(JSON.stringify({ t: 'du', nr })); wirt.send(JSON.stringify({ t: 'da', nr })); }
    return new Response(null, { status: 101, webSocket: client, headers: { 'Sec-WebSocket-Protocol': 'km' } });
  }

  webSocketMessage(ws, text) {
    if (typeof text !== 'string' || text.length > 16000) return ws.close(1009, 'zu groß');
    let m; try { m = JSON.parse(text); } catch { return; }
    if (!m) return;
    const nr = this.nummer(ws);
    if (nr < 0) return;                        // ersetzt: hat nichts mehr zu sagen
    if (nr) this.finde(0)?.send(JSON.stringify({ von: nr, d: m.d }));
    else if (m.an > 0) this.finde(m.an)?.send(JSON.stringify({ von: 0, d: m.d }));
  }

  // Das alte Spiel beenden. Die Nummer -1 sorgt dafür, dass die alten Leitungen das neue nicht stören.
  raeumen() {
    for (const ws of this.ctx.getWebSockets()) {
      const nr = this.nummer(ws);
      if (nr < 0) continue;
      ws.serializeAttachment({ nr: -1 });
      try { ws.close(nr ? 4000 : 4008, nr ? 'Gastgeber ist weg' : 'ersetzt'); } catch {}
    }
  }

  webSocketClose(ws) { this.gegangen(ws); }
  webSocketError(ws) { this.gegangen(ws); }
  gegangen(ws) {
    const nr = this.nummer(ws);
    try { ws.close(1000); } catch {}
    if (nr < 0) return;
    if (nr) this.finde(0)?.send(JSON.stringify({ t: 'weg', nr }));
    else for (const gast of this.ctx.getWebSockets()) if (this.nummer(gast) > 0) try { gast.close(4000, 'Gastgeber ist weg'); } catch {}
  }
}

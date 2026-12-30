// Service Worker: macht die App offline-fähig.
// WICHTIG: Bei jeder Änderung CACHE hochzählen (und APP_VERSION in index.html).
const CACHE = 'koshki-myshki-v35';
const SHELL = ['./', './index.html', './plan.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './js/main.js', './js/haus.js', './js/aquarium.js', './js/baukasten.js', './js/fortschritt.js', './js/gesundheit.js', './js/laeufer.js', './js/landkarte.js', './js/plan.js', './js/scherben.js', './js/schwimmen.js', './js/strasse.js', './js/tragen.js', './js/huckepack.js', './js/sachen.js', './js/netz.js', './js/zusammen.js', './js/wischen.js', './js/mitfliegen.js', './js/welt.js', './js/steuerregeln.js', './js/einstellungen.js', './js/katalog.js', './js/modelle.js', './js/katze.js', './js/steuerung.js', './js/ton.js', './js/texturen.js', './js/bewohner.js', './js/wege.js', './js/tiere.js', './js/hund.js', './js/sauger.js', './js/kind.js', './js/aufgaben.js', './js/draussen.js', './js/verkehr.js', './js/leute.js', './js/kloetzchen.js', './js/siedlung.js', './js/gluecksrad.js', './js/garderobe.js', './js/unfall.js', './js/formen.js', './js/fell.js', './js/bild.js', './js/garten.js', './js/figur.js', './js/rakete.js', './js/anzug.js', './js/schmuck.js', './js/planeten.js', './js/weltall.js', './js/umlauf.js', './js/raumfahrt.js', './level/siedlung.json', './modelle/moebel.json', './modelle/hund.glb', './modelle/fische.json', './titelbild.webp', './logo.webp',
  './vendor/three.js', './vendor/rapier.js', './level/haus.json',
  './toene/blubb1.mp3','./toene/blubb2.mp3','./toene/bong.mp3','./toene/klatsch.mp3','./toene/krach.mp3','./toene/kratzen.mp3','./toene/mampf.mp3','./toene/miau1.mp3','./toene/miau2.mp3','./toene/miau3.mp3','./toene/piep.mp3','./toene/platsch1.mp3','./toene/platsch2.mp3','./toene/plopp.mp3','./toene/schnurren.mp3','./toene/wuff.mp3'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => null)))).then(() => self.skipWaiting()));
});
// Nur die eigenen alten Caches löschen – die anderen Spiele (gleiche Adresse) brauchen ihre noch!
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(CACHE.replace(/\d+$/, '')) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;              // Fremdes (z. B. Sync) nie aus dem Cache
  const seite = e.request.mode === 'navigate' || url.pathname.endsWith('/index.html');
  if (seite) {                                              // Seite: erst Netz, dann Cache -> Updates kommen sofort
    const schluessel = url.origin + url.pathname;            // ?v=… / ?u=… nicht extra speichern
    e.respondWith(fetch(e.request).then(res => { const k = res.clone(); if (res.ok) caches.open(CACHE).then(c => c.put(schluessel, k)); return res; })
      .catch(() => caches.match(schluessel).then(r => r || caches.match('./index.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)));
});

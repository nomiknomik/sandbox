// Fenster „Einstellungen“ (⚙️): Kamera, Tasten, Knopfgröße. Das Gerät merkt sich die Wahl.
const SPEICHER = 'km-steuerung';
const WAHL = [
  { id: 'folgen', name: 'Kamera folgt beim Laufen', werte: [['aus', 'Aus'], ['langsam', 'Gemütlich'], ['schnell', 'Flott']], start: 'schnell' },
  { id: 'tempo', name: 'Umschauen', werte: [[0.6, 'Langsam'], [1, 'Normal'], [1.6, 'Schnell']], start: 1 },
  { id: 'belegung', name: '💻 Tastatur', werte: [['pfeile', 'Pfeile laufen, WASD schauen'], ['wasd', 'WASD laufen']], start: 'pfeile' },
  { id: 'knopf', name: '📱 Knöpfe', werte: [[1, 'Normal'], [1.2, 'Groß']], start: 1 },
];
export const einstellungen = Object.fromEntries(WAHL.map(w => [w.id, w.start]));
try { const s = JSON.parse(localStorage.getItem(SPEICHER)) || {}; for (const w of WAHL) if (w.werte.some(([v]) => v === s[w.id])) einstellungen[w.id] = s[w.id]; } catch {}

const stil = document.createElement('style');
stil.textContent = `.knopf{zoom:var(--knopf,1)}
  #bEinstell{position:fixed;top:calc(8px + env(safe-area-inset-top));left:292px;padding:8px 12px;border-radius:12px;border:0;background:#0004;color:#fff;font:inherit;font-size:15px;z-index:5;cursor:pointer;display:none}
  @media (orientation:portrait) and (max-width:600px){#bEinstell{left:70px;top:calc(52px + env(safe-area-inset-top))}}
  #einstell{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,94vw);max-height:94vh;overflow:auto;touch-action:pan-y;z-index:12;display:none;background:#fff8ef;color:#4a2a12;border-radius:20px;padding:14px 16px;box-shadow:0 12px 40px #0007;text-align:center;font-size:15px}
  #einstell.zeig{display:block}
  #einstell h2{margin:0 0 4px;font-size:20px} #einstell p{margin:10px 0 5px;font-weight:700}
  #einstell button{font:inherit;padding:8px 12px;margin:2px;border-radius:10px;border:2px solid #d9b896;background:#fff;color:#4a2a12;cursor:pointer}
  #einstell button.an{background:#C2581B;border-color:#C2581B;color:#fff}
  #einstell .fertig{margin-top:12px;padding:10px 30px;font-weight:700}`;
document.head.append(stil);
const fenster = document.createElement('div'); fenster.id = 'einstell'; document.body.append(fenster);
export const knopf = document.createElement('button'); knopf.id = 'bEinstell'; knopf.textContent = '⚙️'; knopf.title = 'Einstellungen'; document.body.append(knopf);
for (const ev of ['pointerdown', 'touchstart']) for (const el of [fenster, knopf]) el.addEventListener(ev, e => e.stopPropagation());

function anwenden() { document.documentElement.style.setProperty('--knopf', einstellungen.knopf); }
function malen() {
  fenster.innerHTML = '<h2>⚙️ Einstellungen</h2>' + WAHL.map(w => `<p>${w.name}</p>` + w.werte.map(([v, t], i) =>
    `<button data-id="${w.id}" data-i="${i}" class="${einstellungen[w.id] === v ? 'an' : ''}">${t}</button>`).join('')).join('') + '<br><button class="fertig">Fertig</button>';
}
export function zeigen() { document.exitPointerLock?.(); malen(); fenster.classList.add('zeig'); }
knopf.onclick = e => { e.stopPropagation(); if (fenster.classList.contains('zeig')) fenster.classList.remove('zeig'); else zeigen(); };
fenster.onclick = e => {
  e.stopPropagation();
  const b = e.target.closest('button'); if (!b) return;
  if (b.classList.contains('fertig')) return fenster.classList.remove('zeig');
  einstellungen[b.dataset.id] = WAHL.find(w => w.id === b.dataset.id).werte[b.dataset.i][0];
  try { localStorage.setItem(SPEICHER, JSON.stringify(einstellungen)); } catch {}
  anwenden(); malen();
};
anwenden();

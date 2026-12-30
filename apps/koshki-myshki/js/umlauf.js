// Umlaufbahn: wann die Rakete von selbst um einen Planeten kreist und wann sie wieder frei ist.
// Ohne 3D, damit man es ohne Browser testen kann. Punkte sind einfach { x, y, z }.
export const UMLAUF = {
  beginn: 16,     // so nah über der Oberfläche fängt der Planet die Rakete ein
  hoehe: 5,       // auf dieser Höhe kreist sie
  frei: 32,       // erst wer so weit weg war, kann wieder eingefangen werden
  tempo: 0.1,     // Winkel je Sekunde – eine Runde dauert etwa eine Minute
};

// id = um welchen Planeten wir kreisen, gesperrt = welcher uns gerade nicht einfangen darf
export const neuerUmlauf = (von = null) => ({ id: null, gesperrt: von });

const hoehe = (o, pos) => Math.hypot(pos.x - o.p.x, pos.y - o.p.y, pos.z - o.p.z) - o.r;

// orte mit id = landbare Planeten. Gibt 'beginnt', 'verlassen' oder null zurück.
export function umlaufRegel(s, orte, pos, { lenkt, turbo, ziel }) {
  const weg = s.gesperrt && orte.find(o => o.id === s.gesperrt);
  if (weg && hoehe(weg, pos) > UMLAUF.frei) s.gesperrt = null;
  if (s.id) {
    if (!lenkt && !turbo && (!ziel || ziel === s.id)) return null;
    s.gesperrt = s.id; s.id = null; return 'verlassen';
  }
  if (lenkt || turbo) return null;
  // Mit Autopilot nur beim Ziel – an anderen Planeten fliegt man vorbei. Das Ziel darf immer einfangen.
  const o = orte.find(o => o.id && (ziel ? o.id === ziel : o.id !== s.gesperrt) && hoehe(o, pos) < UMLAUF.beginn);
  if (!o) return null;
  s.id = o.id; s.gesperrt = null; return 'beginnt';
}

// Ein Stück weiterkreisen: blick wird zur Oberfläche parallel, die Höhe gleitet zur Bahnhöhe.
export function kreisen(pos, blick, mitte, radius, dt) {
  let ux = pos.x - mitte.x, uy = pos.y - mitte.y, uz = pos.z - mitte.z; const d = Math.hypot(ux, uy, uz); ux /= d; uy /= d; uz /= d;
  const an = blick.x * ux + blick.y * uy + blick.z * uz;
  let tx = blick.x - an * ux, ty = blick.y - an * uy, tz = blick.z - an * uz, l = Math.hypot(tx, ty, tz);
  if (l < 0.05) { tx = uz; ty = 0; tz = -ux; l = Math.hypot(tx, tz); if (l < 0.05) { tx = 1; tz = 0; l = 1; } }   // Nase zeigte genau auf den Planeten
  tx /= l; ty /= l; tz /= l;
  const a = UMLAUF.tempo * dt, c = Math.cos(a), s = Math.sin(a), h = d + (radius + UMLAUF.hoehe - d) * Math.min(1, dt * 0.8);
  return {
    pos: { x: mitte.x + (ux * c + tx * s) * h, y: mitte.y + (uy * c + ty * s) * h, z: mitte.z + (uz * c + tz * s) * h },
    blick: { x: tx * c - ux * s, y: ty * c - uy * s, z: tz * c - uz * s },
  };
}

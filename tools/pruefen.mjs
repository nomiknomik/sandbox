// Prüft alle Spiele, bevor sie online gehen.  Aufruf:  node tools/pruefen.mjs [--seit <git-stand>]
// Mit --seit wird auch geprüft, ob geänderte Spiele eine neue Versionsnummer haben.
// Braucht nur Node (keine Pakete). Fehler → Ausgang 1.
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

const wurzel = path.resolve(import.meta.dirname, '..');
const fehler = [], melde = (wo, was) => fehler.push(`${wo}: ${was}`);
const lies = f => readFileSync(path.join(wurzel, f), 'utf8');
const git = (...a) => execFileSync('git', a, { cwd: wurzel, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const dateien = git('ls-files', '-co', '--exclude-standard', '-z').split('\0').filter(f => f && existsSync(path.join(wurzel, f)));
const apps = readdirSync(path.join(wurzel, 'apps')).filter(a => a !== '_vorlage' && existsSync(path.join(wurzel, 'apps', a, 'index.html')));
const ordner = [...apps.map(a => `apps/${a}/`), ''];          // '' = das Portal

// 1. Syntax: jedes Skript muss sich lesen lassen – auch die Skripte in den HTML-Seiten
const tmp = mkdtempSync(path.join(tmpdir(), 'pruefen-'));
function syntax(name, text, modul) {
  const f = path.join(tmp, modul ? 'x.mjs' : 'x.cjs'); writeFileSync(f, text);
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status) melde(name, 'Syntaxfehler\n' + r.stderr.split('\n').slice(0, 5).map(z => z.slice(0, 200)).join('\n').replaceAll(f, name));
}
const eigene = dateien.filter(f => !/(^|\/)vendor\/|\.min\.js$/.test(f));
for (const f of eigene) {
  if (/\.(js|mjs|cjs)$/.test(f)) { const t = lies(f); syntax(f, t, !f.endsWith('.cjs') && /^\s*(import|export)\b/m.test(t)); }
  if (f.endsWith('.html')) for (const m of lies(f).matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g))
    if (m[2].trim() && !/type="(?!module|text\/javascript)/.test(m[1])) syntax(f, m[2], /type="module"/.test(m[1]));
}
rmSync(tmp, { recursive: true });

// 2. Importiert, aber nie benutzt
for (const f of eigene.filter(f => /\.m?js$/.test(f))) {
  const t = lies(f).replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '$1');
  for (const m of t.matchAll(/^\s*import\s+([^'"]+?)\s+from\s/gm))
    for (const teil of m[1].replace(/[{}]/g, ',').split(',')) {
      const n = teil.trim().split(/\s+as\s+/).pop();
      if (n && t.split(new RegExp(`(?<![\\w$])${n.replaceAll('$', '\\$')}(?![\\w$])`)).length < 3) melde(f, `„${n}“ wird importiert, aber nicht benutzt`);
    }
}

// 3. Offline: Liste in sw.js und echte Dateien müssen zusammenpassen
const NICHT_IM_SPIEL = /^(sw\.js|plan\.html|tests\/.*|figuren\/.*|.*\.(md|txt)|(.*\/)?LICENSE[^/]*)$/i;   // figuren/ = Zeichenvorlagen der Würmer
for (const o of ordner) {
  const sw = lies(o + 'sw.js'), liste = new Set([...sw.matchAll(/['"]\.\/([^'"]+\.\w+)['"]/g)].map(m => m[1]));
  for (const d of liste) if (!existsSync(path.join(wurzel, o, d))) melde(o + 'sw.js', `${d} gibt es nicht`);
  if (o) for (const f of dateien) if (f.startsWith(o)) {
    const d = f.slice(o.length);
    if (!liste.has(d) && !NICHT_IM_SPIEL.test(d)) melde(o + 'sw.js', `${d} fehlt in der Liste (offline fehlt es dann)`);
  }
}

// 4. Datenschutz: nicht in Suchmaschinen, nichts von fremden Servern, keine Zugangsdaten
for (const f of eigene) {
  if (f.endsWith('.html')) {
    const t = lies(f);
    if (!/<meta name="robots" content="noindex, nofollow">/.test(t)) melde(f, 'noindex fehlt');
    if (/<(script|link|img|iframe)\b[^>]*\b(src|href)=["'](https?:)?\/\//i.test(t)) melde(f, 'lädt etwas von einem fremden Server');
  }
  if (/\.(html|m?js|cjs|css|json|md|py|sh|ya?ml)$/.test(f) && /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}|sk-[\w-]{30,})/.test(lies(f))) melde(f, 'sieht aus wie ein Zugangsschlüssel');
}

// 5. Neue Version: sonst zeigt das iPad weiter die alte
const i = process.argv.indexOf('--seit'), seit = i > 0 && process.argv[i + 1];
if (seit) {
  const anders = [...git('diff', '--name-only', '-z', seit).split('\0'), ...git('ls-files', '-o', '--exclude-standard', '-z').split('\0')].filter(Boolean);
  const vorher = f => { try { return git('show', `${seit}:${f}`); } catch { return null; } };
  const nr = (t, r) => t?.match(r)?.[1];
  for (const o of ordner) {
    const portal = ['index.html', 'manifest.webmanifest', 'sw.js'];
    if (!anders.some(f => (o ? f.startsWith(o) && !f.startsWith(o + 'tests/') : portal.includes(f) || /^icon-\d+\.png$/.test(f)))) continue;
    for (const [f, r, was] of [[o + 'index.html', /(?:APP|PORTAL)_VERSION\s*=\s*'([\d.]+)'/, o ? 'APP_VERSION' : 'PORTAL_VERSION'], [o + 'sw.js', /CACHE\s*=\s*'([^']+)'/, 'CACHE']]) {
      const alt = vorher(f); if (alt !== null && nr(alt, r) === nr(lies(f), r)) melde(f, `${was} nicht hochgezählt`);
    }
  }
}

// 6. Die kleinen Tests der Spiele
const tests = dateien.filter(f => /^apps\/[^/]+\/tests\/.*\.test\.js$/.test(f));
if (tests.length) {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...tests], { cwd: wurzel, encoding: 'utf8' });
  if (r.status) melde('Tests', '\n' + r.stdout.split('\n').filter(z => /^\s*(not ok|error:)/.test(z)).join('\n'));
}

if (fehler.length) { console.log(fehler.map(f => '✗ ' + f).join('\n')); console.log(`\n${fehler.length} Fehler`); process.exit(1); }
console.log(`✓ ${apps.length} Spiele und das Portal geprüft, ${tests.length} Testdateien bestanden`);

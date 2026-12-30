# Arbeitsnotizen

Öffentliches Repo (nur wegen GitHub Pages). Hier entstehen kleine Spiele und
Apps zusammen mit einem Kind – **der Weg ist das Ziel**: erklären, ausprobieren,
das Kind entscheiden lassen. Nicht vorauseilend fertig bauen.

## Datenschutz (immer)
- **Keine Namen, Fotos, Stimmen, Orte, Schule, Alter** des Kindes oder anderer
  Personen – weder in Code, Texten, Commits, Dateinamen noch Icons.
  Im Code neutral: „Spieler 1/2“, „Kapitän“, „Gerät A/B“.
- Keine Tokens/Passwörter committen. Zugangsdaten nur gerätelokal (localStorage).
- Spielstände, die zwischen Geräten laufen, nur in einem **privaten** Repo und
  verschlüsselt (Muster: Zeitabrechnung, AES-GCM).
- Keine externen Skripte, Fonts, CDNs, Analytics oder Werbung. Alles liegt im Repo.
- `<meta name="robots" content="noindex, nofollow">` auf jeder Seite.

## Aufbau
- `index.html` – **Spieleportal** (eigene Home-Bildschirm-App „Spiele“, `manifest.webmanifest`,
  `sw.js`, `icon-*.png` im Wurzelordner) mit Liste der Apps (Marker `<!-- APPS -->`).
  Kurztext/Farbe pro Spiel im `INFO`-Objekt. Bei Änderung `PORTAL_VERSION` + `CACHE` hochzählen.
  Jedes Spiel hat einen Knopf **🕹 Alle Spiele** (`../../`) zurück ins Portal.
- `apps/<name>/` – je App ein eigenständiger PWA-Ordner (index.html, sw.js,
  manifest.webmanifest, icon-*.png). Ordnernamen: Kleinbuchstaben, Bindestrich,
  lateinisch (z. B. `morskoj-boj`).
- `apps/_vorlage/` – Startpunkt für neue Apps, nicht direkt verändern.
- `tools/neue_app.py` – legt eine App aus der Vorlage an (inkl. Icon, Eintrag
  auf der Startseite). `tools/icon.py` – Icon neu erzeugen (Pillow).
- `docs/` – Ablauf, Ideen, Mehrspieler-Optionen, Bild-Prompts für ChatGPT (`BILD-PROMPTS.md`).

## Bilder
- App-Icons, Logos, Titelbilder und Figuren-Porträts malt ChatGPT, nicht Claude. **Bevor du so ein Bild
  brauchst, einen Bild-Prompt schreibst oder ein Bild einbaust:** `docs/BILD-PROMPTS.md` lesen.
  Neue Spiele bekommen von Anfang an einen Icon-Prompt.
- Spielgrafik, die sich bewegt oder zerstört wird (Kacheln, Panzer, Effekte), bleibt Code.

## Arbeitsweise
- Pro App: bei jeder Änderung `APP_VERSION` in `index.html` **und** `CACHE` in
  `sw.js` hochzählen (sonst sieht das iPad die alte Version).
- Jede App hat unten rechts die Version; **Antippen = nach Update suchen**
  (lädt frisch vom Server, umgeht Cache). Steckt in `apps/_vorlage` – bei
  bestehenden Apps beibehalten.
- Service Worker: alle Apps teilen sich eine Adresse → beim Aufräumen **nur eigene**
  Caches löschen (`k.startsWith(CACHE.replace(/\d+$/, ''))`), nie fremde.
- Eine Datei pro App (`index.html` mit CSS+JS), solange es übersichtlich bleibt.
- Kindgerechte Kommentare im Code sind erwünscht (kurz, deutsch).
- **Sparsam lesen:** in großen Dateien erst die Abschnitts-Überschriften suchen, dann nur den Abschnitt lesen.
  Lange Ausgaben in eine Datei schreiben und nur Ende oder Fehler ansehen.
- Lokal testen: `python3 -m http.server 8000` im Repo-Wurzelordner.
- **Prüfen:** `node tools/pruefen.mjs` (Syntax, Offline-Listen, Datenschutz, Versionen, Tests aller Spiele).
- **Im Browser ausprobieren:** `node tools/spieltest.cjs <spiel>`; für eigene Testskripte `oeffne()` von dort
  benutzen, für Katz und Maus `apps/koshki-myshki/tests/im-browser.cjs`. Neue Testhelfer kommen dort dazu, nicht nach `/tmp`.
- **Veröffentlichen (dauerhaft erlaubt, auch große Neuerungen, ohne Testentwurf oder Rückfrage):** nach jedem
  Commit `bash tools/veroeffentlichen.sh` (Timeout 600000 ms: bei Katz und Maus mit Mehrspieler-Test gut 3 Minuten). Es prüft, lädt auf den Standard-Branch
  `claude/clever-fermi-123ssk` (GitHub Pages, ein `main` gibt es nicht) und wartet auf GitHub.
  Schlägt es fehl: Ursache beheben und erneut starten, nicht von Hand hochladen.
  Endet es mit 2 („NICHT online“), ist alles hochgeladen und nur GitHub noch nicht fertig: später
  `bash tools/veroeffentlichen.sh --status`, und bis dahin nicht als online melden.
  Niemand liest den Code gegen, darum sind diese Prüfungen das einzige Netz: Für jeden behobenen
  Spielregel-Fehler kommt ein kleiner Test dazu, wo es ohne Browser geht (`apps/<name>/tests/*.test.js`).
- **Katz und Maus ändern:** zuerst „Wo gehört was hin?“ in `docs/KOSHKI-MYSHKI.md` lesen, dann nur die passenden Dateien.
- Code-Review: Maßstab ist `CODING_STANDARDS.md`.

## Agent skills

### Issue tracker

Aufgaben liegen als GitHub Issues in `nomiknomik/sandbox` (öffentlich sichtbar). See `docs/agents/issue-tracker.md`.

### Triage labels

Die fünf Standard-Labels, unverändert. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: ein `GLOSSARY.md` und `docs/adr/` im Wurzelordner. See `docs/agents/domain.md`.

# Katz und Maus (Ordner `koshki-myshki`) – Spielkonzept (gemeinsam beschlossen)

**Sprache im Spiel: Deutsch** (alle Texte, Räume, Gegenstände, Sprüche).

3D-Spiel: Man ist eine Katze, rennt durch ein Haus, wirft Sachen um und ärgert die Bewohner.
Läuft im Browser (iPad + Computer), später zu zweit über das Netz.

## Regeln (beschlossen)
- **Ziel:** freies Herumtoben + Aufgabenliste („Разбей 3 вазы“, „Достань рыбку“ …).
  Belohnung für Aufgaben: neue Sachen freischalten (z. B. Katzen-Aufzug).
- **Kamera:** Augen der Katze (1. Person), Knopf 👁 wechselt auf „von hinten“.
- **Katze kann:** rennen, springen, schubsen (Pfote), kratzen, miauen/schnurren, im Maul tragen.
- **Ärger:** jede Person hat eine **Wut-Leiste**. Kleinigkeit → schimpft, Vase kaputt/gekratzt
  → Verfolgung. Versteckt sich die Katze (unter Sofa, Katzenklappe), beruhigt sie sich.
- **Treffer:** Zeichentrick-Stil („БОНГ!“, Sternchen), kein Blut. **5 Herzen**,
  Napf/Schlafen auf dem Sofa = +1. Game over → Katze wacht in der Geheimkammer auf,
  erledigte Aufgaben bleiben.
- **Maus:** wird manchmal gefangen (Bonus), entwischt dann und kommt wieder. Kein „Fressen“.
- **Aquarium:** Mini-Spiel mit Pfote im richtigen Moment. Daneben → Katze fällt ins Wasser
  (nass, 10 s langsamer). Aquarium umgeworfen → großer Ärger, alle kommen.
- **Geheimkammer** (Dachboden): Versteck + Startpunkt + Trophäen-Lager.

## Figuren (eine nach der anderen)
1. Бабуля mit Bratpfanne (langsam, aber hartnäckig)
2. Дедушка mit Zeitung/Hausschuh (schnell, wird schnell müde)
3. Собака (bellt, weckt die anderen)
4. Робот-пылесос (fährt seine Runde, Katze erschrickt)
5. Ребёнок – **Freund** der Katze (füttert, lenkt die Großen ab)
+ Maus, Fische im Aquarium

## Haus
4 Ebenen: Keller, 1. Etage, 2. Etage, Dachboden mit Geheimkammer.
Wege: Treppe, Katzentreppe an der Wand, Katzenklappen in Wänden, später Aufzug.
Tag, Sonne durch die Fenster. Plan zum Anschauen: `apps/koshki-myshki/plan.html`.

**Skalierbar:** Das Haus ist *Daten* (`level/haus.json`), kein Code. Draußen, weitere
Häuser, Pool und ein Editor („selbst Räume bauen“) werden später einfach weitere Dateien
bzw. ein Werkzeug, das diese Datei schreibt.

## Technik
- JavaScript, **Three.js** (3D) + **Rapier** (Physik), beide im Repo unter `vendor/`
  (mit esbuild gebündelt und verkleinert, keine CDNs).
- Ausnahme von „eine Datei pro App“: 3D-Spiel ist zu groß, darum Module in `js/`:
  `katalog.js` (Pass jedes Gegenstands), `modelle.js` (Aussehen), `haus.js` (baut das Haus
  aus den Daten), `katze.js`, `steuerung.js`, `ton.js` (Klänge per Synthesizer), `main.js`.
- **Wo gehört was hin?** (seit v0.15, Wörter siehe `GLOSSARY.md`)
  Herzen und Schonzeit: `gesundheit.js` · Aufgaben zählen: `fortschritt.js`, anzeigen: `aufgaben.js` ·
  „Wo ist die Katze?“, Verstecke, Näpfe: `landkarte.js` · Laufen und Sehen aller Figuren: `laeufer.js` ·
  Häuser bauen: `baukasten.js` (genutzt von `haus.js`, `siedlung.js`, `draussen.js`, Planeten) · Maße draußen: `plan.js`.
  Jede Spielidee hat ihre Datei: `strasse.js`, `schwimmen.js`, `aquarium.js`, `tragen.js`, `scherben.js`, `huckepack.js`.
  Zusammen spielen: Verbindung `netz.js` (Dienst: `server/verbinden/`) · Katzen der anderen und das Wiederverbinden `zusammen.js` · Wischgesten `wischen.js` ·
  gemeinsame Welt (Figuren, Vasen, Aufgaben, Kind) `welt.js` · Sachen `sachen.js` · Rakete `mitfliegen.js`.
  Weltraum: Ablauf `raumfahrt.js` · Rakete und Landeplatz `rakete.js` · Flug `weltall.js` · Umlaufbahn `umlauf.js` · Planeten `planeten.js` ·
  Atemanzug `anzug.js` · Goldschmuck und Tasche `schmuck.js`.
  Figuren: Oma/Opa `bewohner.js` · Maus und Fische `tiere.js` · Hund `hund.js` · Staubsauger `sauger.js` ·
  Kind `kind.js` · Leute draußen `leute.js` · Autos `verkehr.js`, `unfall.js`.
  Neue Spielidee = neue Klasse mit `schritt(dt)`, bekommt in `main.js` das `spiel` (Katze, Landkarte, Aufgaben, Meldung …).
- **Tests** (ohne Browser, unter 1 Sekunde): `cd apps/koshki-myshki && node --test tests/*.test.js`.
  Sie merken auch, wenn eine neue Datei in `sw.js` fehlt oder eine Aufgabe nie gemeldet wird.
  Im Browser: `apps/koshki-myshki/tests/im-browser.cjs` (Zeit vorspulen, Katze versetzen, Bilder).
- Möbel sind vorerst aus Grundformen gebaut. Später austauschbar gegen CC0-Modelle.
  **Woher die Modelle kommen (Stand v0.3):** kenney.nl blockt Programme (403), Quaternius liegt
  auf Google Drive (dort oft „Quota exceeded“). Funktioniert: Spiegel auf GitHub-Releases
  `github.com/Noisemaker111/jgengine/releases/download/packs/quaternius-<pack-id>.zip`
  (Pack-IDs aus dem npm-Paket `@jgengine/assets`, `dist/generated/pack/`). Dort u. a.
  Möbel (`quaternius-furniture-low-poly`, `quaternius-lowpoly-house-interior-pack`), Tiere,
  Hunde (Husky, Shiba) für die spätere Собака. **Keine Maus** in den Paketen → Maus ist Code.
  Umwandeln: OBJ+MTL → kleines JSON (Farben je Material, Dreiecke), lädt ohne Extra-Bibliothek.
- Qualität: ✨ Красиво / Средне / ⚡ Быстро (Schatten, Auflösung).
- Zu zweit: später zwei Geräte übers Netz (wie Морской бой/Танчики: WebRTC im WLAN).

## Stufen
1. ✅ v0.1 – Haus (4 Ebenen) + Laufen/Springen + Vasen zerbrechen + Licht/Schatten
2. ✅ v0.2 – Бабуля: Runde durchs Haus, Wut-Leiste (Balken über dem Kopf), Jagd über alle
   Treppen, Pfanne = −❤️ + Sterne, Game over → Geheimkammer; Napf und Schlafen (Sofa,
   Bett, Kissen) = +❤️. Wegfindung: Raster 25 cm + A* (`js/wege.js`), Katzenklappen sind
   für Menschen automatisch zu.
3. 🔶 v0.3 – **Maus** (Mauseloch im Wohnzimmer, schnuppert herum, flieht ab 1,7 m zum Loch,
   Pfote = gefangen +20, zappelt 2,5 s im Maul, entwischt, 20 s Pause; `haus.json → maeuse`),
   **Aquarium-Angeln** (Pfote am Aquarium → Balken mit Fisch, Pfote im grünen Feld = +15, Fisch
   zappelt im Maul und springt zurück; daneben = PLATSCH, 10 s nass + halb so schnell, Oma hört es;
   Feld wird bei jedem Fang kleiner), **echte 3D-Fische** (Quaternius „Animated Fish Pack“, CC0,
   als `modelle/fische.json`), Titelbild + Icon aus ChatGPT, alles auf Deutsch.
4. ✅ v0.4 – **Aufgabenliste** (📋 oben / Taste T, 10 Aufgaben, Stand bleibt auf dem Gerät,
   je Aufgabe ein Pokal in der Geheimkammer, alle → Krone; `js/aufgaben.js`),
   **Aquarium umwerfen** (3× Pfote oben auf dem Becken → Becken kippt vom Schrank, Pfütze,
   zappelnde Fische, alle kommen; nach 25 s hat Oma aufgeräumt),
   **im Maul tragen** (👄 / Taste R, kleine Sachen; in der Geheimkammer abgelegt = Trophäe),
   **Hund** (Shiba Inu, Quaternius CC0, animiert, `js/hund.js`: Runde im Erdgeschoss, sieht die
   Katze → bellt (weckt Oma/Opa) und rennt hinterher, tut nichts, kann nicht springen),
   **Opa** mit Zeitung (schnell, nach 4,5 s Jagd außer Puste; KLATSCH = −❤️),
   **echte 3D-Möbel** (Quaternius „Ultimate House Interior“, in die alten Kollisions-Kisten
   eingepasst, in den alten bunten Farben). three.js neu gebündelt mit GLTFLoader.
5. ✅ v0.5–0.7 – **Versteck hinter dem Sofa** (Sofa 45 cm von der Wand, Kuscheldecke, zu eng für
   Menschen; im Versteck sieht dich keiner, Oma/Opa bleiben stehen und beruhigen sich schnell;
   `haus.json → verstecke`), **Roboter-Staubsauger** (`js/sauger.js`: fährt im Erdgeschoss, dreht an
   Hindernissen, saugt Scherben, erschreckt die Katze, Katze kann oben mitfahren), **Kind** als Freund
   (`js/kind.js`: Kinderzimmer; Miau in der Nähe = Leckerli +❤️; gejagt beim Kind = es lenkt ab).
   Aufgaben jetzt 14.
6. ✅ v0.8 – **Draußen** (`js/draussen.js`, Plan in `js/plan.js`): Katzenklappe neben der Haustür,
   Terrassentür hinten. Straße mit 2 Spuren, **Autos** (`js/verkehr.js`): halten an der roten Ampel und am
   Zebrastreifen, sonst nur hupen + zu spät bremsen → „PLATT“ = −2 ❤️. **Fußgänger** (`js/leute.js`):
   Miau bei netten → streicheln (+5) / füttern (+❤️); Grummel-Leute (dunkle Kleidung, böse Augenbrauen)
   hauen mit der Tasche (−❤️). **Nachbarhaus** und **Restaurant** gegenüber (Tür offen): Reste vom Teller
   futtern (+10, +❤️), Kellner jagt mit dem Tablett. **Terrasse, Pool, Rutsche**; schwimmen/tauchen mit
   Luft-Leiste; Unterwasser-Tunnel → **geheimes Spielzimmer** (Gartenhaus ohne Tür) mit Konsole und
   **Klötzchen** (`js/kloetzchen.js`, eigenes Fallende-Klötzchen-Spiel, Rekord bleibt auf dem Gerät).
   7 neue Aufgaben (jetzt 21).
7. ✅ v0.9 – **Verstecke & Geheimgänge** (Wunsch: ganz viele Verstecke). Verstecke: hinter dem Vorhang
   (Küche, „dein Schwanz guckt raus“), unter dem Bett und unter dem Kinderbett (Betten jetzt auf hohen Beinen,
   Modell-Beine per `knick` gestreckt), im Kleiderschrank (Tür offen, Kleider hängen, Menschen passen nicht rein),
   im Wäschekorb (Bad), in der **Baumhöhle** (Kletterbaum im Garten, Baumpilze als Stufen bis zum Ast oben),
   im Gebüsch. Geheimgänge (`haus.json → geheimgaenge`, draußen in `draussen.js`): Loch im Kleiderschrank-Boden
   ↔ Wohnzimmer (Katzenbretter an der Wand), Kellerschacht (Katzenklappe im Keller ↔ Garten), Loch hinter den
   Büschen ins geheime Spielzimmer. 2 neue Aufgaben (jetzt 23), zählen nur *verschiedene* Verstecke/Gänge.
8. ✅ v0.10 – **Mehr Häuser** (`level/siedlung.json` + `js/siedlung.js`, Häuser sind Daten: Etagen, Räume,
   Wände mit Türen/Klappen, Fenster automatisch, Treppen, Balkone, Pools; `kopie` = gleiche Etagen, andere Möbel).
   **Villa** (rechts neben dem Garten): Keller + 4 Stockwerke + Dachterrasse, Balkone, **3 Pools** (Hallenbad im Keller,
   Gartenpool, Dachpool), 6 Geheimräume. **Blaues Haus** und **Gelbes Haus** gegenüber, je 5 Geheimräume.
   Omas Haus hat jetzt auch 5 (Geheimkammer, Spielzimmer im Garten, Schatzkeller, Maulwurfbau, Kuschelhöhle).
   **Maulwurfgang**: Katzenklappe im Maulwurfbau (Keller) → langer Erdtunnel mit Leuchtpilzen und Maulwurf → Villa-Keller.
   **Glücksrad** (`js/gluecksrad.js`) in der geheimen Spielhalle der Villa: 🐾 = drehen, Preise Punkte/Herz/Stern/Jackpot.
   **Souvenirs** (9 Stück, in fremden Geheimräumen) → im Maul heimtragen und in einem eigenen Geheimraum ablegen.
   **Garderobe** 🎨 (`js/garderobe.js`): 6 Fellfarben, 5 Sachen (Schleife, Sonnenbrille, Halstuch, Zauberhut, Umhang),
   freigeschaltet über geschaffte Aufgaben. 6 neue Aufgaben (jetzt 28).
9. ✅ v0.11 – **Nachbarhaus und Restaurant mit Innenwänden** (`innenwand()` in `draussen.js`, Türen + Katzenklappen).
   Nachbarhaus: vorne Flur/Essen, hinten Wohnzimmer, **Geheimes Wollzimmer** und **Geheime Schatzkammer**.
   Restaurant: Gastraum mit Theke, hinten Küche (Tür), **Geheimes Katzen-Café** und **Geheime Vorratskammer**
   (Küche → Klappe → Café → Klappe → Vorrat). Kellner bleibt im Gastraum, Nachbarin vorne.
   **Dach begehbar**: schräge Kollider fürs Satteldach, **Dachluke** in der Decke der Geheimkammer (3 Katzenbretter hoch),
   oben **Unterschlupf am Schornstein** (Versteck, Kissen, grünes Dächlein). Neue Aufgabe (jetzt 29).
   **Echte Töne** (`toene/`, CC0 von OpenGameArt, 16 Dateien, ~110 KB): Miau (3 Varianten), Schnurren, Wuff, Glas,
   Platsch, Blubb, Mampf, Pfanne, Zeitung, Plopp, Kratzen, Piep. Hupe/Rutsche/Hopser/Ta-daa bleiben Synthesizer.
10. ✅ v0.12 – **Verkehrserziehung / Autounfall** (`js/unfall.js`). Am Straßenrand merkt sich das Spiel, ob die Kamera
   nach links (Westen) und rechts (Osten) geschaut hat (in den letzten 8 s). Wer **ohne Schauen** auf den Zebrastreifen geht,
   wird von den Autos zu spät gesehen (sie hupen, bremsen zu spät). Unfall je nach Auto-Tempo, in **echten Minuten**,
   gespeichert auf dem Gerät (`km-unfall`, bleibt auch nach Neuladen):
   langsam (< 4,5 m/s) → 🩼 Bein: 20 min humpeln (60 % Tempo, kein Rennen), −❤️;
   mittel (< 7 m/s) → 🤕 Kopf: 10 min verschwommen sehen, −❤️;
   schnell → 🚑 **Krankenhaus**: 30 min im Krankenzimmer (Bett, Tropf, Blumen, Monitor; Puppenhaus-Blick), Spiel pausiert, danach
   volle Herzen in der Geheimkammer. Verband am Kopf solange verletzt.
   **Versteckter Erwachsenen-Knopf** (v0.12.1): 🏥 auf dem Krankenhaus-Schild 3 s gedrückt halten = Krankenhaus sofort vorbei.
11. ✅ v0.14 – **Raumfahrt**. Raketenlandeplatz auf der Wiese westlich vom Haus (Gartentor im Zaun), großer **roter Knopf**:
   Boden geht auf, kleine **Reiserakete** (Katzengröße) fährt heraus; nochmal drücken = wieder in den Boden (`js/rakete.js`).
   Ablauf Einsteigen → Start → Flug → Landung in `js/raumfahrt.js`, Weltall mit Lenken + Autopilot in `js/weltall.js`.
   Planeten (`js/planeten.js`, erst gebaut, wenn man sie braucht: beim ersten Landen, zusammen gespielt auch schon früher): **Glibbon** (3 Alienhäuser, 3 Aliens, Alienmäuse, Alienhunde,
   Geheimlabor; Miau neben einem ruhigen Alien = Streicheln) und **Aurelia** (Goldplanet, halbe Schwerkraft, Goldschmuck).
   **Atemanzug** (Glaskugel, Schlauch, Flaschen, `js/anzug.js`) geht beim Aussteigen auf fremden Planeten von selbst an.
   **Tragetasche/Rucksack** (`js/schmuck.js`, 10 Plätze, `km-tasche`): Schmuck in der Geheimkammer auspacken → Schatzecke.
   **Kind rufen** 📣: folgt, steigt nach der Katze ein, fliegt mit. Startet man zu früh, bleibt es zurück und wartet dort –
   man kann es abholen. 10 neue Aufgaben (jetzt 39).
12. ✅ v0.15 – **Aufgeräumt** (sieht gleich aus). Behobene Fehler: Oma, Opa, Kellner und Aliens treffen wieder öfter als einmal ·
   „von vorn“ vergisst wirklich alles (auch Entdeckungen und Krone) · Futternäpfe in anderen Häusern heilen ·
   in jedem Aquarium kann man mehr als einmal angeln.
13. ⏳ Katzen-Aufzug, Editor, zu zweit spielen

## Zusammen spielen (geplant, beschlossen)
- 2–3 Katzen, je ein Gerät, im WLAN und über das Internet. Knopf „Zusammen spielen“, Alleinspielen bleibt.
- Beitreten nur mit dem Familien-Passwort (ein **Familien-Raum**); Dazukommen und Gehen jederzeit; bleibt der Gastgeber 5 Minuten weg, endet es.
- Jede Katze läuft frei; die Rakete nimmt mit, wer drinsitzt.
- Gemeinsam: Aufgaben, Pokale, kaputte Vasen. Je Katze: Herzen, Anzug, Getragenes.
- Oma jagt die Katze, die den Unsinn gemacht hat. Katzen sehen, anmiauen und anstupsen sich und tragen sich.
- Ohne Herzen wacht die Katze in der Geheimkammer auf, die anderen spielen weiter.
- Reihenfolge: erst sehen sich die Katzen im Haus, dann Oma, Vasen, Rakete.
- Technik: `docs/adr/0001-mehrspieler-gastgeber-und-cloudflare.md`.
- ✅ v0.16: Katzen sehen und hören sich (`js/zusammen.js`, Verbindung `js/netz.js`). Oma, Sachen, Aufgaben noch je Gerät.
- ✅ v0.17: gemeinsame Rakete (`js/mitfliegen.js`): Knopf gilt für alle, wer drinsitzt fliegt mit, wer startet lenkt. Neues Fenster „Zusammen spielen“.
- ✅ v0.18: gemeinsame Welt (`js/welt.js`: Vasen, Aufgaben, Oma/Opa, Anstupsen), Kamera folgt, ⚙️ Einstellungen (`js/einstellungen.js`), Pfeile laufen und WASD schauen (`js/steuerregeln.js`). Spezifikation: Issue 15.
- ✅ v0.19: Maus, Hund und Staubsauger sind für alle dieselben (Gastgeber rechnet, `js/welt.js`; Test `tests/welt.test.js`). Wer die Maus fängt, hat sie im Maul.
- ✅ v0.20: verschobene und getragene Sachen und das umgekippte Aquarium für alle (`js/sachen.js`, #17). Jedes Gerät rechnet die Physik selbst; wer etwas bewegt, meldet Start und Ruheplatz, Getragenes steht im 20-mal-Zettel der Katze.
- ✅ v0.21: ein Kind für alle (#18). Es rechnet das Gerät der Katze, die es zuletzt gerufen hat, sonst der Gastgeber (`js/welt.js`, Abschnitt „Das Kind“).
- ✅ v0.22: die Planeten für alle (#19). Der Gastgeber rechnet auch Aliens, Alienmäuse und Alienhunde (er baut Glibbon dafür, ohne hinzufliegen) und merkt sich den weggenommenen Goldschmuck (`js/welt.js`). Kommt wieder die erste Katze auf Aurelia, liegt überall neuer Schmuck.
- ✅ v0.23: eine Katze trägt die andere (`js/huckepack.js`, #20; Test `tests/huckepack.test.js`). 👄 nimmt und setzt ab, Springen befreit. Jedes Gerät bewegt nur seine eigene Katze.
- ✅ v0.23.3: Kamera folgt der Katze auch rückwärts; gehaltene Pfeile bleiben eine feste Richtung in der Welt (`js/steuerregeln.js`, #25).
- ✅ v0.25: Wiederfinden nach einem Rauswurf (#27): Mitspieler verbinden sich 5 Minuten lang von selbst neu, `pagehide` meldet sauber ab, Wischgesten werden abgefangen (Test `tests/netz.test.js`).
- ✅ v0.26: Rakete kreist um landbare Planeten (`js/umlauf.js`, #28), bis man landet, lenkt, Turbo drückt oder ein anderes Ziel antippt. Ein Gastgeber, der 5 Minuten ohne Verbindung war (und niemanden mehr dran hat), gibt auf, statt mit der alten Welt zurückzukommen.
- Verbindungs-Dienst: `server/verbinden/` (Test `node test.mjs`, einrichten `bash server/verbinden/einrichten.sh`).

## Steuerung
- Computer: Pfeile laufen, WASD oder Maus schauen (Klick = Zeiger fangen; alte Belegung unter ⚙️ wählbar), Leertaste springen,
  E/Klick Pfote, Q miauen, R tragen, T Aufgaben, C Kamera, G Kind rufen, Shift rennen.
- iPad: linker Daumen Joystick, rechter Daumen schauen, Knöpfe rechts.

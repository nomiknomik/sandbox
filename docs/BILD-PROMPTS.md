# Bild-Prompts für ChatGPT

Wichtige Bilder (Icons, Logos, Titelbilder) entstehen mit ChatGPT – Claude schreibt
den Prompt, baut das Ergebnis ein.

## So geht's
1. Prompt unten kopieren → in ChatGPT einfügen → Bild erzeugen lassen.
2. Gefällt es nicht: nachbessern lassen („Stern größer“, „weniger Details“ …).
3. Bild als **PNG** herunterladen und hier im Chat hochladen.
4. Claude schneidet zu, verkleinert, optimiert und baut es ein.

## Was ChatGPT malt und was Code bleibt
- **Wichtige Bild-Elemente mit hohem Design-Anspruch** malt Claude **nicht** selbst
  (keine selbstgebauten Vektor-/Canvas-Logos): App-Icons, Logos/Schriftzüge,
  Titelbilder, Spielfiguren-Porträts, Startbildschirm-Kunst.
- Stattdessen schreibt **Claude den Prompt** (Vorlage + Stilregeln: unten),
  der Erwachsene erzeugt das Bild mit ChatGPT und lädt es hoch, Claude baut es ein
  (zuschneiden, verkleinern, optimieren, in den Service-Worker-Cache).
- Nur wenn es die Ressourcen nicht verschlechtert: Bilder klein halten (Icon-PNG
  ≤ 60 KB bei 192 px, Bilder im Spiel als WebP, ≤ 150 KB pro Bild, ≤ 2 MB pro App),
  keine Bilder für Dinge, die 60× pro Sekunde neu gemalt werden müssen.
- Spielgrafik, die sich bewegt oder zerstört wird (Kacheln, Panzer, Effekte), bleibt Code.
- Datenschutz gilt auch hier: keine echten Personen/Gesichter, kein Foto des Kindes als Vorlage.
- Bei neuen Spielen von Anfang an: Icon-Prompt (+ ggf. Logo-Prompt) mitliefern.

## Regeln für ChatGPT-Prompts (gelernt bei Stadtbaron)
- **ChatGPT-Kontingent ist knapp:** möglichst viele Bilder in **einem** Prompt als
  Bilderbogen (Sprite-Sheet). Bewährt: 1536×1024, **8 Spalten × 4 Reihen = 32 Bilder**
  (oder 1024×1024, 4×4 = 16). Einen Prompt pro Nachricht, nur bei groben Fehlern nachbessern.
- Prompt immer auf **Englisch**, als kopierbarer Codeblock, mit:
  „**REAL transparent background (alpha channel, NOT a checkerboard pattern)**“,
  „exactly N icons in a perfect grid of C columns x R rows, each centered in its own
  equal cell with empty space around it“, „No grid lines, no frames, no text, no letters,
  no numbers“, gleicher Stil/Größe/Blickwinkel (3/4), „clear and simple so they read at 30 px“,
  „Own original designs, not from any existing board game“.
- Inhalt **Reihe für Reihe** aufzählen (Row 1: …), kurze englische Begriffe.
- Projekt-Stil: polished voxel / 3D pixel-art (Minecraft-like), toy-like, chunky,
  soft light from top left, subtle gloss, bright cheerful colors, kid-friendly.
- Keine echten Marken/Spielnamen im Prompt oder im Spiel (z. B. nicht „Monopoly“).
- Einbauen: Raster ausschneiden, Alpha säubern (Schleier < ~60–90 weg), auf Inhalt
  zuschneiden, 128–160 px **WebP** in `bilder/`, alle in den SW-Cache.
  Malt ChatGPT doch ein **Karomuster**: von außen per Flood-Fill nur hellgraue,
  *unruhige* Pixel entfernen; weiße Motive (Flugzeug, Zettel) und Löcher (Ring) einzeln prüfen.
- Im Code: Emoji → Bild über eine Tabelle (`BILDER` + `bild(emoji)`), Emoji bleibt Ersatz,
  im Fließtext (Verlauf, Meldungstext) bleiben Emojis.
- Nach dem Einbauen Screenshot prüfen (Playwright) und Ergebnis hier abhaken.

## Gemeinsamer Stil (in jeden Prompt)
- Look: **Voxel / 3D-Pixel-Art**, kantig, spielzeughaft, wie Minecraft, aber hochwertig
  ausgeleuchtet (Licht von oben links, weiche Schatten, leichter Glanz).
- Farben (Design-Konzept): Midnight `#151923`, Battle Orange `#FF7A24`, Energy Cyan
  `#47D7E8`, Armor Green `#527A45`, Steel Gray `#89939B`, Sandstone `#D8C49A`.
- Kindgerecht, freundlich, kein Blut, keine echten Waffen-Marken, keine echten Personen.
- Eigenes Design – keine Figuren/Logos aus fremden Spielen nachmachen.

## Icon-Regeln (für jedes App-Icon)
- Quadratisch **1024 × 1024**, **ohne** abgerundete Ecken (iOS rundet selbst), Motiv
  füllt die Fläche, wichtiger Inhalt im inneren 80 %-Bereich.
- **Kein Text** im Icon. Ein großes, klares Hauptmotiv – muss auch mit 60 px erkennbar sein.
- Hintergrund vollflächig (nicht transparent).

## Logo-Regeln (Schriftzüge)
- Breit, z. B. **1536 × 512**, **transparenter Hintergrund**.
- Buchstaben genau wie angegeben (vor allem kyrillisch) – nach dem Erzeugen prüfen!
- In den Prompt schreiben: „leave a generous transparent margin around everything, nothing cut off“
  (beim Танчики-Logo waren die Buchstaben oben angeschnitten).

---

## Spieleportal – App-Icon  ✅ eingebaut (Portal v1.1)
```
Create a square 1024x1024 app icon, full-bleed background, no rounded corners, no text.
Style: high-quality voxel / 3D pixel-art (Minecraft-like cubes), toy-like and chunky,
soft studio lighting from the top left, subtle glossy highlights, gentle ambient occlusion.
Subject: one big, friendly retro arcade game controller made of voxel cubes in Battle Orange
(#FF7A24) with a dark d-pad and four round buttons in cyan (#47D7E8), green (#527A45),
yellow and red, floating slightly tilted above a glowing hexagon/grid platform.
Small voxel icons orbit around it very subtly: a tiny tank, a tiny worm, a tiny ship anchor.
Background: deep midnight blue (#151923) to dark navy gradient with a faint cyan grid and
a warm orange glow behind the controller. Strong silhouette, high contrast, readable at 60 px,
no fine clutter, no letters, no logos of real brands.
```

## Spieleportal – Logo (Schriftzug über den Kacheln)
```
Create a wide game logo, 1536x512, transparent background.
Text exactly: "SPIELEPORTAL" (German, all caps, spelled S-P-I-E-L-E-P-O-R-T-A-L).
Style: massive chunky block letters with 3D extrusion, brushed steel / metallic surface with
slight scratches, dark outline, warm orange rim light and a subtle orange glow (#FF7A24),
small voxel pixel accents. Below it a smaller orange banner with the text exactly: "UNSERE SPIELE".
Arcade, kid-friendly, clean edges, no other text, no background scenery.
```

## Танчики – App-Icon  ✅ eingebaut (Танчики v3.3)
```
Create a square 1024x1024 app icon, full-bleed background, no rounded corners, no text.
Style: high-quality voxel / 3D pixel-art (Minecraft-like), toy-like, chunky, dramatic but friendly,
same look as a voxel arcade game controller icon with soft studio lighting from the top left.
Subject: one big olive-green (#527A45) voxel tank with orange (#FF7A24) accent stripes, seen from
a 3/4 top-down angle, cannon pointing up-right, a bright muzzle flash and a small glowing shell.
Around it: a few red voxel brick blocks and one steel block, dark grass voxel ground.
Background: midnight blue (#151923) with a warm orange explosion glow in the corner.
One clear silhouette, readable at 60 px, no letters, no real military insignia.
```

## Танчики – Logo (Titel im Menü)  ✅ eingebaut (Танчики v3.3, `logo.webp`)
```
Create a wide game logo, 1536x512, transparent background.
Text exactly in Cyrillic: "ТАНЧИКИ" (letters Т-А-Н-Ч-И-К-И), all caps.
Style: massive chunky block letters with 3D extrusion, metallic steel with scratches,
dark outline, fiery orange glow (#FF7A24) and small spark particles, a tiny voxel tank on top
of the letters. Below, a smaller orange ribbon with the text exactly: "PIXEL WARFARE".
Arcade, kid-friendly, clean edges, no other text, no background.
```

## Vorlage für neue Spiele
```
Create a square 1024x1024 app icon, full-bleed background, no rounded corners, no text.
Style: high-quality voxel / 3D pixel-art (Minecraft-like), toy-like, chunky, soft lighting from
the top left, subtle gloss. Palette: midnight #151923, orange #FF7A24, cyan #47D7E8,
green #527A45, sandstone #D8C49A.
Subject: <EIN großes Hauptmotiv des Spiels, kurz beschreiben>.
Background: <einfacher Hintergrund, der zum Spiel passt>.
One clear silhouette, readable at 60 px, no letters, kid-friendly.
```

## Stadtbaron – App-Icon  ✅ eingebaut (Stadtbaron v1.1)
```
Create a square 1024x1024 app icon, full-bleed background, no rounded corners, no text.
Style: high-quality voxel / 3D pixel-art (Minecraft-like), toy-like, chunky, soft lighting from
the top left, subtle gloss. Palette: midnight #151923, orange #FF7A24, cyan #47D7E8,
green #2E9D5B, sandstone #D8C49A.
Subject: a small voxel city block on a square board tile: one green voxel house and one red
voxel hotel next to each other, a big golden voxel coin standing in front, and two white voxel
dice with dark pips tumbling in the air above (one showing 5, one showing 3).
Background: warm green (#2E9D5B) to dark midnight gradient with a soft golden glow behind the coin.
One clear silhouette, readable at 60 px, no letters, no logos, kid-friendly, own original design
(not based on any existing board game).
```

## Stadtbaron – Logo (Titel im Menü)  ✅ eingebaut (Stadtbaron v1.1, `logo.webp`)
```
Create a wide game logo, 1536x512, transparent background.
Text exactly: "STADTBARON" (German, all caps, spelled S-T-A-D-T-B-A-R-O-N).
Style: chunky 3D voxel block letters in green (#2E9D5B) with golden edges, a tiny voxel house
on the letter "A" and a gold coin as the "O". Kid-friendly, clean edges, no other text,
no background. Leave a generous transparent margin around everything, nothing cut off.
```

---

## Stadtbaron – Bilderbögen fürs Spielbrett (4 Bögen)  ✅ erledigt mit 2 Sammel-Prompts (16 + 32 Bilder, Stadtbaron v1.8/v1.9, `bilder/`)
Hinweis: ChatGPT malte beim 2. Bogen ein Karomuster statt Transparenz – Claude hat es herausgerechnet.
Ersetzen die Emojis auf dem Brett. **Jeden Bogen einzeln** in ChatGPT erzeugen
(ein Prompt pro Nachricht), dann alle 4 PNGs hier hochladen. Claude schneidet jedes Feld
aus dem Raster aus, speichert es als kleines WebP und baut es ein.
Prüfen vor dem Hochladen: richtige Anzahl, richtige Reihenfolge, kein Text, nichts angeschnitten.

### Bogen 1 – Straßen 1–12
```
Create a 1536x1024 sprite sheet with a TRANSPARENT background: exactly 12 game-board icons
arranged in a perfect grid of 4 columns x 3 rows. Every icon sits centered in its own equal
cell (384x341 px) with generous empty space around it, so it can be cut out cleanly.
No grid lines, no frames, no labels, no text, no numbers, no letters anywhere.
Style for every icon: high-quality voxel / 3D pixel-art diorama (Minecraft-like but polished),
toy-like and chunky, soft lighting from the top left, gentle shadows, subtle gloss, rich warm
colors, kid-friendly, all icons in exactly the same style, same size and same camera angle
(slightly from above, 3/4 view). Each icon is a tiny floating voxel island showing one place:
Row 1: 1 a gravel path with grey pebbles, 2 a sandy lane with a beach umbrella,
3 a voxel windmill with wheat, 4 a garden with big sunflowers.
Row 2: 5 a town square with a splashing fountain, 6 an avenue with red rose bushes,
7 a path between colorful tulips, 8 a lilac square with a butterfly.
Row 3: 9 a fish market stall with a fish, 10 a shell-covered beach path,
11 a lighthouse path with a red-white lighthouse, 12 a little castle street with a castle tower.
Own original design, not based on any existing board game.
```

### Bogen 2 – Straßen 13–22 + Kartenrücken
```
Create a 1536x1024 sprite sheet with a TRANSPARENT background: exactly 12 game-board icons
arranged in a perfect grid of 4 columns x 3 rows. Every icon sits centered in its own equal
cell (384x341 px) with generous empty space around it, so it can be cut out cleanly.
No grid lines, no frames, no labels, no text, no numbers, no letters anywhere.
Style for every icon: high-quality voxel / 3D pixel-art diorama (Minecraft-like but polished),
toy-like and chunky, soft lighting from the top left, gentle shadows, subtle gloss, rich warm
colors, kid-friendly, all icons in exactly the same style, same size and same camera angle
(slightly from above, 3/4 view). Each icon is a tiny floating voxel island showing one place:
Row 1: 1 a knight's street with a shield and banner, 2 a square with a friendly green dragon,
3 a sunny avenue with a smiling golden sun above, 4 a golden lane with a royal crown.
Row 2: 5 a starry path with a big glowing star, 6 a park ring with a Ferris wheel,
7 a forest avenue with pine trees, 8 a lakeshore with a duck on blue water.
Row 3: 9 a sparkling crystal tower, 10 a grand royal palace square (the most precious place),
11 a big orange glowing question mark made of voxels (surprise card emblem),
12 a golden voxel treasure chest overflowing with coins (city treasury card emblem).
Own original design, not based on any existing board game.
```

### Bogen 3 – Sonderfelder, Haus und Hotel
```
Create a 1024x1024 sprite sheet with a TRANSPARENT background: exactly 16 game-board icons
arranged in a perfect grid of 4 columns x 4 rows. Every icon sits centered in its own equal
cell (256x256 px) with generous empty space around it, so it can be cut out cleanly.
No grid lines, no frames, no labels, no text, no numbers, no letters anywhere.
Style for every icon: high-quality voxel / 3D pixel-art (Minecraft-like but polished),
toy-like and chunky, soft lighting from the top left, gentle shadows, subtle gloss, rich warm
colors, kid-friendly, all icons in exactly the same style, size and 3/4 camera angle.
Row 1: 1 a start line with a checkered flag and a green arrow, 2 a golden treasure chest with coins,
3 a paper tax receipt with a coin stack, 4 a big diamond ring on a cushion (luxury tax).
Row 2: 5 a yellow city bus, 6 a harbor with an anchor and a small ship,
7 a white passenger airplane, 8 a red cable car gondola on a rope.
Row 3: 9 a power plant with a glowing lightning bolt, 10 a water tower with a big blue drop,
11 a glowing orange question mark, 12 a small jail building with bars and a police car.
Row 4: 13 a picnic basket on a blanket (rest stop), 14 a friendly police officer pointing the way
(cartoon, no real person), 15 a small green house, 16 a bigger red hotel.
Own original design, not based on any existing board game.
```

### Bogen 4 – Spielfiguren
```
Create a 1536x1024 sprite sheet with a TRANSPARENT background: exactly 10 game pieces
arranged in a perfect grid of 5 columns x 2 rows. Every piece sits centered in its own equal
cell (307x512 px) with generous empty space around it, so it can be cut out cleanly.
No grid lines, no frames, no labels, no text, no numbers, no letters anywhere.
Style: shiny collectible board-game pieces made of high-quality voxels (Minecraft-like but
polished), each standing on a small round voxel base, toy-like and chunky, soft lighting from
the top left, subtle gloss, bright cheerful colors, kid-friendly, all in the same style and size,
front 3/4 view, clear silhouette that still reads at 40 px.
Row 1: 1 a red race car, 2 a happy brown dog, 3 a black top hat with a golden band,
4 a white-orange rocket, 5 a green dinosaur.
Row 2: 6 a sailboat with white sails, 7 an orange cat, 8 a red electric guitar,
9 a white unicorn with a rainbow mane, 10 a green turtle.
Own original designs, not based on any existing board game pieces.
```

---

## Schlange – ein Sammel-Prompt (32 Bilder: Obst, Bonus, Extras, Icon-Motiv)
Ein einziger Bilderbogen für alles. Feld 25 (zusammengerollte Schlange) wird auch App-Icon
(Claude legt den Hintergrund darunter) und Titelbild im Menü. Reihe 2–4 sind Vorrat für
Ideen, die das Kind später aussucht (Power-ups, Hindernisse, Pokal …).

```
Create ONE image, 1536x1024, with a REAL transparent background (alpha channel, NOT a checkerboard pattern).
It contains exactly 32 icons in a perfect grid of 8 columns x 4 rows, each centered in its own equal cell with empty space around it.
No grid lines, no frames, no text, no letters, no numbers.
Style for ALL icons: polished voxel / 3D pixel-art (Minecraft-like), toy-like, chunky, soft light from top left, subtle gloss, bright cheerful colors, kid-friendly.
Same style, same size and same 3/4 viewing angle for every icon. Clear and simple so they read at 30 px. Own original designs, not from any existing game.
Row 1: red apple, cherries, strawberry, banana, watermelon slice, bunch of grapes, orange, carrot.
Row 2: shiny golden apple with sparkles, blue diamond, gold coin, yellow star, red heart, slice of cake, pink donut, red mushroom with white dots.
Row 3: lightning bolt, cute snail, hourglass, blue shield, red horseshoe magnet, grey boulder, wooden crate, small cactus.
Row 4: cute coiled green snake smiling and looking at the viewer, golden trophy, golden crown, cartoon black bomb with lit fuse, swirling purple portal, small flower bush, tree stump, white egg with green spots.
```
Dateien danach in `apps/schlange/bilder/`: apfel, kirschen, erdbeere, banane, melone, trauben,
orange, karotte, goldapfel, diamant, schlange (.webp) – Rest nach Bedarf.

## Schlange – Logo (Titel im Menü)  ✅ eingebaut (Schlange v0.3, `logo.webp`)
Bilderbogen ist da (Stand v0.2, noch als Datei hochladen). Icon = Feld 25 + Hintergrund von Claude.

```
Create ONE image, 1536x512, with a REAL transparent background (alpha channel, NOT a checkerboard pattern).
A game title logo with the word "SCHLANGE" (exactly these 8 letters: S C H L A N G E).
Style: polished voxel / 3D pixel-art (Minecraft-like), toy-like, chunky 3D block letters, soft light from top left, subtle gloss, bright cheerful colors, kid-friendly.
Letters in fresh grass green with a darker green 3D side and a thin dark outline, a few tiny pixel leaves and flowers on top of the letters.
A cute green voxel snake winds through and around the letters, its smiling head with tongue out resting on the letter "S" on the left, its tail curling around the "E".
A small red voxel apple sits on top of the letter "A".
Leave a generous transparent margin around everything, nothing cut off. No other text.
```

## Кошки-мышки – App-Icon + Logo (ein Sammel-Prompt)  ✅ Icon + Titelbild eingebaut (v0.3)
Ausnahme vom Voxel-Stil: Das 3D-Spiel ist weich-cartoonig, darum hier „3D-Cartoon“.
Links das Icon-Motiv (Claude legt den Hintergrund darunter), rechts der Schriftzug.

```
Create ONE image, 1536x1024, with a REAL transparent background (alpha channel, NOT a checkerboard pattern).
Two separate elements side by side with lots of empty space between and around them. No frames, no grid lines.
Style for both: polished 3D cartoon render (soft clay / toy look), rounded shapes, soft light from top left, subtle gloss, warm bright cheerful colors, kid-friendly. Own original design, not from any existing cartoon or game.
LEFT element (square, about 700x700): the head and front paws of a cute ginger tabby cat with big green eyes, peeking over the edge of a wooden table, a small grey mouse sitting on the table right in front of its nose, both look surprised and funny. A tipped-over blue flower vase on the table. Clear and simple so it reads at 60 px.
RIGHT element (wide): a game title logo with the Russian words "КОШКИ-МЫШКИ" (exactly: К О Ш К И - М Ы Ш К И) in chunky rounded 3D letters, warm orange with a darker orange 3D side and a thin dark brown outline. Small cat ears on top of the first letter "К", a thin mouse tail curling from the last letter "И". No other text.
```
Dateien danach: `apps/koshki-myshki/icon-*.png` (Motiv links + Hintergrund) und `logo.webp` (rechts).
Ergebnis: Katze+Maus links → Icon + `titelbild.webp`. Der russische Schriftzug wird nicht benutzt,
weil das Spiel jetzt **deutsch** ist (Titel „Katz und Maus“) → neuer Logo-Prompt unten.

## Katz und Maus – Logo (deutscher Titel)  ✅ eingebaut (v0.3.1, `logo.webp`)
```
Create ONE image, 1536x512, with a REAL transparent background (alpha channel, NOT a checkerboard pattern).
A game title logo with the German words "KATZ UND MAUS" (exactly these letters: K A T Z   U N D   M A U S), on one line.
Style: polished 3D cartoon render (soft clay / toy look), chunky rounded 3D letters, soft light from top left, subtle gloss, warm bright cheerful colors, kid-friendly. Own original design, not from any existing cartoon or game.
"KATZ" in warm orange with a darker orange 3D side, "UND" smaller in cream white, "MAUS" in soft grey with a darker grey 3D side, all letters with a thin dark brown outline.
Small orange cat ears on top of the letter "K", a thin pink mouse tail curling from the last letter "S", two small round mouse ears on top of the letter "M".
Leave a generous transparent margin around everything, nothing cut off. No other text.
```
Datei danach: `apps/koshki-myshki/logo.webp` (ersetzt auf dem Titelbildschirm den Text-Titel).

## Minesweeper – App-Icon  ✅ eingebaut (Minesweeper v1.1)
```
Create a square 1024x1024 app icon, full-bleed background, no rounded corners, no text.
Style: high-quality voxel / 3D pixel-art (Minecraft-like), toy-like, chunky, soft lighting from
the top left, subtle gloss. Palette: midnight #151923, orange #FF7A24, cyan #47D7E8,
green #527A45, sandstone #D8C49A.
Subject: one big round cartoon sea-mine / bomb with a little red flag stuck next to it,
sitting on a few raised grey tiles.
Background: simple teal (#008080) gradient.
One clear silhouette, readable at 60 px, no letters, no numbers, kid-friendly.
Own original design, not from any existing game.
```

## Stadtbaron – 3D-Stadt (v1.16)
- `apps/stadtbaron/stadt3d.js` malt Insel, Kamera, Würfel; `modelle3d.js` enthält Gebäude und Figuren (alles Code, da beweglich).
- Icon, Logo und die Bilder auf den Feldern/Karten bleiben die aus ChatGPT.
- three.js liegt lokal in `apps/stadtbaron/vendor/`. Ohne WebGL zeigt das Spiel weiter die Klötzchen-Ansicht.

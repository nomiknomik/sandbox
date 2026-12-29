# Maßstab fürs Code-Review

Was `tools/pruefen.mjs` findet (Syntax, ungenutzte Importe, Offline-Liste, Versionen, Datenschutz),
braucht im Review keinen Platz. Hier steht, was nur ein Leser beurteilen kann.

- **Wörter:** Code, Kommentare und Spieltexte benutzen die Wörter aus `GLOSSARY.md` in genau dieser Bedeutung.
- **Sprache:** Neue Kommentare sind kurz und deutsch und erklären das *Warum*, so dass ein Kind sie versteht.
- **Doku stimmt noch:** Zieht Code um, zeigen auch `docs/`, `GLOSSARY.md` und Kommentare auf den neuen Ort.
- **Eine Regel, ein Ort:** Eine Spielregel (z. B. wann ein Treffer zählt) steht in einem Modul; andere fragen dort nach.
- **Neustart ist vollständig:** Neuer Zustand (gesammelt, entdeckt, freigeschaltet) wird bei „von vorn“ zurückgesetzt.
- **Alte Spielstände laden weiter:** Fehlt ein neues Feld im gespeicherten Stand, gibt es einen Startwert.
- **Fehlerbehebung mit Test:** Lässt sich die Regel ohne Browser prüfen, gehört ein Test dazu, der vorher fehlschlug.
- **Zusammen spielen:** Neuer gemeinsamer Zustand stimmt auch, wenn jemand später dazukommt oder geht, wenn der
  Gastgeber pausiert (Krankenhaus, Klötzchen, verdeckter Tab) und wenn eine Katze auf einem anderen Planeten ist.
- **Schon entschieden:** Die Adresse des Verbindungs-Dienstes im Code ist so gewollt und braucht keine Meldung.
- **Datenschutz:** Weder Code noch Commit-Texte nennen Namen, Alter oder Orte (Regeln in `CLAUDE.md`).

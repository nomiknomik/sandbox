#!/usr/bin/env bash
# Prüfen und online stellen:  bash tools/veroeffentlichen.sh     (vorher committen)
# Online geht es nur, wenn alles bestanden ist. Danach wartet das Skript, bis GitHub fertig ist.
set -euo pipefail
cd "$(dirname "$0")/.."
ZIEL=claude/clever-fermi-123ssk REPO=nomiknomik/sandbox
[ -z "$(git status --porcelain)" ] || { echo "✗ Erst committen:"; git status --short; exit 1; }
git fetch -q origin "$ZIEL"; ALT=$(git rev-parse FETCH_HEAD)
git merge -q --no-edit "$ALT" || { echo "✗ Zusammenführen klappt nicht von allein – erst lösen"; exit 1; }
[ "$(git rev-parse HEAD)" != "$ALT" ] || { echo "Nichts Neues zu veröffentlichen."; exit 0; }

node tools/pruefen.mjs --seit "$ALT"
# Geänderte Spiele wirklich einmal öffnen
SPIELE=$(git diff --name-only "$ALT" HEAD | sed -nE 's#^apps/([^/_][^/]*)/.*#\1#p' | sort -u)
[ -z "$SPIELE" ] || node tools/spieltest.cjs $SPIELE
if git diff --name-only "$ALT" HEAD | grep -qE '^(index\.html|sw\.js)$'; then node tools/spieltest.cjs ''; fi
# Zusammen spielen: Verbindungs-Dienst und drei Browser (dauert etwa 3 Minuten)
if git diff --name-only "$ALT" HEAD | grep -q '^server/verbinden/'; then (cd server/verbinden && node test.mjs); fi
if git diff --name-only "$ALT" HEAD | grep -qE '^(server/verbinden|apps/koshki-myshki)/'; then node apps/koshki-myshki/tests/zusammen-im-browser.cjs; fi

git push -q origin "HEAD:$ZIEL"          # nur Fast-Forward, nie mit Force
SHA=$(git rev-parse HEAD); echo "Hochgeladen: ${SHA:0:7}. Warte auf GitHub …"
# Die Spieleseite selbst ist aus Cloud-Sitzungen oft gesperrt, darum GitHub fragen
for _ in $(seq 12); do
  sleep 10
  S=$(gh api "repos/$REPO/actions/runs?head_sha=$SHA&per_page=20" --jq '[.workflow_runs[]|select(.name|startswith("pages"))][0]|"\(.status) \(.conclusion)"' 2>/dev/null || true)
  case $S in "completed success") echo "✓ Online"; exit 0;; completed*) echo "✗ GitHub meldet: $S"; exit 1;; esac
done
echo "? Hochgeladen, aber GitHub ist nach 2 Minuten noch nicht fertig. Später nachsehen."

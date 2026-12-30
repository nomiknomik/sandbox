#!/usr/bin/env bash
# Prüfen und online stellen:  bash tools/veroeffentlichen.sh     (vorher committen)
# Später nachsehen:        bash tools/veroeffentlichen.sh --status
# Online geht es nur, wenn alles bestanden ist. Danach wartet das Skript, bis GitHub fertig ist.
# Ende: 0 = online, 1 = fehlgeschlagen, 2 = hochgeladen, aber noch NICHT online
set -euo pipefail
cd "$(dirname "$0")/.."
ZIEL=claude/clever-fermi-123ssk REPO=nomiknomik/sandbox

# Hat GitHub den Stand $1 schon veröffentlicht?
stand() {
  local s
  s=$(gh api "repos/$REPO/actions/runs?head_sha=$1&per_page=20" --jq '[.workflow_runs[]|select(.name|startswith("pages"))][0]|"\(.status) \(.conclusion)"') || s=unbekannt
  case $s in
    "completed success") echo "✓ Online: ${1:0:7}"; return 0;;
    completed*) echo "✗ NICHT online: ${1:0:7}, GitHub meldet: $s"; return 1;;
    *) return 2;;
  esac
}
nicht_online() { echo "✗ NICHT online: ${1:0:7} ist hochgeladen, aber GitHub ist noch nicht fertig. Später: bash tools/veroeffentlichen.sh --status"; }
nachsehen() { local r=0; stand "$1" || r=$?; [ $r != 2 ] || nicht_online "$1"; exit $r; }

if [ "${1:-}" = --status ]; then git fetch -q origin "$ZIEL"; nachsehen "$(git rev-parse FETCH_HEAD)"; fi
[ -z "$(git status --porcelain)" ] || { echo "✗ Erst committen:"; git status --short; exit 1; }
git fetch -q origin "$ZIEL"; ALT=$(git rev-parse FETCH_HEAD)
git merge -q --no-edit "$ALT" || { echo "✗ Zusammenführen klappt nicht von allein – erst lösen"; exit 1; }
[ "$(git rev-parse HEAD)" != "$ALT" ] || { echo "Nichts Neues hochzuladen."; nachsehen "$ALT"; }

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
  R=0; stand "$SHA" || R=$?
  [ $R = 2 ] || exit $R
done
nicht_online "$SHA"; exit 2

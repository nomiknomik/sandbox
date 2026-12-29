#!/usr/bin/env bash
# Nur den TURN-Schlüssel neu eintragen und testen:  bash server/verbinden/turn-neu.sh
set -euo pipefail
cd "$(dirname "$0")"
CF=$(grep '^CF_KONTO=' "$HOME/.spiele-verbinden.env" 2>/dev/null | cut -d"'" -f2) || true
[[ -n "$CF" ]] || { echo "Erst einmal einrichten.sh ausführen."; exit 1; }
export CLOUDFLARE_ACCOUNT_ID="$CF"
wr() { npx --yes wrangler@4 "$@"; }

frage() {    # $1 = Frage → Antwort ohne Leerzeichen in $ANTWORT
  printf '\n%s (einfügen, bleibt unsichtbar, dann Enter): ' "$1"
  read -rs ANTWORT; ANTWORT="${ANTWORT//[[:space:]]/}"
  printf '\n  → %s Zeichen angekommen\n' "${#ANTWORT}"
}
echo "Im Spiele-Konto: Realtime → TURN Server → neuen Schlüssel anlegen (nicht „SFU“)."
frage "1/3  Key-ID (die KÜRZERE)"; ID="$ANTWORT"
frage "2/3  API-Token (der LÄNGERE)"; TOKEN="$ANTWORT"
(( ${#ID} > 0 && ${#ID} < ${#TOKEN} )) || { echo "✗ Die Key-ID muss kürzer sein als der Token. Bitte nochmal starten."; exit 1; }
printf '%s' "$ID"    | wr secret put TURN_KEY_ID >/dev/null
printf '%s' "$TOKEN" | wr secret put TURN_KEY_API_TOKEN >/dev/null
echo "✓ Schlüssel gespeichert."

printf '\n3/3  Familien-Passwort (dann Enter): '; read -rs PW; echo
echo "Test läuft …"
for _ in 1 2 3 4 5 6; do
  A=$(printf '{"passwort":"%s"}' "$PW" | curl -sS -w '\n%{http_code}' --data-binary @- "https://spiele-verbinden.leon19.workers.dev/ice") || A=$'keine Verbindung\n000'
  CODE="${A##*$'\n'}"
  [[ "$CODE" == 200 ]] && { echo "✓ ALLES-GUT. Jetzt kann gespielt werden."; exit 0; }
  [[ "$CODE" == 401 ]] && { echo "✗ Das Passwort stimmt nicht (der Schlüssel ist trotzdem gespeichert)."; exit 1; }
  sleep 10
done
echo "✗ Noch nicht gut: ${A%$'\n'*}  [Code $CODE]"; exit 1

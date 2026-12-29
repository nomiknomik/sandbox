#!/usr/bin/env bash
# Richtet den Verbindungs-Dienst für „Zusammen spielen“ bei Cloudflare ein.
# Start:  bash server/verbinden/einrichten.sh
#
# Everything above the "STAGES" marker is the wizard library: do not hand-edit
# it. Author the per-step stages below the marker.

set -euo pipefail

# ──────────────────────────────────────────────────────────────────────────
# Wizard library: delightful, consistent UX, identical across every wizard.
# ──────────────────────────────────────────────────────────────────────────

if [[ -t 1 ]] && command -v tput >/dev/null 2>&1 && [[ "$(tput colors 2>/dev/null || echo 0)" -ge 8 ]]; then
  BOLD=$(tput bold || true); DIM=$(tput dim || printf '\033[2m'); RESET=$(tput sgr0 || true)
  BLUE=$(tput setaf 4 || true); GREEN=$(tput setaf 2 || true); YELLOW=$(tput setaf 3 || true)
else
  BOLD=""; DIM=""; RESET=""; BLUE=""; GREEN=""; YELLOW=""
fi

# Author sets this at the top of the stages section.
TOTAL_STAGES=0

_STAGE_INDEX=0
ENV_FILE="${ENV_FILE:-.env}"
WRITTEN_ENV=()    # KEYs written to ENV_FILE this run
WRITTEN_SECRET=() # secret NAMEs set this run
SKIPPED=()        # things we couldn't do (e.g. gh missing)

# _clear wipes the terminal so only the current step is on screen. No-op when
# output isn't a terminal, so piped logs stay readable.
_clear() {
  [[ -t 1 ]] || return 0
  if command -v tput >/dev/null 2>&1 && tput clear 2>/dev/null; then return 0; fi
  printf '\033[2J\033[3J\033[H'
}

# banner "Title" shows the opening frame: what this wizard does.
banner() {
  _clear
  printf '\n%s%s  %s%s\n' "$BOLD" "$BLUE" "$1" "$RESET"
  printf '%s  %s stages%s\n\n' "$DIM" "$TOTAL_STAGES" "$RESET"
  printf '%s  You drive the browser; this wizard tells you exactly what to do and\n' "$DIM"
  printf '  captures the values you copy back. Stop any time with Ctrl-C and re-run\n'
  printf '  later, since it remembers values already saved.%s\n' "$RESET"
  pause "Ready to start?"
}

# stage "Name" clears the screen, then announces a stage and shows progress.
# Clearing keeps only the current step on screen.
stage() {
  _clear
  _STAGE_INDEX=$((_STAGE_INDEX + 1))
  printf '\n%s%s▸ Stage %s/%s · %s%s\n' \
    "$BOLD" "$BLUE" "$_STAGE_INDEX" "$TOTAL_STAGES" "$1" "$RESET"
}

# say "..." prints a plain instruction line.
say()  { printf '  %s\n' "$1"; }
# step "..." is a numbered-feeling action the human takes in the browser.
step() { printf '  %s•%s %s\n' "$BLUE" "$RESET" "$1"; }
note() { printf '  %s%s%s\n' "$DIM" "$1" "$RESET"; }
warn() { printf '  %s⚠ %s%s\n' "$YELLOW" "$1" "$RESET"; }

# open_url URL opens it in the human's browser, cross-platform incl. WSL.
open_url() {
  local url="$1"
  printf '  %s↗ opening%s %s\n' "$GREEN" "$RESET" "$url"
  { if   command -v wslview     >/dev/null 2>&1; then wslview "$url"
    elif command -v explorer.exe >/dev/null 2>&1; then explorer.exe "$url"
    elif command -v xdg-open    >/dev/null 2>&1; then xdg-open "$url"
    elif command -v open        >/dev/null 2>&1; then open "$url"
    else false; fi
  } >/dev/null 2>&1 || warn "couldn't open a browser, so visit it manually: $url"
}

# pause "msg" waits for the human to confirm they've done the manual part.
pause() {
  printf '  %s%s%s ' "$DIM" "${1:-Press Enter to continue}" "$RESET"
  read -r _ || true
}

# confirm "question" is a y/N gate; returns success on yes.
confirm() {
  local reply=""
  printf '  %s? %s [y/N] ' "$YELLOW" "$1"
  read -r reply || true
  [[ "$reply" =~ ^[Yy] ]]
}

# _existing KEY: current value of KEY in ENV_FILE, if any, with write_env's single
# quotes or a plain dotenv double-quoted value undone. Returns 1 when KEY isn't
# saved, and 2 when it's saved but can't be decoded, so the caller asks again.
_existing() {
  [[ -f "$ENV_FILE" ]] || return 1
  local line value sq="'\\''"; line=$(grep -E "^${1}=" "$ENV_FILE" | tail -n1) || return 1
  value="${line#*=}"
  if [[ "$value" == \'*\' ]]; then value="${value:1:${#value}-2}"; value="${value//"$sq"/\'}"
  elif [[ "$value" == \"*\" ]]; then
    value="${value:1:${#value}-2}"
    [[ "$value" == *[\\\$\"]* ]] && return 2   # escapes, $ or ": can't decode safely; ask again
  fi
  printf '%s' "$value"
}

# ask KEY "Prompt" reads a value into $KEY. Offers the existing .env value as
# a default on re-runs (Enter keeps it). Visible input (non-secret), edited
# with Readline. Fails at EOF with no input. A saved value it can't decode must
# be typed again: a bare Enter re-prompts.
ask() {
  local key="$1" prompt="$2" current input s=$'\001' e=$'\002' p rc=0 existing_rc=0
  current=$(_existing "$key") || existing_rc=$?
  # Readline needs the colour codes wrapped in \001..\002 to place the cursor.
  p="  $s$BOLD$e$prompt$s$RESET$e "
  [[ -n "$current" ]] && p+="$s$DIM$e[Enter keeps current]$s$RESET$e "
  while :; do
    input=""
    read -e -r -p "$p" input || rc=1
    (( existing_rc == 2 && !rc )) && [[ -z "$input" ]] || break
    warn "couldn't read the saved $key in $ENV_FILE, so enter it again"
  done
  if (( rc )) && [[ -z "$input" ]]; then return 1; fi
  [[ -z "$input" && -n "$current" ]] && input="$current"
  printf -v "$key" '%s' "$input"
}

# ask_secret KEY "Prompt" is like ask, but input is hidden.
ask_secret() {
  local key="$1" prompt="$2" current input rc=0 existing_rc=0
  current=$(_existing "$key") || existing_rc=$?
  while :; do
    if [[ -n "$current" ]]; then
      printf '  %s%s%s %s[Enter keeps current]%s ' "$BOLD" "$prompt" "$RESET" "$DIM" "$RESET"
    else
      printf '  %s%s%s ' "$BOLD" "$prompt" "$RESET"
    fi
    input=""
    read -rs input || rc=1
    printf '\n'
    (( existing_rc == 2 && !rc )) && [[ -z "$input" ]] || break
    warn "couldn't read the saved $key in $ENV_FILE, so enter it again"
  done
  if (( rc )) && [[ -z "$input" ]]; then return 1; fi
  [[ -z "$input" && -n "$current" ]] && input="$current"
  printf -v "$key" '%s' "$input"
}

# write_env KEY VALUE upserts KEY='VALUE' into ENV_FILE (replaces any existing
# line) and sets $KEY. Idempotent. Creates ENV_FILE at mode 0600; writes through
# a symlink and keeps an existing file's mode.
write_env() {
  local key="$1" value="$2" tmp sq="'\\''"
  [[ -e "$ENV_FILE" ]] || (umask 077 && : > "$ENV_FILE")
  tmp=$(mktemp)
  grep -vE "^${key}=" "$ENV_FILE" > "$tmp" || true
  printf "%s='%s'\n" "$key" "${value//\'/$sq}" >> "$tmp"
  cat "$tmp" > "$ENV_FILE"
  rm -f "$tmp"
  printf -v "$key" '%s' "$value"
  WRITTEN_ENV+=("$key")
  printf '  %s✓ wrote%s %s → %s\n' "$GREEN" "$RESET" "$key" "$ENV_FILE"
}

# set_secret NAME VALUE sets a GitHub Actions repo secret via gh. Falls back
# to a warning (and records it) if gh is unavailable or unauthenticated.
set_secret() {
  local name="$1" value="$2"
  if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
    if printf '%s' "$value" | gh secret set "$name" >/dev/null 2>&1; then
      WRITTEN_SECRET+=("$name")
      printf '  %s✓ set%s GitHub secret %s\n' "$GREEN" "$RESET" "$name"
      return
    fi
  fi
  SKIPPED+=("GitHub secret $name (set it manually: gh secret set $name)")
  warn "skipped GitHub secret $name: gh not ready; set it later"
}

# set_var NAME VALUE sets a GitHub Actions repo variable (non-secret).
set_var() {
  local name="$1" value="$2"
  if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
    if gh variable set "$name" --body "$value" >/dev/null 2>&1; then
      printf '  %s✓ set%s GitHub variable %s\n' "$GREEN" "$RESET" "$name"
      return
    fi
  fi
  SKIPPED+=("GitHub variable $name")
  warn "skipped GitHub variable $name, gh not ready; set it later"
}

# finish clears, then shows a closing summary of everything configured.
finish() {
  _clear
  printf '\n%s%s  ✓ Setup complete%s\n' "$BOLD" "$GREEN" "$RESET"
  (( ${#WRITTEN_ENV[@]} ))    && note "wrote ${#WRITTEN_ENV[@]} value(s) to $ENV_FILE: ${WRITTEN_ENV[*]}"
  (( ${#WRITTEN_SECRET[@]} )) && note "set ${#WRITTEN_SECRET[@]} GitHub secret(s): ${WRITTEN_SECRET[*]}"
  if (( ${#SKIPPED[@]} )); then
    printf '\n'; warn "still to do by hand:"
    for s in "${SKIPPED[@]}"; do note "  - $s"; done
  fi
  printf '\n'
}

# ──────────────────────────────────────────────────────────────────────────
# STAGES: author this section. One stage() per step the human takes.
# Replace the example below. Set TOTAL_STAGES to match the stages you write.
# Keep every stage inside run_wizard and the last line as is: bash then parses
# the whole file before the first prompt, so an edit mid-run can't break it.
# ──────────────────────────────────────────────────────────────────────────

run_wizard() {

cd "$(dirname "$0")"
ENV_FILE="$HOME/.spiele-verbinden.env"      # merkt sich nur die Konto-Nummer, keine Geheimnisse
wr() { npx --yes wrangler@4 "$@"; }
TOTAL_STAGES=6

banner "Katz und Maus: Verbindungs-Dienst einrichten"

stage "Node.js prüfen"
if ! command -v npx >/dev/null 2>&1; then
  say "Es fehlt Node.js. Installiere die „LTS“-Version und starte dieses Skript danach neu."
  open_url "https://nodejs.org/de/download"
  exit 1
fi
say "Node $(node -v) ist da."
pause

stage "Zweites Cloudflare-Konto (kostenlos)"
open_url "https://dash.cloudflare.com/"
step "Mit der bisherigen Anmeldung einloggen."
step "Zu „Accounts“ gehen → „Create Account“ → Name „Spiele“ → „Create Account“."
note "Anleitung: https://developers.cloudflare.com/fundamentals/account/create-account/"
step "Ins neue Konto wechseln. Die Konto-Nummer steht in der Adresse: dash.cloudflare.com/<32 Zeichen>"
while :; do
  ask CF_KONTO "Konto-Nummer des SPIELE-Kontos:"
  [[ "$CF_KONTO" =~ ^[0-9a-f]{32}$ ]] && break
  warn "Das sind nicht 32 Zeichen (0–9, a–f)."
done
confirm "Ist das sicher NICHT das Tagesdoku-Konto?" || exit 1
write_env CF_KONTO "$CF_KONTO"
export CLOUDFLARE_ACCOUNT_ID="$CF_KONTO"

stage "Dieses Gerät bei Cloudflare anmelden"
say "Gleich öffnet sich der Browser. Dort „Allow“ tippen."
pause
wr login

stage "TURN-Schlüssel anlegen"
open_url "https://dash.cloudflare.com/$CF_KONTO/realtime/turn"
step "Im Spiele-Konto: Realtime → TURN Server → Schlüssel anlegen."
step "Cloudflare zeigt eine Key-ID und einen geheimen Token. Den Token gibt es nur dieses eine Mal."
warn "Verlangt Cloudflare eine Zahlungsart: 1.000 GB im Monat sind frei. Du entscheidest."
ask_secret TURN_ID "Key-ID einfügen (bleibt unsichtbar):"
ask_secret TURN_TOKEN "Token einfügen (bleibt unsichtbar):"
[[ -n "$TURN_ID" && -n "$TURN_TOKEN" ]] || { warn "Da fehlt etwas. Bitte neu starten."; exit 1; }

stage "Familien-Passwort ausdenken"
say "Jedes Gerät fragt einmal danach. Mindestens 10 Zeichen, z. B. drei Wörter mit Bindestrich."
note "Keine Namen und keine Anführungszeichen. Aufschreiben oder im Passwort-Speicher sichern."
while :; do
  ask_secret PW "Passwort:"
  ask_secret PW2 "Nochmal:"
  if [[ "$PW" != "$PW2" ]]; then warn "Nicht gleich."
  elif (( ${#PW} < 10 )); then warn "Zu kurz."
  elif [[ "$PW" == *[\"\\]* ]]; then warn "Bitte ohne Anführungszeichen und ohne \\."
  else break; fi
done

stage "Dienst hochladen und testen"
say "Beim ersten Mal fragt Cloudflare eventuell nach einem Namen für die …workers.dev-Adresse."
note "Die Adresse kommt später ins öffentliche Spiel: bitte ohne Namen, z. B. spiele-kiste."
wr deploy
printf '%s' "$TURN_ID"    | wr secret put TURN_KEY_ID
printf '%s' "$TURN_TOKEN" | wr secret put TURN_KEY_API_TOKEN
printf '%s' "$PW"         | wr secret put PASSWORT
while :; do
  ask ADRESSE "Adresse aus der Ausgabe oben (https://spiele-verbinden.….workers.dev):"
  ADRESSE="${ADRESSE%/}"
  [[ "$ADRESSE" == https://*.workers.dev ]] && break
  warn "Die Adresse beginnt mit https:// und endet auf .workers.dev"
done
say "Test läuft (kann beim ersten Mal eine Minute dauern) …"
OK=""
for _ in 1 2 3 4 5 6; do
  if printf '{"passwort":"%s"}' "$PW" | curl -fsS --data-binary @- "$ADRESSE/ice" 2>/dev/null | grep -q 'turn:'; then OK=1; break; fi
  sleep 10
done
if [[ -z "$OK" ]]; then
  warn "Der Test klappt noch nicht. Skript nochmal starten; bleibt es so, schick Claude die Meldung (ohne Passwort und Token)."
  printf '{"passwort":"%s"}' "$PW" | curl -sS -i --data-binary @- "$ADRESSE/ice" | head -1 || true
  exit 1
fi
say "Alles läuft. Schick Claude nur diese Adresse:"
say "$ADRESSE"
pause "Adresse kopiert? Dann Enter."

finish
}

run_wizard "$@"; exit

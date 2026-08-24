#!/usr/bin/env bash
# Diagnose and fix common "Ardour opens but no headphone sound" issues on Zorin OS.
# Uses PipeWire + pipewire-jack (does NOT install exclusive jackd as the system server).
set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

info() { echo -e "${CYAN}==>${NC} $*"; }
ok() { echo -e "${GREEN}OK:${NC} $*"; }
warn() { echo -e "${YELLOW}WARN:${NC} $*"; }
err() { echo -e "${RED}ERR:${NC} $*"; }

need_cmd() {
  command -v "$1" >/dev/null 2>&1
}

echo
info "Ardour / PipeWire headphone helper (Zorin OS)"
echo

# --- 1. Detect PipeWire ---
SERVER_NAME=""
if need_cmd pactl; then
  SERVER_NAME="$(pactl info 2>/dev/null | awk -F': ' '/Server Name:/ {print $2}' || true)"
fi

if [[ -n "$SERVER_NAME" ]]; then
  info "Audio server: $SERVER_NAME"
else
  warn "Could not read Pulse/PipeWire server name (pactl missing or idle)."
fi

if need_cmd wpctl; then
  ok "wpctl available (WirePlumber / PipeWire)"
elif echo "$SERVER_NAME" | grep -qi pipewire; then
  ok "PipeWire detected via pactl"
else
  warn "PipeWire not clearly detected. Continuing; install step may fix this."
fi

# --- 2. Install packages if missing ---
PKGS=(pipewire pipewire-pulse wireplumber pipewire-jack libjack-jackd2-0)
OPTIONAL_PKGS=(qpwgraph)

MISSING=()
for pkg in "${PKGS[@]}"; do
  if ! dpkg -s "$pkg" >/dev/null 2>&1; then
    MISSING+=("$pkg")
  fi
done

OPTIONAL_MISSING=()
for pkg in "${OPTIONAL_PKGS[@]}"; do
  if ! dpkg -s "$pkg" >/dev/null 2>&1; then
    OPTIONAL_MISSING+=("$pkg")
  fi
done

if ((${#MISSING[@]})) || ((${#OPTIONAL_MISSING[@]})); then
  info "Installing packages (sudo required)..."
  sudo apt-get update -qq
  if ((${#MISSING[@]})); then
    sudo DEBIAN_FRONTEND=noninteractive apt-get install -y "${MISSING[@]}"
  fi
  if ((${#OPTIONAL_MISSING[@]})); then
    if sudo DEBIAN_FRONTEND=noninteractive apt-get install -y "${OPTIONAL_MISSING[@]}" 2>/dev/null; then
      ok "Installed optional: ${OPTIONAL_MISSING[*]}"
    else
      warn "Optional package(s) not available: ${OPTIONAL_MISSING[*]} (skipping)"
    fi
  fi
else
  ok "Required PipeWire / JACK bridge packages already installed"
fi

# Prefer PipeWire JACK libs over classic jackd server if both exist
if need_cmd jack_control || need_cmd jackd; then
  warn "Classic JACK tools present. Prefer PipeWire JACK for desktop + Ardour."
  warn "Do not start jackd manually while PipeWire is running."
fi

# --- 3. Restart user audio session ---
info "Restarting PipeWire user services..."
systemctl --user restart pipewire.socket pipewire pipewire-pulse.socket pipewire-pulse wireplumber 2>/dev/null \
  || systemctl --user restart pipewire pipewire-pulse wireplumber 2>/dev/null \
  || warn "Could not restart via systemctl --user (session bus?). Log out/in if audio stays broken."
sleep 1
ok "Audio services restart attempted"

# --- 4/5. List sinks, prefer Headphones / analog (not HDMI) ---
info "Available sinks:"
if need_cmd wpctl; then
  wpctl status || true
  echo

  # Parse sink lines from wpctl status (Audio → Sinks section)
  # Prefer names matching headphone / headset / analog; skip hdmi / dp
  mapfile -t SINK_LINES < <(wpctl status 2>/dev/null | awk '
    /Sinks:/ {in_sinks=1; next}
    /Sources:/ {in_sinks=0}
    /Filters:/ {in_sinks=0}
    in_sinks && /^[[:space:]]*│/ {
      line=$0
      gsub(/\x1b\[[0-9;]*m/, "", line)
      if (match(line, /([0-9]+)\.\s+(.+)/, a)) {
        id=a[1]
        name=a[2]
        gsub(/[[:space:]]*$/, "", name)
        print id "\t" name
      }
    }
  ' || true)

  CHOSEN_ID=""
  CHOSEN_NAME=""

  pick_sink() {
    local pattern="$1"
    local id name
    for entry in "${SINK_LINES[@]:-}"; do
      [[ -z "$entry" ]] && continue
      id="${entry%%$'\t'*}"
      name="${entry#*$'\t'}"
      if echo "$name" | grep -Eiq "$pattern" && ! echo "$name" | grep -Eiq 'hdmi|displayport|\bdp\b'; then
        CHOSEN_ID="$id"
        CHOSEN_NAME="$name"
        return 0
      fi
    done
    return 1
  }

  if pick_sink 'headphone|headset|auricular'; then
    :
  elif pick_sink 'analog'; then
    :
  elif ((${#SINK_LINES[@]})); then
    # First non-HDMI sink
    for entry in "${SINK_LINES[@]}"; do
      id="${entry%%$'\t'*}"
      name="${entry#*$'\t'}"
      if ! echo "$name" | grep -Eiq 'hdmi|displayport|\bdp\b'; then
        CHOSEN_ID="$id"
        CHOSEN_NAME="$name"
        break
      fi
    done
  fi

  if [[ -n "$CHOSEN_ID" ]]; then
    info "Activating sink: [$CHOSEN_ID] $CHOSEN_NAME"
    wpctl set-default "$CHOSEN_ID" || warn "wpctl set-default failed"
    wpctl set-mute "$CHOSEN_ID" 0 || true
    wpctl set-volume "$CHOSEN_ID" 0.8 || true
    ok "Default sink unmuted @ ~80% volume"
  else
    warn "No suitable headphone/analog sink auto-detected. Pick one manually:"
    echo "  wpctl status"
    echo "  wpctl set-default <ID>"
    echo "  wpctl set-mute <ID> 0"
    echo "  wpctl set-volume <ID> 0.8"
  fi
elif need_cmd pactl; then
  pactl list short sinks || true
  DEFAULT_SINK="$(pactl get-default-sink 2>/dev/null || true)"
  # Try to switch to a headphone/analog sink
  mapfile -t PACTL_SINKS < <(pactl list short sinks 2>/dev/null | awk '{print $2}' || true)
  CHOSEN=""
  for s in "${PACTL_SINKS[@]:-}"; do
    if echo "$s" | grep -Eiq 'headphone|headset|analog' && ! echo "$s" | grep -Eiq 'hdmi'; then
      CHOSEN="$s"
      break
    fi
  done
  if [[ -z "$CHOSEN" ]]; then
    for s in "${PACTL_SINKS[@]:-}"; do
      if ! echo "$s" | grep -Eiq 'hdmi'; then
        CHOSEN="$s"
        break
      fi
    done
  fi
  if [[ -n "$CHOSEN" ]]; then
    info "Activating sink: $CHOSEN"
    pactl set-default-sink "$CHOSEN" || true
    pactl set-sink-mute "$CHOSEN" 0 || true
    pactl set-sink-volume "$CHOSEN" 80% || true
    ok "Default sink unmuted @ 80%"
  else
    warn "Could not auto-pick a sink. Current default: ${DEFAULT_SINK:-unknown}"
  fi
else
  err "Neither wpctl nor pactl found after install. Reboot and re-run."
fi

# --- 6. ALSA devices for Ardour ---
echo
info "ALSA playback devices (aplay -l) — prefer analog / USB, avoid HDMI:"
if need_cmd aplay; then
  aplay -l || true
else
  warn "aplay not found (install alsa-utils)"
  sudo apt-get install -y alsa-utils 2>/dev/null || true
  aplay -l 2>/dev/null || true
fi

SUGGESTED_HW=""
if need_cmd aplay; then
  # Suggest first non-HDMI card
  SUGGESTED_HW="$(aplay -l 2>/dev/null | awk '
    /^card ([0-9]+):/ {
      card=$2; gsub(/:/,"",card)
      name=$0
      if (name !~ /HDMI|hdmi|DisplayPort/) {
        if (match(name, /device ([0-9]+):/, d)) {
          print "hw:" card "," d[1]
          exit
        }
        print "hw:" card ",0"
        exit
      }
    }
  ' || true)"
fi

if [[ -n "$SUGGESTED_HW" ]]; then
  ok "Suggested ALSA device for Ardour (if Driver=ALSA under JACK): $SUGGESTED_HW"
else
  warn "No non-HDMI ALSA device guessed. Check aplay -l manually."
fi

# --- 7. PipeWire JACK bridge ---
echo
info "Checking PipeWire JACK bridge..."
if need_cmd pw-jack; then
  ok "pw-jack found — launch Ardour with: pw-jack ardour"
elif ldconfig -p 2>/dev/null | grep -qi 'pipewire.*jack\|jack.*pipewire'; then
  ok "PipeWire JACK libraries visible to linker"
else
  warn "pw-jack not in PATH. Ensure package pipewire-jack is installed."
fi

if need_cmd jack_lsp; then
  info "Current JACK ports (via jack_lsp):"
  jack_lsp 2>/dev/null || warn "jack_lsp failed (no JACK graph yet — start Ardour first)"
fi

# --- 8. Checklist + verification ---
echo
info "Verification commands (run after plugging headphones):"
cat <<'EOF'
  wpctl status
  wpctl inspect @DEFAULT_AUDIO_SINK@ | head
  aplay -l
  speaker-test -c 2 -t wav
EOF

echo
info "Ardour UI checklist (Audio/MIDI Setup):"
cat <<EOF
  1. Audio system: JACK
  2. Driver (if shown): ALSA
  3. Device: headphones/analog card — NOT HDMI
     Suggested: ${SUGGESTED_HW:-see aplay -l}
  4. Sample rate: 48000
  5. Buffer size: 512 (if xruns/crackles → 1024)
  6. Click Start / OK
  7. Window → Audio Connections (or open qpwgraph):
       ardour:Master/audio_out 1  →  system:playback_1  (or PipeWire playback_1)
       ardour:Master/audio_out 2  →  system:playback_2
  8. Master fader up, track not muted, headphones plugged in
  Optional launch:  pw-jack ardour
EOF

echo
info "Troubleshooting"
cat <<'EOF'
  • Still silent but speaker-test works:
      → Ardour outputs not connected to system playback (step 7 above).
  • speaker-test silent / wrong device:
      → Settings → Sound → Output = Headphones; or:
        wpctl status   then   wpctl set-default <ID>
  • Only HDMI listed:
      → Plug headphones, then re-run this script (jack may create a new sink).
  • Xruns / crackles in Ardour:
      → Raise buffer to 1024; close browser tabs using audio; avoid Bluetooth if possible.
  • Bluetooth headphones still mute:
      → Connect BT first, wpctl status, set-default on the BlueZ sink, re-run script.
  • Do NOT run:  jackd -d alsa …  while PipeWire is active (steals the card).
EOF

echo
ok "Done. Full guide: scripts/ARDOR-AUDIO-ZORIN.md"
echo

#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo "  MAYRA AI — Linux Automation & Background Voice  "
echo "=================================================="

if command -v apt-get >/dev/null 2>&1; then
  echo "[1/3] Installing playerctl, xdotool, wmctrl, xclip, libnotify-bin..."
  sudo apt-get update -qq
  sudo apt-get install -y playerctl xdotool wmctrl xclip libnotify-bin python3-pip || true
else
  echo "[1/3] Please install playerctl, xdotool, wmctrl, xclip, notify-send with your package manager."
fi

echo "[2/3] Installing optional background voice recognition deps..."
pip3 install --user --break-system-packages SpeechRecognition pyaudio 2>/dev/null || \
  echo "  (Skipped pyaudio — hotkey mode works with zero extra deps!)"

echo "[3/3] Creating systemd user autostart service for MAYRA Background Daemon..."
SERVICE_DIR="$HOME/.config/systemd/user"
mkdir -p "$SERVICE_DIR"
REPO_DIR="$(pwd)"

cat > "$SERVICE_DIR/mayra-voice-daemon.service" <<EOF
[Unit]
Description=MAYRA AI Background Linux Voice Daemon
After=graphical-session.target pipewire.service pulseaudio.service

[Service]
ExecStart=/usr/bin/python3 ${REPO_DIR}/desktop-helper/mayra_voice_daemon.py --listen
Restart=on-failure
RestartSec=3

[Install]
WantedBy=default.target
EOF

systemctl --user daemon-reload 2>/dev/null || true
echo ""
echo "Setup complete! Commands:"
echo "  Start background voice daemon:  systemctl --user enable --now mayra-voice-daemon"
echo "  Run one command (hotkey bind):  python3 desktop-helper/mayra_voice_daemon.py --cmd 'next song'"
echo "  Start Desktop Helper API:       bash desktop-helper/install.sh"
echo ""
echo "Tip: Bind Ctrl+Alt+M in Linux Keyboard Shortcuts to:"
echo "  python3 ${REPO_DIR}/desktop-helper/mayra_voice_daemon.py --cmd 'next song'"

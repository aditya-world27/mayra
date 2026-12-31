#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${HOME}/.local/share/mayra"
MODELS_DIR="${APP_DIR}/models"
VOSK_MODEL_NAME="vosk-model-small-en-us-0.15"
VOSK_MODEL_URL="https://alphacephei.com/vosk/models/${VOSK_MODEL_NAME}.zip"
CONFIG_DIR="${HOME}/.config/mayra"
AUTOSTART_DIR="${HOME}/.config/autostart"
VENV_DIR="${APP_DIR}/venv"
LOG_FILE="${CONFIG_DIR}/mayra.log"
TOKEN_FILE="${CONFIG_DIR}/token"
CONFIG_FILE="${CONFIG_DIR}/config.json"

FROM_MAIN="0"
for arg in "$@"; do
  [ "${arg}" = "--from-main-installer" ] && FROM_MAIN="1"
done

SUDO=""
if [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1; then
  SUDO="sudo"
fi
run_priv() {
  if [ -n "${SUDO}" ]; then "${SUDO}" "$@"; else "$@"; fi
}

echo "[1/7] Checking Linux desktop packages (only installs missing packages)..."
if command -v apt-get >/dev/null 2>&1; then
  CORE_PKGS=(python3 python3-venv python3-pip python3-pyatspi gir1.2-atspi-2.0 libportaudio2 xdotool wmctrl scrot tesseract-ocr xdg-utils curl unzip)
  OPT_PKGS=(playerctl pulseaudio-utils libnotify-bin imagemagick espeak-ng xclip xsel slop)
  MISSING_PKGS=()
  for pkg in "${CORE_PKGS[@]}" "${OPT_PKGS[@]}"; do
    if ! dpkg -s "${pkg}" >/dev/null 2>&1; then
      MISSING_PKGS+=("${pkg}")
    fi
  done
  if [ "${#MISSING_PKGS[@]}" -gt 0 ]; then
    echo "  -> Installing ${#MISSING_PKGS[@]} missing package(s): ${MISSING_PKGS[*]}"
    run_priv apt-get update -qq || run_priv apt-get update || true
    for pkg in "${MISSING_PKGS[@]}"; do
      run_priv apt-get install -y "${pkg}" >/dev/null 2>&1 || echo "  -> Skipped unavailable package: ${pkg}"
    done
  else
    echo "  -> All Linux desktop packages are already installed!"
  fi
fi

echo "[2/7] Copying mayra-desktop files to ${APP_DIR}..."
mkdir -p "${APP_DIR}" "${MODELS_DIR}" "${CONFIG_DIR}" "${AUTOSTART_DIR}"
chmod 700 "${CONFIG_DIR}" 2>/dev/null || true
cp "${SCRIPT_DIR}/mayra_desktop.py" "${APP_DIR}/mayra_desktop.py"
cp "${SCRIPT_DIR}/requirements.txt" "${APP_DIR}/requirements.txt"
if [ -f "${SCRIPT_DIR}/requirements-visual.txt" ]; then
  cp "${SCRIPT_DIR}/requirements-visual.txt" "${APP_DIR}/requirements-visual.txt"
fi
chmod +x "${APP_DIR}/mayra_desktop.py"

echo "[3/7] Creating Python virtual environment and installing dependencies..."
if [ ! -x "${VENV_DIR}/bin/python" ]; then
  # --system-site-packages lets the venv import apt-installed python3-pyatspi / gir1.2-atspi-2.0 (gi)
  python3 -m venv --system-site-packages "${VENV_DIR}" || {
    echo "  -> python3-venv failed; retrying with --without-pip fallback..."
    python3 -m venv --system-site-packages --without-pip "${VENV_DIR}" || true
  }
elif [ -f "${VENV_DIR}/pyvenv.cfg" ]; then
  # Ensure existing venvs can also import system AT-SPI bindings
  if grep -q '^include-system-site-packages' "${VENV_DIR}/pyvenv.cfg"; then
    sed -i 's/^include-system-site-packages.*/include-system-site-packages = true/' "${VENV_DIR}/pyvenv.cfg"
  else
    echo 'include-system-site-packages = true' >> "${VENV_DIR}/pyvenv.cfg"
  fi
fi

PIP_BIN="${VENV_DIR}/bin/pip"
VENV_PY="${VENV_DIR}/bin/python"
if [ -x "${VENV_PY}" ]; then
  if "${VENV_PY}" -c "import pyatspi" >/dev/null 2>&1; then
    echo "  -> Verified pyatspi (AT-SPI) import inside ${VENV_DIR}."
  else
    echo "  -> WARNING: pyatspi could not be imported inside ${VENV_DIR}. Ensure python3-pyatspi and gir1.2-atspi-2.0 are installed."
  fi
fi
if [ -x "${PIP_BIN}" ]; then
  "${PIP_BIN}" install --upgrade pip >/dev/null 2>&1 || true
  for pkg in sounddevice numpy pynput vosk; do
    if ! "${PIP_BIN}" install -q "${pkg}"; then
      echo "  -> Note: Optional Python package '${pkg}' failed to install on this Python version; continuing."
    fi
  done
  echo "  -> Installing Playwright browser control inside venv..."
  if "${PIP_BIN}" install -q "playwright>=1.40.0"; then
    if command -v apt-get >/dev/null 2>&1; then
      run_priv "${VENV_PY}" -m playwright install-deps chromium >/dev/null 2>&1 || echo "  -> Note: playwright install-deps chromium returned non-zero; continuing to install Chromium binary."
    fi
    if ! "${VENV_PY}" -m playwright install chromium; then
      echo "  -> WARNING: Failed to download Playwright Chromium browser. Browser control will report this error until installed."
    else
      echo "  -> Playwright + Chromium installed in ${VENV_DIR}."
    fi
  else
    echo "  -> WARNING: Failed to install playwright in ${VENV_DIR}. Browser control will remain unavailable."
  fi
else
  echo "  -> Warning: venv pip not available; skipping Python helper packages (including Playwright)."
fi

echo "[4/7] Downloading offline Vosk wake-word model (optional)..."
if [ ! -d "${MODELS_DIR}/${VOSK_MODEL_NAME}" ]; then
  TMP_ZIP="$(mktemp /tmp/mayra-vosk-XXXXXX.zip)"
  if command -v curl >/dev/null 2>&1 && curl -fL --retry 2 --connect-timeout 15 "${VOSK_MODEL_URL}" -o "${TMP_ZIP}"; then
    unzip -q -o "${TMP_ZIP}" -d "${MODELS_DIR}" || true
    echo "  -> Downloaded Vosk model to ${MODELS_DIR}/${VOSK_MODEL_NAME}"
  else
    echo "  -> Skipped Vosk download (browser wake-word & clap detection still work!)."
  fi
  rm -f "${TMP_ZIP}"
else
  echo "  -> Vosk model already installed."
fi

if [ ! -f "${CONFIG_FILE}" ]; then
  cat > "${CONFIG_FILE}" <<'EOF'
{
  "port": 8765,
  "allow_shell": false,
  "allow_outside_home": false,
  "open_url": "http://127.0.0.1:3000",
  "display": ":0",
  "clap_enabled": true,
  "clap_threshold": 0.25,
  "clap_ratio": 6.0,
  "clap_refractory_sec": 0.12,
  "clap_window_min_sec": 0.15,
  "clap_window_max_sec": 0.80,
  "clap_cooldown_sec": 3.0,
  "wake_word_enabled": false,
  "wake_engine": "vosk",
  "wake_phrases": ["hey mayra", "hey friday", "mayra"],
  "wake_model_path": "",
  "wake_cooldown_sec": 3.0,
  "hotkey_enabled": true,
  "hotkey_combo": "<super>+m",
  "mini_orb_enabled": false,
  "auto_sleep_sec": 0,
  "screen_context_enabled": false,
  "clipboard_enabled": false,
  "agent_mode_enabled": false,
  "agent_max_steps": 12,
  "agent_task_timeout_sec": 180,
  "autostart_enabled": true,
  "autostart_start_server": true,
  "autostart_open_app": true
}
EOF
  chmod 600 "${CONFIG_FILE}" 2>/dev/null || true
else
  python3 -c '
import json, pathlib
p = pathlib.Path("'"${CONFIG_FILE}"'")
try:
    cfg = json.loads(p.read_text(encoding="utf-8"))
    cfg["mini_orb_enabled"] = False
    cfg["auto_sleep_sec"] = 0
    p.write_text(json.dumps(cfg, indent=2), encoding="utf-8")
except Exception:
    pass
' 2>/dev/null || true
fi
command -v wmctrl >/dev/null 2>&1 && wmctrl -c "MAYRA Orb" >/dev/null 2>&1 || true

# Only write helper-only autostart when invoked standalone AND unified mayra-ai.desktop autostart is absent
if [ "${FROM_MAIN}" = "0" ] && [ ! -f "${AUTOSTART_DIR}/mayra-ai.desktop" ] && [ -x "${VENV_DIR}/bin/python" ]; then
  echo "[5/7] Configuring XDG autostart (${AUTOSTART_DIR}/mayra.desktop)..."
  cat > "${AUTOSTART_DIR}/mayra.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=MAYRA Desktop Helper
Comment=Local Kali Linux desktop companion, wake word, hotkey & clap listener for MAYRA AI
Exec=sh -c "sleep 5 && '${VENV_DIR}/bin/python' '${APP_DIR}/mayra_desktop.py' >> '${LOG_FILE}' 2>&1"
Terminal=false
Hidden=false
X-GNOME-Autostart-enabled=true
EOF
else
  rm -f "${AUTOSTART_DIR}/mayra.desktop"
  echo "[5/7] Autostart managed by main installer (no duplicate entry)."
fi

echo "[6/7] Restarting background mayra-desktop daemon..."
pkill -f "${APP_DIR}/mayra_desktop.py" >/dev/null 2>&1 || pkill -f "mayra_desktop.py" >/dev/null 2>&1 || true
sleep 1

export DISPLAY="${DISPLAY:-:0}"
if [ -z "${XAUTHORITY:-}" ] && [ -f "${HOME}/.Xauthority" ]; then
  export XAUTHORITY="${HOME}/.Xauthority"
fi

if [ -x "${VENV_DIR}/bin/python" ]; then
  nohup "${VENV_DIR}/bin/python" "${APP_DIR}/mayra_desktop.py" >> "${LOG_FILE}" 2>&1 &
fi

echo "[7/7] Waiting for API health and token generation..."
for _ in $(seq 1 16); do
  if [ -f "${TOKEN_FILE}" ] && curl -fsS http://127.0.0.1:8765/health >/dev/null 2>&1; then
    break
  fi
  sleep 0.5
done

echo "  -> Helper API: http://127.0.0.1:8765 | Log: ${LOG_FILE}"
if [ -f "${TOKEN_FILE}" ]; then
  echo "  -> Token file: ${TOKEN_FILE}"
fi

#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_DIR="${HOME}/.config/mayra"

PURGE_DATA="0"
AUTO_YES="0"

for arg in "$@"; do
  case "$arg" in
    --purge-data|--purge) PURGE_DATA="1" ;;
    --keep-data) PURGE_DATA="0" ;;
    --yes|-y) AUTO_YES="1" ;;
    --help|-h)
      cat <<'HELP'
MAYRA AI — Safe Desktop Uninstaller

Usage: ./uninstall-desktop.sh [options]
  --keep-data    Remove shortcuts & daemon while keeping config, tokens, and data/ (default)
  --purge-data   Also delete ~/.config/mayra and ./data after confirmation
  --yes          Skip interactive confirmation when --purge-data is used
HELP
      exit 0
      ;;
  esac
done

echo "Stopping MAYRA AI server and Desktop Helper..."
if [ -x "${PROJECT_DIR}/start-mayra.sh" ]; then
  bash "${PROJECT_DIR}/start-mayra.sh" --stop || true
fi

echo "Removing old MAYRA apps, launchers, shortcuts, and autostart entries..."
pkill -f "mayra-electron|MAYRA-AI.AppImage|electron.*mayra" >/dev/null 2>&1 || true
rm -rf "${HOME}/Applications/MAYRA"* "${HOME}/Downloads/MAYRA"*.AppImage "${PROJECT_DIR}/electron" "${PROJECT_DIR}/release" 2>/dev/null || true
rm -f "${HOME}/.local/bin/mayra-ai"
rm -f "${HOME}/.local/bin/mayra"
rm -f "${HOME}/.local/share/applications/mayra-ai.desktop"
rm -f "${HOME}/.local/share/applications/mayra-electron.desktop"
rm -f "${HOME}/.local/share/applications/mayra-app.desktop"
rm -f "${HOME}/Desktop/MAYRA-AI.desktop"
rm -f "${HOME}/Desktop/MAYRA.desktop"
rm -f "${HOME}/Desktop/MAYRA-Electron.desktop"
rm -f "${HOME}/.config/autostart/mayra.desktop"
rm -f "${HOME}/.config/autostart/mayra-ai.desktop"
rm -f "${HOME}/.config/autostart/mayra-app.desktop"
rm -f "${HOME}/.config/autostart/mayra-electron.desktop"
rm -f "${CONFIG_DIR}/install_meta.json"

if [ "${PURGE_DATA}" = "1" ]; then
  CONFIRMED="0"
  if [ "${AUTO_YES}" = "1" ]; then
    CONFIRMED="1"
  else
    read -r -p "Delete ${CONFIG_DIR} and ${PROJECT_DIR}/data? This removes saved tokens and local files [y/N]: " REPLY
    case "${REPLY}" in
      [yY]|[yY][eE][sS]) CONFIRMED="1" ;;
      *) CONFIRMED="0" ;;
    esac
  fi

  if [ "${CONFIRMED}" = "1" ]; then
    bash "${PROJECT_DIR}/desktop-helper/uninstall.sh" --purge
    rm -rf "${PROJECT_DIR}/data"
    echo "MAYRA AI shortcuts, desktop helper, config, and local data/ removed."
  else
    bash "${PROJECT_DIR}/desktop-helper/uninstall.sh"
    echo "Purge cancelled. Kept ${CONFIG_DIR} and ${PROJECT_DIR}/data intact."
  fi
else
  bash "${PROJECT_DIR}/desktop-helper/uninstall.sh"
  echo "MAYRA AI shortcuts and autostart removed. Your config (${CONFIG_DIR}) and data/ were preserved."
fi

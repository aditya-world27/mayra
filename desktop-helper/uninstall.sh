#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${HOME}/.local/share/mayra"
CONFIG_DIR="${HOME}/.config/mayra"
AUTOSTART_FILE="${HOME}/.config/autostart/mayra.desktop"

echo "Stopping mayra-desktop daemon..."
pkill -f "${APP_DIR}/mayra_desktop.py" || pkill -f "mayra_desktop.py" || true

echo "Removing XDG autostart entry..."
rm -f "${AUTOSTART_FILE}"

echo "Removing installed application files (${APP_DIR})..."
rm -rf "${APP_DIR}"

if [ "${1:-}" = "--purge" ]; then
  echo "Purging config, token, and logs (${CONFIG_DIR})..."
  rm -rf "${CONFIG_DIR}"
else
  echo "Kept ${CONFIG_DIR} (pass --purge to also delete token/config/logs)."
fi

echo "MAYRA Desktop Helper uninstalled cleanly."

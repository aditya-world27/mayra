#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [ -f "companion.env" ]; then
  # shellcheck disable=SC1091
  source "companion.env"
fi

if [ -n "${1:-}" ]; then
  export MAYRA_URL="${1}"
fi
if [ -n "${2:-}" ]; then
  export MAYRA_PAIRING_TOKEN="${2}"
fi

echo "Launching unified single-window MAYRA AI Desktop..."
exec bash "$ROOT_DIR/start-mayra.sh" --open


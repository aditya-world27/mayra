#!/usr/bin/env bash
set -euo pipefail

on_err() {
  local line="$1"
  echo ""
  echo "============================================================"
  echo "  Update beech mein ruk gaya (line ${line})."
  echo "  Aapka .env, data/, aur backups bilkul SAFE hain."
  echo "  Check karne ke liye chalao: mayra doctor"
  echo "============================================================"
}
trap 'on_err $LINENO' ERR

SOURCE_PATH="${BASH_SOURCE[0]}"
while [ -L "${SOURCE_PATH}" ]; do
  DIR="$(cd -P "$(dirname "${SOURCE_PATH}")" && pwd)"
  SOURCE_PATH="$(readlink "${SOURCE_PATH}")"
  [[ "${SOURCE_PATH}" != /* ]] && SOURCE_PATH="${DIR}/${SOURCE_PATH}"
done
PROJECT_DIR="$(cd -P "$(dirname "${SOURCE_PATH}")" && pwd)"

CUSTOM_ZIP="${1:-}"
PREFERRED_ZIP="${HOME}/Downloads/mayra/mayra-ai.zip"
DOWNLOADS_DIR="${HOME}/Downloads"

echo "============================================================"
echo "  MAYRA AI — Safe Update (GitHub First · ZIP Fallback)"
echo "============================================================"

# 1. Preferred: GitHub fast-forward pull (preserves .env, data/, backups)
if [ -z "${CUSTOM_ZIP}" ] && [ -d "${PROJECT_DIR}/.git" ] && command -v git >/dev/null 2>&1; then
  if git -C "${PROJECT_DIR}" remote get-url origin >/dev/null 2>&1; then
    BRANCH="$(git -C "${PROJECT_DIR}" rev-parse --abbrev-ref HEAD 2>/dev/null || echo 'main')"
    echo "[1/3] GitHub (origin/${BRANCH}) se latest code pull kar rahe hain..."
    if git -C "${PROJECT_DIR}" pull --ff-only origin "${BRANCH}"; then
      echo "[2/3] Dependencies & production web bundle update kar rahe hain..."
      cd "${PROJECT_DIR}"
      npm install --legacy-peer-deps --no-audit --no-fund
      npm run build
      echo "[3/3] MAYRA localhost server restart kar rahe hain (open browser auto-refresh hoga)..."
      bash "${PROJECT_DIR}/start-mayra.sh" --stop >/dev/null 2>&1 || true
      bash "${PROJECT_DIR}/start-mayra.sh" --open --no-update
      echo "Done! MAYRA AI update ho gaya."
      exit 0
    else
      echo "  -> GitHub pull skip hua (offline ya local conflict) — ZIP fallback check kar rahe hain..."
    fi
  fi
fi

# 2. Fallback: Pick ZIP (explicit arg -> newest across ~/Downloads and ~/Downloads/mayra)
ZIP_FILE=""
if [ -n "${CUSTOM_ZIP}" ]; then
  if [ -f "${CUSTOM_ZIP}" ]; then
    ZIP_FILE="${CUSTOM_ZIP}"
  else
    echo "ERROR: ZIP file nahi mili: ${CUSTOM_ZIP}"
    exit 1
  fi
else
  CANDIDATES=()
  shopt -s nullglob
  for pat in "${DOWNLOADS_DIR}"/mayra*.zip "${DOWNLOADS_DIR}"/MAYRA*.zip "${DOWNLOADS_DIR}"/mayra/*.zip "${DOWNLOADS_DIR}"/mayra/*.ZIP; do
    [ -f "${pat}" ] && CANDIDATES+=("${pat}")
  done
  shopt -u nullglob
  if [ "${#CANDIDATES[@]}" -gt 0 ]; then
    ZIP_FILE="$(ls -1t "${CANDIDATES[@]}" 2>/dev/null | head -n 1 || true)"
  elif [ -f "${PREFERRED_ZIP}" ]; then
    ZIP_FILE="${PREFERRED_ZIP}"
  fi
fi

if [ -n "${ZIP_FILE}" ]; then
  if ! command -v unzip >/dev/null 2>&1 && command -v apt-get >/dev/null 2>&1; then
    sudo apt-get install -y unzip >/dev/null 2>&1 || apt-get install -y unzip >/dev/null 2>&1 || true
  fi
  if ! command -v unzip >/dev/null 2>&1; then
    echo "ERROR: 'unzip' install nahi hai. Chalao: sudo apt install -y unzip"
    exit 1
  fi

  ZIP_TIME="$(date -r "${ZIP_FILE}" '+%Y-%m-%d %H:%M:%S' 2>/dev/null || stat -c '%y' "${ZIP_FILE}" 2>/dev/null || echo 'unknown')"
  echo "[1/3] Newest ZIP mila: ${ZIP_FILE} (modified: ${ZIP_TIME})"
  TMP_DIR="$(mktemp -d /tmp/mayra-update-XXXXXX)"
  trap 'rm -rf "${TMP_DIR}"' EXIT

  unzip -qo "${ZIP_FILE}" -d "${TMP_DIR}"
  NEW_INSTALL_SH="$(find "${TMP_DIR}" -maxdepth 3 -name "install.sh" -type f | head -n 1 || true)"
  if [ -z "${NEW_INSTALL_SH}" ]; then
    echo "ERROR: Is ZIP (${ZIP_FILE}) ke andar 'install.sh' nahi mili."
    echo "Fix: Poora MAYRA AI project ZIP '${PREFERRED_ZIP}' par rakho aur dubara chalao."
    exit 1
  fi
  SRC_ROOT="$(dirname "${NEW_INSTALL_SH}")"
  if ! grep -q "hauntedMode" "${SRC_ROOT}/src/components/TopBar.tsx" 2>/dev/null; then
    echo "WARNING: Ye ZIP (${ZIP_FILE}) purana lag raha hai — isme Ghost Mode button nahi hai."
    echo "Fix: AI Studio se latest ZIP dubara download karke '${PREFERRED_ZIP}' par save karo."
  fi

  echo "[2/3] Nayi files update kar rahe hain (.env, data/, DB & backups safe rahenge)..."
  if command -v rsync >/dev/null 2>&1; then
    rsync -a \
      --exclude='.env' \
      --exclude='.env.local' \
      --exclude='data/' \
      --exclude='node_modules/' \
      --exclude='.git/' \
      "${SRC_ROOT}/" "${PROJECT_DIR}/"
  elif command -v python3 >/dev/null 2>&1; then
    python3 - "${SRC_ROOT}" "${PROJECT_DIR}" <<'PY'
import os, shutil, sys
from pathlib import Path

src_root = Path(sys.argv[1]).resolve()
dst_root = Path(sys.argv[2]).resolve()
skip_top = {".env", ".env.local", "data", "node_modules", ".git"}

for root, dirs, files in os.walk(src_root):
    rel_root = Path(root).relative_to(src_root)
    if rel_root.parts and rel_root.parts[0] in skip_top:
        dirs[:] = []
        continue
    if not rel_root.parts:
        dirs[:] = [d for d in dirs if d not in skip_top]
    target_dir = dst_root / rel_root
    target_dir.mkdir(parents=True, exist_ok=True)
    for fname in files:
        if not rel_root.parts and fname in skip_top:
            continue
        shutil.copy2(Path(root) / fname, target_dir / fname)
PY
  else
    echo "ERROR: 'rsync' ya 'python3' mein se koi ek chahiye safe copy ke liye."
    exit 1
  fi

  chmod +x "${PROJECT_DIR}/install.sh" "${PROJECT_DIR}/start-mayra.sh" "${PROJECT_DIR}/update-mayra.sh" 2>/dev/null || true
  echo "[3/3] Install/update complete kar rahe hain..."
  exec bash "${PROJECT_DIR}/install.sh" --no-open
fi

echo "GitHub origin ya naya ZIP (${PREFERRED_ZIP}) nahi mila."
echo "Existing localhost installation (${PROJECT_DIR}) ko safely repair/rebuild kar rahe hain..."
exec bash "${PROJECT_DIR}/install.sh"

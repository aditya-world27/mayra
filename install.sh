#!/usr/bin/env bash
set -euo pipefail

on_install_err() {
  local line="$1"
  echo ""
  echo "============================================================"
  echo "  Install ruk gaya (line ${line})."
  echo "  Aapka .env, data/, aur backups bilkul SAFE hain."
  echo "  Wajah dekhne ke liye chalao: bash start-mayra.sh doctor"
  echo "============================================================"
}
trap 'on_install_err $LINENO' ERR

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_DIR="${HOME}/.config/mayra"
BIN_DIR="${HOME}/.local/bin"
APPS_DIR="${HOME}/.local/share/applications"
AUTOSTART_DIR="${HOME}/.config/autostart"
ICON_SVG_DIR="${HOME}/.local/share/icons/hicolor/scalable/apps"
ICON_PNG_DIR="${HOME}/.local/share/icons/hicolor/512x512/apps"
DESKTOP_DIR="${HOME}/Desktop"
LAUNCHER_BIN="${BIN_DIR}/mayra-ai"
PORT="${MAYRA_PORT:-3000}"

ENABLE_AUTOSTART="1"
OPEN_AFTER_INSTALL="1"
INSTALL_HELPER="1"
SKIP_DB="0"

for arg in "$@"; do
  case "$arg" in
    --no-autostart) ENABLE_AUTOSTART="0" ;;
    --no-open) OPEN_AFTER_INSTALL="0" ;;
    --skip-helper) INSTALL_HELPER="0" ;;
    --skip-db) SKIP_DB="1" ;;
    --help|-h)
      cat <<'HELP'
MAYRA AI — Pure Localhost Web Installer (Kali / Debian / Ubuntu)

Usage: bash install.sh [options]
  --no-autostart   Do not auto-open MAYRA AI on PC boot/login
  --no-open        Do not open the Chromium app window after install finishes
  --skip-helper    Skip Python Kali Desktop Helper (fastest, web/voice still work)
  --skip-db        Skip local PostgreSQL setup (use Local Mode in browser)
  --help           Show this help message
HELP
      exit 0
      ;;
  esac
done

SUDO=""
if [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1; then
  SUDO="sudo"
fi

run_priv() {
  if [ -n "${SUDO}" ]; then
    "${SUDO}" "$@"
  else
    "$@"
  fi
}

echo "============================================================"
echo "  MAYRA AI — Pure Localhost Web Installer (No Electron)"
echo "============================================================"

# 1. Detect OS & Hardware
OS_NAME="Linux"
if [ -f /etc/os-release ]; then
  # shellcheck disable=SC1091
  . /etc/os-release
  OS_NAME="${PRETTY_NAME:-${NAME:-Linux}}"
fi
CPU_CORES="$(nproc 2>/dev/null || echo 2)"
RAM_MB="$(awk '/MemTotal/ {printf "%.0f", $2/1024}' /proc/meminfo 2>/dev/null || echo 0)"
echo "System   : ${OS_NAME} (${CPU_CORES} cores · ${RAM_MB} MB RAM)"
echo ""

# 2. Ensure core tools (curl, git, unzip, python3, node 20+, npm, chromium)
echo "[1/6] Checking Node.js, npm, Python, Chromium, and core tools..."
APT_UPDATED="0"
ensure_apt_update() {
  if [ "${APT_UPDATED}" = "0" ] && command -v apt-get >/dev/null 2>&1; then
    run_priv apt-get update -qq || run_priv apt-get update || true
    APT_UPDATED="1"
  fi
}

if command -v apt-get >/dev/null 2>&1; then
  MISSING_APT=()
  for cmd_pkg in "curl:curl" "git:git" "unzip:unzip" "python3:python3" "node:nodejs" "npm:npm"; do
    CMD_NAME="${cmd_pkg%%:*}"
    PKG_NAME="${cmd_pkg##*:}"
    if ! command -v "${CMD_NAME}" >/dev/null 2>&1; then
      MISSING_APT+=("${PKG_NAME}")
    fi
  done
  if ! command -v chromium >/dev/null 2>&1 && ! command -v chromium-browser >/dev/null 2>&1 && ! command -v google-chrome >/dev/null 2>&1 && ! command -v brave-browser >/dev/null 2>&1; then
    MISSING_APT+=("chromium")
  fi
  if [ "${#MISSING_APT[@]}" -gt 0 ]; then
    echo "  -> Installing missing packages: ${MISSING_APT[*]}"
    ensure_apt_update
    run_priv apt-get install -y "${MISSING_APT[@]}" || true
  fi
fi

NODE_MAJOR="$(node -v 2>/dev/null | sed -E 's/^v([0-9]+).*/\1/' || echo 0)"
if [ "${NODE_MAJOR}" -lt 20 ] && command -v apt-get >/dev/null 2>&1; then
  echo "  -> Node.js v20+ is required (found $(node -v 2>/dev/null || echo 'none')). Installing Node.js 20 LTS..."
  ensure_apt_update
  if curl -fsSL https://deb.nodesource.com/setup_20.x | run_priv bash - >/dev/null 2>&1; then
    run_priv apt-get install -y nodejs || true
  fi
fi

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "ERROR: Node.js aur npm auto-install nahi ho paye."
  echo "Fix: Node.js 20+ install karo aur dubara chalao: bash install.sh"
  exit 1
fi
echo "  -> Using Node $(node -v) · npm $(npm -v)"

cd "${PROJECT_DIR}"
mkdir -p "${PROJECT_DIR}/data"
chmod +x "${PROJECT_DIR}/install.sh" "${PROJECT_DIR}/start-mayra.sh" "${PROJECT_DIR}/update-mayra.sh" "${PROJECT_DIR}/install-desktop.sh" "${PROJECT_DIR}/uninstall-desktop.sh" "${PROJECT_DIR}/desktop-helper/install.sh" 2>/dev/null || true

# 2b. Cleanly stop ONLY MAYRA's own running processes (never kills other apps)
echo "  -> Purane MAYRA processes safe tareeke se band kar rahe hain (doosre apps safe hain)..."
if [ -x "${PROJECT_DIR}/start-mayra.sh" ]; then
  bash "${PROJECT_DIR}/start-mayra.sh" --stop >/dev/null 2>&1 || true
fi
for pid_dir in /proc/[0-9]*; do
  p="${pid_dir##*/}"
  [ "${p}" -eq "$$" ] && continue
  [ -r "${pid_dir}/cmdline" ] || continue
  cmd="$(tr '\0' ' ' < "${pid_dir}/cmdline" 2>/dev/null || true)"
  if [[ "${cmd}" == *"${PROJECT_DIR}"*"server.ts"* ]] || [[ "${cmd}" == *"${HOME}/.local/share/mayra/mayra_desktop.py"* ]]; then
    kill -TERM "${p}" 2>/dev/null || true
  fi
done
sleep 0.5
rm -f "${AUTOSTART_DIR}/mayra.desktop" "${AUTOSTART_DIR}/mayra-app.desktop"
rm -f "${CONFIG_DIR}/helper.pid" "${CONFIG_DIR}/server.pid" "${CONFIG_DIR}/electron.pid" "${CONFIG_DIR}/server.port" "${CONFIG_DIR}/server.url"

# 3. Preserve or create .env
if [ -f "${PROJECT_DIR}/.env" ]; then
  echo "[2/6] Keeping existing .env and data/ folder."
elif [ -f "${PROJECT_DIR}/.env.example" ]; then
  cp "${PROJECT_DIR}/.env.example" "${PROJECT_DIR}/.env"
  chmod 600 "${PROJECT_DIR}/.env" 2>/dev/null || true
  echo "[2/6] Created .env from .env.example."
else
  echo "[2/6] No .env.example found — continuing with local defaults."
fi

# 3b. Optional local PostgreSQL auto-setup (never blocks install on failure)
if [ "${SKIP_DB}" = "0" ] && [ -f "${PROJECT_DIR}/.env" ] && command -v apt-get >/dev/null 2>&1 && command -v python3 >/dev/null 2>&1; then
  SQL_HOST_VAL="$(grep -E '^SQL_HOST=' "${PROJECT_DIR}/.env" | tail -n1 | cut -d= -f2- | tr -d '"' | tr -d "'" || true)"
  SQL_USER_VAL="$(grep -E '^SQL_USER=' "${PROJECT_DIR}/.env" | tail -n1 | cut -d= -f2- | tr -d '"' | tr -d "'" || true)"
  SQL_PASS_VAL="$(grep -E '^SQL_PASSWORD=' "${PROJECT_DIR}/.env" | tail -n1 | cut -d= -f2- | tr -d '"' | tr -d "'" || true)"
  SQL_DB_VAL="$(grep -E '^SQL_DB_NAME=' "${PROJECT_DIR}/.env" | tail -n1 | cut -d= -f2- | tr -d '"' | tr -d "'" || true)"
  DATABASE_URL_VAL="$(grep -E '^DATABASE_URL=' "${PROJECT_DIR}/.env" | tail -n1 | cut -d= -f2- | tr -d '"' | tr -d "'" || true)"

  if [ -z "${DATABASE_URL_VAL}" ] && { [ -z "${SQL_HOST_VAL}" ] || [ "${SQL_HOST_VAL}" = "127.0.0.1" ] || [ "${SQL_HOST_VAL}" = "localhost" ]; }; then
    SQL_USER_VAL="${SQL_USER_VAL:-mayra}"
    SQL_DB_VAL="${SQL_DB_VAL:-mayra_ai}"
    if [ -z "${SQL_PASS_VAL}" ] || [ "${SQL_PASS_VAL}" = "change_me" ]; then
      SQL_PASS_VAL="$(python3 -c 'import secrets; print(secrets.token_hex(16))')"
      python3 - "${PROJECT_DIR}/.env" "${SQL_USER_VAL}" "${SQL_PASS_VAL}" "${SQL_DB_VAL}" <<'PY' || true
import sys, re
env_path, u, p, d = sys.argv[1:]
text = open(env_path, "r", encoding="utf-8").read()
def upsert(src, key, val):
    pat = re.compile(rf"^{key}=.*$", re.M)
    line = f'{key}="{val}"'
    return pat.sub(line, src) if pat.search(src) else src.rstrip("\n") + f"\n{line}\n"
text = upsert(text, "SQL_HOST", "127.0.0.1")
text = upsert(text, "SQL_USER", u)
text = upsert(text, "SQL_PASSWORD", p)
text = upsert(text, "SQL_DB_NAME", d)
open(env_path, "w", encoding="utf-8").write(text)
PY
      chmod 600 "${PROJECT_DIR}/.env" 2>/dev/null || true
    fi

    echo "  -> Checking local PostgreSQL (${SQL_DB_VAL})... (optional; skip with --skip-db)"
    if ! command -v psql >/dev/null 2>&1; then
      ensure_apt_update
      run_priv apt-get install -y postgresql postgresql-client >/dev/null 2>&1 || echo "  -> Note: PostgreSQL skipped; Local Mode works in browser."
    fi
    if command -v systemctl >/dev/null 2>&1; then
      run_priv systemctl enable --now postgresql >/dev/null 2>&1 || run_priv service postgresql start >/dev/null 2>&1 || true
    else
      run_priv service postgresql start >/dev/null 2>&1 || true
    fi
    if command -v psql >/dev/null 2>&1; then
      if [[ "${SQL_USER_VAL}" =~ ^[a-zA-Z_][a-zA-Z0-9_]*$ ]] && [[ "${SQL_DB_VAL}" =~ ^[a-zA-Z_][a-zA-Z0-9_]*$ ]]; then
        ESC_PASS="${SQL_PASS_VAL//\'/\'\'}"
        run_priv su - postgres -c "psql -v ON_ERROR_STOP=1" <<SQL >/dev/null 2>&1 || echo "  -> Note: PostgreSQL auto-config skipped; Local Mode ready."
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${SQL_USER_VAL}') THEN
    EXECUTE format('CREATE ROLE %I LOGIN PASSWORD %L', '${SQL_USER_VAL}', '${ESC_PASS}');
  ELSE
    EXECUTE format('ALTER ROLE %I WITH LOGIN PASSWORD %L', '${SQL_USER_VAL}', '${ESC_PASS}');
  END IF;
END
\$\$;
SQL
        if ! run_priv su - postgres -c "psql -tAc \"SELECT 1 FROM pg_database WHERE datname='${SQL_DB_VAL}'\"" 2>/dev/null | grep -q 1; then
          run_priv su - postgres -c "createdb -O '${SQL_USER_VAL}' '${SQL_DB_VAL}'" >/dev/null 2>&1 || true
        fi
        run_priv su - postgres -c "psql -c \"GRANT ALL PRIVILEGES ON DATABASE \\\"${SQL_DB_VAL}\\\" TO \\\"${SQL_USER_VAL}\\\";\"" >/dev/null 2>&1 || true
        run_priv su - postgres -c "psql -d '${SQL_DB_VAL}' -c \"GRANT ALL ON SCHEMA public TO \\\"${SQL_USER_VAL}\\\";\"" >/dev/null 2>&1 || true
      fi
    fi
  fi
fi

# 4. Install lightweight Node dependencies & build web bundle (NO Electron!)
echo "[3/6] Installing lightweight web dependencies & building MAYRA AI..."
if ! npm install --legacy-peer-deps --no-audit --no-fund; then
  echo "  -> First npm install had an issue; retrying after clearing cache..."
  npm cache clean --force >/dev/null 2>&1 || true
  npm install --legacy-peer-deps --no-audit --no-fund
fi
echo "  -> Building production web bundle..."
npm run build

# 5. Install Python Kali Desktop Helper (non-fatal so MAYRA AI ALWAYS finishes installing!)
HELPER_STATUS="SKIPPED"
if [ "${INSTALL_HELPER}" = "1" ]; then
  echo "[4/6] Installing Kali Desktop Helper (:8765 — full OS control)..."
  if bash "${PROJECT_DIR}/desktop-helper/install.sh" --from-main-installer; then
    HELPER_STATUS="INSTALLED"
  else
    HELPER_STATUS="PARTIAL (run 'bash desktop-helper/install.sh' later if needed)"
    echo "  -> Warning: Desktop Helper hit a minor error, continuing so MAYRA AI still opens!"
  fi
else
  echo "[4/6] Skipping Desktop Helper (--skip-helper)."
fi

# 6. Create single clickable launcher, desktop shortcut & boot autostart
echo "[5/6] Creating single-click launcher, Desktop shortcut, and PC boot autostart..."
mkdir -p "${CONFIG_DIR}" "${BIN_DIR}" "${APPS_DIR}" "${AUTOSTART_DIR}" "${ICON_SVG_DIR}" "${ICON_PNG_DIR}"
chmod 700 "${CONFIG_DIR}" 2>/dev/null || true
ln -sf "${PROJECT_DIR}/start-mayra.sh" "${LAUNCHER_BIN}"
ln -sf "${PROJECT_DIR}/start-mayra.sh" "${BIN_DIR}/mayra"
if [ -f "${PROJECT_DIR}/update-mayra.sh" ]; then
  ln -sf "${PROJECT_DIR}/update-mayra.sh" "${BIN_DIR}/mayra-update"
  chmod +x "${BIN_DIR}/mayra-update"
fi
chmod +x "${LAUNCHER_BIN}" "${BIN_DIR}/mayra"

rm -f "${AUTOSTART_DIR}/mayra.desktop" "${AUTOSTART_DIR}/mayra-app.desktop" "${AUTOSTART_DIR}/mayra-electron.desktop"
# Purge any old Electron / AppImage / duplicate MAYRA desktop apps
pkill -f "mayra-electron|MAYRA-AI.AppImage|electron.*mayra" >/dev/null 2>&1 || true
rm -rf "${HOME}/Applications/MAYRA"* "${HOME}/Downloads/MAYRA"*.AppImage "${PROJECT_DIR}/electron" "${PROJECT_DIR}/release" 2>/dev/null || true
rm -f "${APPS_DIR}/mayra-electron.desktop" "${APPS_DIR}/mayra-app.desktop" "${DESKTOP_DIR}/MAYRA.desktop" "${DESKTOP_DIR}/MAYRA-Electron.desktop" 2>/dev/null || true

[ -f "${PROJECT_DIR}/public/icon.svg" ] && cp "${PROJECT_DIR}/public/icon.svg" "${ICON_SVG_DIR}/mayra-ai.svg"
[ -f "${PROJECT_DIR}/public/pwa-512x512.png" ] && cp "${PROJECT_DIR}/public/pwa-512x512.png" "${ICON_PNG_DIR}/mayra-ai.png"

DESKTOP_ENTRY="[Desktop Entry]
Type=Application
Version=1.0
Name=MAYRA AI
GenericName=Personal AI Web Assistant
Comment=Click once to start MAYRA server & open in clean Chromium app window
Exec=${LAUNCHER_BIN}
Icon=mayra-ai
Terminal=false
Categories=Utility;Development;Office;
StartupWMClass=MAYRA-AI
StartupNotify=true
Actions=Update;Wake;

[Desktop Action Update]
Name=Update MAYRA AI (GitHub / ZIP)
Exec=x-terminal-emulator -e bash -lc '${BIN_DIR}/mayra-update; echo; read -p \"Press Enter to close...\" _'

[Desktop Action Wake]
Name=Voice Wake MAYRA
Exec=${LAUNCHER_BIN} --wake
"
printf "%s" "${DESKTOP_ENTRY}" > "${APPS_DIR}/mayra-ai.desktop"
chmod +x "${APPS_DIR}/mayra-ai.desktop"

if [ -d "${DESKTOP_DIR}" ]; then
  printf "%s" "${DESKTOP_ENTRY}" > "${DESKTOP_DIR}/MAYRA-AI.desktop"
  chmod +x "${DESKTOP_DIR}/MAYRA-AI.desktop"
  if command -v gio >/dev/null 2>&1; then
    gio set "${DESKTOP_DIR}/MAYRA-AI.desktop" metadata::trusted true 2>/dev/null || true
  fi
fi

# Also drop a simple 1-click shell launcher inside project root for convenience
cat > "${PROJECT_DIR}/Launch-MAYRA.sh" <<EOF
#!/usr/bin/env bash
exec "${PROJECT_DIR}/start-mayra.sh" --open
EOF
chmod +x "${PROJECT_DIR}/Launch-MAYRA.sh"

if [ "${ENABLE_AUTOSTART}" = "1" ]; then
  cat > "${AUTOSTART_DIR}/mayra-ai.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=MAYRA AI Web Assistant
Comment=Auto-start MAYRA server & open Chromium app window on PC boot with voice greeting
Exec=sh -c "sleep 4 && '${LAUNCHER_BIN}' --open >> '${CONFIG_DIR}/mayra.log' 2>&1"
Icon=mayra-ai
Terminal=false
Hidden=false
X-GNOME-Autostart-enabled=true
EOF
else
  rm -f "${AUTOSTART_DIR}/mayra-ai.desktop"
fi

update-desktop-database "${APPS_DIR}" >/dev/null 2>&1 || true

# 7. Start server & verify health
echo "[6/6] Starting MAYRA AI localhost server..."
"${LAUNCHER_BIN}" --stop >/dev/null 2>&1 || true
"${LAUNCHER_BIN}" --daemon --no-update

echo ""
echo "============================================================"
echo "  MAYRA AI Pure Web Setup Complete! (No Electron)"
echo "============================================================"
ACTIVE_PORT_OUT="${PORT}"
if [ -f "${CONFIG_DIR}/server.port" ]; then
  ACTIVE_PORT_OUT="$(tr -d '[:space:]' < "${CONFIG_DIR}/server.port" 2>/dev/null || echo "${PORT}")"
fi
echo "  Localhost URL : http://127.0.0.1:${ACTIVE_PORT_OUT}"
echo "  1-Click File  : ${DESKTOP_DIR}/MAYRA-AI.desktop  (ya ${PROJECT_DIR}/Launch-MAYRA.sh)"
echo "  Check Health  : mayra doctor"
echo "  Update Later  : mayra --update  (GitHub auto-pull / ZIP fallback)"
echo "  Desktop Helper: ${HELPER_STATUS}"
echo "  Boot Autostart: $([ "${ENABLE_AUTOSTART}" = "1" ] && echo "ENABLED (opens & greets on login)" || echo "DISABLED (--no-autostart)")"
echo "  Server Log    : ${CONFIG_DIR}/server.log"
echo "============================================================"

if [ "${OPEN_AFTER_INSTALL}" = "1" ]; then
  "${LAUNCHER_BIN}" --open --no-update
fi

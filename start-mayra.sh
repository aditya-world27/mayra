#!/usr/bin/env bash
set -euo pipefail

# Resolve real project directory (works via symlink ~/.local/bin/mayra or mayra-ai)
SOURCE_PATH="${BASH_SOURCE[0]}"
while [ -L "${SOURCE_PATH}" ]; do
  DIR="$(cd -P "$(dirname "${SOURCE_PATH}")" && pwd)"
  SOURCE_PATH="$(readlink "${SOURCE_PATH}")"
  [[ "${SOURCE_PATH}" != /* ]] && SOURCE_PATH="${DIR}/${SOURCE_PATH}"
done
PROJECT_DIR="$(cd -P "$(dirname "${SOURCE_PATH}")" && pwd)"

CONFIG_DIR="${HOME}/.config/mayra"
APP_DIR="${HOME}/.local/share/mayra"
SERVER_LOG="${CONFIG_DIR}/server.log"
SERVER_PID_FILE="${CONFIG_DIR}/server.pid"
SERVER_PORT_FILE="${CONFIG_DIR}/server.port"
SERVER_URL_FILE="${CONFIG_DIR}/server.url"
HELPER_LOG="${CONFIG_DIR}/mayra.log"
HELPER_PID_FILE="${CONFIG_DIR}/helper.pid"
LOCK_FILE="${CONFIG_DIR}/launcher.lock"
BROWSER_PROFILE_DIR="${CONFIG_DIR}/chromium-app-profile"
AUTOSTART_FILE="${HOME}/.config/autostart/mayra-ai.desktop"
DEFAULT_PORT="${MAYRA_PORT:-3000}"

MODE="open"
FORCE_DEV="0"
WAKE_FLAG="0"
SKIP_AUTO_UPDATE="0"
for arg in "$@"; do
  case "$arg" in
    doctor|--doctor) MODE="doctor" ;;
    --daemon|--bg|--background) MODE="daemon" ;;
    --stop|stop) MODE="stop" ;;
    --status|status) MODE="status" ;;
    --dev) FORCE_DEV="1" ;;
    --no-update) SKIP_AUTO_UPDATE="1" ;;
    --wake|wake) MODE="open"; WAKE_FLAG="1" ;;
    --open|open) MODE="open" ;;
    --update|update|--reinstall) MODE="update" ;;
    --help|-h)
      cat <<'HELP'
MAYRA AI — Pure Localhost Web Launcher (Kali Linux)
  mayra             Server start karo + Chromium app window kholo (auto-update check ke saath)
  mayra doctor      Har part check karo (PASS/FAIL + fix, API keys kabhi print nahi hoti)
  mayra --status    Server / DB / Helper / GitHub update status dekho
  mayra --stop      Sirf MAYRA ke processes band karo (doosre apps safe rahenge)
  mayra --update    GitHub se pull (ya ZIP fallback) karke safe update karo
  mayra --no-update Startup GitHub auto-pull skip karke turant open karo
  mayra --wake      Voice mode activate karke open karo
HELP
      exit 0
      ;;
  esac
done

mkdir -p "${CONFIG_DIR}"
chmod 700 "${CONFIG_DIR}" 2>/dev/null || true

export DISPLAY="${DISPLAY:-:0}"
if [ -z "${XAUTHORITY:-}" ] && [ -f "${HOME}/.Xauthority" ]; then
  export XAUTHORITY="${HOME}/.Xauthority"
fi

# Read the actual active port written by server.ts (supports automatic free-port fallback)
read_active_port() {
  if [ -f "${SERVER_PORT_FILE}" ]; then
    local p
    p="$(tr -d '[:space:]' < "${SERVER_PORT_FILE}" 2>/dev/null || true)"
    if [[ "${p}" =~ ^[0-9]+$ ]] && [ "${p}" -ge 1 ] && [ "${p}" -le 65535 ]; then
      echo "${p}"
      return 0
    fi
  fi
  echo "${DEFAULT_PORT}"
}

# Detect best Chromium-based browser for clean frameless --app= window
find_app_browser() {
  for cand in chromium chromium-browser google-chrome google-chrome-stable brave-browser; do
    if command -v "${cand}" >/dev/null 2>&1; then
      command -v "${cand}"
      return 0
    fi
  done
  return 1
}

# Check server aliveness using JSON serverOk/ok (NOT curl -f, so DB-down never fools us)
check_server_health_json() {
  local port="$1"
  local body
  body="$(curl -sS --max-time 1 "http://127.0.0.1:${port}/api/health" 2>/dev/null || true)"
  if [ -z "${body}" ]; then
    return 1
  fi
  if printf '%s' "${body}" | grep -qE '"serverOk"[[:space:]]*:[[:space:]]*true|"ok"[[:space:]]*:[[:space:]]*true'; then
    printf '%s' "${body}"
    return 0
  fi
  return 1
}

is_helper_up() {
  curl -fsS --max-time 1 "http://127.0.0.1:8765/health" >/dev/null 2>&1
}

# Verify a PID belongs specifically to MAYRA AI before sending any signal (never kill unrelated apps)
pid_matches_mayra() {
  local pid="$1"
  local kind="$2" # server | helper | any
  [ -n "${pid}" ] && [[ "${pid}" =~ ^[0-9]+$ ]] || return 1
  [ "${pid}" -ne "$$" ] || return 1
  [ -r "/proc/${pid}/cmdline" ] || return 1
  local cmd
  cmd="$(tr '\0' ' ' < "/proc/${pid}/cmdline" 2>/dev/null || true)"
  [ -n "${cmd}" ] || return 1

  case "${kind}" in
    server)
      [[ "${cmd}" == *"${PROJECT_DIR}"*"server.ts"* ]] && return 0
      [[ "${cmd}" == *"${PROJECT_DIR}/node_modules/.bin/tsx"*"server.ts"* ]] && return 0
      ;;
    helper)
      [[ "${cmd}" == *"${APP_DIR}/mayra_desktop.py"* ]] && return 0
      ;;
    any)
      [[ "${cmd}" == *"${PROJECT_DIR}"*"server.ts"* ]] && return 0
      [[ "${cmd}" == *"${APP_DIR}/mayra_desktop.py"* ]] && return 0
      ;;
  esac
  return 1
}

list_mayra_pids() {
  local kind="$1"
  local pid_dir p
  for pid_dir in /proc/[0-9]*; do
    p="${pid_dir##*/}"
    if pid_matches_mayra "${p}" "${kind}"; then
      echo "${p}"
    fi
  done
}

# Filter out child processes whose parent is already in the matched set (e.g. tsx -> node server.ts)
list_mayra_root_pids() {
  local kind="$1"
  local all_pids=()
  local p ppid found parent
  while IFS= read -r p; do
    [ -n "${p}" ] && all_pids+=("${p}")
  done < <(list_mayra_pids "${kind}")
  [ "${#all_pids[@]}" -gt 0 ] || return 0
  for p in "${all_pids[@]}"; do
    ppid="$(awk '/^PPid:/ {print $2}' "/proc/${p}/status" 2>/dev/null || echo '0')"
    found=0
    for parent in "${all_pids[@]}"; do
      if [ "${parent}" = "${ppid}" ]; then
        found=1
        break
      fi
    done
    if [ "${found}" -eq 0 ]; then
      echo "${p}"
    fi
  done
}

stop_pid_list_gracefully() {
  local pids=("$@")
  [ "${#pids[@]}" -gt 0 ] || return 0
  local p
  for p in "${pids[@]}"; do
    kill -TERM "${p}" 2>/dev/null || true
  done
  for _ in 1 2 3 4; do
    local alive=0
    for p in "${pids[@]}"; do
      if kill -0 "${p}" 2>/dev/null; then
        alive=1
        break
      fi
    done
    [ "${alive}" -eq 0 ] && return 0
    sleep 0.4
  done
  for p in "${pids[@]}"; do
    if kill -0 "${p}" 2>/dev/null; then
      kill -KILL "${p}" 2>/dev/null || true
    fi
  done
}

stop_all() {
  echo "Sirf MAYRA AI ke running processes band kar rahe hain (doosre apps safe hain)..."
  local targets=()
  local pid_file saved p

  for pid_file in "${SERVER_PID_FILE}" "${HELPER_PID_FILE}"; do
    if [ -f "${pid_file}" ]; then
      saved="$(tr -d '[:space:]' < "${pid_file}" 2>/dev/null || true)"
      if pid_matches_mayra "${saved}" "any"; then
        targets+=("${saved}")
      fi
      rm -f "${pid_file}"
    fi
  done

  while IFS= read -r p; do
    [ -n "${p}" ] && targets+=("${p}")
  done < <(list_mayra_pids "any")

  if [ "${#targets[@]}" -gt 0 ]; then
    mapfile -t uniq_targets < <(printf '%s\n' "${targets[@]}" | sort -u)
    stop_pid_list_gracefully "${uniq_targets[@]}"
    echo "Band kiye gaye MAYRA PIDs: ${uniq_targets[*]}"
  else
    echo "Koi purana MAYRA process chal nahi raha tha."
  fi

  rm -f "${SERVER_PORT_FILE}" "${SERVER_URL_FILE}"
}

# Safe GitHub auto-pull on startup: never blocks offline, never overwrites .env or data/
auto_pull_github_if_available() {
  [ "${SKIP_AUTO_UPDATE}" = "0" ] || return 0
  [ -d "${PROJECT_DIR}/.git" ] || return 0
  command -v git >/dev/null 2>&1 || return 0
  git -C "${PROJECT_DIR}" remote get-url origin >/dev/null 2>&1 || return 0

  # Fast fetch with strict timeout so offline boot stays instant
  if command -v timeout >/dev/null 2>&1; then
    timeout 4 git -C "${PROJECT_DIR}" fetch --quiet origin >/dev/null 2>&1 || return 0
  else
    git -C "${PROJECT_DIR}" fetch --quiet origin >/dev/null 2>&1 || return 0
  fi

  local local_rev remote_rev branch
  branch="$(git -C "${PROJECT_DIR}" rev-parse --abbrev-ref HEAD 2>/dev/null || echo 'main')"
  local_rev="$(git -C "${PROJECT_DIR}" rev-parse HEAD 2>/dev/null || echo '')"
  remote_rev="$(git -C "${PROJECT_DIR}" rev-parse "origin/${branch}" 2>/dev/null || echo '')"
  if [ -z "${local_rev}" ] || [ -z "${remote_rev}" ] || [ "${local_rev}" = "${remote_rev}" ]; then
    return 0
  fi

  echo "[MAYRA] GitHub par naya update mila — safely pull kar rahe hain (.env aur data/ safe rahenge)..."
  if git -C "${PROJECT_DIR}" pull --ff-only --quiet origin "${branch}" >> "${SERVER_LOG}" 2>&1; then
    echo "[MAYRA] Update aa gaya — web bundle rebuild kar rahe hain..."
    if ! (cd "${PROJECT_DIR}" && npm run build >> "${SERVER_LOG}" 2>&1); then
      echo "[MAYRA] Warning: rebuild fail hua, purana build chalate rahenge (log: ${SERVER_LOG})"
      return 0
    fi
    # Restart server so new build version beacon triggers live browser auto-reload
    local srv_pids=()
    while IFS= read -r sp; do
      [ -n "${sp}" ] && srv_pids+=("${sp}")
    done < <(list_mayra_pids server)
    if [ "${#srv_pids[@]}" -gt 0 ]; then
      stop_pid_list_gracefully "${srv_pids[@]}"
      rm -f "${SERVER_PORT_FILE}" "${SERVER_URL_FILE}"
    fi
    echo "[MAYRA] Naya version ready — browser apne aap refresh ho jayega!"
  else
    echo "[MAYRA] Local changes detect hui, auto-pull skip kiya (.env/data safe hain)."
  fi
}

run_doctor() {
  echo "============================================================"
  echo "  MAYRA AI Doctor (Pure Localhost Web · Keys Hidden)"
  echo "============================================================"
  local fails=0
  local warns=0

  pass() { echo "[PASS] $1"; }
  warn() { echo "[WARN] $1"; echo "       Fix: $2"; warns=$((warns + 1)); }
  fail() { echo "[FAIL] $1"; echo "       Fix: $2"; fails=$((fails + 1)); }

  # 1. Install folder
  if [ -f "${PROJECT_DIR}/package.json" ] && [ -f "${PROJECT_DIR}/server.ts" ]; then
    pass "Project folder: ${PROJECT_DIR}"
  else
    fail "Project files missing in ${PROJECT_DIR}" "bash install.sh dobara chalao"
  fi

  # 2. Node.js 20+
  if command -v node >/dev/null 2>&1; then
    local nver nmajor
    nver="$(node -v 2>/dev/null || echo 'v0')"
    nmajor="$(echo "${nver}" | sed -E 's/^v([0-9]+).*/\1/')"
    if [ "${nmajor}" -ge 20 ] 2>/dev/null; then
      pass "Node.js: ${nver}"
    else
      fail "Node.js purana hai (${nver}, v20+ chahiye)" "bash ${PROJECT_DIR}/install.sh chalao (Node 20 khud install hoga)"
    fi
  else
    fail "Node.js install nahi hai" "bash ${PROJECT_DIR}/install.sh chalao"
  fi

  # 3. npm & node_modules
  if command -v npm >/dev/null 2>&1 && [ -d "${PROJECT_DIR}/node_modules" ]; then
    pass "npm & node_modules ready"
  else
    fail "node_modules missing hai" "cd '${PROJECT_DIR}' && bash install.sh"
  fi

  # 4. Production build
  if [ -f "${PROJECT_DIR}/dist/index.html" ]; then
    pass "Web build ready (dist/index.html)"
  else
    fail "Web build (dist/index.html) nahi mila" "cd '${PROJECT_DIR}' && npm run build"
  fi

  # 5. Chromium app-window browser
  local browser_bin=""
  if browser_bin="$(find_app_browser 2>/dev/null)"; then
    pass "App browser ready: ${browser_bin} (--app window mode)"
  else
    warn "Chromium/Chrome nahi mila — default browser tab khulega" "sudo apt install -y chromium"
  fi

  # 6. GitHub auto-pull readiness
  if [ -d "${PROJECT_DIR}/.git" ] && command -v git >/dev/null 2>&1 && git -C "${PROJECT_DIR}" remote get-url origin >/dev/null 2>&1; then
    pass "GitHub auto-pull remote connected"
  else
    warn "GitHub origin remote linked nahi hai (auto-pull skip hoga)" "git remote add origin <repo-url> ya 'mayra --update' ZIP se update karo"
  fi

  # 7. Boot autostart entry
  if [ -f "${AUTOSTART_FILE}" ]; then
    pass "PC boot autostart enabled (${AUTOSTART_FILE})"
  else
    warn "PC boot autostart off hai" "bash ${PROJECT_DIR}/install.sh chalao"
  fi

  # 8. .env presence & key status (NEVER print values, prefixes, or lengths!)
  if [ -f "${PROJECT_DIR}/.env" ]; then
    local perms
    perms="$(stat -c '%a' "${PROJECT_DIR}/.env" 2>/dev/null || echo '?')"
    pass ".env file maujood hai (permissions: ${perms})"
    if grep -qE '^[[:space:]]*GEMINI_API_KEY=.+' "${PROJECT_DIR}/.env" && ! grep -qE '^[[:space:]]*GEMINI_API_KEY="?MY_GEMINI_API_KEY"?[[:space:]]*$' "${PROJECT_DIR}/.env"; then
      pass "GEMINI_API_KEY: SET (value hidden)"
    else
      warn "GEMINI_API_KEY: MISSING ya placeholder hai" ".env mein set karo ya app Settings -> AI Providers mein daalo"
    fi
    if grep -qE '^[[:space:]]*GROQ_API_KEY=.+' "${PROJECT_DIR}/.env" && ! grep -qE '^[[:space:]]*GROQ_API_KEY="?MY_GROQ_API_KEY"?[[:space:]]*$' "${PROJECT_DIR}/.env"; then
      pass "GROQ_API_KEY: SET (value hidden)"
    else
      warn "GROQ_API_KEY: MISSING (optional fallback)" "Zaroorat ho to Settings -> AI Providers mein add karo"
    fi
  else
    fail ".env file nahi mili" "bash ${PROJECT_DIR}/install.sh chalao (.env safe tareeke se ban jayegi)"
  fi

  # 9. Running MAYRA processes & duplicate detection (root instances only)
  local srv_pids hlp_pids srv_cnt hlp_cnt
  srv_pids="$(list_mayra_root_pids server | tr '\n' ' ' | sed 's/ *$//')"
  hlp_pids="$(list_mayra_root_pids helper | tr '\n' ' ' | sed 's/ *$//')"
  srv_cnt="$(list_mayra_root_pids server | grep -c '[0-9]' || true)"
  hlp_cnt="$(list_mayra_root_pids helper | grep -c '[0-9]' || true)"

  if [ "${srv_cnt}" -eq 1 ]; then
    pass "MAYRA Server process: 1 running (PID ${srv_pids})"
  elif [ "${srv_cnt}" -gt 1 ]; then
    fail "MAYRA Server ki ${srv_cnt} copies chal rahi hain (PIDs: ${srv_pids})" "mayra --stop && mayra"
  else
    warn "MAYRA Server abhi band hai" "Terminal mein 'mayra' chalao"
  fi

  if [ "${hlp_cnt}" -le 1 ]; then
    pass "MAYRA Desktop Helper process: ${hlp_cnt} running${hlp_pids:+ (PID ${hlp_pids})}"
  else
    fail "Desktop Helper ki ${hlp_cnt} copies chal rahi hain" "mayra --stop && mayra"
  fi

  # 10. Active port & DB status
  local active_port health_json
  active_port="$(read_active_port)"
  if health_json="$(check_server_health_json "${active_port}")"; then
    pass "Server health OK on http://127.0.0.1:${active_port}"
    if [ "${active_port}" != "${DEFAULT_PORT}" ]; then
      warn "Port ${DEFAULT_PORT} busy tha, isliye MAYRA port ${active_port} par chal raha hai" "Automatic fallback active hai — koi dikkat nahi"
    fi
    if printf '%s' "${health_json}" | grep -qE '"dbOk"[[:space:]]*:[[:space:]]*true|"db"[[:space:]]*:[[:space:]]*"ok"'; then
      pass "PostgreSQL Database: CONNECTED"
    else
      warn "PostgreSQL Database: OFFLINE (app Local Mode mein chal raha hai)" "sudo systemctl start postgresql && mayra --stop && mayra"
    fi
  else
    warn "Server http://127.0.0.1:${active_port}/api/health se jawab nahi de raha" "mayra --stop && mayra (ya log dekho: tail -n 30 ${SERVER_LOG})"
  fi

  # 11. Desktop Helper (:8765) & token existence (NEVER print token)
  if [ -f "${APP_DIR}/mayra_desktop.py" ]; then
    if is_helper_up; then
      pass "Kali Desktop Helper (127.0.0.1:8765): RUNNING"
    else
      warn "Kali Desktop Helper installed hai par abhi band hai" "mayra --stop && mayra"
    fi
  else
    warn "Kali Desktop Helper install nahi hai (optional)" "bash ${PROJECT_DIR}/desktop-helper/install.sh"
  fi
  if [ -s "${CONFIG_DIR}/token" ]; then
    pass "Helper token file: PRESENT (value hidden)"
  else
    warn "Helper token file missing hai" "bash ${PROJECT_DIR}/install.sh chalao"
  fi

  # 12. Display / XFCE
  if [ -n "${DISPLAY:-}" ]; then
    pass "DISPLAY set hai (${DISPLAY})"
  else
    fail "DISPLAY set nahi hai (browser window nahi khulegi)" "XFCE desktop terminal ke andar se 'mayra' chalao"
  fi

  echo "============================================================"
  echo "  Summary: ${fails} FAIL · ${warns} WARN"
  echo "  Log    : ${SERVER_LOG}"
  echo "============================================================"
  if [ "${fails}" -gt 0 ]; then
    exit 1
  fi
}

if [ "${MODE}" = "doctor" ]; then
  run_doctor
  exit 0
fi

if [ "${MODE}" = "stop" ]; then
  stop_all
  exit 0
fi

if [ "${MODE}" = "status" ]; then
  ACTIVE_PORT="$(read_active_port)"
  if HEALTH_JSON="$(check_server_health_json "${ACTIVE_PORT}")"; then
    DB_STATE="$(printf '%s' "${HEALTH_JSON}" | grep -qE '"dbOk"[[:space:]]*:[[:space:]]*true|"db"[[:space:]]*:[[:space:]]*"ok"' && echo 'CONNECTED' || echo 'OFFLINE (Local Mode)')"
    echo "MAYRA Server (http://127.0.0.1:${ACTIVE_PORT}): RUNNING"
    echo "Database: ${DB_STATE}"
  else
    echo "MAYRA Server: STOPPED"
  fi
  echo "Desktop Helper (127.0.0.1:8765): $(is_helper_up && echo 'RUNNING' || echo 'STOPPED')"
  exit 0
fi

if [ "${MODE}" = "update" ]; then
  if [ -f "${PROJECT_DIR}/update-mayra.sh" ]; then
    exec bash "${PROJECT_DIR}/update-mayra.sh"
  fi
  exec bash "${PROJECT_DIR}/install.sh"
fi

# Prevent rapid double-click races from spawning duplicate server/browser launches
if command -v flock >/dev/null 2>&1; then
  exec 9>"${LOCK_FILE}"
  if ! flock -n 9; then
    echo "MAYRA AI pehle se start ho raha hai — existing window focus kar rahe hain..."
    command -v wmctrl >/dev/null 2>&1 && wmctrl -a "MAYRA AI" >/dev/null 2>&1 || true
    exit 0
  fi
fi

if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Node.js install nahi hai. Pehle yeh chalao: bash ${PROJECT_DIR}/install.sh"
  exit 1
fi

cd "${PROJECT_DIR}"

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp ".env.example" ".env"
  chmod 600 ".env" 2>/dev/null || true
fi

if [ ! -d "node_modules" ]; then
  echo "node_modules missing hai — install kar rahe hain..."
  npm install --legacy-peer-deps --no-audit --no-fund
fi

# Check GitHub for new updates cleanly before booting (skipped safely if offline or no remote)
auto_pull_github_if_available

# Start Kali Desktop Helper only if installed, unhealthy, and not already running
if ! is_helper_up && [ -z "$(list_mayra_pids helper)" ] && [ -f "${APP_DIR}/mayra_desktop.py" ]; then
  PY_BIN="${APP_DIR}/venv/bin/python"
  [ -x "${PY_BIN}" ] || PY_BIN="$(command -v python3 || true)"
  if [ -n "${PY_BIN}" ]; then
    nohup "${PY_BIN}" "${APP_DIR}/mayra_desktop.py" >> "${HELPER_LOG}" 2>&1 &
    echo "$!" > "${HELPER_PID_FILE}"
  fi
fi

# Start MAYRA Node Server if not already running (auto-picks free port if 3000 is busy)
ACTIVE_PORT="$(read_active_port)"
if ! check_server_health_json "${ACTIVE_PORT}" >/dev/null 2>&1; then
  STALE_SRV=()
  while IFS= read -r sp; do
    [ -n "${sp}" ] && STALE_SRV+=("${sp}")
  done < <(list_mayra_pids server)
  if [ "${#STALE_SRV[@]}" -gt 0 ]; then
    stop_pid_list_gracefully "${STALE_SRV[@]}"
  fi
  rm -f "${SERVER_PORT_FILE}" "${SERVER_URL_FILE}"

  if [ -x "${PROJECT_DIR}/node_modules/.bin/tsx" ]; then
    TSX_CMD=("${PROJECT_DIR}/node_modules/.bin/tsx")
  else
    TSX_CMD=(npx --yes tsx)
  fi

  if [ "${FORCE_DEV}" = "0" ] && [ -f "${PROJECT_DIR}/dist/index.html" ]; then
    nohup env NODE_ENV=production PORT="${DEFAULT_PORT}" "${TSX_CMD[@]}" server.ts >> "${SERVER_LOG}" 2>&1 &
  else
    nohup env PORT="${DEFAULT_PORT}" "${TSX_CMD[@]}" server.ts >> "${SERVER_LOG}" 2>&1 &
  fi
  SERVER_PID=$!
  echo "${SERVER_PID}" > "${SERVER_PID_FILE}"

  SERVER_READY="0"
  for _ in $(seq 1 40); do
    ACTIVE_PORT="$(read_active_port)"
    if check_server_health_json "${ACTIVE_PORT}" >/dev/null 2>&1; then
      SERVER_READY="1"
      break
    fi
    if ! kill -0 "${SERVER_PID}" 2>/dev/null; then
      break
    fi
    sleep 0.4
  done

  if [ "${SERVER_READY}" = "0" ]; then
    echo "ERROR: MAYRA AI server start nahi ho paya."
    echo "Fix: 'mayra doctor' chalao. Niche log ki aakhiri lines hain:"
    if [ -f "${SERVER_LOG}" ]; then
      tail -n 15 "${SERVER_LOG}" || true
    fi
    exit 1
  fi
fi

ACTIVE_PORT="$(read_active_port)"
APP_URL="http://127.0.0.1:${ACTIVE_PORT}"
if [ "${WAKE_FLAG}" = "1" ]; then
  APP_URL="${APP_URL}/?wake=1"
fi

if [ "${MODE}" = "daemon" ]; then
  echo "MAYRA AI server chal raha hai: ${APP_URL}"
  exit 0
fi

# Open or focus clean Chromium app window (autoplay enabled for boot greeting!)
open_app_window() {
  if command -v wmctrl >/dev/null 2>&1 && wmctrl -l 2>/dev/null | grep -qi "MAYRA AI"; then
    wmctrl -a "MAYRA AI" >/dev/null 2>&1 || true
    return 0
  fi

  local browser_bin=""
  if browser_bin="$(find_app_browser 2>/dev/null)"; then
    mkdir -p "${BROWSER_PROFILE_DIR}"
    nohup "${browser_bin}" \
      --app="${APP_URL}" \
      --user-data-dir="${BROWSER_PROFILE_DIR}" \
      --autoplay-policy=no-user-gesture-required \
      --no-first-run \
      --no-default-browser-check \
      --disable-features=Translate \
      --class="MAYRA-AI" \
      >> "${SERVER_LOG}" 2>&1 &
    return 0
  fi

  if command -v xdg-open >/dev/null 2>&1; then
    nohup xdg-open "${APP_URL}" >/dev/null 2>&1 &
    return 0
  fi

  echo "MAYRA AI ready hai — browser mein kholo: ${APP_URL}"
  return 0
}

open_app_window

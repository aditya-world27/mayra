// Generates safe, zero-dependency 1-click Desktop App launchers (Windows & Linux/Kali)
// that open MAYRA AI in a standalone native-like app window without needing npm/Node/Python.

function getSafeOrigin(): string {
  try {
    const raw = window.location.origin;
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "http://127.0.0.1:3000";
    }
    // Strip any unsafe shell/batch characters defensively
    return parsed.origin.replace(/["'`$&|;<>\r\n\\%]/g, "");
  } catch {
    return "http://127.0.0.1:3000";
  }
}

function triggerFileDownload(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadWindowsAppLauncher() {
  const appUrl = getSafeOrigin();
  const bat = [
    "@echo off",
    "setlocal",
    `set "APP_URL=${appUrl}"`,
    "",
    "REM Opens MAYRA AI in a clean standalone app window (Edge or Chrome)",
    `where msedge >nul 2>&1 && (start "" msedge --app="%APP_URL%" --new-window & exit /b 0)`,
    `if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%" --new-window & exit /b 0)`,
    `if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%" --new-window & exit /b 0)`,
    `where chrome >nul 2>&1 && (start "" chrome --app="%APP_URL%" --new-window & exit /b 0)`,
    `if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%" --new-window & exit /b 0)`,
    `start "" "%APP_URL%"`,
    "",
  ].join("\r\n");
  triggerFileDownload("MAYRA-AI.bat", bat, "application/octet-stream");
}

export function downloadWindowsAutoStartInstaller() {
  const appUrl = getSafeOrigin();
  const bat = [
    "@echo off",
    "setlocal",
    `set "APP_URL=${appUrl}"`,
    `set "APP_DIR=%LOCALAPPDATA%\\MAYRA-AI"`,
    `set "LAUNCHER=%APP_DIR%\\MAYRA-AI.bat"`,
    `set "STARTUP_DIR=%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Startup"`,
    "",
    `if not exist "%APP_DIR%" mkdir "%APP_DIR%"`,
    "(",
    "  echo @echo off",
    `  echo set "APP_URL=${appUrl}"`,
    `  echo if exist "%%ProgramFiles(x86)%%\\Microsoft\\Edge\\Application\\msedge.exe" (start "" "%%ProgramFiles(x86)%%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%%APP_URL%%" --new-window ^& exit /b 0)`,
    `  echo if exist "%%ProgramFiles%%\\Microsoft\\Edge\\Application\\msedge.exe" (start "" "%%ProgramFiles%%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%%APP_URL%%" --new-window ^& exit /b 0)`,
    `  echo if exist "%%ProgramFiles%%\\Google\\Chrome\\Application\\chrome.exe" (start "" "%%ProgramFiles%%\\Google\\Chrome\\Application\\chrome.exe" --app="%%APP_URL%%" --new-window ^& exit /b 0)`,
    `  echo start "" "%%APP_URL%%"`,
    `) > "%LAUNCHER%"`,
    "",
    `powershell -NoProfile -Command "$ws=New-Object -ComObject WScript.Shell; foreach($p in @('%USERPROFILE%\\Desktop\\MAYRA AI.lnk','%STARTUP_DIR%\\MAYRA AI.lnk')){$s=$ws.CreateShortcut($p); $s.TargetPath='%LAUNCHER%'; $s.WorkingDirectory='%APP_DIR%'; $s.WindowStyle=7; $s.Save()}" >nul 2>&1`,
    "",
    "echo MAYRA AI Desktop App installed!",
    "echo - Desktop shortcut created: MAYRA AI",
    "echo - Auto-open on PC login: ENABLED",
    `call "%LAUNCHER%"`,
    "timeout /t 2 >nul",
    "",
  ].join("\r\n");
  triggerFileDownload("MAYRA-AI-Setup-Windows.bat", bat, "application/octet-stream");
}

export function downloadLinuxDesktopShortcut() {
  const appUrl = getSafeOrigin();
  const desktop = [
    "[Desktop Entry]",
    "Type=Application",
    "Version=1.0",
    "Name=MAYRA AI",
    "GenericName=Personal AI Assistant",
    "Comment=Launch MAYRA AI as a standalone desktop app window",
    `Exec=sh -c 'if command -v wmctrl >/dev/null 2>&1 && wmctrl -a "MAYRA AI" >/dev/null 2>&1; then exit 0; fi; for b in chromium chromium-browser google-chrome brave-browser microsoft-edge; do command -v "$b" >/dev/null 2>&1 && exec "$b" --app="${appUrl}" --class=MAYRA-AI; done; echo "Open MAYRA AI at ${appUrl}"'`,
    "Icon=applications-science",
    "Terminal=false",
    "Categories=Utility;Development;",
    "StartupWMClass=MAYRA-AI",
    "StartupNotify=true",
    "",
  ].join("\n");
  triggerFileDownload("MAYRA-AI.desktop", desktop, "application/x-desktop;charset=utf-8");
}

export function downloadLinuxZeroDepInstaller() {
  const appUrl = getSafeOrigin();
  const script = [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    "",
    `APP_URL="${appUrl}"`,
    'APPS_DIR="${HOME}/.local/share/applications"',
    'AUTOSTART_DIR="${HOME}/.config/autostart"',
    'DESKTOP_DIR="${HOME}/Desktop"',
    'BIN_DIR="${HOME}/.local/bin"',
    'ICON_DIR="${HOME}/.local/share/icons/hicolor/512x512/apps"',
    'LAUNCHER="${BIN_DIR}/mayra-ai-app"',
    "",
    'mkdir -p "${APPS_DIR}" "${AUTOSTART_DIR}" "${BIN_DIR}" "${ICON_DIR}"',
    "",
    "# Try downloading the official MAYRA AI app icon",
    'if command -v curl >/dev/null 2>&1; then',
    '  curl -fsSL "${APP_URL}/pwa-512x512.png" -o "${ICON_DIR}/mayra-ai.png" 2>/dev/null || true',
    "fi",
    "",
    'cat > "${LAUNCHER}" <<\'LAUNCH\'',
    "#!/usr/bin/env bash",
    `APP_URL="${appUrl}"`,
    'if command -v wmctrl >/dev/null 2>&1 && wmctrl -a "MAYRA AI" >/dev/null 2>&1; then exit 0; fi',
    "for b in chromium chromium-browser google-chrome brave-browser microsoft-edge; do",
    '  if command -v "$b" >/dev/null 2>&1; then',
    '    exec "$b" --app="${APP_URL}" --class=MAYRA-AI "$@"',
    "  fi",
    "done",
    'echo "MAYRA AI is running at ${APP_URL}"',
    "LAUNCH",
    'chmod +x "${LAUNCHER}"',
    "",
    'ICON_VAL="applications-science"',
    '[ -f "${ICON_DIR}/mayra-ai.png" ] && ICON_VAL="${ICON_DIR}/mayra-ai.png"',
    "",
    'cat > "${APPS_DIR}/mayra-ai.desktop" <<ENTRY',
    "[Desktop Entry]",
    "Type=Application",
    "Version=1.0",
    "Name=MAYRA AI",
    "GenericName=Personal AI Assistant",
    "Comment=MAYRA AI Desktop App",
    'Exec=${LAUNCHER}',
    'Icon=${ICON_VAL}',
    "Terminal=false",
    "Categories=Utility;Development;",
    "StartupWMClass=MAYRA-AI",
    "StartupNotify=true",
    "ENTRY",
    'chmod +x "${APPS_DIR}/mayra-ai.desktop"',
    "",
    'if [ -d "${DESKTOP_DIR}" ]; then',
    '  cp "${APPS_DIR}/mayra-ai.desktop" "${DESKTOP_DIR}/MAYRA-AI.desktop"',
    '  chmod +x "${DESKTOP_DIR}/MAYRA-AI.desktop"',
    '  command -v gio >/dev/null 2>&1 && gio set "${DESKTOP_DIR}/MAYRA-AI.desktop" metadata::trusted true 2>/dev/null || true',
    "fi",
    "",
    'cat > "${AUTOSTART_DIR}/mayra-ai.desktop" <<AUTO',
    "[Desktop Entry]",
    "Type=Application",
    "Name=MAYRA AI",
    "Comment=Auto-open MAYRA AI Desktop App on PC boot/login",
    'Exec=sh -c "sleep 3 && \'${LAUNCHER}\' >/dev/null 2>&1"',
    'Icon=${ICON_VAL}',
    "Terminal=false",
    "Hidden=false",
    "X-GNOME-Autostart-enabled=true",
    "AUTO",
    "",
    'update-desktop-database "${APPS_DIR}" >/dev/null 2>&1 || true',
    'echo "MAYRA AI Desktop App installed! (Desktop icon + App Menu + Boot Autostart)"',
    'nohup "${LAUNCHER}" >/dev/null 2>&1 &',
    "",
  ].join("\n");
  triggerFileDownload("install-mayra-app.sh", script, "text/x-shellscript;charset=utf-8");
}

export function getOneLineKaliInstallCommand(): string {
  const origin = getSafeOrigin();
  return `curl -fsSL "${origin}/install-kali.sh" | bash`;
}

export function detectUserOs(): "windows" | "linux" | "mac" | "mobile" {
  const ua = (navigator.userAgent || "").toLowerCase();
  if (/android|iphone|ipad|ipod/.test(ua)) return "mobile";
  if (ua.includes("win")) return "windows";
  if (ua.includes("mac")) return "mac";
  return "linux";
}

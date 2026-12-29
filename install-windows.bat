@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo =====================================================
echo   MAYRA AI - Easy One-Click Windows Installer
echo =====================================================
echo.

where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js 20+ is not installed.
    echo Please download LTS from https://nodejs.org, install it, and double-click install-windows.bat again.
    start https://nodejs.org
    pause
    exit /b 1
)

for /f "delims=" %%v in ('node -v') do set "NODE_VER=%%v"
echo Using Node.js %NODE_VER%

if not exist ".env" (
    if exist ".env.example" (
        copy /Y ".env.example" ".env" >nul
        echo [1/4] Created .env from .env.example.
    ) else (
        echo [1/4] No .env.example found; continuing with local defaults.
    )
) else (
    echo [1/4] Keeping existing .env file.
)

echo [2/4] Installing packages (fast mode)...
set "ELECTRON_SKIP_BINARY_DOWNLOAD=1"
call npm install --legacy-peer-deps --no-audit --no-fund
if %errorlevel% neq 0 (
    echo Retrying npm install...
    call npm install --legacy-peer-deps --no-audit --no-fund
    if %errorlevel% neq 0 (
        echo [ERROR] Package install failed. Check internet connection and try again.
        pause
        exit /b 1
    )
)

echo [3/4] Building MAYRA AI...
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] Build failed. Make sure Node.js 20+ LTS is installed.
    pause
    exit /b 1
)

echo [4/4] Creating Desktop shortcut and Windows Startup autostart...
set "STARTUP_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "START_BAT=%~dp0start-mayra.bat"

powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('%USERPROFILE%\Desktop\MAYRA AI.lnk'); $s.TargetPath = '%START_BAT%'; $s.WorkingDirectory = '%~dp0'; $s.Save()" >nul 2>&1
powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('%STARTUP_DIR%\MAYRA AI.lnk'); $s.TargetPath = '%START_BAT%'; $s.WorkingDirectory = '%~dp0'; $s.Save()" >nul 2>&1

echo.
echo =====================================================
echo   MAYRA AI Installed Successfully!
echo   Opening http://127.0.0.1:3000 ...
echo   Tip: Click "Use Local" on Sign In if you have no DB.
echo =====================================================
echo.
call "%START_BAT%"

@echo off
setlocal enabledelayedexpansion

echo =====================================================
echo   MAYRA AI Desktop Helper - Windows 10/11 Installer
echo =====================================================
echo.

where python >nul 2>&1
if %errorlevel% equ 0 (
    set "PY_CMD=python"
) else (
    where py >nul 2>&1
    if %errorlevel% equ 0 (
        set "PY_CMD=py -3"
    ) else (
        echo [ERROR] Python 3 is required. Install Python 3.10+ from https://www.python.org/downloads/
        echo         Check "Add python.exe to PATH" during setup, then re-run install.bat.
        pause
        exit /b 1
    )
)

set "SCRIPT_DIR=%~dp0"
set "DATA_DIR=%USERPROFILE%\.local\share\mayra"
set "CFG_DIR=%USERPROFILE%\.config\mayra"
set "VENV_DIR=%DATA_DIR%\venv"
set "STARTUP_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "STARTUP_VBS=%STARTUP_DIR%\MAYRA-Desktop-Helper.vbs"

if not exist "%DATA_DIR%" mkdir "%DATA_DIR%"
if not exist "%CFG_DIR%" mkdir "%CFG_DIR%"

echo [1/5] Creating Python virtual environment in "%VENV_DIR%"...
if not exist "%VENV_DIR%\Scripts\python.exe" (
    %PY_CMD% -m venv "%VENV_DIR%"
    if %errorlevel% neq 0 (
        echo [ERROR] Failed to create venv.
        pause
        exit /b 1
    )
)

echo [2/5] Installing Python dependencies (mic, numpy, vosk, pynput)...
"%VENV_DIR%\Scripts\python.exe" -m pip install --upgrade pip >nul 2>&1
for %%P in (sounddevice numpy pynput vosk) do (
    "%VENV_DIR%\Scripts\pip.exe" install -q %%P || echo   - Skipped optional package: %%P
)

echo [3/5] Installing mayra_desktop.py helper...
copy /Y "%SCRIPT_DIR%mayra_desktop.py" "%DATA_DIR%\mayra_desktop.py" >nul

if not exist "%CFG_DIR%\config.json" (
    echo [4/5] Writing default config.json...
    (
        echo {
        echo   "port": 8765,
        echo   "allow_shell": false,
        echo   "allow_outside_home": false,
        echo   "clap_enabled": true,
        echo   "wake_word_enabled": false,
        echo   "hotkey_enabled": true,
        echo   "hotkey_combo": "^<super^>+m",
        echo   "mini_orb_enabled": false,
        echo   "auto_sleep_sec": 0,
        echo   "screen_context_enabled": false,
        echo   "clipboard_enabled": false,
        echo   "agent_mode_enabled": false,
        echo   "autostart_enabled": true
        echo }
    ) > "%CFG_DIR%\config.json"
) else (
    echo [4/5] Existing config.json preserved.
)

echo [5/5] Registering Windows Startup launcher & starting helper...
(
    echo Set WshShell = CreateObject("WScript.Shell"^)
    echo WshShell.Run """%VENV_DIR%\Scripts\pythonw.exe"" ""%DATA_DIR%\mayra_desktop.py""", 0, False
) > "%STARTUP_VBS%"

if exist "%VENV_DIR%\Scripts\pythonw.exe" (
    start "" "%VENV_DIR%\Scripts\pythonw.exe" "%DATA_DIR%\mayra_desktop.py"
) else (
    start /B "" "%VENV_DIR%\Scripts\python.exe" "%DATA_DIR%\mayra_desktop.py"
)

timeout /t 2 /nobreak >nul
echo.
echo =====================================================
echo   MAYRA Desktop Helper is now running on 127.0.0.1:8765
echo   Startup autostart: %STARTUP_VBS%
if exist "%CFG_DIR%\token" (
    set /p MAYRA_TOKEN=<"%CFG_DIR%\token"
    echo   Desktop Helper Token: !MAYRA_TOKEN!
) else (
    echo   Token file: %CFG_DIR%\token
)
echo =====================================================
echo Paste the token above into MAYRA Settings ^> Desktop Automation.
echo.
pause

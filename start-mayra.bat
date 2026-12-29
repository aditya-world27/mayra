@echo off
setlocal
cd /d "%~dp0"

set "PORT=3000"
set "APP_URL=http://127.0.0.1:%PORT%"

if not exist "node_modules" (
    call "%~dp0install-windows.bat"
    exit /b %errorlevel%
)

curl -fsS --max-time 1 "%APP_URL%/api/health" >nul 2>&1
if %errorlevel% neq 0 (
    echo Starting MAYRA AI server...
    if exist "dist\index.html" (
        start /B "" cmd /c "set NODE_ENV=production && set PORT=%PORT% && npx tsx server.ts > mayra-server.log 2>&1"
    ) else (
        start /B "" cmd /c "set PORT=%PORT% && npx tsx server.ts > mayra-server.log 2>&1"
    )
    timeout /t 4 /nobreak >nul
)

if exist "node_modules\.bin\electron.cmd" (
    set "MAYRA_URL=%APP_URL%"
    start "" "node_modules\.bin\electron.cmd" "electron\main.cjs"
) else (
    echo Electron is not installed. Server running at %APP_URL%
)

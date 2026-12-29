# MAYRA AI — Windows 10 / 11 Setup & Installation Guide

This guide explains how to install and run **MAYRA AI** natively on Windows 10 or Windows 11, configure optional AI providers, and enable automatic startup.

---

## 0. Quick 1-Click Install (Recommended)

1. Install **Node.js 20+ (LTS)** from [https://nodejs.org](https://nodejs.org).
2. Double-click **`install-windows.bat`** inside the MAYRA AI folder.
3. It automatically installs packages (fast mode, skipping heavy Electron download), builds the app, creates a Desktop shortcut + PC Startup autostart, and opens `http://127.0.0.1:3000`.
4. On the Sign In screen, click **Use Local** if you don't want to set up PostgreSQL yet.

Use the manual steps below only if you prefer PowerShell or PostgreSQL setup.

---

## 1. Prerequisites

1. **Node.js 20+ (LTS)**  
   Download and install from [https://nodejs.org](https://nodejs.org) (select **LTS**). Verify in PowerShell:
   ```powershell
   node -v
   npm -v
   ```
2. **Git for Windows** (optional if downloading ZIP)  
   Download from [https://git-scm.com/download/win](https://git-scm.com/download/win).
3. **PostgreSQL** (or hosted PostgreSQL / Cloud SQL `DATABASE_URL`)  
   MAYRA AI stores user accounts, encrypted API keys, conversations, knowledge documents, and background jobs in PostgreSQL.
4. **Optional Free Local AI (Ollama for Windows)**  
   Download from [https://ollama.com/download/windows](https://ollama.com/download/windows) and pull a model:
   ```powershell
   ollama pull llama3.2
   ```

---

## 2. Install & Build MAYRA AI

Open **PowerShell** inside the `mayra-ai` folder:

```powershell
# 1. Copy environment template if .env does not exist yet
if (!(Test-Path .env)) { Copy-Item .env.example .env }

# 2. Install dependencies
npm install --legacy-peer-deps

# 3. Push Drizzle database schema (after setting DATABASE_URL in .env)
npm run db:push

# 4. Build the production frontend
npm run build
```

Edit `.env` in Notepad or VS Code and configure at minimum:
- `DATABASE_URL=postgresql://...`
- `SESSION_SECRET=<random-long-string>`
- `KEY_ENCRYPTION_SECRET=<random-32-byte-secret>`
- Optional cloud keys: `GEMINI_API_KEY`, `GROQ_API_KEY`, or use **Settings -> AI Providers** in the UI to configure BYOK keys or Ollama (`http://127.0.0.1:11434`).

---

## 3. Start MAYRA AI

Run the server:

```powershell
npm start
```

Open **[http://127.0.0.1:3000](http://127.0.0.1:3000)** in Edge or Chrome.  
Tip: In Chrome or Edge, click the **Install MAYRA AI** icon in the address bar (or Settings -> Install PWA) to install it as a standalone Windows desktop app window.

---

## 4. Windows Firewall Note

- By default, MAYRA AI runs on `127.0.0.1:3000` (localhost only).
- If Windows Defender Firewall prompts on first launch, allow access only on **Private networks** unless you intentionally expose the server to your LAN.

---

## 5. Auto-Start MAYRA AI on Windows Login

### Option A: Windows Startup Folder (`shell:startup`)
1. Create a file named `start-mayra.bat` inside the MAYRA project folder:
   ```bat
   @echo off
   cd /d "%~dp0"
   start /B "" cmd /c "npm start > mayra-server.log 2>&1"
   timeout /t 4 /nobreak >nul
   start http://127.0.0.1:3000
   ```
2. Press `Win + R`, type `shell:startup`, and press Enter.
3. Right-click `start-mayra.bat` -> **Create shortcut**, and move the shortcut into the Startup folder.

### Option B: Windows Task Scheduler (Background Service Without Console Window)
1. Open **Task Scheduler** -> **Create Basic Task...** -> Name it `MAYRA AI Server`.
2. Trigger: **When I log on**.
3. Action: **Start a program**
   - Program/script: `cmd.exe`
   - Add arguments: `/c "cd /d C:\path\to\mayra-ai && npm start > mayra-server.log 2>&1"`
4. Check **Open the Properties dialog** -> enable **Run whether user is logged on or not** (optional) and uncheck **Stop the task if it runs longer than 3 days**.

---

## 6. Optional Desktop Companion / Electron Shell

If you use the Electron floating companion (`electron/`), install and start it after the server is running:

```powershell
cd electron
npm install
npm start
```

> Note: The Linux-specific `desktop-helper/mayra_desktop.py` (which relies on `xdotool`, `wmctrl`, `scrot`, and `slop`) targets Kali Linux / X11 desktops. On Windows, web chat, voice mode, knowledge Q&A, plugins, Google Workspace integrations, and Ollama work directly in the browser or Edge/Chrome PWA.

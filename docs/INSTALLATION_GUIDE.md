# MAYRA AI — Beginner-Friendly Installation Guide

Choose whichever option is easiest for you!

## Option 1: Instant Desktop App (Easiest — 2 Seconds, No Coding!)

1. Open MAYRA AI in Chrome, Edge, Brave, or Chromium.
2. Click the **`Install`** button in the top bar.
3. Either click the browser's **Install** prompt directly, **OR** inside the popup download:
   - **Kali Linux / Ubuntu**: Click **Kali / Linux App Setup** (`install-mayra-app.sh`), then run:
     ```bash
     bash ~/Downloads/install-mayra-app.sh
     ```
     This adds a Desktop icon, Applications Menu entry, and PC boot auto-open in 2 seconds with zero `npm install`.
   - **Windows 10 / 11**: Click **Windows App Setup** (`MAYRA-AI-Setup-Windows.bat`) and double-click it. It creates a Desktop shortcut and auto-opens on PC login.

## Option 2: Full Local Server on Kali Linux XFCE

```bash
bash install.sh
```
- Checks/upgrades Node.js 20+ automatically.
- Skips the heavy optional Electron download for fast setup.
- Installs missing desktop helper packages one-by-one so a single missing package never breaks installation.
- Creates a Desktop icon (`~/Desktop/MAYRA-AI.desktop`), CLI command (`mayra-ai`), and single boot autostart entry.
- Preserves your existing `.env` and `data/` on updates.

**Fast/Safe Mode** (if you don't need PostgreSQL or the Python helper yet):
```bash
bash install.sh --skip-helper --skip-db
```

**Start / Status / Stop:**
```bash
mayra-ai
mayra-ai --status
mayra-ai --stop
```

**Safe Uninstall (keeps your data by default):**
```bash
bash uninstall-desktop.sh
```

## Option 3: Full Local Server on Windows 10 / 11

1. Install **Node.js 20+ LTS** from https://nodejs.org.
2. Double-click **`install-windows.bat`** inside the MAYRA AI folder.
3. If you don't have PostgreSQL set up, simply click **Use Local** on the Sign In screen.

## First-Time Checklist

1. Sign in (or click **Use Local** and optionally set a 4–6 digit **Quick PIN**).
2. Open **Settings → AI Providers** and configure a free key (e.g. Gemini, Groq, OpenRouter `:free`) or local **Ollama**.
3. On the **Dashboard → Command Core**, click **`Clap Mode OFF`** to turn it ON and allow Microphone permission.
4. Open **Settings → Voice Personality** to customize your startup greetings, humor frequency, and emotion mode.

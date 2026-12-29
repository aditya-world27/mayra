# MAYRA AI — GitHub & Linux Background Automation Guide

This repository is structured to run smoothly **locally on Linux/Windows** with **zero cloud publish-size limits** and full **background hands-free voice automation**.

## 1. Push to GitHub
```bash
git init
git add .
git commit -m "MAYRA AI: 520+ voice commands, realistic monsoon, terrifying Hunter Mode & Linux daemon"
git branch -M main
git remote add origin https://github.com/<your-username>/mayra-ai.git
git push -u origin main
```
> Keep `.env` out of Git (only `.env.example` should be committed).

## 2. Run Locally (Full Features, Zero Size Limits)
```bash
npm install
cp .env.example .env
# Add your GEMINI_API_KEY and/or GROQ_API_KEY inside .env
npm run dev
```
Open `http://localhost:3000`.

## 3. Best Linux Automation Setup (Background Voice + Terminal + YouTube Skip)
Even when you are on another window (YouTube in Chrome/Firefox, VS Code, Terminal), you can say:
- `"Mayra next song"` / `"agla gaana"` — skips YouTube/Spotify/VLC track directly in background via **`playerctl` (MPRIS)**!
- `"Mayra pause"` / `"volume up"` / `"volume down"` / `"mute"`
- `"Mayra open terminal"` / `"terminal mein git status"`
- `"Mayra open firefox"` / `"open vscode"` / `"organize downloads"`

Run once:
```bash
bash setup-linux-voice.sh
bash desktop-helper/install.sh
```
Enable background daemon on PC startup:
```bash
systemctl --user enable --now mayra-voice-daemon
```

## 4. What Was Upgraded
- **520+ Executable Voice Commands** (`src/lib/powerFeatures500.ts`) wired directly into voice & chat instant router (<1ms zero-LLM matching).
- **Fixed Clap Detection** (`src/lib/clapDetector.ts`) — ~80Hz fast peak polling (12ms) + wider 450–6500Hz palm-slap band calibrated for real laptop mics.
- **Realistic Monsoon Engine** (`src/components/WeatherAtmosphere.tsx`) — canvas-rendered 3-depth wind-driven rain, puddle ripples, window condensation trails, volumetric storm clouds, forked lightning bolts, and Web Audio stereo rain + thunder toggle.
- **Terrifying Hunter Mode** (`src/components/HauntedAtmosphere.tsx`, `public/images/hunter_nightmare_abyss.jpg`) — GPU-composited horror backdrop, hallway light flicker, smooth deep analog voice DSP (zero robotic 34Hz ring-mod buzz).
- **Flagship Hero Banner** (`public/images/hero_sanctuary_banner.jpg`) — midnight rain Tokyo command sanctuary with Speak Greeting & 520+ Voice Features launchers.
- **MediaSession API** — hardware/OS media keys work directly with MAYRA & YouTube playback.

# MAYRA AI — Personal AI Assistant & Kali Linux Desktop Companion

MAYRA AI is a full-stack, multilingual (English, Hindi, Hinglish, Japanese) personal AI workspace combining web chat, continuous live voice conversation, clap-based hands-free activation, customizable startup greetings & personality, Kali Linux XFCE desktop automation, browser automation, plugin tools, and ChatGPT-style conversation management.

## Main Features

- **Hands-Free Clap & Voice Activation** (`src/lib/clapDetector.ts`, `src/components/FridayCommandDeck.tsx`): Real Web Audio API clap detector using RMS, adaptive noise floor, crest factor, high-band spectral ratio, echo suppression, and device-disconnect handling. Supports **Clap Mode**, **Wake Word**, **Manual**, **Push-to-Talk**, and **Hybrid Mode**.
- **Continuous Live Voice Mode** (`src/components/VoiceModeView.tsx`, `src/lib/liveVoiceClient.ts`): Real-time Gemini Live/WebSocket voice orb with interrupt handling, mute/speaker mute, text cues, replay, and chat history sync.
- **Greeting & Personality Studio** (`src/components/VoicePersonalityPanel.tsx`, `src/data/welcomeSentences.ts`): 55 default greetings (Hinglish, English, Hindi, Japanese), time-of-day categories, personalities, quiet mode, humor frequency, emotion mode, JSON import/export, and repeat prevention.
- **Multi-Provider AI Routing** (`server/providerManager.ts`): Gemini, Groq, OpenRouter, xAI Grok (paid opt-in), local Ollama, and custom OpenAI-compatible endpoints with encrypted BYOK key storage.
- **Kali Linux Desktop Control & Tool Registry** (`server/desktopControl.ts`, `desktop-helper/mayra_desktop.py`, `src/components/sections/LinuxAndLearningViews.tsx`): Live tool availability detection (`GET /api/desktop/tools/registry`), app launching, window management, OCR/screen vision, clipboard, volume, and media control.
- **Browser Automation** (`server/browserAgent.ts`): Safe SSRF-validated web fetching, HTML-to-text summarization, Playwright action runner, and instant Flipkart/Amazon search intent handling.
- **ChatGPT-Style Chat Management** (`src/components/ChatView.tsx`, `src/components/Sidebar.tsx`, `src/db/schema.ts`): Persistent conversations, search, folders, projects, pin/archive/trash/restore, regenerate, edit, and JSON/Markdown/HTML export.
- **Easy Desktop App Installation** (`src/components/PWAInstallButton.tsx`, `src/lib/desktopLauncherDownload.ts`, `install.sh`, `install-windows.bat`): 1-click PWA install, zero-dependency Windows `.bat` & Linux `.desktop`/`.sh` launchers, plus optional full local Kali installer.

## System Requirements

- **OS**: Kali Linux XFCE / Debian / Ubuntu / Windows 10–11 (browser PWA works everywhere).
- **Runtime (local server)**: Node.js 20+ LTS, npm.
- **Optional**: PostgreSQL (falls back cleanly to browser Local Login Mode if unavailable), Python 3.10+ (for `desktop-helper/mayra_desktop.py`), Ollama (for offline local models).
- **Hardware**: No dedicated GPU required.

## Quick Start

- **As a Desktop App (no coding)**: Click **`Install`** in the top bar → use the browser install icon or download **Kali/Linux App Setup** (`install-mayra-app.sh`) / **Windows App Setup** (`MAYRA-AI-Setup-Windows.bat`).
- **Local Server on Kali Linux**:
  ```bash
  bash install.sh
  ```
  Fast/safe mode (skips Python helper and local PostgreSQL):
  ```bash
  bash install.sh --skip-helper --skip-db
  ```
- **Local Server on Windows**: Double-click `install-windows.bat`.

## Documentation Index

- [Project Architecture](./PROJECT_ARCHITECTURE.md)
- [Feature Directory](./FEATURE_DIRECTORY.md)
- [API Keys & Tokens](./API_KEYS_AND_TOKENS.md)
- [Database Documentation](./DATABASE_DOCUMENTATION.md)
- [Voice System Documentation](./VOICE_SYSTEM_DOCUMENTATION.md)
- [Linux Integration Documentation](./LINUX_INTEGRATION_DOCUMENTATION.md)
- [Installation Guide](./INSTALLATION_GUIDE.md)

## Troubleshooting

- **Clap Mode won't activate**: Confirm microphone permission is set to **Allow** in your browser address bar, ensure another app isn't locking the mic, and click **Retry Mic** in the Command Core card.
- **No audio on startup greeting**: Some browsers block autoplay audio before the first click; install MAYRA as a standalone Desktop App or click **Test Voice** in **Settings → Voice Personality**.
- **PostgreSQL unavailable locally**: Click **Use Local** on the Sign In screen to use salted SHA-256 browser-local accounts (password + optional Quick PIN).

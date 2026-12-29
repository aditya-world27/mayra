# MAYRA AI — Personal Dual-API Assistant (Python + Desktop Agent)

## Structure
- `run.py` — Application entry point (`http://127.0.0.1:5000`, usable standalone or as `DESKTOP_AGENT_URL` bridge for the Node.js dashboard on Kali Linux)
- `backend/app.py` — Flask server with Dual API (Gemini + Groq), Voice TTS, Memory & Profile, My Life, Media/PipeWire, File Ops & Desktop routes
- `backend/ai_engine.py` — Gemini & Groq model catalog with automatic failover
- `backend/desktop_agent.py` — Kali Linux controller (`xdotool`, `wmctrl`, `wpctl`, `pactl`, `playerctl`, `scrot`, `mss`, `tesseract`, `playwright`, `pypdf`, scoped file ops, allowlisted terminal commands)
- `backend/gf_personality.py` — Optional GF Mode AI companion prompt builder
- `backend/voice.py` — 3 Natural Female Voice Models (Hindi Girl `SwaraNeural`, English Girl `AriaNeural`, Japanese Girl `NanamiNeural`)
- `backend/memory.py` — Persistent JSON profile, memories, and conversation history
- `frontend/` — Standalone futuristic dark-purple UI

## Setup & Run (Kali Linux)
```bash
sudo apt install -y xdotool wmctrl pipewire wireplumber pulseaudio-utils playerctl scrot tesseract-ocr
pip install -r requirements.txt
playwright install chromium
cp .env.example .env
# Add your GEMINI_API_KEY and GROQ_API_KEY to .env
python run.py
```


# MAYRA AI — Voice System Documentation

## Architecture

MAYRA AI's voice system combines browser-native audio capture/detection with the existing continuous Gemini Live WebSocket engine (`src/lib/liveVoiceClient.ts`), avoiding duplicate voice engines.

## 1. Five Activation Modes (`src/lib/clapDetector.ts`, `src/components/FridayCommandDeck.tsx`)

1. **Clap Mode**: Clap once (`mode: "single"`, default) or twice (`mode: "double"`) to activate/deactivate Voice Mode.
2. **Wake Word Mode**: Continuous speech recognition listening for **"Hey Mayra"** / **"Hey Friday"** and spoken commands like `"voice mode on"`, `"awaz mode chalu"`, `"voice mode off"`, `"band ho jao"`, `"standby"`, and `"so jao"`.
3. **Manual Mode**: Click **Start Voice Mode** / **End Voice Mode**.
4. **Push-to-Talk Mode**: Hold **Hold to Talk** while speaking; release to stop.
5. **Hybrid Mode**: Combines Clap, Wake Word, Manual, and Push-to-Talk simultaneously.

## 2. Real Clap Detection Pipeline (`src/lib/clapDetector.ts`)

`evaluateClapFrame()` filters false positives using four simultaneous checks:
- **RMS Energy vs Adaptive Noise Floor**: Adapts slowly to ambient room noise when silent.
- **Peak Threshold**: Configurable via the **Sensitivity** slider (`15%–95%`).
- **Crest Factor (`peak / rms`)**: Ensures the sound is a sharp percussive transient rather than sustained speech or music.
- **High-Band Spectral Ratio (`1.2 kHz – 6.5 kHz`)**: Uses `AnalyserNode.getByteFrequencyData()` to distinguish crisp hand claps from low-frequency thumps and bass.
- **Echo Guard**: Suppresses detection while `isSpeakingRef.current === true` plus a 450 ms tail cooldown so MAYRA's own voice never re-triggers activation.
- **Hardware Lifecycle Safety**: Tracks a singleton hardware `MediaStream` and generation ID so rapid toggles never leak duplicate mic streams; listens for track `ended` events to report **Mic Disconnected** accurately.

## 3. Continuous Voice Conversation (`src/components/VoiceModeView.tsx`)

- Languages: **English**, **Hindi**, **Hinglish**, and **Japanese**.
- Controls: Mic mute, speaker mute, interrupt, replay last reply, inline text cue, quick speed/pitch/volume sliders, and End Conversation.
- Spoken stop commands: `"stop speaking"`, `"stop talking"`, `"chup"`, `"ruko"`, `"silence"`, `"band ho jao"`, `"standby"`.

## 4. Customizable Greeting, Humor & Emotion Studio (`src/components/VoicePersonalityPanel.tsx`)

- **55 built-in greetings** in `src/data/welcomeSentences.ts` (Hinglish, English, Hindi, Japanese).
- **Time-of-day categories**: `morning`, `afternoon`, `evening`, `night`, `first_activation`, `returning`, `general`.
- **Personalities**: `warm`, `energetic`, `playful`, `calm`, `professional`.
- **Quiet Mode**, **Greeting Frequency** (`once_per_session` vs `every_activation`), **Humor Frequency** (`off`, `low`, `medium`, `high`), and **Emotion Expression** (`auto` + 10 emotions).
- **Repeat avoidance**: Tracks the last 5 spoken IDs so consecutive launches never repeat the same greeting.
- **JSON Import/Export** and `{name}` placeholder substitution.

## 5. Microphone Permissions & Troubleshooting

- **Permission Denied**: Click the lock/mic icon in the browser address bar → set **Microphone** to **Allow** → click **Retry Mic** in Command Core.
- **No Mic Found / Disconnected**: Check OS PulseAudio/PipeWire input device (`pactl list short sources`), reconnect headset, and re-enable **Clap Mode ON**.
- **Startup Greeting Blocked**: Some browsers block autoplay speech before the first user click; install MAYRA as a standalone Desktop App or press **Test Voice** inside **Settings → Voice Personality**.

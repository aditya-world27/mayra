# MAYRA AI — Voice Engine

Source of truth:
- Microphone lease manager: `src/lib/micLifecycleManager.ts`
- Gemini Live client: `src/lib/liveVoiceClient.ts`
- App-level voice/wake/clap coordination: `src/App.tsx`
- Python offline wake word & double-clap hub: `desktop-helper/mayra_desktop.py` (`AudioCaptureHub`, `DoubleClapDetector`, `WakeWordDetector`)

## Single-Owner Microphone Lifecycle

`src/lib/micLifecycleManager.ts` enforces one active microphone owner at a time using priority preemption:

| Owner | Priority | Purpose |
|---|---|---|
| `live_voice` | 3 | Active Gemini Live two-way voice session |
| `dictation` | 2 | One-shot speech-to-text input |
| `clap_detector` | 1 | Browser double-clap listener |
| `wake_word` | 1 | Browser `SpeechRecognition` wake listener |
| `idle` | 0 | Microphone released |

## Feedback-Loop & Duplicate-Greeting Prevention

- In `src/App.tsx`, `wakeRecognition` immediately stops when `inVoiceCall || isListening` is true.
- In `src/App.tsx`, `clapShouldRun` is disabled whenever `inVoiceCall || isListening` is true, releasing the browser `getUserMedia` stream immediately.
- `bargeRec` yields whenever `liveClientRef.current?.isConnected()` or `ignoreEchoWhileSpeaking` is true.
- `LiveVoiceClient` calls `acquireMic("live_voice", ...)` on `connect()` and `releaseMic("live_voice")` on `disconnect()` and final `onclose`.
- `AudioCaptureHub` in Python suppresses clap/wake self-triggers while `presence.phase` is `speaking` or `thinking` or within 4.5s of activation.
- Duplicate consecutive transcripts are suppressed in both `server.ts` and `src/lib/liveVoiceClient.ts`.

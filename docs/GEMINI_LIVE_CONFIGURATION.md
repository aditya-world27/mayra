# MAYRA AI — Gemini Live Configuration

Source of truth:
- Server WebSocket proxy & SDK setup: `server.ts` (`getGeminiClient`, Live relay handler)
- Browser client: `src/lib/liveVoiceClient.ts` (`LiveVoiceClient`)

## API Version & Client Configuration

- SDK: `@google/genai` (defaults to `v1`; Live API requires `v1beta`).
- `getGeminiClient()` caches a module-level `GoogleGenAI` client configured with `apiVersion: "v1beta"` and `User-Agent: aistudio-build` for the default environment key, creating a separate instance only when a user provides a BYOK override.
- Model: `gemini-4-live` (bidirectional audio WebSocket).

## Session Continuity & Reconnection

- **Context Window Compression**: `contextWindowCompression: { slidingWindow: {} }` is enabled in `ai.live.connect` config so long voice sessions do not hit hard context limits.
- **Session Resumption**: `sessionResumption` accepts `handle` from prior `sessionResumptionUpdate` events. `server.ts` forwards `{ type: "session_resumption", handle, resumable }` to `LiveVoiceClient`, which persists `resumptionHandle` and sends `sessionResumptionHandle` in the `configure` message on reconnect.
- **GoAway Rotation**: On `message.goAway`, the server sends `{ type: "go_away", timeLeft, handle }` and `LiveVoiceClient` proactively rotates the WebSocket after 250ms before upstream forcibly closes.
- **Fatal vs. Recoverable Errors**: Errors matching `/API_KEY|INVALID_ARGUMENT|PERMISSION_DENIED|NOT_FOUND/i` and close codes `1007`/`1008` are treated as fatal (`recoverable: false`) and skip retry loops. Recoverable disconnects retry with faster delay (`500 * attempt`, capped at 4s) when holding a `resumptionHandle`, or exponential backoff otherwise.
- **Verification Rule**: The Live system instruction forbids claiming a desktop, browser, or file action completed unless a tool returned verified `ok: true`.

## Audio Format

- Upstream microphone audio: 16 kHz mono PCM16, base64-encoded chunks sent from `LiveVoiceClient`.
- Downstream playback audio: 24 kHz mono PCM16 decoded via Web Audio `AudioContext` in `LiveVoiceClient`.

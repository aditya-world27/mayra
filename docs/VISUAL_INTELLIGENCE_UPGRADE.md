# MAYRA AI — Visual Desktop Intelligence & Autonomous PC Control Upgrade

This upgrade adds **isolated, optional, non-destructive modules** inspired by OpenSkydive / Romies-style animated AI cursor interaction, click-through screen overlays, visual explanation cards, and safe Hindi/English/Hinglish PC automation.

> **Non-Destructive Guarantee:** All existing MAYRA AI files, Edge TTS, voice profiles, Hunter Mode, Floating Voice Orb, Gemini/Groq/OpenRouter/Ollama providers, Cloud SQL database, and UI remain completely untouched.

---

## 1. Rollback Point (Verified Backup)

- **Archive path:** `/tmp/mayra_backup_20261228_180221.tar.gz`
- **Size / Contents:** `17 MB` (`312` files, passed `tar -tzf` integrity check).
- **Restore command (if ever needed):**
  ```bash
  tar -xzf /tmp/mayra_backup_20261228_180221.tar.gz -C /app/applet
  ```

---

## 2. Architecture & New Files

### Python Modular Visual Engine (`desktop-helper/modules/`)
All heavy desktop packages are lazy-imported so missing libraries never break MAYRA.

| Module | Purpose |
| --- | --- |
| `desktop-helper/requirements-visual.txt` | Optional local Linux dependencies (not installed into web build). |
| `modules/core/feature_manager.py` | Thread-safe ON/OFF registry persisted to `~/.config/mayra/visual_features.json` with privacy-first defaults. |
| `modules/core/permissions.py` | Permission adapter enforcing feature flags and Screen Privacy Mode upload blocking. |
| `modules/core/safety_manager.py` | Blocks destructive, credential, payment, CAPTCHA, and low-confidence (`< 0.72`) clicks; requires confirmation for sensitive actions. |
| `modules/vision/screen_capture.py` | Throttled lazy `mss` / `scrot` screen capture. |
| `modules/vision/text_recognition.py` | Rate-limited lazy `pytesseract` OCR with bounding boxes and confidence scores. |
| `modules/vision/ui_detection.py` | Active window (`xdotool`), Linux `AT-SPI` accessibility tree, and `OpenCV` contour fallback. |
| `modules/vision/visual_context.py` | Combines active app, OCR text, and UI elements; cleans up temp screenshots automatically. |
| `modules/cursor/cursor_animation.py` | Smooth curved Bézier path easing (`ease_in_out_cubic`). |
| `modules/cursor/visual_cursor.py` | Independent animated AI cursor state (glow, size, trail, speed) — never moves physical mouse. |
| `modules/cursor/cursor_controller.py` | High-level API: `show_ai_cursor`, `hide_ai_cursor`, `move_ai_cursor`, `animate_cursor_to`, `point_to_element`. |
| `modules/overlay/highlight_renderer.py` | Rectangles, circles, arrows, connector lines, and TTL pruning. |
| `modules/overlay/annotation_cards.py` | Floating visual explanation card payload builder. |
| `modules/overlay/screen_overlay.py` | Lazy `PyQt6` click-through translucent always-on-top window. |
| `modules/overlay/overlay_manager.py` | Thread-safe overlay shape/card lifecycle coordinator. |
| `modules/automation/scroll_controller.py` | Safe scrolling via `xdotool` (`up` / `down` / `top` / `bottom`). |
| `modules/automation/click_controller.py` | Safety-gated click wrapper. |
| `modules/automation/command_adapter.py` | Forwards safe actions to existing `mayra_desktop.py` on `http://127.0.0.1:8765` with `X-Mayra-Token`. |
| `modules/voice/wake_word_adapter.py` | Optional `openWakeWord` / `Vosk` adapter sharing existing mic hub (OFF by default, mute-safe). |
| `modules/voice/voice_command_router.py` | Hindi, English, and Hinglish intent router with `SafetyManager` checks. |
| `modules/monitoring/system_monitor.py` | Lazy `psutil` CPU/RAM/Disk/Temp/Network monitor (`"Unavailable"` fallback). |
| `modules/monitoring/gpu_monitor.py` | Lazy `pynvml` NVIDIA GPU usage/temp monitor (`"Unavailable"` fallback). |
| `modules/hud_server_adapter.py` | Standalone optional `VisualRuntime` + localhost HTTP adapter on `127.0.0.1:8771`. |

### Isolated React Components (`src/`)
| File | Purpose |
| --- | --- |
| `src/types/visualIntelligence.ts` | 10-toggle settings schema, privacy-first defaults, overlay/card/HUD/intent types. |
| `src/lib/visualIntelligenceClient.ts` | `localStorage` persistence, safe :8771 client, honest `"Unavailable"` fallbacks, client intent safety preview. |
| `src/components/VisualOverlayPreview.tsx` | Click-through (`pointer-events-none`) animated AI cursor, highlight shapes, and floating explanation card. |
| `src/components/MayraHudWidget.tsx` | Compact floating Mini HUD toggled with `Ctrl + Alt + H`. |
| `src/components/VisualIntelligenceSettings.tsx` | `"VISUAL INTELLIGENCE & DESKTOP CONTROL"` settings panel with all 10 toggles. |

---

## 3. Privacy-First Default Settings

| Setting | Default |
| --- | --- |
| Visual AI Cursor | `OFF` |
| Screen Overlay | `OFF` |
| Screen Vision | `OFF` |
| OCR Text Reading | `OFF` |
| Visual Explanation Cards | `ON` |
| PC Automation | `OFF` |
| Wake Word | `OFF` |
| Mini HUD | `OFF` |
| Cursor Animation | `ON` |
| Screen Privacy Mode | `ON` |

---

## 4. Optional Local Installation (Linux)

Keep heavy Python libraries out of the cloud/web build (`dist/` stays ~4.9 MB):

```bash
pip install -r desktop-helper/requirements-visual.txt
```

Optional OS binaries for full Linux desktop control:
```bash
sudo apt install tesseract-ocr xdotool scrot wmctrl playerctl
```

Run the optional standalone visual runtime (separate port from `8765`):
```bash
PYTHONPATH=desktop-helper python3 -m modules.hud_server_adapter
```
*(Or from inside `desktop-helper/`: `python3 -m modules.hud_server_adapter`)*

---

## 5. X11 vs Wayland Notes

- **X11 / XWayland:** Full support for global transparent click-through `PyQt6` overlays, `xdotool` active window inspection, scrolling, and cursor positioning.
- **Wayland:** Compositors restrict global window positioning and synthetic pointer events. The in-app `VisualOverlayPreview` and floating explanation cards work seamlessly everywhere.

---

## 6. Voice Commands (Hindi / English / Hinglish)

- **Apps & Sites:** `"open vscode"`, `"youtube kholo"`, `"github open karo"`
- **Scrolling:** `"niche scroll karo"`, `"scroll up"`, `"sabse upar jao"`
- **Visual Pointing & Explanation:** `"highlight submit button"`, `"ye screen samjhao"`, `"settings kahan hai"`
- **Window Control:** `"minimize"`, `"maximize"`, `"close window"` *(requires confirmation)*
- **Media & Volume:** `"agla gaana"`, `"pause"`, `"volume 40"`
- **HUD & Status:** `"show hud"`, `"hide hud"`, `"cpu status"`
- **Safety Gate:** Destructive commands (`rm -rf`, `format disk`), passwords, OTPs, payments, CAPTCHA bypass, and clicks with OCR/UI confidence `< 0.72` are blocked automatically.

---

## 7. Hotkey & Conflict Check

- **`Ctrl + Alt + H`** — Toggles the floating **MAYRA Mini HUD**.
- Existing **`Super + M`** Push-to-Talk hotkey is untouched.

---

## 8. Disabling or Removing the Upgrade

- **Disable instantly:** Toggle any feature OFF in `Visual Intelligence & Desktop Control` or click **Reset Defaults**.
- **Remove completely:** Delete only the new files under `desktop-helper/modules/`, `desktop-helper/requirements-visual.txt`, `src/types/visualIntelligence.ts`, `src/lib/visualIntelligenceClient.ts`, `src/components/VisualOverlayPreview.tsx`, `src/components/MayraHudWidget.tsx`, `src/components/VisualIntelligenceSettings.tsx`, and `docs/VISUAL_INTELLIGENCE_UPGRADE.md` (or restore `/tmp/mayra_backup_20261228_180221.tar.gz`).

---

## 9. Completed Minimal Integration Hooks

The following minimal additive edits were applied after approval without modifying any existing core logic:
1. `src/components/SubPages.tsx`: Imported and mounted `<VisualIntelligenceSettings />` inside **Settings → Desktop Automation** (with searchable keywords).
2. `src/App.tsx`: Imported and mounted guarded `<VisualOverlayPreview />` and `<MayraHudWidget />` (`Ctrl + Alt + H`) with live state and an in-app **Test Cursor** preview.
3. `desktop-helper/mayra_desktop.py`: Added an optional `try/except` launcher starting `modules.hud_server_adapter` on `http://127.0.0.1:8771` with clean shutdown on exit.


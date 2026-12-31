export type FeatureStatus =
  | "Implemented"
  | "Partially Implemented"
  | "Disabled"
  | "Broken"
  | "Missing"
  | "Testing";

export type FeatureTestStatus = "verified" | "untested" | "helper_required";

export type FeatureGroup =
  | "Core Preserved"
  | "Computer Use Engine"
  | "A. Desktop Automation"
  | "B. AI Vision"
  | "C. Voice & Interaction"
  | "D. Productivity"
  | "E. System Intelligence";

export interface FeatureRegistryEntry {
  id: string;
  group: FeatureGroup;
  name: string;
  description: string;
  module: string;
  status: FeatureStatus;
  requiredPermissions: string[];
  dependencies: string[];
  paidApiRequired: boolean;
  testStatus: FeatureTestStatus;
  notes?: string;
}

export interface FeatureRuntimeContext {
  helperConnected: boolean;
  geminiConfigured: boolean;
  groqConfigured: boolean;
  screenPermissionGranted?: boolean;
  micPermissionGranted?: boolean;
  cameraPermissionGranted?: boolean;
  emergencyStopped?: boolean;
}

const BASE_REGISTRY: FeatureRegistryEntry[] = [
  // ===== Core Preserved Systems =====
  {
    id: "core_voice_15",
    group: "Core Preserved",
    name: "15 Cute & Clear Voices + Hunter Mode",
    description: "3 Hindi, 3 Japanese, 3 English girls + 6 male voices + layered eerie Hunter Mode with clean audio.",
    module: "src/lib/voiceCatalog.ts, src/lib/hauntedAudio.ts, server.ts:/api/speak",
    status: "Implemented",
    requiredPermissions: ["audio_output"],
    dependencies: ["Gemini TTS / Edge TTS fallback"],
    paidApiRequired: false,
    testStatus: "verified",
  },
  {
    id: "core_edge_tts_daemon",
    group: "Core Preserved",
    name: "Local Edge TTS Voice Daemon",
    description: "Preserved Python Edge TTS voice daemon for offline/local desktop playback.",
    module: "desktop-helper/mayra_voice_daemon.py",
    status: "Implemented",
    requiredPermissions: ["local_helper"],
    dependencies: ["python3", "edge-tts"],
    paidApiRequired: false,
    testStatus: "helper_required",
  },
  {
    id: "core_live_voice",
    group: "Core Preserved",
    name: "Real-Time Live Voice + Language Lock",
    description: "Two-way Gemini Live streaming with barge-in, 14s watchdog, and strict Hindi/Hinglish/Japanese lock.",
    module: "src/lib/liveVoiceClient.ts, src/components/VoiceModeView.tsx",
    status: "Implemented",
    requiredPermissions: ["microphone"],
    dependencies: ["GEMINI_API_KEY"],
    paidApiRequired: false,
    testStatus: "untested",
    notes: "Live mic WebRTC/WS requires browser mic permission.",
  },
  {
    id: "core_smart_showcase",
    group: "Core Preserved",
    name: "Smart Web & Shopping Showcase Tour",
    description: "Visual search with real Wikimedia photos, auto-scroll, AI cursor pointing, detail drawer, and voice navigation.",
    module: "src/components/SmartWebShowcase.tsx, server.ts:/api/visual-search",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["Wikimedia/Wikipedia public API"],
    paidApiRequired: false,
    testStatus: "verified",
  },
  {
    id: "core_provider_manager",
    group: "Core Preserved",
    name: "Free-First Multi-Provider Vault",
    description: "Routes across Gemini, Groq, OpenRouter, Ollama, and Custom OpenAI with free-only default and cooldown failover.",
    module: "server/providerManager.ts, src/components/ProviderManagerPanel.tsx",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["At least one configured provider or Ollama"],
    paidApiRequired: false,
    testStatus: "verified",
  },
  {
    id: "core_permission_prefs",
    group: "Core Preserved",
    name: "Centralized Permission & Always-Allow Guard",
    description: "Single permission manager with Always Allow for safe actions and strict hard-confirm for delete/shell/payment/send.",
    module: "src/lib/permissionPrefs.ts, server/permissions.ts, src/components/FeatureGuideAndDoctor.tsx",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["localStorage", "/api/permissions"],
    paidApiRequired: false,
    testStatus: "verified",
  },
  {
    id: "core_avatar_3d",
    group: "Core Preserved",
    name: "Interactive 3D AI Avatar & Orb",
    description: "Three.js avatar with idle, listening, speaking, thinking, dance styles, and low-end off switch.",
    module: "src/components/MayraAiCore3D.tsx",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["three"],
    paidApiRequired: false,
    testStatus: "untested",
  },
  {
    id: "core_virtual_keyboard",
    group: "Core Preserved",
    name: "MAYRA Virtual Keyboard",
    description: "On-screen virtual keyboard integrated with desktop helper typing and voice mode.",
    module: "src/components/MayraVirtualKeyboard.tsx",
    status: "Implemented",
    requiredPermissions: ["accessibility"],
    dependencies: ["desktopBridge (for OS typing)"],
    paidApiRequired: false,
    testStatus: "untested",
  },

  // ===== Phase 1: Computer Use Engine (30 Capabilities) =====
  {
    id: "cu_01_screen_obs",
    group: "Computer Use Engine",
    name: "Real-Time Desktop Screen Observation",
    description: "Live frame capture via browser getDisplayMedia or local helper /screen_context.",
    module: "src/lib/computerUseEngine.ts, src/components/MissionControlView.tsx",
    status: "Implemented",
    requiredPermissions: ["screen_capture"],
    dependencies: ["Browser Screen Share or Desktop Helper"],
    paidApiRequired: false,
    testStatus: "untested",
  },
  {
    id: "cu_02_screen_ai",
    group: "Computer Use Engine",
    name: "AI-Powered Screen Understanding",
    description: "Reasons next UI action from screenshot + OCR context using free-first AI routing.",
    module: "src/lib/computerUseEngine.ts, server.ts:/api/vision/analyze",
    status: "Implemented",
    requiredPermissions: ["screen_capture"],
    dependencies: ["GEMINI_API_KEY or Groq/OpenRouter"],
    paidApiRequired: false,
    testStatus: "untested",
  },
  {
    id: "cu_03_screenshot_analysis",
    group: "Computer Use Engine",
    name: "Live Screenshot Analysis",
    description: "On-demand screenshot capture with OCR extraction and structured element summary.",
    module: "src/components/ScreenContextModal.tsx, server/visionEngine.ts",
    status: "Implemented",
    requiredPermissions: ["screen_capture"],
    dependencies: ["Tesseract OCR / Gemini Vision"],
    paidApiRequired: false,
    testStatus: "untested",
  },
  {
    id: "cu_04_efficient_frames",
    group: "Computer Use Engine",
    name: "Continuous Observation & Change Throttling",
    description: "Efficient downsampled canvas pixel-diff detects meaningful screen change before re-reasoning.",
    module: "src/lib/computerUseEngine.ts",
    status: "Implemented",
    requiredPermissions: ["screen_capture"],
    dependencies: ["HTML5 Canvas"],
    paidApiRequired: false,
    testStatus: "verified",
  },
  {
    id: "cu_05_ai_cursor",
    group: "Computer Use Engine",
    name: "Custom AI Cursor Visualization",
    description: "Smooth animated pointer gliding to target coordinates via mayra:visual-point.",
    module: "src/components/VisualOverlayPreview.tsx",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["Visual overlay event bus"],
    paidApiRequired: false,
    testStatus: "untested",
  },
  {
    id: "cu_06_physical_mouse",
    group: "Computer Use Engine",
    name: "Real Physical Mouse Movement",
    description: "OS-level mouse movement via local desktop helper on Kali Linux / Windows.",
    module: "desktop-helper/mayra_desktop.py, src/lib/desktopBridge.ts",
    status: "Implemented",
    requiredPermissions: ["accessibility", "local_helper"],
    dependencies: ["desktop-helper running on 127.0.0.1:8765"],
    paidApiRequired: false,
    testStatus: "helper_required",
  },
  {
    id: "cu_07_mouse_actions",
    group: "Computer Use Engine",
    name: "Click, Double-Click, Right-Click & Scroll",
    description: "Unified coordinate & target-element mouse interaction through desktopBridge.",
    module: "src/lib/desktopBridge.ts:/mouse_click",
    status: "Implemented",
    requiredPermissions: ["accessibility", "local_helper"],
    dependencies: ["desktop-helper"],
    paidApiRequired: false,
    testStatus: "helper_required",
  },
  {
    id: "cu_08_keyboard_actions",
    group: "Computer Use Engine",
    name: "Keyboard Typing & Shortcuts",
    description: "Types text and sends hotkeys via /type_text and /press_key on local desktop.",
    module: "src/lib/desktopBridge.ts:/type_text,/press_key",
    status: "Implemented",
    requiredPermissions: ["accessibility", "local_helper"],
    dependencies: ["desktop-helper"],
    paidApiRequired: false,
    testStatus: "helper_required",
  },
  {
    id: "cu_09_app_launch",
    group: "Computer Use Engine",
    name: "Application Launching",
    description: "Launches installed desktop applications by natural name.",
    module: "src/lib/desktopBridge.ts:/open_app",
    status: "Implemented",
    requiredPermissions: ["application_control", "local_helper"],
    dependencies: ["desktop-helper"],
    paidApiRequired: false,
    testStatus: "helper_required",
  },
  {
    id: "cu_10_app_switch",
    group: "Computer Use Engine",
    name: "Application Switching",
    description: "Lists and focuses open OS windows via /list_windows and /focus_window.",
    module: "src/lib/desktopBridge.ts:/focus_window",
    status: "Implemented",
    requiredPermissions: ["application_control", "local_helper"],
    dependencies: ["desktop-helper"],
    paidApiRequired: false,
    testStatus: "helper_required",
  },
  {
    id: "cu_11_window_mgmt",
    group: "Computer Use Engine",
    name: "Window Management",
    description: "Minimize, maximize, close, and manage active desktop windows.",
    module: "src/lib/desktopBridge.ts:/window/control",
    status: "Implemented",
    requiredPermissions: ["application_control", "local_helper"],
    dependencies: ["desktop-helper"],
    paidApiRequired: false,
    testStatus: "helper_required",
  },
  {
    id: "cu_12_desktop_nav",
    group: "Computer Use Engine",
    name: "Desktop Navigation & File Open",
    description: "Opens directories, paths, and URLs via xdg-open / OS handler.",
    module: "src/lib/desktopBridge.ts:/open_path,/open_url",
    status: "Implemented",
    requiredPermissions: ["application_control", "local_helper"],
    dependencies: ["desktop-helper"],
    paidApiRequired: false,
    testStatus: "helper_required",
  },
  {
    id: "cu_13_element_detect",
    group: "Computer Use Engine",
    name: "Screen Element Detection",
    description: "Locates buttons, inputs, and targets visually via /api/vision/locate.",
    module: "server.ts:/api/vision/locate, server/visionEngine.ts",
    status: "Implemented",
    requiredPermissions: ["screen_capture"],
    dependencies: ["GEMINI_API_KEY"],
    paidApiRequired: false,
    testStatus: "untested",
  },
  {
    id: "cu_14_ocr",
    group: "Computer Use Engine",
    name: "OCR Text Recognition",
    description: "Extracts visible text from screenshots via Tesseract OCR.",
    module: "server/visionEngine.ts",
    status: "Implemented",
    requiredPermissions: ["screen_capture"],
    dependencies: ["tesseract.js / system tesseract"],
    paidApiRequired: false,
    testStatus: "untested",
  },
  {
    id: "cu_15_ui_id",
    group: "Computer Use Engine",
    name: "UI Element Identification",
    description: "Identifies clickable UI labels and coordinates for Perception → Action loop.",
    module: "server/visionEngine.ts, src/lib/computerUseEngine.ts",
    status: "Implemented",
    requiredPermissions: ["screen_capture"],
    dependencies: ["GEMINI_API_KEY"],
    paidApiRequired: false,
    testStatus: "untested",
  },
  {
    id: "cu_16_coord_interact",
    group: "Computer Use Engine",
    name: "Coordinate-Based Interaction",
    description: "Supports both percentage (x_pct, y_pct) and absolute (x, y) screen coordinates.",
    module: "src/lib/desktopBridge.ts, src/lib/computerUseEngine.ts",
    status: "Implemented",
    requiredPermissions: ["accessibility", "local_helper"],
    dependencies: ["desktop-helper"],
    paidApiRequired: false,
    testStatus: "helper_required",
  },
  {
    id: "cu_17_click_feedback",
    group: "Computer Use Engine",
    name: "Visual Click Feedback",
    description: "Broadcasts target label, coordinates, and pulse animation on every planned action.",
    module: "src/lib/computerUseEngine.ts, src/components/VisualOverlayPreview.tsx",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["mayra:visual-point"],
    paidApiRequired: false,
    testStatus: "verified",
  },
  {
    id: "cu_18_annotations",
    group: "Computer Use Engine",
    name: "Screen Annotations & Pointer Highlighting",
    description: "Labels active AI target directly on screen overlay during execution.",
    module: "src/components/VisualOverlayPreview.tsx",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["Visual overlay"],
    paidApiRequired: false,
    testStatus: "untested",
  },
  {
    id: "cu_19_voice_control",
    group: "Computer Use Engine",
    name: "Voice-Controlled Computer Interaction",
    description: "Triggers open/search/click/stop commands directly from Live Voice mode.",
    module: "src/components/VoiceModeView.tsx, src/lib/smartWebActions.ts",
    status: "Implemented",
    requiredPermissions: ["microphone"],
    dependencies: ["Voice Mode"],
    paidApiRequired: false,
    testStatus: "untested",
  },
  {
    id: "cu_20_nl_commands",
    group: "Computer Use Engine",
    name: "Natural Language Desktop Commands",
    description: "Converts plain Hindi/Hinglish/English goal into structured action steps.",
    module: "src/lib/computerUseEngine.ts",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["/api/ai/complete"],
    paidApiRequired: false,
    testStatus: "untested",
  },
  {
    id: "cu_21_multistep",
    group: "Computer Use Engine",
    name: "Multi-Step Task Execution",
    description: "Runs bounded multi-step loop (up to configurable maxSteps) with step state tracking.",
    module: "src/lib/computerUseEngine.ts",
    status: "Implemented",
    requiredPermissions: ["screen_capture", "accessibility"],
    dependencies: ["desktopBridge or preview simulation"],
    paidApiRequired: false,
    testStatus: "untested",
  },
  {
    id: "cu_22_feedback_loop",
    group: "Computer Use Engine",
    name: "Action-Result Feedback Loop",
    description: "Feeds previous action result, error message, and visual change ratio back into reasoning.",
    module: "src/lib/computerUseEngine.ts",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["/api/ai/complete"],
    paidApiRequired: false,
    testStatus: "untested",
  },
  {
    id: "cu_23_screen_verify",
    group: "Computer Use Engine",
    name: "Screen Verification After Critical Actions",
    description: "Re-captures frame post-action and computes pixel-diff % to verify visible change.",
    module: "src/lib/computerUseEngine.ts",
    status: "Implemented",
    requiredPermissions: ["screen_capture"],
    dependencies: ["Canvas pixel diff"],
    paidApiRequired: false,
    testStatus: "verified",
  },
  {
    id: "cu_24_progress_display",
    group: "Computer Use Engine",
    name: "Continuous Task Progress Display",
    description: "Live status, step counter, progress bar, and current reasoning inside Mission Control.",
    module: "src/components/MissionControlView.tsx (Computer Use tab)",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["computerUseEngine"],
    paidApiRequired: false,
    testStatus: "verified",
  },
  {
    id: "cu_25_user_interrupt",
    group: "Computer Use Engine",
    name: "User Interruption During Operation",
    description: "AbortController cancels in-flight reasoning/helper requests immediately on user interrupt.",
    module: "src/lib/computerUseEngine.ts",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["AbortController"],
    paidApiRequired: false,
    testStatus: "verified",
  },
  {
    id: "cu_26_emergency_stop",
    group: "Computer Use Engine",
    name: "Instant Emergency Stop (Ctrl+Shift+Esc)",
    description: "Global hotkey & button halts engine loop, stops screen tracks, and triggers emergencyStopDesktopBridge.",
    module: "src/lib/computerUseEngine.ts, src/lib/desktopBridge.ts",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["window keydown listener"],
    paidApiRequired: false,
    testStatus: "verified",
  },
  {
    id: "cu_27_manual_takeover",
    group: "Computer Use Engine",
    name: "Manual Mouse Takeover",
    description: "Immediately yields control back to user without losing task log or history.",
    module: "src/lib/computerUseEngine.ts, src/components/MissionControlView.tsx",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["computerUseEngine"],
    paidApiRequired: false,
    testStatus: "verified",
  },
  {
    id: "cu_28_pause_resume",
    group: "Computer Use Engine",
    name: "Task Pause and Resume",
    description: "Cleanly pauses between perception-action steps and resumes from exact next step.",
    module: "src/lib/computerUseEngine.ts",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["computerUseEngine"],
    paidApiRequired: false,
    testStatus: "verified",
  },
  {
    id: "cu_29_history_logs",
    group: "Computer Use Engine",
    name: "Task History and Action Logs",
    description: "Persists completed/stopped runs and step verification diffs in localStorage.",
    module: "src/lib/computerUseEngine.ts",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["localStorage"],
    paidApiRequired: false,
    testStatus: "verified",
  },
  {
    id: "cu_30_error_recovery",
    group: "Computer Use Engine",
    name: "Error Recovery & Retry Logic",
    description: "Retries transient reasoning/helper failures up to 2 times with exponential backoff.",
    module: "src/lib/computerUseEngine.ts",
    status: "Implemented",
    requiredPermissions: [],
    dependencies: ["computerUseEngine"],
    paidApiRequired: false,
    testStatus: "verified",
  },

  // ===== Phase 2: 50 Advanced Useful Features =====
  // A. AI Desktop Automation (1-10)
  { id: "adv_01", group: "A. Desktop Automation", name: "Intelligent Desktop Workflow Automation", description: "Multi-step goal automation via Mission Execution DAG & Computer Use Engine.", module: "src/lib/computerUseEngine.ts, src/components/MissionControlView.tsx", status: "Implemented", requiredPermissions: ["accessibility"], dependencies: ["desktopBridge"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_02", group: "A. Desktop Automation", name: "Multi-Application Task Orchestration", description: "Chains app launches, focus switching, and browser tasks.", module: "src/agents/orchestrator.ts, src/lib/agentRunner.ts", status: "Implemented", requiredPermissions: ["application_control", "local_helper"], dependencies: ["desktop-helper"], paidApiRequired: false, testStatus: "helper_required" },
  { id: "adv_03", group: "A. Desktop Automation", name: "Smart File & Folder Organization", description: "Dry-run preview + undoable folder categorization via /organize_dir.", module: "src/lib/desktopBridge.ts:/organize_dir", status: "Implemented", requiredPermissions: ["file_access", "local_helper"], dependencies: ["desktop-helper"], paidApiRequired: false, testStatus: "helper_required" },
  { id: "adv_04", group: "A. Desktop Automation", name: "Natural Language File Search", description: "Searches user directories by natural keywords via /find_files.", module: "src/lib/desktopBridge.ts:/find_files", status: "Implemented", requiredPermissions: ["file_access", "local_helper"], dependencies: ["desktop-helper"], paidApiRequired: false, testStatus: "helper_required" },
  { id: "adv_05", group: "A. Desktop Automation", name: "Context-Aware Application Launcher", description: "Finds installed apps (/search_apps) and verifies availability before launch.", module: "src/lib/desktopBridge.ts:/search_apps,/open_app", status: "Implemented", requiredPermissions: ["application_control", "local_helper"], dependencies: ["desktop-helper"], paidApiRequired: false, testStatus: "helper_required" },
  { id: "adv_06", group: "A. Desktop Automation", name: "Automated Window Arrangement", description: "Focuses, minimizes, maximizes, and arranges OS windows.", module: "src/lib/desktopBridge.ts:/window/control", status: "Implemented", requiredPermissions: ["application_control", "local_helper"], dependencies: ["desktop-helper"], paidApiRequired: false, testStatus: "helper_required" },
  { id: "adv_07", group: "A. Desktop Automation", name: "Clipboard Intelligence", description: "Secret-filtered clipboard history with Luhn/API-key masking.", module: "src/lib/desktopBridge.ts, src/components/ClipboardToolsModal.tsx", status: "Implemented", requiredPermissions: ["accessibility"], dependencies: ["localStorage / desktop-helper"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_08", group: "A. Desktop Automation", name: "Smart Text Entry & Form Filling", description: "Browser field fill & virtual keyboard typing with confirm gate for form submit.", module: "src/lib/desktopBridge.ts:/browser_task,/type_text", status: "Implemented", requiredPermissions: ["browser_control", "accessibility"], dependencies: ["desktop-helper"], paidApiRequired: false, testStatus: "helper_required" },
  { id: "adv_09", group: "A. Desktop Automation", name: "Task Recording and Replay", description: "Saves completed Computer Use action sequences as replayable macros.", module: "src/lib/computerUseEngine.ts", status: "Implemented", requiredPermissions: ["accessibility"], dependencies: ["localStorage"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_10", group: "A. Desktop Automation", name: "Reusable Visual Automation Workflows", description: "Named visual workflows library with one-click replay & delete inside Computer Use tab.", module: "src/lib/computerUseEngine.ts, src/components/MissionControlView.tsx", status: "Implemented", requiredPermissions: ["accessibility"], dependencies: ["localStorage"], paidApiRequired: false, testStatus: "verified" },

  // B. Advanced AI Vision (11-20)
  { id: "adv_11", group: "B. AI Vision", name: "Live Screen Context Awareness", description: "Captures active window title, screenshot, and OCR text for contextual answers.", module: "src/components/ScreenContextModal.tsx", status: "Implemented", requiredPermissions: ["screen_capture"], dependencies: ["getDisplayMedia / desktop-helper"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_12", group: "B. AI Vision", name: "Visual UI Element Detection", description: "Returns normalized xPct/yPct coordinates of visible UI controls.", module: "server.ts:/api/vision/locate", status: "Implemented", requiredPermissions: ["screen_capture"], dependencies: ["GEMINI_API_KEY"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_13", group: "B. AI Vision", name: "OCR-Powered Text Extraction", description: "Reads text from screen captures or uploaded images.", module: "server/visionEngine.ts", status: "Implemented", requiredPermissions: ["screen_capture"], dependencies: ["Tesseract"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_14", group: "B. AI Vision", name: "Error Dialog Reading & Troubleshooting", description: "Diagnoses visible errors via /api/vision/context-diagnose.", module: "src/components/ScreenContextModal.tsx", status: "Implemented", requiredPermissions: ["screen_capture"], dependencies: ["GEMINI_API_KEY"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_15", group: "B. AI Vision", name: "Visual Change Detection", description: "Computes frame-to-frame pixel change percentage on downsampled 64x36 canvas.", module: "src/lib/computerUseEngine.ts", status: "Implemented", requiredPermissions: ["screen_capture"], dependencies: ["HTML5 Canvas"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_16", group: "B. AI Vision", name: "Phone Webcam Vision Bridge", description: "Uses paired phone camera stream to inspect real-world objects and screens.", module: "src/components/PhoneVisionModal.tsx", status: "Implemented", requiredPermissions: ["camera"], dependencies: ["getUserMedia / /api/vision/analyze"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_17", group: "B. AI Vision", name: "Image-Backed Visual Explanations", description: "Pairs factual answers with Wikimedia photos and structured highlights.", module: "src/components/VisualExplainerCard.tsx, server.ts:/api/visual-search", status: "Implemented", requiredPermissions: [], dependencies: ["Wikimedia API"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_18", group: "B. AI Vision", name: "Region Capture Inspection", description: "Selects a specific desktop region via /screen_region for targeted OCR/vision.", module: "src/lib/desktopBridge.ts:/screen_region", status: "Implemented", requiredPermissions: ["screen_capture", "local_helper"], dependencies: ["slop + desktop-helper"], paidApiRequired: false, testStatus: "helper_required" },
  { id: "adv_19", group: "B. AI Vision", name: "Document / Screenshot Q&A", description: "Ask natural questions over captured screen or uploaded image frames.", module: "server.ts:/api/vision/analyze", status: "Implemented", requiredPermissions: [], dependencies: ["GEMINI_API_KEY"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_20", group: "B. AI Vision", name: "Product / Shopping Visual Tour", description: "Interactive product card tour with Flipkart/Amazon/Myntra links and voice nav.", module: "src/components/SmartWebShowcase.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["/api/visual-search"], paidApiRequired: false, testStatus: "verified" },

  // C. Voice & Interaction (21-30)
  { id: "adv_21", group: "C. Voice & Interaction", name: "Multi-Language Strict Lock", description: "Keeps replies locked to Hindi, Hinglish/EN, or Japanese without drifting mid-chat.", module: "server/responseRules.ts, server.ts (Live WS)", status: "Implemented", requiredPermissions: [], dependencies: ["Selected language state"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_22", group: "C. Voice & Interaction", name: "Voice Preview & Instant Try", description: "Click any of the 15+ voices to hear an instant spoken preview.", module: "src/components/VoiceModeView.tsx, src/lib/voiceCatalog.ts", status: "Implemented", requiredPermissions: ["audio_output"], dependencies: ["/api/speak"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_23", group: "C. Voice & Interaction", name: "Interruptible Speech (Barge-In)", description: "Speak mid-response to interrupt MAYRA cleanly.", module: "src/lib/liveVoiceClient.ts", status: "Implemented", requiredPermissions: ["microphone"], dependencies: ["Live API"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_24", group: "C. Voice & Interaction", name: "Speech Speed, Pitch & Volume Controls", description: "Real-time rate, pitch, and volume sliders with safe Hunter Mode limiter.", module: "src/components/VoiceModeView.tsx, src/lib/hauntedAudio.ts", status: "Implemented", requiredPermissions: [], dependencies: ["Web Audio API"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_25", group: "C. Voice & Interaction", name: "Wake Word & Push-to-Talk", description: "Hands-free 'Hey Mayra' wake detection plus push-to-talk fallback.", module: "desktop-helper/modules/voice/wake_word_adapter.py, src/App.tsx, src/components/VoiceModeView.tsx", status: "Partially Implemented", requiredPermissions: ["microphone"], dependencies: ["Browser SpeechRecognition / optional openWakeWord or Vosk"], paidApiRequired: false, testStatus: "untested", notes: "Browser SpeechRecognition wake-word & push-to-talk implemented; offline desktop wake engine requires optional Vosk/openWakeWord + live mic hardware." },
  { id: "adv_26", group: "C. Voice & Interaction", name: "Honest TTS Fallback Notice", description: "Displays clear banner whenever robotic browser TTS fallback is active.", module: "src/components/VoiceModeView.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["TTS health state"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_27", group: "C. Voice & Interaction", name: "Anti-Freeze Live Watchdog", description: "14s/20s timeout clears stuck Thinking state automatically.", module: "src/lib/liveVoiceClient.ts", status: "Implemented", requiredPermissions: [], dependencies: ["Timer watchdog"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_28", group: "C. Voice & Interaction", name: "Cinematic Haunted / Hunter Mode", description: "Atmospheric dark look, fog, layered eerie voice, volume limiter, reduce-flashing toggle.", module: "src/lib/hauntedAudio.ts, server.ts:/api/speak", status: "Implemented", requiredPermissions: ["audio_output"], dependencies: ["Web Audio API"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_29", group: "C. Voice & Interaction", name: "Japanese JLPT N5 Voice Practice", description: "Guided Japanese conversation practice with corrections inside Learning Center.", module: "src/components/sections/LinuxAndLearningViews.tsx", status: "Implemented", requiredPermissions: ["microphone"], dependencies: ["AI provider"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_30", group: "C. Voice & Interaction", name: "Voice-Driven App & Showcase Navigation", description: "Say 'dusra dikhao', 'detail batao', 'stop', or 'auto tour' hands-free.", module: "src/lib/smartWebActions.ts, src/components/SmartWebShowcase.tsx", status: "Implemented", requiredPermissions: ["microphone"], dependencies: ["Voice command parser"], paidApiRequired: false, testStatus: "untested" },

  // D. Productivity (31-40)
  { id: "adv_31", group: "D. Productivity", name: "CSV / Spreadsheet Data Analyzer", description: "Upload or paste CSV to compute row/column stats (count, sum, avg, min, max) & AI summary.", module: "src/components/PowerDeck50View.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["Browser FileReader"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_32", group: "D. Productivity", name: "Daily Briefing & Reminders", description: "Morning summary, time-aware reminders, and smart notifications.", module: "src/components/MyLifeView.tsx", status: "Implemented", requiredPermissions: ["notifications"], dependencies: ["localStorage / Firestore"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_33", group: "D. Productivity", name: "Relevance-Ranked Smart Memory", description: "Searchable, editable, duplicate-aware memory bank linked to projects.", module: "src/components/MissionControlView.tsx, src/lib/predictiveEngine.ts", status: "Implemented", requiredPermissions: [], dependencies: ["localStorage / Firestore"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_34", group: "D. Productivity", name: "Grounded Web Research Reports", description: "Live search-grounded research reports with cited source links.", module: "src/components/MissionControlView.tsx, server.ts:/api/research/report", status: "Implemented", requiredPermissions: [], dependencies: ["GEMINI_API_KEY"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_35", group: "D. Productivity", name: "Multi-Agent Orchestrator DAG", description: "Coordinates specialized agents across parallel/sequential task steps.", module: "src/components/MultiAgentOrchestratorPanel.tsx, src/agents/orchestrator.ts", status: "Implemented", requiredPermissions: [], dependencies: ["/api/ai/complete"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_36", group: "D. Productivity", name: "500 Curated Voice & Power Deck Tools", description: "Deduplicated 500 voice commands, inline calculators, unit converters, world clock, notes, and quick utilities.", module: "src/components/PowerDeck50View.tsx, src/lib/powerFeatures500.ts", status: "Implemented", requiredPermissions: [], dependencies: ["None (client-side)"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_37", group: "D. Productivity", name: "Google Workspace Integration", description: "Client-side OAuth for Calendar, Drive, Gmail, Docs & Sheets.", module: "src/components/google/*, src/plugins/*", status: "Implemented", requiredPermissions: ["google_oauth"], dependencies: ["User OAuth consent"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_38", group: "D. Productivity", name: "Projects & Chat History Organization", description: "Persistent project workspaces with linked memory and session threads.", module: "src/App.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["Firestore / localStorage"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_39", group: "D. Productivity", name: "Interactive Feature Guide", description: "In-app step-by-step guide showing how to use every new & updated feature.", module: "src/components/FeatureGuideAndDoctor.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["None"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_40", group: "D. Productivity", name: "Theme Switcher & Accessibility Options", description: "Multiple visual themes plus reduced flashing option for Hunter Mode.", module: "src/App.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["CSS variables"], paidApiRequired: false, testStatus: "verified" },

  // E. System Intelligence (41-50)
  { id: "adv_41", group: "E. System Intelligence", name: "Live Backend Diagnostics Scan", description: "Reports RAM, CPU load, heap usage, Node uptime, and API key status.", module: "server.ts:/api/diagnostics/scan, src/components/MissionControlView.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["Backend server"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_42", group: "E. System Intelligence", name: "Self-Healing Incident Engine", description: "Tracks errors, retries recovery with verification, and resets provider cooldowns.", module: "src/lib/selfHealingEngine.ts, server.ts:/api/diagnostics/heal", status: "Implemented", requiredPermissions: [], dependencies: ["Backend server"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_43", group: "E. System Intelligence", name: "Self-Doctor Auto-Fixer", description: "Scans mic VAD, audio unlock, voice cooldowns, and repairs safe defaults.", module: "src/components/FeatureGuideAndDoctor.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["localStorage / Web Audio"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_44", group: "E. System Intelligence", name: "Predictive Next-Step Recommendations", description: "Suggests actions from open incidents, missing keys, memory & helper state.", module: "src/lib/predictiveEngine.ts", status: "Implemented", requiredPermissions: [], dependencies: ["App state"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_45", group: "E. System Intelligence", name: "System Health & Analytics Center", description: "Tracks uptime, request latency, jobs, recovery logs, and approvals.", module: "src/components/SystemCenterView.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["/api/system/stats"], paidApiRequired: false, testStatus: "untested" },
  { id: "adv_46", group: "E. System Intelligence", name: "Secret-Redacted Clipboard Guard", description: "Blocks API keys, JWTs, private keys, and Luhn payment cards from history.", module: "src/lib/desktopBridge.ts:looksLikeSecretClient", status: "Implemented", requiredPermissions: [], dependencies: ["Regex + Luhn validator"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_47", group: "E. System Intelligence", name: "Tiered Safety & Audit Trail", description: "Classifies actions Tier 0/1/2 with undoable trash delete and /agent/audit log.", module: "src/lib/desktopBridge.ts, desktop-helper/mayra_desktop.py", status: "Implemented", requiredPermissions: ["local_helper"], dependencies: ["desktop-helper"], paidApiRequired: false, testStatus: "helper_required" },
  { id: "adv_48", group: "E. System Intelligence", name: "OS Capability Detection", description: "Detects real host capabilities on /api/permissions instead of faking granted status.", module: "server/permissions.ts, server.ts:/api/permissions", status: "Implemented", requiredPermissions: [], dependencies: ["Backend OS probes"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_49", group: "E. System Intelligence", name: "Security-Hardened Backend Auth", description: "No reset codes leaked in API responses, admin gated by secret, parameterized SQL.", module: "server/authRoutes.ts, server.ts", status: "Implemented", requiredPermissions: [], dependencies: ["Session / secret env"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_50", group: "E. System Intelligence", name: "Centralized Feature Registry", description: "Live single-source inventory tracking status, permissions, deps, and honest test state.", module: "src/lib/featureRegistry.ts, src/components/MissionControlView.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["App runtime context"], paidApiRequired: false, testStatus: "verified" },

  // ===== Additive Futuristic Gesture Workspace Upgrade =====
  { id: "gw_hand_gesture", group: "B. AI Vision", name: "Webcam Hand Gesture Control (MediaPipe CPU)", description: "Local MediaPipe Tasks Vision (Apache-2.0) left/right hand tracking, 21 landmarks, smoothing, calibration, cooldown debounce, OFF by default, emergency stop.", module: "src/lib/gestureControlEngine.ts", status: "Implemented", requiredPermissions: ["camera"], dependencies: ["@mediapipe/tasks-vision (CPU WASM)"], paidApiRequired: false, testStatus: "untested", notes: "First activation loads MediaPipe WASM/model over HTTPS; webcam processed strictly locally with no upload or recording." },
  { id: "gw_virtual_workspace", group: "D. Productivity", name: "Simulated Floating Virtual Workspace", description: "Movable, resizable, snap-to-grid floating panels (Gesture, System Info, Log, Tasks, Chat, Browser, Keyboard) with saved profiles.", module: "src/components/GestureWorkspacePanel.tsx, src/components/MissionControlView.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["localStorage"], paidApiRequired: false, testStatus: "untested", notes: "Simulated floating desktop panels within existing UI (not AR/holographic hardware)." },
  { id: "gw_gesture_dashboard", group: "B. AI Vision", name: "Compact Gesture Control Dashboard", description: "Shows webcam status, hand detection, gesture, cursor coordinates, calibration, real FPS/inference ms, privacy indicator & emergency stop.", module: "src/components/GestureWorkspacePanel.tsx", status: "Implemented", requiredPermissions: ["camera"], dependencies: ["gestureControlEngine"], paidApiRequired: false, testStatus: "untested" },
  { id: "gw_vkey_upgrade", group: "C. Voice & Interaction", name: "Virtual Keyboard Gesture, Layout & Dictation Upgrade", description: "Upgraded existing MayraVirtualKeyboard with gesture-hover highlighting, Compact/Full shortcut layout, voice dictation, and optional OS typing.", module: "src/components/MayraVirtualKeyboard.tsx", status: "Implemented", requiredPermissions: ["microphone", "accessibility"], dependencies: ["Existing MayraVirtualKeyboard, desktopBridge"], paidApiRequired: false, testStatus: "untested" },

  // ===== 8-Point Fix Pass & Full Project Audit Upgrades (A–J) =====
  { id: "mayra_issues_log", group: "E. System Intelligence", name: "MAYRA Issues Report Page", description: "Automatically logs tool failures, blocked duplicates, and agent errors with secret redaction.", module: "src/lib/mayraIssuesLog.ts, src/components/MayraIssuesPanel.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["localStorage"], paidApiRequired: false, testStatus: "verified" },
  { id: "cu_scroll_verify", group: "Computer Use Engine", name: "Dedicated desktop_scroll & Post-Scroll Verification", description: "Center-coordinate fallback for scrolling plus /scroll endpoint and OCR/visual diff check.", module: "src/lib/desktopTools.ts, src/lib/desktopBridge.ts, desktop-helper/mayra_desktop.py", status: "Implemented", requiredPermissions: ["accessibility", "local_helper"], dependencies: ["desktop-helper"], paidApiRequired: false, testStatus: "helper_required", notes: "Python mocked unit tests passed; live desktop scrolling requires local helper." },
  { id: "adv_fuzzy_files", group: "A. Desktop Automation", name: "Hinglish & Fuzzy File Search", description: "Tokenized SequenceMatcher partial/typo file lookup (single match opens, multiple asks).", module: "desktop-helper/mayra_desktop.py", status: "Implemented", requiredPermissions: ["file_access", "local_helper"], dependencies: ["desktop-helper"], paidApiRequired: false, testStatus: "helper_required", notes: "Mocked unit tests passed." },
  { id: "adv_hunter_safety", group: "C. Voice & Interaction", name: "Hunter Mode Safety Controls", description: "Warning modal, volume limiter, reduce-flashing toggle, 30–90s ambient cues, and instant Esc exit.", module: "src/lib/hauntedAudio.ts, src/components/HauntedAtmosphere.tsx, src/App.tsx", status: "Implemented", requiredPermissions: ["audio_output"], dependencies: ["Web Audio API"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_a_rollback", group: "A. Desktop Automation", name: "Smart Task Rollback (A)", description: "Undoes most recent reversible desktop-helper action from the audit trail.", module: "src/lib/computerUseEngine.ts, src/components/ComputerUsePanel.tsx", status: "Implemented", requiredPermissions: ["local_helper"], dependencies: ["desktop-helper /agent/audit & /agent/undo"], paidApiRequired: false, testStatus: "helper_required" },
  { id: "adv_b_checkpoints", group: "Computer Use Engine", name: "Task Checkpoint & Resume System (B)", description: "Saves step checkpoints to localStorage so interrupted/failed runs can resume safely.", module: "src/lib/computerUseEngine.ts, src/components/ComputerUsePanel.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["localStorage"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_d_local_search", group: "D. Productivity", name: "Local Knowledge Search — Offline TF-IDF (D)", description: "Offline TF-IDF ranked passage search over docs, notes, memories, and local text files with source citations.", module: "src/lib/localKnowledgeSearch.ts, src/components/LocalSearchAndMonitorPanel.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["None (client-side)"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_e_file_monitor", group: "A. Desktop Automation", name: "Smart File Change Monitor (E)", description: "Read-only Tier 0 folder watcher detecting added, modified, and deleted files inside home dir.", module: "desktop-helper/mayra_desktop.py:/files/watch_snapshot, src/components/LocalSearchAndMonitorPanel.tsx", status: "Implemented", requiredPermissions: ["file_access", "local_helper"], dependencies: ["desktop-helper"], paidApiRequired: false, testStatus: "helper_required", notes: "Diff engine unit tested; live folder watching requires local desktop-helper." },
  { id: "adv_f_task_recovery", group: "Computer Use Engine", name: "AI Task Recovery Strategy Hints (F)", description: "Suggests alternative methods (clipboard paste, hotkey, /scroll, open_url) after failures without repeating.", module: "src/lib/computerUseEngine.ts", status: "Implemented", requiredPermissions: [], dependencies: ["computerUseEngine"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_g_health_recs", group: "E. System Intelligence", name: "Smart System Health Recommendations (G)", description: "Real CPU load, RAM, disk capacity (fs.statfsSync), and helper health alerts.", module: "server.ts:/api/diagnostics/scan, src/lib/predictiveEngine.ts", status: "Implemented", requiredPermissions: [], dependencies: ["Backend server"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_i_perm_preview", group: "A. Desktop Automation", name: "Workflow Permission Preview (I)", description: "Lists exact apps, URLs, action categories, and sensitive steps in a modal before workflow replay.", module: "src/lib/computerUseEngine.ts, src/components/ComputerUsePanel.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["computerUseEngine"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_j_task_report", group: "D. Productivity", name: "Smart Task Report (J)", description: "Generates completed/verified/blocked/failed/rolled-back summary with Copy Markdown & .md export.", module: "src/lib/computerUseEngine.ts, src/components/ComputerUsePanel.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["computerUseEngine"], paidApiRequired: false, testStatus: "verified" },

  // ===== Advanced Browser Automation Upgrade =====
  { id: "adv_browser_understanding", group: "A. Desktop Automation", name: "Intelligent Browser Understanding & Smart Locators", description: "DOM/accessibility structure analysis, tables/lists extraction, smart locator fallback chain (id -> name -> aria -> role -> label -> placeholder -> text -> css), and page-change fingerprinting.", module: "src/lib/browserAutomationEngine.ts, desktop-helper/mayra_desktop.py", status: "Implemented", requiredPermissions: ["browser_control", "local_helper"], dependencies: ["desktop-helper / optional Playwright"], paidApiRequired: false, testStatus: "helper_required", notes: "Engine & HTML parser unit-tested; live dynamic DOM interaction requires Playwright in local desktop-helper." },
  { id: "adv_browser_form_assistant", group: "A. Desktop Automation", name: "Smart Browser Form Assistant", description: "Detects form fields, labels, required rules, select options & validation errors; previews safe mappings, skips passwords/OTPs/cards, and enforces confirm gate before submit.", module: "src/lib/browserAutomationEngine.ts, src/components/BrowserAutomationPanel.tsx", status: "Implemented", requiredPermissions: ["browser_control"], dependencies: ["None (client-side preview) / desktop-helper (live submit)"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_browser_workflows", group: "A. Desktop Automation", name: "Browser Workflow Recorder & Replay", description: "Saves local workflows with {{variable}} interpolation, conditional steps, bounded retry policies, checkpoints, step editing, and strict credential exclusion.", module: "src/lib/browserAutomationEngine.ts, src/components/BrowserAutomationPanel.tsx", status: "Implemented", requiredPermissions: ["browser_control"], dependencies: ["localStorage"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_browser_dashboard", group: "D. Productivity", name: "Browser Automation Task Dashboard", description: "Integrated inside Mission Control showing active URL, page changes, step progress, logs, Pause, Resume, Checkpoint Resume, and Emergency Stop.", module: "src/components/BrowserAutomationPanel.tsx, src/components/MissionControlView.tsx", status: "Implemented", requiredPermissions: ["browser_control"], dependencies: ["browserAutomationEngine"], paidApiRequired: false, testStatus: "verified" },
  { id: "adv_browser_security_guard", group: "E. System Intelligence", name: "Browser Security & Untrusted Web Isolation", description: "Blocks SSRF/private IPs, CAPTCHA/MFA bypass, password autofill/recording, exposes no cookies/tokens, and flags prompt-injection patterns inside webpage content.", module: "src/lib/browserAutomationEngine.ts, desktop-helper/mayra_desktop.py, server/responseRules.ts", status: "Implemented", requiredPermissions: [], dependencies: ["None"], paidApiRequired: false, testStatus: "verified" },

  // ===== Master Upgrade (Free-First Kali Linux Personal Assistant) =====
  { id: "master_linux_tutor", group: "D. Productivity", name: "Linux Command Learning Mode & Hinglish Tutor", description: "84 audited Kali/Linux commands across 9 categories with flags, examples, safety tiers, Hinglish hints, syntax/safe-run checker, and multi-session mastery (>=3 correct across >=2 sessions).", module: "src/data/linuxCommandsCatalog.ts, src/components/LinuxTutorPanel.tsx, desktop-helper/modules/linux_tutor.py", status: "Implemented", requiredPermissions: [], dependencies: ["localStorage cache / optional desktop-helper SQLite"], paidApiRequired: false, testStatus: "verified", notes: "Python tutor unit-tested; optional real safe-command check runs on local helper." },
  { id: "master_sqlite_memory", group: "E. System Intelligence", name: "Local SQLite Long-Term Memory & JSON Backup", description: "Categorized, deduplicated, confidence-scored TF-IDF memory in ~/.local/share/mayra/mayra_learning.db (WAL mode, parameterized SQL, secret redaction, approval gate) with validated JSON backup/restore.", module: "desktop-helper/modules/storage_sqlite.py, src/components/LongTermMemoryPanel.tsx", status: "Implemented", requiredPermissions: ["local_helper"], dependencies: ["desktop-helper"], paidApiRequired: false, testStatus: "helper_required", notes: "SQLite CRUD, redaction, TF-IDF search, and backup/restore unit-tested; live helper required on Kali PC." },
  { id: "master_xfce_focus", group: "D. Productivity", name: "Kali XFCE Focus Mode (Auto-Minimize + Emergency Exit)", description: "Auto-minimizes unrelated X11 windows via wmctrl with hard allowlist protection, timed override with reason logging, and instant Esc/button Emergency Exit restore.", module: "desktop-helper/modules/focus_mode.py, src/components/FocusModePanel.tsx, src/components/MyLifeView.tsx", status: "Implemented", requiredPermissions: ["local_helper"], dependencies: ["desktop-helper", "wmctrl"], paidApiRequired: false, testStatus: "helper_required", notes: "Mocked wmctrl unit-tested; live X11 auto-minimize requires Kali XFCE desktop with wmctrl." },
  { id: "master_gmail_alerts", group: "D. Productivity", name: "Official Gmail Readonly Alerts & WhatsApp Web Bridge", description: "Client-side in-memory Gmail OAuth metadata polling (>=120s, paused during active voice calls) and safe official WhatsApp Web opener without scraping.", module: "src/lib/notificationBridge.ts, src/components/CustomNotificationsPanel.tsx", status: "Implemented", requiredPermissions: ["notifications"], dependencies: ["Google Workspace OAuth (gmail.readonly)"], paidApiRequired: false, testStatus: "untested", notes: "Live Gmail inbox polling requires user Google OAuth sign-in." },
  { id: "master_social_mode", group: "D. Productivity", name: "Social Media & Creator Mode (Zero Auto-Post)", description: "Niche content draft generator, streaming checklist, and pasted comment analyzer/reply drafter with zero automated posting.", module: "src/lib/socialMediaPlanner.ts, src/components/SocialMediaModeView.tsx", status: "Implemented", requiredPermissions: [], dependencies: ["None (client-side)"], paidApiRequired: false, testStatus: "verified" },
  { id: "master_safe_repair", group: "E. System Intelligence", name: "Allowlisted Safe Self-Repair & Auto-Rollback", description: "SQLite integrity check, timestamped backup, Kali tool scan, stale tmp cleanup, and VACUUM with post-repair verification and automatic rollback on failure.", module: "desktop-helper/modules/self_repair.py, src/components/MissionControlView.tsx", status: "Implemented", requiredPermissions: ["local_helper"], dependencies: ["desktop-helper"], paidApiRequired: false, testStatus: "helper_required", notes: "Backup and rollback on failed verification unit-tested." },
  { id: "master_xfce_settings", group: "A. Desktop Automation", name: "Safe XFCE Wallpaper & Settings Helper", description: "Allowlisted xfconf-query wrapper using list-based subprocess calls with image extension and path validation.", module: "desktop-helper/modules/xfce_settings.py", status: "Implemented", requiredPermissions: ["local_helper"], dependencies: ["desktop-helper", "xfconf-query"], paidApiRequired: false, testStatus: "helper_required", notes: "Validation and mocked xfconf-query unit-tested; live desktop change requires Kali XFCE." },
];

export function getFeatureRegistry(ctx?: Partial<FeatureRuntimeContext>): FeatureRegistryEntry[] {
  const helperConnected = Boolean(ctx?.helperConnected);
  const emergencyStopped = Boolean(ctx?.emergencyStopped);
  const anyAiKey = Boolean(ctx?.geminiConfigured || ctx?.groqConfigured);

  return BASE_REGISTRY.map((entry) => {
    let status: FeatureStatus = entry.status;
    let notes = entry.notes;

    if (emergencyStopped && entry.requiredPermissions.includes("accessibility")) {
      status = "Disabled";
      notes = "Paused by Emergency Stop.";
    } else if (entry.requiredPermissions.includes("local_helper") && !helperConnected) {
      status = entry.status === "Implemented" ? "Partially Implemented" : entry.status;
      notes = "Requires local desktop-helper running on 127.0.0.1:8765.";
    } else if (
      entry.dependencies.some((d) => d.includes("GEMINI_API_KEY")) &&
      !ctx?.geminiConfigured &&
      !anyAiKey &&
      entry.id !== "core_live_voice"
    ) {
      notes = notes ? `${notes} AI key not configured yet.` : "AI key not configured yet.";
    }

    return {
      ...entry,
      status,
      notes,
    };
  });
}

export function getFeatureRegistrySummary(entries: FeatureRegistryEntry[]) {
  const counts = {
    total: entries.length,
    implemented: 0,
    partial: 0,
    disabled: 0,
    broken: 0,
    missing: 0,
    testing: 0,
    verified: 0,
    untested: 0,
    helperRequired: 0,
    paidApi: 0,
  };
  for (const e of entries) {
    if (e.status === "Implemented") counts.implemented++;
    else if (e.status === "Partially Implemented") counts.partial++;
    else if (e.status === "Disabled") counts.disabled++;
    else if (e.status === "Broken") counts.broken++;
    else if (e.status === "Missing") counts.missing++;
    else if (e.status === "Testing") counts.testing++;

    if (e.testStatus === "verified") counts.verified++;
    else if (e.testStatus === "helper_required") counts.helperRequired++;
    else counts.untested++;

    if (e.paidApiRequired) counts.paidApi++;
  }
  return counts;
}

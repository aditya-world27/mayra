import { type FunctionDeclaration, Type } from "@google/genai";

export const DESKTOP_TOOL_NAMES = new Set<string>([
  "desktop_open_app",
  "desktop_search_apps",
  "desktop_check_app",
  "desktop_open_path",
  "desktop_list_dir",
  "desktop_read_file",
  "desktop_find_files",
  "desktop_move_path",
  "desktop_delete_path",
  "desktop_write_file",
  "desktop_organize_dir",
  "desktop_web_search",
  "desktop_open_url",
  "desktop_screen_read",
  "desktop_screen_context",
  "desktop_screen_region",
  "desktop_clipboard_read",
  "desktop_clipboard_write",
  "desktop_clipboard_history",
  "desktop_type_text",
  "desktop_press_key",
  "desktop_click",
  "desktop_scroll",
  "desktop_browser_task",
  "desktop_automation_routines",
  "desktop_list_windows",
  "desktop_focus_window",
  "desktop_window_control",
  "desktop_close_tab",
  "desktop_close_app",
  "desktop_volume",
  "desktop_media",
  "desktop_notify",
  "desktop_run_shell",
  "browser_open",
  "browser_click",
  "browser_type",
  "browser_press",
  "browser_scroll",
  "browser_extract_text",
  "browser_get_page_info",
  "browser_get_accessibility_tree",
  "browser_get_tabs",
  "browser_switch_tab",
  "browser_close_tab",
  "browser_wait",
  "browser_screenshot",
  "browser_execute_task",
]);

export function isDesktopToolName(name: string): boolean {
  return DESKTOP_TOOL_NAMES.has(name);
}

export const DESKTOP_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "desktop_open_app",
    description:
      "Open a desktop application or Kali Linux tool on the user's PC (e.g. firefox, chrome, terminal, files, vscode, vlc, spotify, wireshark, burpsuite, metasploit/msfconsole, nmap, sqlmap, hydra, nikto, gobuster, john, hashcat). Interactive CLI tools automatically open inside a visible terminal window.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          description: "Application or Kali tool name/alias (e.g. firefox, vscode, msfconsole, nmap, sqlmap, wireshark).",
        },
      },
      required: ["name"],
    },
  },
  {
    name: "desktop_search_apps",
    description:
      "Search installed desktop applications on Kali Linux (.desktop entries, PATH binaries, aliases) or Windows Start Menu.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Optional app name or keyword filter (leave empty to list installed apps).",
        },
        limit: {
          type: Type.INTEGER,
          description: "Maximum number of apps to return (1-200, default 60).",
        },
      },
    },
  },
  {
    name: "desktop_check_app",
    description:
      "Verify whether a specific application is installed on the user's PC, returning its resolved binary path or an apt install hint if missing.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          description: "Application or command name to verify (e.g. firefox, code, wireshark, nmap).",
        },
      },
      required: ["name"],
    },
  },
  {
    name: "desktop_open_path",
    description:
      "Open a local Kali Linux folder or file in the default desktop app/file manager via xdg-open (e.g. ~/Downloads, Downloads, Desktop, ~/Documents/notes.txt).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: {
          type: Type.STRING,
          description: "Folder or file path (supports ~, Downloads, Desktop, Documents, etc.).",
        },
      },
      required: ["path"],
    },
  },
  {
    name: "desktop_list_dir",
    description:
      "List files and subdirectories inside a folder on the user's Kali Linux PC.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: {
          type: Type.STRING,
          description: "Directory path (defaults to ~, supports Downloads, Desktop, etc.).",
        },
      },
      required: ["path"],
    },
  },
  {
    name: "desktop_read_file",
    description:
      "Read the text contents of a file on the user's Kali Linux PC (up to 20,000 characters).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: {
          type: Type.STRING,
          description: "Path to the text file to read.",
        },
      },
      required: ["path"],
    },
  },
  {
    name: "desktop_find_files",
    description:
      "Recursively find files inside a Kali home directory by filename query, file extensions (e.g. '.pdf,.md'), and optional text content match.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        root: {
          type: Type.STRING,
          description: "Root folder inside home directory (default '~', or '~/Documents', '~/Downloads').",
        },
        query: {
          type: Type.STRING,
          description: "Optional filename or content search term.",
        },
        extensions: {
          type: Type.STRING,
          description: "Optional comma-separated extensions such as '.pdf' or '.txt,.md'.",
        },
        search_content: {
          type: Type.BOOLEAN,
          description: "Also search inside plain-text files if filename does not match (default false).",
        },
        max_results: {
          type: Type.NUMBER,
          description: "Max number of files to return (1-200, default 60).",
        },
      },
    },
  },
  {
    name: "desktop_move_path",
    description:
      "Move or rename a file/folder inside the user's home directory on Kali Linux (Tier 2: requires user confirmation & Agent Mode enabled; undoable via Audit Log). Provide either 'dst' or 'new_name' for single-file rename.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        src: { type: Type.STRING, description: "Source file or folder path." },
        dst: { type: Type.STRING, description: "Optional destination path or target directory." },
        new_name: { type: Type.STRING, description: "Optional plain new filename to rename in the same folder." },
      },
      required: ["src"],
    },
  },
  {
    name: "desktop_delete_path",
    description:
      "Safely delete a file or folder by moving it to ~/.local/share/mayra/trash (NEVER permanent delete; Tier 2: requires user confirmation & Agent Mode enabled; restorable via Undo).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Path inside home directory to move to MAYRA trash." },
      },
      required: ["path"],
    },
  },
  {
    name: "desktop_write_file",
    description:
      "Write or append text notes/content to a file inside the user's home directory (Tier 2: requires user confirmation & Agent Mode enabled; backs up overwritten files to trash for undo).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Target file path (e.g. ~/Documents/notes.md)." },
        content: { type: Type.STRING, description: "Text or markdown content to write." },
        append: { type: Type.BOOLEAN, description: "Append instead of overwriting (default false)." },
      },
      required: ["path", "content"],
    },
  },
  {
    name: "desktop_organize_dir",
    description:
      "Organize files in a Kali directory (like ~/Downloads) by file type into Documents, Images, Videos, Audio, Archives, Code, Installers, Other. Use dry_run=true to preview (Tier 0), dry_run=false to execute moves (Tier 2, undoable).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Folder to organize (default '~/Downloads')." },
        dry_run: { type: Type.BOOLEAN, description: "Preview moves without changing files (default false)." },
      },
      required: ["path"],
    },
  },
  {
    name: "desktop_web_search",
    description:
      "Open a live Google or YouTube search in the user's Kali Linux desktop browser (use engine='youtube' for YouTube searches like lo-fi music or videos, else 'google').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Search query text." },
        engine: {
          type: Type.STRING,
          description: "Optional search engine: 'google' (default) or 'youtube'.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "desktop_open_url",
    description:
      "Open a specific http:// or https:// URL in the user's Kali Linux desktop browser via xdg-open.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: { type: Type.STRING, description: "Full http:// or https:// URL." },
      },
      required: ["url"],
    },
  },
  {
    name: "desktop_screen_read",
    description:
      "Capture a live screenshot of the user's Kali Linux X11 screen, run Tesseract OCR to extract text, and return the screenshot image so you can read and explain what is on screen.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        include_image: {
          type: Type.BOOLEAN,
          description: "Whether to include screenshot image for visual inspection (default true).",
        },
      },
    },
  },
  {
    name: "desktop_screen_context",
    description:
      "Capture the current Kali desktop screen along with the active window title and OCR text when Screen Context Mode is enabled (explicitly requested by user; never silently).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        include_image: {
          type: Type.BOOLEAN,
          description: "Whether to include screenshot image for Gemini Vision (default true).",
        },
      },
    },
  },
  {
    name: "desktop_screen_region",
    description:
      "Prompt the user on Kali Linux to drag-select a specific rectangular screen region (via slop / scrot -s), capture only that region + active window title + OCR text, and return it for analysis.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        include_image: {
          type: Type.BOOLEAN,
          description: "Whether to include the cropped region image for Gemini Vision (default true).",
        },
      },
    },
  },
  {
    name: "desktop_clipboard_read",
    description:
      "Read the current Kali Linux X11 clipboard text when Clipboard Tools are enabled (automatically blocks secrets, passwords, API keys, JWTs, private keys, and card numbers).",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "desktop_clipboard_write",
    description:
      "Write cleaned, translated, or summarized text back to the Kali Linux X11 clipboard (requires Clipboard Tools enabled).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        text: { type: Type.STRING, description: "Text to copy into the Kali desktop clipboard." },
      },
      required: ["text"],
    },
  },
  {
    name: "desktop_clipboard_history",
    description:
      "List or clear the local-only Kali clipboard history (last 50 non-secret entries; passwords/API keys/tokens are always excluded).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "Either 'list' (default) or 'clear'.",
        },
      },
    },
  },
  {
    name: "desktop_type_text",
    description:
      "Fast keyboard typing into the currently focused desktop window on Kali Linux/Windows. Long, multiline, or non-ASCII text automatically uses fast clipboard paste to avoid xdotool timeouts. Set press_enter=true to submit immediately after typing.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        text: { type: Type.STRING, description: "Exact text to type or paste." },
        press_enter: {
          type: Type.BOOLEAN,
          description: "If true, press Enter/Return right after typing to submit/search.",
        },
        use_clipboard: {
          type: Type.BOOLEAN,
          description: "If true, force fast clipboard paste instead of key-by-key typing.",
        },
      },
      required: ["text"],
    },
  },
  {
    name: "desktop_press_key",
    description:
      "Press a keyboard key or shortcut on the desktop via xdotool (Linux) or Windows input (e.g. Return, Escape, Tab, ctrl+c, ctrl+l, alt+Tab).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: { type: Type.STRING, description: "Keyboard key symbol or combo." },
      },
      required: ["key"],
    },
  },
  {
    name: "desktop_click",
    description:
      "Click anywhere on the user's Kali Linux or Windows desktop screen. Provide either target_element (natural-language UI description) OR numeric x/y pixel or x_pct/y_pct (0-100) coordinates. If scroll_y is supplied without coordinates, it defaults to the screen center (prefer desktop_scroll for scrolling).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        target_element: {
          type: Type.STRING,
          description: "Natural-language description of the UI button, link, or input box to locate on screen and click.",
        },
        x: {
          type: Type.NUMBER,
          description: "Optional exact horizontal pixel coordinate.",
        },
        y: {
          type: Type.NUMBER,
          description: "Optional exact vertical pixel coordinate.",
        },
        x_pct: {
          type: Type.NUMBER,
          description: "Optional horizontal screen percentage (0 to 100).",
        },
        y_pct: {
          type: Type.NUMBER,
          description: "Optional vertical screen percentage (0 to 100).",
        },
        button: {
          type: Type.STRING,
          description: "Mouse button: 'left' (default), 'right', or 'middle'.",
        },
        clicks: {
          type: Type.INTEGER,
          description: "Number of clicks (1 for single, 2 for double click).",
        },
        scroll_y: {
          type: Type.INTEGER,
          description: "Optional vertical scroll wheel steps (positive=up, negative=down). Defaults to screen center if no coordinates provided.",
        },
      },
    },
  },
  {
    name: "desktop_scroll",
    description:
      "Dedicated screen scroll tool (defaults to screen center if no coordinates given). Automatically checks the screen before and after scrolling to verify whether the page actually moved.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        direction: {
          type: Type.STRING,
          description: "Scroll direction: 'down' (default), 'up', 'top', or 'bottom'.",
        },
        amount: {
          type: Type.INTEGER,
          description: "Scroll wheel notch steps (1-20, default 5).",
        },
        scroll_y: {
          type: Type.INTEGER,
          description: "Optional signed scroll steps (negative=down, positive=up).",
        },
        x_pct: {
          type: Type.NUMBER,
          description: "Optional horizontal percentage (0-100, defaults to 50 center).",
        },
        y_pct: {
          type: Type.NUMBER,
          description: "Optional vertical percentage (0-100, defaults to 50 center).",
        },
      },
    },
  },
  {
    name: "desktop_browser_task",
    description:
      "Perform advanced desktop browser automation on Kali Linux or Windows: open URLs, navigate (back/forward/reload), Google/Bing/YouTube search, YouTube play, read webpage text, analyze page structure/accessibility, extract structured tables/lists, detect forms & errors, inspect DOM, select dropdown options, scroll, tab management (list/new/switch/close), screenshot, click elements with smart fallback locators, fill safe inputs, upload user-selected files (confirmation required), download safe public files to ~/Downloads (confirmation required), submit forms (confirmation required), or execute multi_step workflows with checkpoints & bounded retries. Never bypasses CAPTCHA/MFA/OTP/paywalls or touches passwords/cookies/tokens.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description:
            "One of: open_url, navigate, search, youtube_play, youtube_pause, youtube_resume, youtube_next, youtube_prev, read_page, analyze_page, extract_structured, detect_forms, inspect_dom, click_text, click_element, fill, select_option, submit_form, upload_file, download_file, scroll, screenshot, list_tabs, new_tab, switch_tab, close_tab, multi_step.",
        },
        url: {
          type: Type.STRING,
          description: "Target public http:// or https:// URL.",
        },
        query: {
          type: Type.STRING,
          description: "Search text for action='search' or 'youtube_play'.",
        },
        engine: {
          type: Type.STRING,
          description: "Search engine for action='search': 'google' (default), 'bing', or 'youtube'.",
        },
        selector_or_text: {
          type: Type.STRING,
          description: "Visible button/link/label text or CSS selector (smart locator fallback order: CSS -> label -> placeholder -> role -> text).",
        },
        role: {
          type: Type.STRING,
          description: "Optional ARIA role hint (button, link, textbox, combobox).",
        },
        input_text: {
          type: Type.STRING,
          description: "Text to enter for action='fill' or option value/label for action='select_option'.",
        },
        file_path: {
          type: Type.STRING,
          description: "Local home-scoped file path for action='upload_file' (requires confirmation).",
        },
        direction: {
          type: Type.STRING,
          description: "Direction for 'scroll' ('up', 'down', 'top', 'bottom') or 'navigate' ('back', 'forward', 'reload').",
        },
        delta_y: {
          type: Type.INTEGER,
          description: "Optional pixel scroll offset for action='scroll'.",
        },
        tab_index: {
          type: Type.INTEGER,
          description: "Zero-based browser tab index for switch_tab or close_tab.",
        },
        resume_from_step: {
          type: Type.INTEGER,
          description: "Optional 0-based checkpoint index when resuming a multi_step browser workflow.",
        },
        steps: {
          type: Type.STRING,
          description:
            "JSON array string of step objects (max 15) for action='multi_step', e.g. '[{\"action\":\"open_url\",\"url\":\"https://example.com\"},{\"action\":\"analyze_page\"}]'.",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "desktop_automation_routines",
    description:
      "Manage and run saved desktop automation routines in ~/.config/mayra/routines.json (list, save, run, delete). Running Tier 2 routines requires confirmation.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "One of: list, save, run, delete.",
        },
        id: {
          type: Type.STRING,
          description: "Routine ID (required for run/delete, optional for save).",
        },
        name: {
          type: Type.STRING,
          description: "Routine name (required for save).",
        },
        description: {
          type: Type.STRING,
          description: "Optional description of what the routine automates.",
        },
        steps: {
          type: Type.STRING,
          description: "JSON array string of {endpoint, payload} step objects for action='save'.",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "desktop_list_windows",
    description: "List all open X11 desktop windows on the user's Kali Linux PC (via wmctrl).",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "desktop_focus_window",
    description: "Focus and bring to front an open X11 window by title or window ID (via wmctrl).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: "Window title substring, e.g. Firefox or MAYRA." },
        id: { type: Type.STRING, description: "Optional hex window ID from desktop_list_windows." },
      },
    },
  },
  {
    name: "desktop_window_control",
    description:
      "Minimize, maximize, unmaximize, restore, focus, or close an open X11/OS window by title or window ID. Closing a window requires confirmed=true.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "One of: minimize, maximize, unmaximize, restore, focus, close.",
        },
        title: { type: Type.STRING, description: "Window title substring (e.g. Firefox)." },
        id: { type: Type.STRING, description: "Optional hex window ID from desktop_list_windows." },
        confirmed: {
          type: Type.BOOLEAN,
          description: "Explicit confirmation required only when action='close'.",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "desktop_close_tab",
    description: "Close the currently focused browser or editor tab (sends Ctrl+W).",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "desktop_close_app",
    description: "Close an open application window by name/title (requires confirmed=true).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        app: { type: Type.STRING, description: "Application or window title substring (e.g. Firefox, Spotify, Code)." },
        confirmed: { type: Type.BOOLEAN, description: "Must be true to close the app window." },
      },
      required: ["app"],
    },
  },
  {
    name: "desktop_volume",
    description:
      "Control or read Kali Linux desktop speaker volume via pactl (get, up, down, mute, unmute, toggle, or set percentage 0-150).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "One of: get, up, down, mute, unmute, toggle, set",
        },
        value: {
          type: Type.NUMBER,
          description: "Step percentage (for up/down) or target volume 0-150 (for set).",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "desktop_media",
    description:
      "Control desktop media players on Kali Linux via playerctl (play_pause, next, prev, play, pause, stop).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "One of: play_pause, next, prev, play, pause, stop",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "desktop_notify",
    description: "Show a desktop notification popup on Kali Linux via notify-send.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        message: { type: Type.STRING, description: "Notification body message." },
        title: { type: Type.STRING, description: "Optional notification title (default MAYRA AI)." },
      },
      required: ["message"],
    },
  },
  {
    name: "desktop_run_shell",
    description:
      "Execute a shell command on the user's Kali Linux PC (requires user confirmation modal AND allow_shell=true in ~/.config/mayra/config.json).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: { type: Type.STRING, description: "Shell command to execute." },
      },
      required: ["command"],
    },
  },
  {
    name: "browser_open",
    description: "Open a public website URL or known site name (e.g. youtube, google, flipkart, github) directly in Playwright Chromium with persistent session.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: { type: Type.STRING, description: "Website URL or known site name." },
        headless: { type: Type.BOOLEAN, description: "Optional: true for background headless mode, false (default) for visible window." },
      },
      required: ["url"],
    },
  },
  {
    name: "browser_click",
    description: "Click a visible, enabled element using DOM/accessibility locator priority (role -> label -> placeholder -> text -> id -> css -> xpath). Never sends screenshots.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        target: { type: Type.STRING, description: "Accessible name, label, button text, ID, CSS selector, or XPath." },
        role: { type: Type.STRING, description: "Optional ARIA role hint (button, link, tab, checkbox)." },
      },
      required: ["target"],
    },
  },
  {
    name: "browser_type",
    description: "Fill/type text into an input field located by role, label, placeholder, ID, CSS, or XPath. Blocks password/OTP/card fields automatically.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        target: { type: Type.STRING, description: "Input accessible name, label, placeholder, ID, CSS selector, or XPath." },
        text: { type: Type.STRING, description: "Text to enter." },
        role: { type: Type.STRING, description: "Optional ARIA role hint (searchbox, textbox)." },
      },
      required: ["target", "text"],
    },
  },
  {
    name: "browser_press",
    description: "Press a keyboard key or shortcut (e.g. Enter, Escape, Tab, Control+l) inside Playwright.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: { type: Type.STRING, description: "Key or shortcut name." },
        target: { type: Type.STRING, description: "Optional target element to focus first." },
      },
      required: ["key"],
    },
  },
  {
    name: "browser_scroll",
    description: "Scroll the active browser page up, down, to top, or to bottom.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        direction: { type: Type.STRING, description: "'down' (default), 'up', 'top', or 'bottom'." },
        amount: { type: Type.INTEGER, description: "Pixel scroll distance (default 600)." },
      },
    },
  },
  {
    name: "browser_extract_text",
    description: "Extract visible text from the page or a specific CSS selector (isolated as untrusted web data).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        selector: { type: Type.STRING, description: "Optional CSS selector or accessible target." },
      },
    },
  },
  {
    name: "browser_get_page_info",
    description: "Inspect active page URL, title, readyState, scroll position, tab count, element counts, and CAPTCHA/OTP flags without screenshots or exposing cookies/tokens.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "browser_get_accessibility_tree",
    description: "Read the page accessibility tree / structured ARIA roles and names for DOM-based navigation.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "browser_get_tabs",
    description: "List all open browser tabs with index, URL, and title.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "browser_switch_tab",
    description: "Switch focus to an open browser tab by index.",
    parameters: {
      type: Type.OBJECT,
      properties: { tab_id: { type: Type.INTEGER, description: "Zero-based tab index." } },
      required: ["tab_id"],
    },
  },
  {
    name: "browser_close_tab",
    description: "Close an open browser tab by index.",
    parameters: {
      type: Type.OBJECT,
      properties: { tab_id: { type: Type.INTEGER, description: "Zero-based tab index." } },
      required: ["tab_id"],
    },
  },
  {
    name: "browser_wait",
    description: "Wait for a load state ('load', 'domcontentloaded', 'networkidle'), 'url:...', 'text:...', or visible CSS selector.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        condition: { type: Type.STRING, description: "Wait condition: load state, url:substring, text:substring, or CSS selector." },
        timeout_ms: { type: Type.INTEGER, description: "Optional timeout in ms (default 8000)." },
      },
      required: ["condition"],
    },
  },
  {
    name: "browser_screenshot",
    description: "FALLBACK ONLY: Capture a PNG screenshot of the browser page when DOM-based inspection cannot identify an element.",
    parameters: {
      type: Type.OBJECT,
      properties: { full_page: { type: Type.BOOLEAN, description: "Optional: capture full scrollable page." } },
    },
  },
  {
    name: "browser_execute_task",
    description: "Plan and execute a natural-language browser task deterministically using DOM-first Playwright actions without per-step screenshot LLM calls.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        task: { type: Type.STRING, description: "Natural language task (English or Hinglish)." },
        headless: { type: Type.BOOLEAN, description: "Optional: run in headless mode." },
      },
      required: ["task"],
    },
  },
];

function toJsonSchemaType(t: unknown): string {
  if (t === Type.NUMBER) return "number";
  if (t === Type.INTEGER) return "integer";
  if (t === Type.BOOLEAN) return "boolean";
  return "string";
}

export const GROQ_DESKTOP_TOOLS = DESKTOP_TOOL_DECLARATIONS.map((fn) => ({
  type: "function" as const,
  function: {
    name: fn.name,
    description: fn.description,
    parameters: {
      type: "object",
      properties: Object.fromEntries(
        Object.entries(fn.parameters?.properties || {}).map(([k, v]) => [
          k,
          {
            type: toJsonSchemaType(v.type),
            description: v.description,
          },
        ])
      ),
      required: fn.parameters?.required || [],
    },
  },
}));

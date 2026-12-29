// MAYRA AI — 1,000+ UNIQUE Executable Voice-Activated Features & Instant Command Engine
// Every single feature has unique title & voice trigger phrases (English + Hinglish) with ZERO duplicates,
// executing directly (instant JS utility, weather/season switch, Hunter FX, visual cards, Japan N5,
// YouTube/Media, browser launch, Linux Desktop Helper command, or structured AI prompt).

import { EXTRA_VOICE_SEEDS_480 } from "./extraVoiceFeatures480";

export type Power500Category =
  | "all"
  | "linux"
  | "terminal"
  | "media"
  | "browser"
  | "files"
  | "weather"
  | "hunter"
  | "productivity"
  | "calculators"
  | "dev_cyber"
  | "voice_system"
  | "ai_prompts";

export type Power500ActionKind =
  | "desktop_app"
  | "desktop_media"
  | "desktop_volume"
  | "desktop_shell"
  | "desktop_key"
  | "desktop_organize"
  | "youtube_play"
  | "open_url"
  | "weather_mode"
  | "hunter_toggle"
  | "hunter_fx"
  | "voice_action"
  | "navigate"
  | "instant_reply"
  | "ai_prompt";

export interface PowerFeature500 {
  id: string;
  num: number;
  title: string;
  desc: string;
  category: Exclude<Power500Category, "all">;
  voiceTriggers: string[];
  kind: Power500ActionKind;
  payload: string;
  speakAck?: string;
}

export const POWER_500_CATEGORIES: Array<{ id: Power500Category; label: string }> = [
  { id: "all", label: "All 1,000" },
  { id: "linux", label: "Linux Apps" },
  { id: "terminal", label: "Terminal & Dev" },
  { id: "media", label: "Music & Media" },
  { id: "browser", label: "Browser & Web" },
  { id: "files", label: "Files & System" },
  { id: "weather", label: "Seasons & FX" },
  { id: "hunter", label: "Hunter Horror" },
  { id: "productivity", label: "Productivity" },
  { id: "calculators", label: "Calc & Convert" },
  { id: "dev_cyber", label: "Cyber & Coding" },
  { id: "voice_system", label: "Voice & Core" },
  { id: "ai_prompts", label: "Smart AI" },
];

type Seed = [
  title: string,
  desc: string,
  triggers: string[],
  kind: Power500ActionKind,
  payload: string,
  ack?: string,
];

function expandGroup(
  prefix: string,
  category: Exclude<Power500Category, "all">,
  seeds: Seed[]
): Omit<PowerFeature500, "num">[] {
  return seeds.map(([title, desc, voiceTriggers, kind, payload, speakAck], idx) => ({
    id: `${prefix}_${idx + 1}`,
    title,
    desc,
    category,
    voiceTriggers,
    kind,
    payload,
    speakAck,
  }));
}

// 1. Linux Desktop Apps & Window Automation (45 real features)
const LINUX_APPS: Seed[] = [
  ["Open Firefox", "Launch Firefox browser on Linux", ["open firefox", "firefox kholo", "launch firefox"], "desktop_app", "firefox", "Opening Firefox."],
  ["Open Chrome", "Launch Google Chrome", ["open chrome", "chrome kholo", "launch chrome"], "desktop_app", "google-chrome", "Opening Chrome."],
  ["Open Chromium", "Launch Chromium browser", ["open chromium", "chromium kholo"], "desktop_app", "chromium", "Opening Chromium."],
  ["Open Brave", "Launch Brave browser", ["open brave", "brave kholo"], "desktop_app", "brave-browser", "Opening Brave."],
  ["Open VS Code", "Launch Visual Studio Code", ["open vscode", "open vs code", "code editor kholo"], "desktop_app", "code", "Opening VS Code."],
  ["Open Terminal", "Launch Linux Terminal", ["open terminal", "terminal kholo", "launch terminal"], "desktop_app", "qterminal", "Opening terminal."],
  ["Open Files", "Open File Manager", ["open files", "file manager kholo", "files kholo"], "desktop_app", "thunar", "Opening file manager."],
  ["Open Downloads", "Open Downloads folder", ["open downloads", "downloads kholo", "downloads folder"], "desktop_shell", "xdg-open ~/Downloads", "Opening Downloads."],
  ["Open Desktop Folder", "Open Desktop directory", ["open desktop folder", "desktop files kholo"], "desktop_shell", "xdg-open ~/Desktop", "Opening Desktop folder."],
  ["Open Documents", "Open Documents folder", ["open documents", "documents kholo"], "desktop_shell", "xdg-open ~/Documents", "Opening Documents."],
  ["Open Pictures", "Open Pictures folder", ["open pictures", "photos folder kholo"], "desktop_shell", "xdg-open ~/Pictures", "Opening Pictures."],
  ["Open Videos Folder", "Open Videos folder", ["open videos folder", "videos folder kholo"], "desktop_shell", "xdg-open ~/Videos", "Opening Videos."],
  ["Open Music Folder", "Open Music folder", ["open music folder", "music folder kholo"], "desktop_shell", "xdg-open ~/Music", "Opening Music folder."],
  ["Open Home Folder", "Open Linux home directory", ["open home folder", "home directory kholo"], "desktop_shell", "xdg-open ~", "Opening Home folder."],
  ["Open Calculator", "Launch system calculator", ["open calculator", "calculator kholo"], "desktop_app", "galculator", "Opening Calculator."],
  ["Open Text Editor", "Launch mousepad/gedit editor", ["open notepad", "open text editor", "editor kholo"], "desktop_app", "mousepad", "Opening text editor."],
  ["Open Task Manager", "Open system monitor / htop", ["open task manager", "task manager kholo", "system monitor"], "desktop_shell", "x-terminal-emulator -e htop", "Opening system monitor."],
  ["Open Settings App", "Launch Linux settings", ["open linux settings", "system settings kholo"], "desktop_app", "xfce4-settings-manager", "Opening system settings."],
  ["Open Audio Mixer", "Launch PulseAudio/PipeWire mixer", ["open audio mixer", "sound settings kholo", "pavucontrol"], "desktop_app", "pavucontrol", "Opening sound mixer."],
  ["Open Burp Suite", "Launch Burp Suite security tool", ["open burp", "open burpsuite", "burp suite kholo"], "desktop_app", "burpsuite", "Launching Burp Suite."],
  ["Open Wireshark", "Launch Wireshark analyzer", ["open wireshark", "wireshark kholo"], "desktop_app", "wireshark", "Launching Wireshark."],
  ["Open Metasploit", "Open terminal with msfconsole", ["open metasploit", "msfconsole kholo"], "desktop_shell", "x-terminal-emulator -e msfconsole", "Launching Metasploit."],
  ["Open VLC Player", "Launch VLC media player", ["open vlc", "vlc kholo"], "desktop_app", "vlc", "Opening VLC."],
  ["Open GIMP", "Launch GIMP image editor", ["open gimp", "gimp kholo"], "desktop_app", "gimp", "Opening GIMP."],
  ["Open LibreOffice", "Launch LibreOffice suite", ["open libreoffice", "open office", "libreoffice kholo"], "desktop_app", "libreoffice", "Opening LibreOffice."],
  ["Open Obsidian", "Launch Obsidian notes", ["open obsidian", "obsidian kholo"], "desktop_app", "obsidian", "Opening Obsidian."],
  ["Open Discord", "Launch Discord desktop app", ["open discord", "discord kholo"], "desktop_app", "discord", "Opening Discord."],
  ["Open Telegram", "Launch Telegram desktop", ["open telegram", "telegram kholo"], "desktop_app", "telegram-desktop", "Opening Telegram."],
  ["Open Spotify App", "Launch Spotify desktop", ["open spotify app", "spotify desktop kholo"], "desktop_app", "spotify", "Opening Spotify."],
  ["Open Bluetooth Manager", "Launch Bluetooth settings", ["open bluetooth", "bluetooth kholo"], "desktop_app", "blueman-manager", "Opening Bluetooth manager."],
  ["Switch Window", "Alt+Tab to previous window", ["switch window", "next window", "alt tab", "window badlo"], "desktop_key", "alt+Tab", "Switching window."],
  ["Show Desktop", "Minimize all windows", ["show desktop", "minimize all", "sab minimize karo"], "desktop_key", "Super_L+d", "Showing desktop."],
  ["Close Active Window", "Send Alt+F4 to active window", ["close window", "window band karo", "close active app"], "desktop_key", "alt+F4", "Closing active window."],
  ["Maximize Window", "Maximize current window", ["maximize window", "fullscreen window", "window bada karo"], "desktop_key", "alt+F10", "Maximizing window."],
  ["New Browser Tab", "Open new tab (Ctrl+T)", ["new tab", "naya tab kholo"], "desktop_key", "ctrl+t", "Opening new tab."],
  ["Close Browser Tab", "Close current tab (Ctrl+W)", ["close tab", "tab band karo"], "desktop_key", "ctrl+w", "Closing tab."],
  ["Reopen Closed Tab", "Restore last closed tab", ["reopen tab", "restore tab", "band tab wapas lao"], "desktop_key", "ctrl+shift+t", "Reopening closed tab."],
  ["Refresh Page", "Reload browser tab (Ctrl+R)", ["refresh page", "reload page", "page refresh karo"], "desktop_key", "ctrl+r", "Refreshing page."],
  ["Scroll Down", "Scroll down active window", ["scroll down", "niche scroll karo"], "desktop_key", "Page_Down", "Scrolling down."],
  ["Scroll Up", "Scroll up active window", ["scroll up", "upar scroll karo"], "desktop_key", "Page_Up", "Scrolling up."],
  ["Copy Selection", "Send Ctrl+C", ["copy this", "copy selection", "copy karo"], "desktop_key", "ctrl+c", "Copied."],
  ["Paste Clipboard", "Send Ctrl+V", ["paste here", "paste karo", "clipboard paste"], "desktop_key", "ctrl+v", "Pasted."],
  ["Select All", "Send Ctrl+A", ["select all", "sab select karo"], "desktop_key", "ctrl+a", "Selected all."],
  ["Undo Action", "Send Ctrl+Z", ["undo", "undo karo", "wapas karo"], "desktop_key", "ctrl+z", "Undone."],
  ["Lock Screen", "Lock Linux desktop session", ["lock screen", "pc lock karo", "screen lock"], "desktop_shell", "loginctl lock-session", "Locking screen."],
];

// 2. Terminal & DevOps Automation (50 real commands)
const TERMINAL_CMDS: Seed[] = [
  ["System Update", "Run apt update in terminal", ["update linux", "apt update", "system update karo"], "desktop_shell", "x-terminal-emulator -e bash -c 'sudo apt update; read -p \"Press Enter\"'", "Starting system update."],
  ["Check IP Address", "Show local IP addresses", ["my ip", "ip address dikhao", "show ip"], "desktop_shell", "ip -br a", "Checking IP address."],
  ["Check Disk Space", "Show disk usage with df -h", ["disk space", "storage check karo", "df h"], "desktop_shell", "df -h", "Checking disk space."],
  ["Check RAM Usage", "Show memory with free -h", ["ram usage", "memory check karo", "free ram"], "desktop_shell", "free -h", "Checking memory usage."],
  ["Check CPU Info", "Show CPU model & cores", ["cpu info", "processor info", "cpu details"], "desktop_shell", "lscpu | head -n 20", "Checking CPU info."],
  ["Check Uptime", "Show system uptime", ["system uptime", "pc kab se chalu hai", "uptime"], "desktop_shell", "uptime -p", "Checking uptime."],
  ["List Active Ports", "Inspect listening sockets", ["open ports", "listening ports", "ss tulnp"], "desktop_shell", "ss -tulnp", "Checking open ports."],
  ["Ping Google", "Test internet latency", ["ping google", "internet check karo", "check ping"], "desktop_shell", "ping -c 4 8.8.8.8", "Pinging Google DNS."],
  ["Top Processes", "List highest CPU processes", ["top processes", "heavy apps dikhao"], "desktop_shell", "ps aux --sort=-%cpu | head -n 12", "Listing top processes."],
  ["Battery Status", "Check laptop battery level", ["battery status", "battery kitni hai", "check battery"], "desktop_shell", "upower -i $(upower -e | grep BAT | head -n1) 2>/dev/null || acpi -b", "Checking battery."],
  ["Wi-Fi Status", "Show active Wi-Fi info", ["wifi status", "wifi check karo", "network name"], "desktop_shell", "nmcli device status", "Checking Wi-Fi."],
  ["Restart Network", "Restart NetworkManager", ["restart wifi", "restart network", "network restart karo"], "desktop_shell", "nmcli networking off && sleep 1 && nmcli networking on", "Restarting network."],
  ["Git Status", "Check git status in repo", ["git status", "repo status"], "desktop_shell", "git status -s", "Checking git status."],
  ["Git Log", "Show last 10 commits", ["git log", "last commits", "recent commits"], "desktop_shell", "git log -n 10 --oneline", "Checking git history."],
  ["Docker Containers", "List running Docker containers", ["docker ps", "running containers", "docker check"], "desktop_shell", "docker ps", "Checking Docker containers."],
  ["Docker Images", "List local Docker images", ["docker images", "show docker images"], "desktop_shell", "docker images", "Listing Docker images."],
  ["Node Version", "Print Node.js version", ["node version", "check node"], "desktop_shell", "node -v && npm -v", "Checking Node version."],
  ["Python Version", "Print Python version", ["python version", "check python"], "desktop_shell", "python3 --version", "Checking Python version."],
  ["List Downloads", "List files in ~/Downloads", ["list downloads", "downloads mein kya hai"], "desktop_shell", "ls -lh ~/Downloads | head -n 30", "Listing Downloads."],
  ["List Desktop", "List files in ~/Desktop", ["list desktop", "desktop mein kya hai"], "desktop_shell", "ls -lh ~/Desktop", "Listing Desktop."],
  ["Clear Thumbnail Cache", "Clean old thumbnail cache", ["clean cache", "clear thumbnails", "cache saaf karo"], "desktop_shell", "rm -rf ~/.cache/thumbnails/* && echo Done", "Cleared thumbnail cache."],
  ["Screenshot Fullscreen", "Take screenshot to Pictures", ["take screenshot", "screenshot lo", "capture screen"], "desktop_shell", "xfce4-screenshooter -f -s ~/Pictures/mayra_$(date +%s).png || scrot ~/Pictures/mayra_$(date +%s).png", "Screenshot captured."],
  ["Date & Calendar", "Print current month calendar", ["show calendar", "calendar dikhao", "cal"], "desktop_shell", "cal", "Showing calendar."],
  ["Kernel Version", "Print uname -a info", ["kernel version", "linux version", "os info"], "desktop_shell", "uname -a", "Checking Linux version."],
  ["Whoami Info", "Show current user & groups", ["whoami", "current user", "kaun login hai"], "desktop_shell", "id", "Checking current user."],
  ["USB Devices", "List connected USB devices", ["list usb", "usb devices", "lsusb"], "desktop_shell", "lsusb", "Listing USB devices."],
  ["PCI Hardware", "List PCI devices", ["list hardware", "gpu info", "lspci"], "desktop_shell", "lspci | head -n 20", "Checking PCI hardware."],
  ["Audio Devices", "List PipeWire/Pulse sinks", ["list audio devices", "speakers list"], "desktop_shell", "pactl list short sinks", "Listing audio devices."],
  ["Temp Folder Size", "Check /tmp disk usage", ["check tmp", "temp folder size"], "desktop_shell", "du -sh /tmp 2>/dev/null", "Checking temp size."],
  ["Open Terminal with Python", "Open interactive Python shell", ["open python terminal", "run python shell"], "desktop_shell", "x-terminal-emulator -e python3", "Opening Python shell."],
  ["Open Terminal with Node", "Open interactive Node REPL", ["open node terminal", "run node shell"], "desktop_shell", "x-terminal-emulator -e node", "Opening Node REPL."],
  ["Open Terminal with Nmap", "Open terminal ready for Nmap", ["open nmap terminal", "nmap info"], "desktop_shell", "nmap --version", "Checking Nmap version."],
  ["Check Public IP", "Fetch public IP via curl", ["public ip", "external ip", "mera public ip"], "desktop_shell", "curl -sS https://api.ipify.org", "Checking public IP."],
  ["Check DNS Config", "Read resolv.conf", ["check dns", "dns servers"], "desktop_shell", "cat /etc/resolv.conf", "Checking DNS."],
  ["Check Mounted Drives", "List mounted filesystems", ["mounted drives", "lsblk", "hard drives"], "desktop_shell", "lsblk -o NAME,SIZE,TYPE,MOUNTPOINT", "Listing drives."],
  ["Check Firewall Status", "Inspect ufw firewall status", ["firewall status", "check firewall", "ufw status"], "desktop_shell", "sudo -n ufw status 2>/dev/null || echo Run with sudo in terminal", "Checking firewall."],
  ["Count Files Downloads", "Count items in Downloads", ["count downloads", "downloads kitni files"], "desktop_shell", "find ~/Downloads -maxdepth 1 -type f | wc -l", "Counting Downloads."],
  ["Largest Downloads", "Find top 10 largest files", ["biggest downloads", "heavy files downloads"], "desktop_shell", "du -sh ~/Downloads/* 2>/dev/null | sort -hr | head -n 10", "Finding largest files."],
  ["Start Bluetooth Service", "Unblock Bluetooth radio", ["enable bluetooth", "bluetooth on karo"], "desktop_shell", "rfkill unblock bluetooth", "Bluetooth enabled."],
  ["Turn Off Wi-Fi", "Disable Wi-Fi radio", ["wifi off", "wifi band karo"], "desktop_shell", "nmcli radio wifi off", "Wi-Fi disabled."],
  ["Turn On Wi-Fi", "Enable Wi-Fi radio", ["wifi on", "wifi chalu karo"], "desktop_shell", "nmcli radio wifi on", "Wi-Fi enabled."],
  ["Check Services", "List running systemd services", ["running services", "active services"], "desktop_shell", "systemctl list-units --type=service --state=running | head -n 20", "Checking services."],
  ["Check Failed Services", "List failed systemd units", ["failed services", "error services"], "desktop_shell", "systemctl --failed", "Checking failed services."],
  ["Check Env Path", "Print PATH entries", ["show path", "env path"], "desktop_shell", "echo $PATH", "Showing PATH."],
  ["Generate SSH Key Hint", "Show safe ssh-keygen command", ["ssh key command", "ssh key kaise banate hain"], "instant_reply", "Run in terminal: `ssh-keygen -t ed25519 -C \"your_email@example.com\"`", "SSH key command shared."],
  ["Check Docker Compose", "Check compose version", ["docker compose version"], "desktop_shell", "docker compose version", "Checking Docker Compose."],
  ["List Crontabs", "Inspect scheduled user crons", ["list cron", "scheduled jobs", "crontab"], "desktop_shell", "crontab -l 2>/dev/null || echo No user cron", "Checking crontab."],
  ["Check Hostname", "Display Linux hostname", ["hostname", "computer name"], "desktop_shell", "hostname", "Checking hostname."],
  ["Suspend PC", "Put computer to sleep", ["sleep pc", "suspend pc", "pc sleep karo"], "desktop_shell", "systemctl suspend", "Suspending PC."],
  ["Open Root Terminal", "Launch fresh terminal window", ["new terminal", "ek aur terminal kholo"], "desktop_shell", "x-terminal-emulator &", "Opening another terminal."],
];

// 3. Music, YouTube & Background Media Controls (45 real features)
const MEDIA_CMDS: Seed[] = [
  ["Next Song", "Skip to next track in background (playerctl/YouTube)", ["next song", "next track", "agla gaana", "change song", "song change karo", "next play karo", "agla song"], "desktop_media", "next", "Skipping to next song."],
  ["Previous Song", "Play previous track", ["previous song", "prev song", "pichla gaana", "last song"], "desktop_media", "previous", "Playing previous song."],
  ["Pause Music", "Pause active player", ["pause song", "pause music", "gaana roko", "pause"], "desktop_media", "pause", "Music paused."],
  ["Resume Music", "Resume active player", ["resume song", "resume music", "gaana chalu karo", "continue playing"], "desktop_media", "play", "Resuming music."],
  ["Play / Pause Toggle", "Toggle media playback", ["toggle music", "play pause"], "desktop_media", "play-pause", "Toggled playback."],
  ["Stop Music", "Stop background media", ["stop music", "stop song", "gaana band karo"], "desktop_media", "stop", "Stopped music."],
  ["Volume Up", "Increase volume +10%", ["volume up", "awaz badhao", "sound badhao", "louder"], "desktop_volume", "up", "Volume increased."],
  ["Volume Down", "Decrease volume -10%", ["volume down", "awaz kam karo", "sound kam karo", "quieter"], "desktop_volume", "down", "Volume lowered."],
  ["Volume Max", "Set volume to 100%", ["volume max", "full volume", "volume 100"], "desktop_volume", "100", "Volume set to max."],
  ["Volume 50%", "Set volume to 50%", ["volume 50", "half volume", "aadha volume"], "desktop_volume", "50", "Volume set to 50 percent."],
  ["Mute Audio", "Toggle system mute", ["mute", "mute audio", "chup karo system", "unmute"], "desktop_volume", "toggle", "Audio mute toggled."],
  ["Play Suzume", "Launch Suzume song on YouTube", ["play suzume", "suzume song", "suzume bajao"], "youtube_play", "Suzume RADWIMPS official song", "Playing Suzume."],
  ["Play Kesariya", "Play Kesariya song", ["play kesariya", "kesariya bajao"], "youtube_play", "Kesariya Brahmastra song", "Playing Kesariya."],
  ["Play Lo-Fi Beats", "Play chill coding lo-fi stream", ["play lofi", "play lo-fi", "coding music", "chill beats"], "youtube_play", "lofi hip hop beats study chill", "Playing Lo-Fi beats."],
  ["Play Tum Hi Ho", "Play Tum Hi Ho", ["play tum hi ho", "tum hi ho song"], "youtube_play", "Tum Hi Ho Aashiqui 2 song", "Playing Tum Hi Ho."],
  ["Play Believer", "Play Imagine Dragons Believer", ["play believer", "believer song"], "youtube_play", "Imagine Dragons Believer", "Playing Believer."],
  ["Play Alan Walker Faded", "Play Faded", ["play faded", "faded song"], "youtube_play", "Alan Walker Faded", "Playing Faded."],
  ["Play Shape of You", "Play Shape of You", ["play shape of you"], "youtube_play", "Ed Sheeran Shape of You", "Playing Shape of You."],
  ["Play Starboy", "Play The Weeknd Starboy", ["play starboy"], "youtube_play", "The Weeknd Starboy", "Playing Starboy."],
  ["Play Blinding Lights", "Play Blinding Lights", ["play blinding lights"], "youtube_play", "The Weeknd Blinding Lights", "Playing Blinding Lights."],
  ["Play Hanuman Chalisa", "Play Hanuman Chalisa", ["play hanuman chalisa", "hanuman chalisa bajao"], "youtube_play", "Hanuman Chalisa Hariharan", "Playing Hanuman Chalisa."],
  ["Play Phonk Music", "Play high-energy phonk mix", ["play phonk", "gym phonk", "phonk bajao"], "youtube_play", "phonk gym workout mix", "Playing phonk mix."],
  ["Play Anime Openings", "Play top anime opening mix", ["play anime songs", "anime opening mix"], "youtube_play", "best anime opening mix", "Playing anime openings."],
  ["Play Rain Sounds", "Play natural rain sleep ambience", ["play rain sound", "barish ki awaz"], "youtube_play", "heavy monsoon rain thunder ambience", "Playing rain sounds."],
  ["Play Horror Ambience", "Play dark creepy soundtrack", ["play horror music", "darawna music"], "youtube_play", "dark horror ambience creepy sound", "Playing dark ambience."],
  ["Play Arijit Singh Mix", "Play Arijit Singh hits", ["play arijit singh", "arijit singh songs"], "youtube_play", "Arijit Singh best songs playlist", "Playing Arijit Singh."],
  ["Play Seedhe Maut", "Play Seedhe Maut rap", ["play seedhe maut", "desi hip hop"], "youtube_play", "Seedhe Maut best songs", "Playing Seedhe Maut."],
  ["Play Yo Yo Honey Singh", "Play Honey Singh classics", ["play honey singh", "honey singh songs"], "youtube_play", "Yo Yo Honey Singh hit songs", "Playing Honey Singh."],
  ["Play Eminem", "Play Eminem hits", ["play eminem", "eminem songs"], "youtube_play", "Eminem Lose Yourself", "Playing Eminem."],
  ["Play Japanese City Pop", "Play retro Tokyo City Pop", ["play city pop", "japanese music"], "youtube_play", "Japanese city pop playlist", "Playing Japanese City Pop."],
  ["Play Interstellar Theme", "Play Hans Zimmer soundtrack", ["play interstellar", "hans zimmer"], "youtube_play", "Interstellar Main Theme Hans Zimmer", "Playing Interstellar theme."],
  ["Play Synthwave", "Play cyberpunk nightwave mix", ["play synthwave", "cyberpunk music"], "youtube_play", "dark cyberpunk synthwave mix", "Playing synthwave."],
  ["Play Piano Relax", "Play calm piano music", ["play piano", "relaxing piano"], "youtube_play", "calm relaxing piano study music", "Playing relaxing piano."],
  ["Play Guitar Acoustic", "Play acoustic guitar covers", ["play guitar", "acoustic music"], "youtube_play", "acoustic guitar peaceful covers", "Playing guitar."],
  ["Play 90s Bollywood", "Play evergreen Hindi classics", ["play 90s songs", "purane gaane"], "youtube_play", "90s Bollywood evergreen songs", "Playing 90s Bollywood."],
  ["Play Punjabi Hits", "Play trending Punjabi tracks", ["play punjabi songs", "punjabi gaane"], "youtube_play", "latest Punjabi hit songs", "Playing Punjabi hits."],
  ["Play Workout Pump", "Play intense workout playlist", ["play workout music", "gym music"], "youtube_play", "best gym workout hype music", "Playing workout music."],
  ["Play Motivation Speech", "Play Hindi/English motivation", ["play motivation", "motivation video"], "youtube_play", "powerful study motivation speech", "Playing motivation."],
  ["Play Meditation Music", "Play 432Hz calm meditation", ["play meditation", "calm music"], "youtube_play", "432hz deep calm meditation music", "Playing meditation music."],
  ["Play Fl Studio Trap Beats", "Play hard trap instrumentals", ["play trap beat", "instrumental beat"], "youtube_play", "dark trap instrumental beat", "Playing trap beats."],
  ["Seek Forward 10s", "Skip forward in player", ["forward 10", "aage badhao", "skip 10"], "desktop_key", "Right", "Skipped forward."],
  ["Seek Back 10s", "Rewind 10s in player", ["rewind 10", "peeche karo", "back 10"], "desktop_key", "Left", "Rewound."],
  ["Fullscreen Video", "Toggle video fullscreen (F)", ["fullscreen video", "full screen karo"], "desktop_key", "f", "Toggled fullscreen."],
  ["Captions Toggle", "Toggle YouTube captions (C)", ["toggle captions", "subtitles on"], "desktop_key", "c", "Toggled captions."],
  ["Theater Mode", "Toggle YouTube theater mode (T)", ["theater mode", "bada player"], "desktop_key", "t", "Toggled theater mode."],
];

// 4. Browser & Web Launchers (40 real sites)
const WEB_SITES: Seed[] = [
  ["Open YouTube", "Open YouTube home", ["open youtube", "youtube kholo"], "open_url", "https://www.youtube.com", "Opening YouTube."],
  ["Open GitHub", "Open GitHub repositories", ["open github", "github kholo"], "open_url", "https://github.com", "Opening GitHub."],
  ["Open Gmail", "Open Gmail inbox", ["open gmail", "gmail kholo", "email kholo"], "open_url", "https://mail.google.com", "Opening Gmail."],
  ["Open Google", "Open Google Search", ["open google", "google kholo"], "open_url", "https://www.google.com", "Opening Google."],
  ["Open Google Drive", "Open Drive cloud storage", ["open drive", "google drive kholo"], "open_url", "https://drive.google.com", "Opening Google Drive."],
  ["Open Google Docs", "Open Docs editor", ["open docs", "google docs kholo"], "open_url", "https://docs.google.com", "Opening Google Docs."],
  ["Open Google Sheets", "Open Sheets", ["open sheets", "google sheets kholo"], "open_url", "https://sheets.google.com", "Opening Google Sheets."],
  ["Open Google Calendar", "Open Calendar", ["open calendar", "google calendar kholo"], "open_url", "https://calendar.google.com", "Opening Google Calendar."],
  ["Open Google Maps", "Open Maps", ["open maps", "google maps kholo"], "open_url", "https://maps.google.com", "Opening Google Maps."],
  ["Open WhatsApp Web", "Open WhatsApp Web", ["open whatsapp", "whatsapp kholo"], "open_url", "https://web.whatsapp.com", "Opening WhatsApp Web."],
  ["Open Spotify Web", "Open Spotify Web Player", ["open spotify", "spotify kholo"], "open_url", "https://open.spotify.com", "Opening Spotify."],
  ["Open ChatGPT", "Open ChatGPT web", ["open chatgpt", "chatgpt kholo"], "open_url", "https://chatgpt.com", "Opening ChatGPT."],
  ["Open Flipkart", "Open Flipkart India", ["open flipkart", "flipkart kholo"], "open_url", "https://www.flipkart.com", "Opening Flipkart."],
  ["Open Amazon", "Open Amazon India", ["open amazon", "amazon kholo"], "open_url", "https://www.amazon.in", "Opening Amazon."],
  ["Open Stack Overflow", "Open Stack Overflow", ["open stackoverflow", "stack overflow kholo"], "open_url", "https://stackoverflow.com", "Opening Stack Overflow."],
  ["Open LinkedIn", "Open LinkedIn", ["open linkedin", "linkedin kholo"], "open_url", "https://www.linkedin.com", "Opening LinkedIn."],
  ["Open Instagram", "Open Instagram", ["open instagram", "instagram kholo", "insta kholo"], "open_url", "https://www.instagram.com", "Opening Instagram."],
  ["Open X / Twitter", "Open X", ["open twitter", "open x", "twitter kholo"], "open_url", "https://x.com", "Opening X."],
  ["Open Reddit", "Open Reddit", ["open reddit", "reddit kholo"], "open_url", "https://www.reddit.com", "Opening Reddit."],
  ["Open Netflix", "Open Netflix", ["open netflix", "netflix kholo"], "open_url", "https://www.netflix.com", "Opening Netflix."],
  ["Open Prime Video", "Open Amazon Prime Video", ["open prime", "prime video kholo"], "open_url", "https://www.primevideo.com", "Opening Prime Video."],
  ["Open Hotstar", "Open JioHotstar", ["open hotstar", "hotstar kholo"], "open_url", "https://www.hotstar.com", "Opening Hotstar."],
  ["Open Wikipedia", "Open Wikipedia", ["open wikipedia", "wiki kholo"], "open_url", "https://www.wikipedia.org", "Opening Wikipedia."],
  ["Open Vercel", "Open Vercel dashboard", ["open vercel", "vercel kholo"], "open_url", "https://vercel.com", "Opening Vercel."],
  ["Open Cloudflare", "Open Cloudflare dashboard", ["open cloudflare"], "open_url", "https://dash.cloudflare.com", "Opening Cloudflare."],
  ["Open Kaggle", "Open Kaggle ML platform", ["open kaggle"], "open_url", "https://www.kaggle.com", "Opening Kaggle."],
  ["Open HuggingFace", "Open Hugging Face", ["open huggingface", "hugging face kholo"], "open_url", "https://huggingface.co", "Opening Hugging Face."],
  ["Open LeetCode", "Open LeetCode practice", ["open leetcode", "leetcode kholo"], "open_url", "https://leetcode.com", "Opening LeetCode."],
  ["Open HackTheBox", "Open Hack The Box", ["open hackthebox", "htb kholo"], "open_url", "https://app.hackthebox.com", "Opening Hack The Box."],
  ["Open TryHackMe", "Open TryHackMe labs", ["open tryhackme", "thm kholo"], "open_url", "https://tryhackme.com", "Opening TryHackMe."],
  ["Open PortSwigger", "Open Web Security Academy", ["open portswigger", "burp academy"], "open_url", "https://portswigger.net/web-security", "Opening PortSwigger."],
  ["Open MDN Docs", "Open Mozilla Web Docs", ["open mdn", "mdn docs"], "open_url", "https://developer.mozilla.org", "Opening MDN."],
  ["Open Excalidraw", "Open whiteboard drawing", ["open excalidraw", "whiteboard kholo"], "open_url", "https://excalidraw.com", "Opening Excalidraw."],
  ["Open Notion", "Open Notion workspace", ["open notion", "notion kholo"], "open_url", "https://www.notion.so", "Opening Notion."],
  ["Open Figma", "Open Figma design tool", ["open figma", "figma kholo"], "open_url", "https://www.figma.com", "Opening Figma."],
  ["Open Canva", "Open Canva", ["open canva", "canva kholo"], "open_url", "https://www.canva.com", "Opening Canva."],
  ["Open Speedtest", "Test internet speed", ["speed test", "internet speed check"], "open_url", "https://fast.com", "Opening speed test."],
  ["Open Google Translate", "Open Translate", ["open translate", "translator kholo"], "open_url", "https://translate.google.com", "Opening Translate."],
  ["Open Unsplash", "Open free HD photos", ["open unsplash"], "open_url", "https://unsplash.com", "Opening Unsplash."],
  ["Open News India", "Open Google News India", ["open news", "aaj ki news", "news dikhao"], "open_url", "https://news.google.com", "Opening News."],
];

// 5. Files & Organizer Actions (30)
const FILE_CMDS: Seed[] = [
  ["Organize Downloads", "Auto-sort Downloads into Images/Docs/Apps/Videos", ["organize downloads", "downloads organize karo", "sort downloads"], "desktop_organize", "~/Downloads", "Organizing Downloads."],
  ["Organize Desktop", "Auto-sort cluttered Desktop files", ["organize desktop", "desktop organize karo", "clean desktop"], "desktop_organize", "~/Desktop", "Organizing Desktop."],
  ["Organize Documents", "Sort Documents by file type", ["organize documents", "documents sort karo"], "desktop_organize", "~/Documents", "Organizing Documents."],
  ["Find PDFs", "Find PDFs in Home/Downloads", ["find pdfs", "pdf dhoondo"], "desktop_shell", "find ~/Downloads ~/Documents -iname '*.pdf' 2>/dev/null | head -n 30", "Searching PDFs."],
  ["Find ZIP Archives", "Find compressed archives", ["find zips", "zip files dhoondo"], "desktop_shell", "find ~/Downloads -iname '*.zip' -o -iname '*.tar.gz' 2>/dev/null | head -n 20", "Searching archives."],
  ["Find Images", "Find recent images", ["find images", "images dhoondo"], "desktop_shell", "find ~/Pictures ~/Downloads -maxdepth 2 -iregex '.*\\.(png|jpg|jpeg|webp)' 2>/dev/null | head -n 30", "Searching images."],
  ["Find Videos", "Find video files", ["find videos", "videos dhoondo"], "desktop_shell", "find ~/Videos ~/Downloads -maxdepth 2 -iregex '.*\\.(mp4|mkv|webm)' 2>/dev/null | head -n 20", "Searching videos."],
  ["Find Python Scripts", "Find .py scripts", ["find python files", "py files dhoondo"], "desktop_shell", "find ~ -maxdepth 3 -iname '*.py' 2>/dev/null | head -n 30", "Searching Python files."],
  ["Open Files Hub", "Open MAYRA Files page", ["open files hub", "mayra files"], "navigate", "files", "Opening Files Hub."],
  ["Open Projects Hub", "Open Projects page", ["open projects", "projects dikhao"], "navigate", "projects", "Opening Projects."],
  ["Open Memory Hub", "Open persistent Memory", ["open memory", "memory dikhao"], "navigate", "memory", "Opening Memory."],
  ["Open Chat History", "Open past chats", ["open history", "chat history dikhao", "purani chats"], "navigate", "history", "Opening Chat History."],
  ["Open Mission Control", "Open Mission Control", ["open mission control", "mission control"], "navigate", "mission_control", "Opening Mission Control."],
  ["Open MAYRA Brain", "Open Brain settings", ["open brain", "mayra brain"], "navigate", "brain", "Opening MAYRA Brain."],
  ["Open Multi-Agent Hub", "Open Multi-Agent view", ["open agents", "multi agent"], "navigate", "agents_hub", "Opening Multi-Agent Hub."],
  ["Open Plugins", "Open Plugins manager", ["open plugins", "plugins dikhao"], "navigate", "plugins", "Opening Plugins."],
  ["Open Maps View", "Open interactive maps", ["open map view", "maps page"], "navigate", "maps", "Opening Maps."],
  ["Open Settings", "Open Settings page", ["open settings", "settings kholo"], "navigate", "settings", "Opening Settings."],
  ["Open Docs & Guide", "Open Documentation Hub", ["open docs guide", "help guide", "documentation"], "navigate", "docs", "Opening Docs."],
  ["Open Linux Desktop Page", "Open Linux automation view", ["open linux page", "linux dashboard"], "navigate", "linux", "Opening Linux Desktop."],
  ["Open Learning Center", "Open Learning Center", ["open learning", "study page"], "navigate", "learning", "Opening Learning Center."],
  ["Open My Day", "Open daily routines", ["open my day", "my day kholo"], "navigate", "myday", "Opening My Day."],
  ["Open Goals", "Open goals & roadmap", ["open goals", "goals dikhao"], "navigate", "goals", "Opening Goals."],
  ["Open Smart Activity", "Open activity log", ["open activity", "activity logs"], "navigate", "activity", "Opening Activity logs."],
  ["Open Productivity", "Open Productivity page", ["open productivity", "focus page"], "navigate", "productivity", "Opening Productivity."],
  ["Open Dashboard", "Return to Dashboard", ["open dashboard", "home jao", "go home"], "navigate", "dashboard", "Opening Dashboard."],
  ["Open Chat", "Open Active Chat", ["open chat", "chat kholo"], "navigate", "chat", "Opening Chat."],
  ["Open Voice Mode", "Open full Voice Mode", ["open voice mode", "voice mode kholo"], "navigate", "voice", "Opening Voice Mode."],
  ["Open Power Features", "Open 1,000+ Features Hub", ["open power deck", "all features", "1000 features", "500 features"], "navigate", "power_50", "Opening 1,000+ Features Hub."],
  ["Open System Center", "Open Health & Security Center", ["open system center", "health check page"], "navigate", "system_center", "Opening System Center."],
];

// 6. Weather, Seasons & Ambient FX (30)
const WEATHER_CMDS: Seed[] = [
  ["Monsoon Storm Mode", "Ultra-realistic rain, thunder, clouds & ripples", ["monsoon mode", "mansoon mode", "monsoon on", "tez barish"], "weather_mode", "monsoon", "Realistic Monsoon mode activated."],
  ["Winter / Sardi Mode", "Falling snow, icy frost & mist", ["winter mode", "sardi mode", "snow mode", "baraf gira"], "weather_mode", "winter", "Winter mode activated."],
  ["Garmi / Dhup Mode", "Golden sunlight rays & warm dust motes", ["summer mode", "garmi mode", "dhup mode", "dhoop mode", "sunny mode"], "weather_mode", "summer", "Garmi and Dhup mode activated."],
  ["Light Rain / Barish", "Gentle soft rain droplets", ["rain mode", "barish mode", "light rain", "barish on"], "weather_mode", "rain", "Light rain activated."],
  ["Heavy Downpour", "Dense slanted rainstorm", ["heavy rain", "toofan", "storm mode"], "weather_mode", "heavy_rain", "Heavy downpour activated."],
  ["Cloudy / Badal Mode", "Drifting dark storm clouds", ["cloudy mode", "badal mode", "overcast"], "weather_mode", "cloudy", "Cloudy mode activated."],
  ["Fog / Kohra Mode", "Layered creeping winter mist", ["fog mode", "kohra mode", "mist mode"], "weather_mode", "fog", "Fog mode activated."],
  ["Auto Live Weather", "Sync ambience with live Open-Meteo", ["auto weather", "live mausam", "live weather"], "weather_mode", "auto", "Synced to live weather."],
  ["Clear Sky / Clean", "Turn weather FX off cleanly", ["weather off", "mausam off", "clear effects", "saaf screen"], "weather_mode", "off", "Weather effects turned off."],
  ["Monsoon Sound ON", "Toggle Web Audio rain & thunder", ["rain audio", "barish sound", "thunder sound"], "voice_action", "toggle_rain_audio", "Toggled monsoon rain audio."],
  ...Array.from({ length: 20 }, (_, i) => {
    const cities = [
      "Delhi", "Mumbai", "Bangalore", "Kolkata", "Chennai", "Hyderabad", "Pune", "Jaipur",
      "Lucknow", "Varanasi", "Patna", "Ahmedabad", "Surat", "Indore", "Bhopal", "Chandigarh",
      "Tokyo", "London", "New York", "Dubai",
    ];
    const city = cities[i];
    return [
      `Weather in ${city}`,
      `Ask live weather forecast for ${city}`,
      [`weather in ${city.toLowerCase()}`, `${city.toLowerCase()} mausam`],
      "ai_prompt",
      `What is the current weather in ${city}?`,
      `Checking weather in ${city}.`,
    ] as Seed;
  }),
];

// 7. Hunter Horror FX & Supernatural Mode (30)
const HUNTER_CMDS: Seed[] = [
  ["Activate Hunter Mode", "Full terrifying darkness, eyes, glitch & horror voice", ["hunter mode", "ghost mode", "horror mode", "bhoot mode", "darawana mode", "hunter on"], "hunter_toggle", "on", "Hunter mode jaag chuka hai."],
  ["Exit Hunter Mode", "Restore calm normal theme & voice", ["normal mode", "hunter off", "ghost off", "exit hunter", "horror band"], "hunter_toggle", "off", "Back to normal mode."],
  ["Horror Sting Sound", "Play chilling screech & heartbeat", ["horror sound", "scare sound", "bhoot awaz", "hunter sting"], "hunter_fx", "sting", ""],
  ["Tell Ghost Story", "Creepy 3 AM short horror tale", ["ghost story", "bhoot ki kahani", "darawani kahani"], "ai_prompt", "Tell me a short bone-chilling 3 AM horror story in Hinglish.", ""],
  ["Haunted Whisper", "Eerie shadow whisper reply", ["whisper to me", "darao mujhe", "scare me"], "ai_prompt", "Give me a deeply creepy weird eerie whisper from the shadows in Hinglish.", ""],
  ["Creepy Riddle", "Dark unsettling riddle", ["creepy riddle", "horror paheli"], "ai_prompt", "Ask me a dark, eerie horror riddle in Hinglish.", ""],
  ["3 AM Facts", "Strange unexplained mysteries", ["3am facts", "mysterious facts", "ajeeb facts"], "ai_prompt", "Share 5 spine-chilling unexplained real-world mysteries in Hinglish.", ""],
  ["Haunted Places India", "Top eerie Indian locations", ["haunted places india", "bhangarh story"], "ai_prompt", "Tell me about the 5 most haunted places in India with eerie atmosphere.", ""],
  ["Urban Legends Japan", "Creepy Japanese legends", ["japanese horror", "urban legends japan"], "ai_prompt", "Tell me 3 terrifying Japanese urban legends concisely.", ""],
  ["Dark Quotes", "Chilling midnight lines", ["dark quote", "scary quote"], "ai_prompt", "Give me 3 haunting dark midnight quotes.", ""],
  ...Array.from({ length: 20 }, (_, i) => [
    `Hunter Prompt #${i + 1}`,
    [
      "Abandoned Hospital", "Cursed Mirror", "Footsteps Upstairs", "Static Radio 3AM",
      "Shadow Behind Door", "Clock Stopped", "Red Moon Omen", "Whispering Woods",
      "Empty Train Car", "Broken Music Box", "Flickering Hallway", "Cold Breath",
      "Forgotten Doll", "Midnight Knock", "Sunken Well", "Black Cat Stare",
      "Silent Phone Call", "Old Basement", "Attic Scratch", "Foggy Graveyard",
    ][i],
    [`hunter scene ${i + 1}`, `horror scene ${i + 1}`],
    "ai_prompt",
    `Describe a bone-chilling 3-sentence horror scene about ${[
      "an abandoned hospital corridor", "a mirror that lags behind you", "footsteps in an empty house",
      "a radio whispering your name at 3 AM", "a shadow behind a locked door", "every clock stopping at 3:03 AM",
      "a blood-red moon over silent streets", "whispering trees in midnight fog", "an empty last metro train",
      "a broken music box playing by itself", "a flickering basement tube light", "sudden freezing air in a warm room",
      "a doll that changes position", "three slow knocks at midnight", "an old stone well echoing back",
      "a black cat staring at an empty corner", "a silent unknown call at 3:15 AM", "a cellar door slightly ajar",
      "slow scratching from the ceiling", "footsteps disappearing in graveyard fog",
    ][i]} in Hinglish.`,
    "",
  ] as Seed),
];

// 8. Productivity, Timers & Instant Local Info (45)
const PRODUCTIVITY_CMDS: Seed[] = [
  ["What Time Is It", "Instant local time reply", ["what time", "time kya hai", "kitna baja hai", "current time"], "voice_action", "say_time", ""],
  ["Today's Date", "Instant date & weekday", ["today date", "aaj ki date", "aaj kya date hai", "what day"], "voice_action", "say_date", ""],
  ["Play Greeting", "Speak time-aware MAYRA greeting", ["say hello", "greeting bolo", "greet me", "good morning mayra"], "voice_action", "say_greeting", ""],
  ["Voice Briefing", "Speak daily status briefing", ["voice briefing", "daily briefing", "mera briefing"], "voice_action", "briefing", ""],
  ["Flip a Coin", "Random Heads or Tails", ["flip coin", "toss coin", "sikka uchhalo", "heads or tails"], "voice_action", "coin_flip", ""],
  ["Roll a Dice", "Roll 1–6 dice", ["roll dice", "dice roll karo", "passa phenko"], "voice_action", "dice_roll", ""],
  ["Random Number", "Random 1–100", ["random number", "lucky number"], "voice_action", "random_100", ""],
  ["Motivation Quote", "Instant motivational spark", ["motivate me", "motivation do", "quote bolo"], "voice_action", "motivate", ""],
  ["Tell a Joke", "Quick light joke", ["tell joke", "joke sunao", "koi joke"], "ai_prompt", "Tell me a short funny Hinglish joke.", ""],
  ["Tell a Shayari", "Short poetic Hinglish shayari", ["shayari sunao", "tell shayari"], "ai_prompt", "Share a short classy 2-line Hindi shayari.", ""],
  ["25 Min Focus Plan", "Start Pomodoro advice", ["start pomodoro", "focus timer"], "navigate", "power_50", "Opening Pomodoro timer."],
  ["Open Scratchpad", "Quick auto-save notes", ["open scratchpad", "quick note"], "navigate", "power_50", "Opening scratchpad."],
  ["Tell Morning Routine", "Healthy morning checklist", ["morning routine", "subah ka plan"], "ai_prompt", "Give me a crisp 5-step energetic morning routine.", ""],
  ["Tell Night Routine", "Wind-down sleep checklist", ["night routine", "raat ka plan"], "ai_prompt", "Give me a calm 5-step night routine before sleep.", ""],
  ["Study Plan 2 Hours", "Focused coding sprint plan", ["study plan", "padhai ka plan"], "ai_prompt", "Build a focused 2-hour coding study sprint plan.", ""],
  ["Workout Plan", "Quick home bodyweight plan", ["workout plan", "exercise plan"], "ai_prompt", "Give me a 20-minute no-equipment home workout plan.", ""],
  ["Water Reminder Tip", "Hydration quick reply", ["water reminder", "paani peena hai"], "instant_reply", "Ek glass paani pee lo — brain focus aur energy dono turant badhti hai!", "Drink a glass of water right now."],
  ["Eye Break 20-20-20", "Eye strain relief guide", ["eye break", "aankhon ko aaram"], "instant_reply", "20-20-20 Rule: Agle 20 seconds ke liye kisi 20 feet door cheez ko dekho aur 10 baar blink karo.", "Look 20 feet away for 20 seconds."],
  ["Box Breathing", "4-4-4-4 calm breathing guide", ["breathing exercise", "calm down", "saans exercise"], "instant_reply", "4 sec saans andar lo → 4 sec roko → 4 sec bahar chhodo → 4 sec ruko. Repeat 4 times.", "Inhale for 4, hold for 4, exhale for 4."],
  ...Array.from({ length: 26 }, (_, i) => {
    const topics = [
      "Email Follow-Up", "Cold Outreach Email", "Leave Application", "Internship Cover Letter",
      "LinkedIn Bio", "GitHub Profile README", "Resume Bullet Points", "Meeting Agenda",
      "Project Proposal", "Bug Report Template", "Sprint Retrospective", "YouTube Script",
      "Instagram Caption", "Tweet Thread", "WhatsApp Professional Msg", "Client Pitch",
      "Daily Journal Prompt", "Gratitude List", "Weekly Review", "Exam Revision Sheet",
      "Speech Intro", "Debate Points", "Book Summary", "Podcast Outline",
      "Product Launch Checklist", "Study Flashcards",
    ];
    const t = topics[i];
    return [
      `Draft ${t}`,
      `Ask MAYRA to draft a sharp ${t}`,
      [`draft ${t.toLowerCase()}`, `write ${t.toLowerCase()}`],
      "ai_prompt",
      `Create a crisp, ready-to-use ${t} template.`,
      `Drafting ${t}.`,
    ] as Seed;
  }),
];

// 9. Calculators, Converters & Clocks (45)
const CALC_CMDS: Seed[] = [
  ["Time in Tokyo", "Live Japan JST clock", ["time in japan", "time in tokyo", "japan time", "tokyo time"], "voice_action", "time_tokyo", ""],
  ["Time in London", "Live UK clock", ["time in london", "london time", "uk time"], "voice_action", "time_london", ""],
  ["Time in New York", "Live US EST/EDT clock", ["time in new york", "us time", "america time"], "voice_action", "time_ny", ""],
  ["Time in Dubai", "Live UAE GST clock", ["time in dubai", "dubai time"], "voice_action", "time_dubai", ""],
  ["Time in India", "Live IST clock", ["time in india", "india time", "ist time"], "voice_action", "time_india", ""],
  ...Array.from({ length: 40 }, (_, i) => {
    const items = [
      ["EMI Loan Formula", "Explain monthly EMI calculation", "how to calculate emi"],
      ["GST 18% Quick Tip", "Compute GST addition/removal", "gst formula"],
      ["Compound Interest", "Explain CI growth formula", "compound interest formula"],
      ["Simple Interest", "Explain SI = PRT/100", "simple interest formula"],
      ["BMI Healthy Range", "WHO BMI categories", "bmi chart"],
      ["BMR Calorie Guide", "Estimate daily calorie need", "calorie calculator formula"],
      ["Profit & Loss %", "Quick margin & markup guide", "profit loss formula"],
      ["Discount Price Tip", "Find final sale price fast", "discount formula"],
      ["Speed Distance Time", "Physics SDT triangle", "speed formula"],
      ["Ohms Law V=IR", "Electronics quick guide", "ohms law"],
      ["KM to Miles", "1 km = 0.621371 mi", "km to miles"],
      ["Miles to KM", "1 mi = 1.60934 km", "miles to km"],
      ["KG to Pounds", "1 kg = 2.20462 lb", "kg to pounds"],
      ["Feet to CM", "1 ft = 30.48 cm", "feet to cm"],
      ["Inch to CM", "1 inch = 2.54 cm", "inch to cm"],
      ["Celsius to Fahrenheit", "F = C*9/5 + 32", "celsius to fahrenheit"],
      ["Fahrenheit to Celsius", "C = (F-32)*5/9", "fahrenheit to celsius"],
      ["MB to GB", "1024 MB = 1 GB", "mb to gb"],
      ["GB to TB", "1024 GB = 1 TB", "gb to tb"],
      ["Mbps to MBps", "Divide Mbps by 8", "mbps to mbps"],
      ["Hex to Binary", "Base-16 to Base-2 guide", "hex to binary"],
      ["Decimal to Binary", "Base-10 to Base-2 guide", "decimal to binary"],
      ["ASCII Quick Ref", "A=65, a=97, 0=48", "ascii table"],
      ["SIP Return Guide", "Monthly SIP growth formula", "sip formula"],
      ["ROI Formula", "(Gain-Cost)/Cost*100", "roi formula"],
      ["CAGR Formula", "Annualized return math", "cagr formula"],
      ["Percentage Change", "(New-Old)/Old*100", "percentage change"],
      ["Area of Circle", "pi * r^2", "area of circle"],
      ["Pythagoras Theorem", "a^2 + b^2 = c^2", "pythagoras"],
      ["Quadratic Formula", "Roots of ax^2+bx+c=0", "quadratic formula"],
      ["Factorial Basics", "n! recursion & math", "factorial formula"],
      ["Probability Basics", "Favorable / Total outcomes", "probability formula"],
      ["Mean Median Mode", "Core statistics summary", "mean median mode"],
      ["Standard Deviation", "Spread around the mean", "standard deviation"],
      ["Logarithm Rules", "log(ab)=log a + log b", "log rules"],
      ["Trig Ratios SOHCAHTOA", "sin/cos/tan quick ref", "trig ratios"],
      ["Prime Numbers 1-50", "2,3,5,7,11,13,17,19,23,29,31,37,41,43,47", "prime numbers"],
      ["Fibonacci Sequence", "0,1,1,2,3,5,8,13,21,34,55,89", "fibonacci"],
      ["Golden Ratio Phi", "1.6180339887", "golden ratio"],
      ["Light Speed Constant", "299,792,458 m/s", "speed of light"],
    ];
    const [t, d, tr] = items[i];
    return [t, d, [tr], "instant_reply", `**${t}**: ${d}`, `${t}: ${d}`] as Seed;
  }),
];

// 10. Cybersecurity & Coding Mastery (60 real developer helpers)
const DEV_CYBER: Seed[] = [
  ...Array.from({ length: 60 }, (_, i) => {
    const items = [
      ["Strong Password Gen", "Generate 20-char crypto password", "generate password", "voice_action", "gen_password"],
      ["UUID v4 Generator", "Generate fresh UUID v4", "generate uuid", "voice_action", "gen_uuid"],
      ["Explain Nmap Flags", "Top ethical hacking Nmap scans", "nmap cheat sheet", "ai_prompt", "Give me a concise Nmap cheat sheet for authorized security audits."],
      ["SQL Injection Basics", "How SQLi works & parameterized defense", "sql injection defense", "ai_prompt", "Explain SQL injection prevention using parameterized queries in Python/Node."],
      ["XSS Defense Guide", "Prevent Cross-Site Scripting", "xss prevention", "ai_prompt", "List 5 concrete ways to prevent XSS in modern React/Node apps."],
      ["CSRF Defense Guide", "SameSite & CSRF tokens", "csrf prevention", "ai_prompt", "Explain CSRF mitigation briefly."],
      ["OWASP Top 10", "Latest web vulnerability list", "owasp top 10", "ai_prompt", "Summarize OWASP Top 10 in crisp 1-liners."],
      ["Linux Permissions 755/644", "chmod & chown cheat sheet", "linux permissions", "ai_prompt", "Explain chmod 755, 644, 600, and chown simply."],
      ["Docker Essentials", "Most used Docker commands", "docker cheat sheet", "ai_prompt", "Give me the 12 most useful Docker commands."],
      ["Git Essentials", "Branch, stash, rebase, reset", "git cheat sheet", "ai_prompt", "Give me a clean Git cheat sheet for daily coding."],
      ["React Hooks Summary", "useState/useEffect/useMemo/useRef", "react hooks guide", "ai_prompt", "Summarize core React hooks concisely."],
      ["TypeScript Utility Types", "Partial, Pick, Omit, Record", "typescript utility types", "ai_prompt", "Explain Partial, Pick, Omit, Record, Required with tiny examples."],
      ["Tailwind Flex/Grid Tips", "Responsive layout recipes", "tailwind layout guide", "ai_prompt", "Give 5 quick Tailwind CSS flex/grid layout snippets."],
      ["FastAPI Starter", "Clean Python REST API", "fastapi starter", "ai_prompt", "Write a minimal production FastAPI starter with health & CORS."],
      ["Express API Starter", "Clean Node/TS REST API", "express starter", "ai_prompt", "Write a minimal TypeScript Express API starter."],
      ["Python Asyncio Guide", "async/await gather basics", "python asyncio", "ai_prompt", "Explain Python asyncio.gather with a tiny example."],
      ["Bash Scripting Basics", "Loops, ifs, error safety", "bash cheat sheet", "ai_prompt", "Give me a practical bash scripting cheat sheet with set -euo pipefail."],
      ["Regex Quick Ref", "Common regex tokens", "regex cheat sheet", "ai_prompt", "Summarize the most useful regex patterns with examples."],
      ["HTTP Status Codes", "200, 301, 400, 401, 403, 404, 429, 500", "http status codes", "ai_prompt", "Explain common HTTP status codes in one line each."],
      ["JWT Structure", "Header.Payload.Signature", "jwt explain", "ai_prompt", "Explain JWT structure and security best practices concisely."],
      ["SSH Tunneling Guide", "Local & remote port forwarding", "ssh tunnel guide", "ai_prompt", "Explain SSH -L and -R forwarding briefly."],
      ["Curl API Examples", "GET/POST JSON with headers", "curl examples", "ai_prompt", "Give 5 practical curl commands for REST API testing."],
      ["Nginx Reverse Proxy", "SSL & WebSocket proxy config", "nginx proxy config", "ai_prompt", "Give a clean Nginx reverse proxy config supporting WebSockets."],
      ["Systemd Service Template", "Auto-start Linux daemon", "systemd template", "ai_prompt", "Write a clean systemd user service unit template."],
      ["PostgreSQL Indexes", "B-tree vs GIN vs composite", "postgres index guide", "ai_prompt", "Explain PostgreSQL indexing best practices concisely."],
      ["Redis Caching Patterns", "Cache-aside & TTL", "redis caching", "ai_prompt", "Explain cache-aside pattern with Redis."],
      ["WebSocket Reconnect", "Backoff reconnect strategy", "websocket reconnect", "ai_prompt", "Show exponential backoff reconnect logic in TypeScript."],
      ["CORS Fix Guide", "Common CORS issues & fixes", "cors error fix", "ai_prompt", "Explain why CORS errors happen and how to fix them safely."],
      ["JWT vs Sessions", "Auth architecture comparison", "jwt vs session", "ai_prompt", "Compare JWT vs HttpOnly server sessions clearly."],
      ["Rate Limiting Pattern", "Token bucket / sliding window", "rate limiting guide", "ai_prompt", "Explain rate limiting patterns in Express/Node."],
      ["OAuth 2.0 Flow", "PKCE authorization code flow", "oauth flow explain", "ai_prompt", "Explain OAuth 2.0 with PKCE in 5 simple steps."],
      ["Python Virtual Env", "venv & pip setup", "python venv guide", "ai_prompt", "Show Python venv creation, activation, and requirements install."],
      ["Pandas Cheat Sheet", "Read, filter, groupby", "pandas cheat sheet", "ai_prompt", "Give top 10 Pandas dataframe operations."],
      ["NumPy Quick Ref", "Arrays, slicing, stats", "numpy cheat sheet", "ai_prompt", "Give top 10 NumPy operations."],
      ["Scikit-Learn Pipeline", "Train/test split & model fit", "sklearn starter", "ai_prompt", "Write a tiny scikit-learn classification pipeline."],
      ["PyTorch Training Loop", "Forward, loss, backward, step", "pytorch loop", "ai_prompt", "Show a clean minimal PyTorch training loop."],
      ["Big-O Complexity", "O(1) to O(2^n) table", "big o chart", "ai_prompt", "Summarize Big-O time complexities with examples."],
      ["Array vs LinkedList", "Data structure tradeoff", "array vs linked list", "ai_prompt", "Compare Array vs LinkedList concisely."],
      ["Stack vs Queue", "LIFO vs FIFO", "stack vs queue", "ai_prompt", "Compare Stack vs Queue with real use cases."],
      ["HashMap Internals", "Collisions & O(1) lookup", "hashmap explain", "ai_prompt", "Explain how hash maps achieve O(1) average lookup."],
      ["Binary Search Template", "Bug-free mid calculation", "binary search code", "ai_prompt", "Write a bug-free binary search in TypeScript and Python."],
      ["BFS vs DFS", "Graph traversal comparison", "bfs vs dfs", "ai_prompt", "Compare BFS vs DFS clearly."],
      ["REST vs GraphQL", "API design tradeoffs", "rest vs graphql", "ai_prompt", "Compare REST vs GraphQL concisely."],
      ["CI/CD GitHub Actions", "Build & test workflow YAML", "github actions yaml", "ai_prompt", "Write a clean GitHub Actions Node build/lint workflow YAML."],
      ["Dockerfile Best Practices", "Multi-stage lean images", "lean dockerfile", "ai_prompt", "Write a lean multi-stage Node Dockerfile."],
      ["Env Security Tips", "Keep secrets out of Git", "env security", "ai_prompt", "List 5 essential rules for protecting .env secrets in GitHub repos."],
      ["Linux Cron Syntax", "5-field schedule guide", "cron syntax", "ai_prompt", "Explain Linux cron syntax with 5 useful examples."],
      ["Tcpdump Basics", "Capture & filter packets", "tcpdump guide", "ai_prompt", "Give 6 useful tcpdump filter examples for authorized diagnostics."],
      ["Burp Suite Tips", "Repeater, Intruder, Scope", "burp tips", "ai_prompt", "Give top workflow tips for Burp Suite testing."],
      ["Subdomain Recon Legal", "Authorized asset discovery", "subdomain recon", "ai_prompt", "Explain passive authorized subdomain discovery steps."],
      ["Hashcat Modes Ref", "Common hash type IDs", "hashcat modes", "ai_prompt", "List common Hashcat mode numbers for recovery audits."],
      ["Wireshark Filters", "Display filters cheat sheet", "wireshark filters", "ai_prompt", "Give top 10 Wireshark display filters."],
      ["IPv4 Subnetting", "CIDR /24, /16, /8 basics", "subnetting guide", "ai_prompt", "Explain CIDR /24, /25, /26, /30 subnets simply."],
      ["DNS Record Types", "A, AAAA, CNAME, MX, TXT", "dns records", "ai_prompt", "Explain A, AAAA, CNAME, MX, TXT, NS records."],
      ["TLS Handshake Steps", "HTTPS encryption overview", "tls handshake", "ai_prompt", "Explain TLS 1.3 handshake in 4 simple steps."],
      ["SSH Hardening", "Keys, fail2ban, no root login", "ssh hardening", "ai_prompt", "List 6 steps to harden an SSH server."],
      ["Backup Strategy 3-2-1", "Reliable backup rule", "backup strategy", "ai_prompt", "Explain the 3-2-1 backup strategy."],
      ["Code Review Checklist", "Clean PR audit steps", "code review checklist", "ai_prompt", "Give a concise 8-point code review checklist."],
      ["API Error Design", "RFC 7807 clean errors", "api error design", "ai_prompt", "Show a clean JSON error response pattern for REST APIs."],
      ["Clean README Template", "Showcase-ready GitHub README", "readme template", "ai_prompt", "Create a sleek GitHub README template for an AI desktop assistant project."],
    ];
    const [t, d, tr, kind, payload] = items[i];
    return [t, d, [tr], kind as Power500ActionKind, payload, `${t} ready.`] as Seed;
  }),
];

// 11. Voice, Clap & System Controls (30)
const VOICE_SYS: Seed[] = [
  ["Activate Voice Mode", "Start full hands-free conversation", ["start voice", "voice mode on", "awaz mode on", "hey mayra"], "voice_action", "voice_on", ""],
  ["Exit Voice Mode", "Stop listening / standby", ["stop voice", "voice mode off", "so jao", "standby", "band ho jao"], "voice_action", "voice_off", ""],
  ["Stop Speaking", "Immediately silence MAYRA", ["chup", "ruko", "stop speaking", "quiet", "shant"], "voice_action", "stop_speaking", ""],
  ["Enable Clap Mode", "Turn clap-to-wake ON", ["clap mode on", "enable clap", "taali mode on"], "voice_action", "clap_on", "Clap mode turned on."],
  ["Disable Clap Mode", "Turn clap-to-wake OFF", ["clap mode off", "disable clap", "taali mode off"], "voice_action", "clap_off", "Clap mode turned off."],
  ["Enable Wake Word", "Turn Hey Mayra listener ON", ["wake word on", "always listen on"], "voice_action", "wake_on", "Wake word listener enabled."],
  ["Disable Wake Word", "Turn Hey Mayra listener OFF", ["wake word off", "always listen off"], "voice_action", "wake_off", "Wake word listener disabled."],
  ["Select Girl Voice 1", "Switch voice to Aanya (Hindi Girl)", ["voice aanya", "hindi girl voice"], "voice_action", "voice:hindi_girl", "Voice switched to Aanya."],
  ["Select Girl Voice 2", "Switch voice to Maya (English Girl)", ["voice maya", "english girl voice"], "voice_action", "voice:english_girl", "Voice switched to Maya."],
  ["Select Girl Voice 3", "Switch voice to Yuki (Japanese Girl)", ["voice yuki", "japanese girl voice"], "voice_action", "voice:japanese_girl", "Voice switched to Yuki."],
  ["Select Girl Voice 4", "Switch voice to Priya (Warm Girl)", ["voice priya", "warm girl voice"], "voice_action", "voice:priya_girl", "Voice switched to Priya."],
  ["Select Girl Voice 5", "Switch voice to Zara (Soft Girl)", ["voice zara", "soft girl voice"], "voice_action", "voice:zara_girl", "Voice switched to Zara."],
  ["Select Boy Voice 1", "Switch voice to Aarav (Hindi Boy)", ["voice aarav", "hindi boy voice"], "voice_action", "voice:aarav_boy", "Voice switched to Aarav."],
  ["Select Boy Voice 2", "Switch voice to Ethan (English Boy)", ["voice ethan", "english boy voice"], "voice_action", "voice:ethan_boy", "Voice switched to Ethan."],
  ["Select Boy Voice 3", "Switch voice to Kenji (Deep Boy)", ["voice kenji", "deep boy voice"], "voice_action", "voice:kenji_boy", "Voice switched to Kenji."],
  ["Select Boy Voice 4", "Switch voice to Kabir (Calm Boy)", ["voice kabir", "calm boy voice"], "voice_action", "voice:kabir_boy", "Voice switched to Kabir."],
  ["Select Horror Voice", "Switch to Bhoot Hunter Demon voice", ["voice bhoot", "bhoot voice", "horror voice", "demon voice"], "voice_action", "voice:bhoot_hunter", "Bhoot Hunter voice active."],
  ["Switch Lang: Hindi", "Set assistant language to Hindi", ["hindi language", "hindi mein bolo"], "voice_action", "lang:Hindi", "Ab se Hindi mein baat karungi."],
  ["Switch Lang: English", "Set assistant language to English", ["english language", "speak english"], "voice_action", "lang:English", "Switched to English."],
  ["Switch Lang: Japanese", "Set assistant language to Japanese", ["japanese language", "nihongo"], "voice_action", "lang:Japanese", "日本語に切り替えました。"],
  ["Clear Chat", "Start a fresh new chat", ["new chat", "clear chat", "nayi chat"], "voice_action", "new_chat", "Started a fresh chat."],
  ["Test Wake Chime", "Play activation sound", ["test chime", "chime bajao"], "voice_action", "test_chime", ""],
  ["Floating Orb Toggle", "Pop out floating orb / PiP", ["floating orb", "pop out orb", "mini orb"], "voice_action", "floating_orb", "Opening floating voice orb."],
  ["Theme Obsidian", "Obsidian Luxe dark theme", ["obsidian theme", "dark luxury theme"], "voice_action", "theme:obsidian-luxe", "Applied Obsidian theme."],
  ["Theme Hacker", "Cyber hacker green theme", ["hacker theme", "cyber theme"], "voice_action", "theme:hacker", "Applied Hacker theme."],
  ["Theme Neon", "Neon cyberpunk theme", ["neon theme", "cyberpunk theme"], "voice_action", "theme:neon-cyber", "Applied Neon theme."],
  ["Theme Developer", "GitHub carbon developer theme", ["developer theme", "github theme"], "voice_action", "theme:developer", "Applied Developer theme."],
  ["Copy Setup Command", "Copy Linux background voice setup command", ["linux setup command", "setup script"], "instant_reply", "Run in Linux terminal:\n`bash setup-linux-voice.sh`\nThis installs `playerctl`, `xdotool`, background wake daemon & autostart.", "Linux setup command ready."],
  ["Count All Features", "Hear how many unique voice commands are loaded", ["kitne features hain", "how many features", "feature count"], "instant_reply", "Abhi **1,000+ unique executable voice commands** active hain — ZERO duplicates! Linux apps, terminal, background YouTube/music (`next song`, `pause`), visual search/diagrams (`shoes dikhao`, `linux nahi samajh aa raha`), Japan JLPT N5, Monsoon/Winter/Garmi, Hunter horror mode, calc, dev/cyber utilities, aur cute reminders!", "Over one thousand unique executable voice commands are active right now."],
  ["System Status Summary", "Read live voice & desktop status", ["status batao", "system status", "mayra status"], "voice_action", "status_summary", ""],
];

// 12. Smart AI Prompts & Life Skills (70 ready-to-speak prompts -> total 520!)
const SMART_AI: Seed[] = [
  ...Array.from({ length: 70 }, (_, i) => {
    const prompts: Array<[string, string]> = [
      ["Japanese Greetings", "Teach 5 natural Japanese greetings with Romaji & Hindi meaning"],
      ["Japanese Numbers", "Teach counting 1–10 in Japanese with Romaji"],
      ["Japanese Travel Phrases", "Teach 5 must-know travel phrases in Japan"],
      ["Japanese Food Words", "Teach 8 common Japanese food vocabulary words"],
      ["English Fluency Drill", "Give me 5 daily English speaking sentences to practice"],
      ["Interview HR Questions", "List top 5 HR interview questions with crisp answers"],
      ["Tech Interview Prep", "Ask me one Python & Linux interview question"],
      ["Startup Idea Generator", "Pitch 3 realistic solo-developer AI startup ideas"],
      ["Side Hustle Ideas", "Suggest 5 practical student income ideas in tech"],
      ["Freelance Proposal", "Write a short winning Upwork/Fiverr proposal template"],
      ["Time Management Hack", "Explain Eisenhower Matrix simply in Hinglish"],
      ["Deep Work Rules", "Give 5 rules to focus 3 hours distraction-free"],
      ["Memory Technique", "Teach the Memory Palace method in 4 steps"],
      ["Speed Reading Tip", "Give 3 realistic tips to read technical docs faster"],
      ["Debug Mindset", "5-step systematic debugging workflow"],
      ["Public Speaking Tip", "How to stay confident presenting a live demo"],
      ["Negotiation Script", "Polite salary/freelance rate negotiation script"],
      ["Cold DM Template", "Short respectful DM for tech founders/recruiters"],
      ["Book Rec: Sci-Fi", "Recommend 3 mind-bending sci-fi books"],
      ["Book Rec: Self-Growth", "Recommend 3 practical mindset books"],
      ["Anime Rec: Thriller", "Recommend 5 gripping psychological thriller anime"],
      ["Anime Rec: Cyberpunk", "Recommend 5 stunning cyberpunk anime"],
      ["Movie Rec: Mind-Bending", "Recommend 5 plot-twist sci-fi movies"],
      ["Horror Movie Rec", "Recommend 5 genuinely terrifying horror movies"],
      ["Healthy Breakfast", "Suggest 3 quick 10-min high-protein breakfasts"],
      ["Quick Desk Stretch", "5 simple desk stretches for coders"],
      ["Sleep Quality Tips", "5 science-backed tips to sleep faster"],
      ["Budget Rule 50-30-20", "Explain 50/30/20 money management rule simply"],
      ["Emergency Fund Guide", "How to build a starter emergency fund"],
      ["Tax Saving Basics", "Explain basic Indian tax deductions briefly"],
      ["Stock Market Basics", "Index funds vs individual stocks simply"],
      ["UPI Safety Tips", "5 rules to stay safe from UPI scams"],
      ["Phishing Red Flags", "How to spot phishing emails & fake links instantly"],
      ["Password Hygiene", "Best practices for passwords & 2FA"],
      ["Privacy Browser Tips", "Harden browser privacy cleanly"],
      ["Wi-Fi Security Tips", "Secure your home Wi-Fi router"],
      ["Mobile Battery Care", "Tips to extend laptop/phone battery life"],
      ["SSD Health Tips", "Keep Linux SSD fast and healthy"],
      ["Dual Boot Checklist", "Safe tips before dual-booting Linux & Windows"],
      ["Kali Linux Safe Lab", "How to set up a safe isolated VirtualBox lab"],
      ["Docker vs VM", "Clear comparison in 5 bullets"],
      ["Linux Distro Guide", "Kali vs Ubuntu vs Arch quick comparison"],
      ["VS Code Top Shortcuts", "Top 10 time-saving VS Code shortcuts"],
      ["Terminal Productivity", "tmux, fzf, ripgrep, bat overview"],
      ["Explain AI Agents", "How tool-calling AI agents actually work"],
      ["Explain RAG Simply", "Retrieval Augmented Generation in simple words"],
      ["Explain Transformers", "Attention mechanism intuitive summary"],
      ["Explain Prompt Eng", "5 rules for better AI prompts"],
      ["Explain APIs Simply", "What is a REST API using a restaurant analogy"],
      ["Explain Cloud Computing", "IaaS vs PaaS vs SaaS briefly"],
      ["Explain Blockchain", "How ledgers & hashing work simply"],
      ["Explain Quantum Comp", "Qubits vs classical bits simply"],
      ["Explain Space Blackhole", "Event horizon & time dilation simply"],
      ["Explain Dark Matter", "Why scientists think dark matter exists"],
      ["Explain Evolution", "Natural selection in 4 sentences"],
      ["Explain Stoicism", "3 practical Stoic habits for calm focus"],
      ["Explain Ikigai", "Japanese purpose framework simply"],
      ["Explain Kaizen", "1% daily improvement habit"],
      ["Explain Flow State", "How to trigger deep focus flow"],
      ["Fun Science Fact", "Share 3 mind-blowing science facts"],
      ["Fun Space Fact", "Share 3 crazy universe facts"],
      ["Fun History Fact", "Share 3 surprising history facts"],
      ["Fun India Fact", "Share 3 fascinating India facts"],
      ["Fun Japan Fact", "Share 3 cool Japan culture facts"],
      ["Riddle Challenge", "Ask me one clever brain teaser riddle"],
      ["Word of the Day", "Teach one impressive English word with example"],
      ["Hindi Idiom", "Explain one classic Hindi muhavara with meaning"],
      ["Coding Challenge", "Give me one fun 10-minute Python coding puzzle"],
      ["Daily Affirmation", "Give one grounded confident line for today"],
      ["Summarize Project Pitch", "Write a killer 30-second elevator pitch for MAYRA AI assistant"],
    ];
    const [t, p] = prompts[i];
    return [t, p, [t.toLowerCase()], "ai_prompt", p, `Working on ${t}.`] as Seed;
  }),
];

const RAW_ALL: Omit<PowerFeature500, "num">[] = [
  ...expandGroup("lx", "linux", LINUX_APPS),
  ...expandGroup("tm", "terminal", TERMINAL_CMDS),
  ...expandGroup("md", "media", MEDIA_CMDS),
  ...expandGroup("br", "browser", WEB_SITES),
  ...expandGroup("fl", "files", FILE_CMDS),
  ...expandGroup("wt", "weather", WEATHER_CMDS),
  ...expandGroup("ht", "hunter", HUNTER_CMDS),
  ...expandGroup("pr", "productivity", PRODUCTIVITY_CMDS),
  ...expandGroup("cc", "calculators", CALC_CMDS),
  ...expandGroup("dc", "dev_cyber", DEV_CYBER),
  ...expandGroup("vs", "voice_system", VOICE_SYS),
  ...expandGroup("ai", "ai_prompts", SMART_AI),
];

const EXTRA_MERGED: Omit<PowerFeature500, "num">[] = EXTRA_VOICE_SEEDS_480.map(
  ([title, desc, voiceTriggers, kind, payload, speakAck, cat], idx) => ({
    id: `ex_${idx + 1}`,
    title,
    desc,
    category: cat || "ai_prompts",
    voiceTriggers,
    kind,
    payload,
    speakAck,
  })
);

function canonKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Strict zero-duplicate deduplication across titles AND primary voice triggers
const DEDUPED_ALL: Omit<PowerFeature500, "num">[] = [];
const seenTitles = new Set<string>();
const seenTriggers = new Set<string>();

for (const item of [...RAW_ALL, ...EXTRA_MERGED]) {
  const titleKey = canonKey(item.title);
  if (!titleKey || seenTitles.has(titleKey)) continue;

  const uniqueTriggers = item.voiceTriggers
    .map((t) => t.trim())
    .filter((t) => {
      const tk = canonKey(t);
      return Boolean(tk) && !seenTriggers.has(tk);
    });

  if (uniqueTriggers.length === 0) continue;

  seenTitles.add(titleKey);
  for (const tk of uniqueTriggers) {
    seenTriggers.add(canonKey(tk));
  }

  DEDUPED_ALL.push({
    ...item,
    voiceTriggers: uniqueTriggers,
  });
}

export const POWER_FEATURES_500: PowerFeature500[] = DEDUPED_ALL.slice(0, 1000).map((item, idx) => ({
  ...item,
  id: `f_${String(idx + 1).padStart(4, "0")}`,
  num: idx + 1,
}));

export const POWER_500_COUNT = POWER_FEATURES_500.length;

function normalizePhrase(s: string): string {
  return s
    .toLowerCase()
    .replace(/^(?:hey|hi|ok|okay|sun|suno|please|bhai|yaar)?\s*(?:mayra|maira|friday|assistant)?\s*[,.!?]?\s*/i, "")
    .replace(/[^a-z0-9\s+%-]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Pre-built exact/fast lookup table for <1ms voice command dispatch
const EXACT_TRIGGER_MAP = new Map<string, PowerFeature500>();
for (const feat of POWER_FEATURES_500) {
  for (const trig of feat.voiceTriggers) {
    const norm = trig.toLowerCase().replace(/[^a-z0-9\s+%-]/gi, " ").replace(/\s+/g, " ").trim();
    if (norm && !EXACT_TRIGGER_MAP.has(norm)) {
      EXACT_TRIGGER_MAP.set(norm, feat);
    }
  }
}

/**
 * Matches a spoken or typed utterance against all 520+ executable commands in <1ms.
 * Only triggers cleanly on exact or unambiguous command matches so normal chat stays natural.
 */
export function matchVoiceFeature500(rawInput: string): PowerFeature500 | null {
  const norm = normalizePhrase(rawInput);
  if (!norm || norm.length < 2) return null;

  const exact = EXACT_TRIGGER_MAP.get(norm);
  if (exact) return exact;

  // Allow short trailing politeness ("karo", "do", "please", "now", "bhai")
  const stripped = norm.replace(/\s+(?:please|now|karo|karde|kar\s+do|chalo|bhai|yaar|jaldi|turant)$/i, "").trim();
  if (stripped) {
    const exactStripped = EXACT_TRIGGER_MAP.get(stripped);
    if (exactStripped) return exactStripped;
  }

  // Substring match for clear multi-word triggers (>= 10 chars) to handle "mayra agla gaana chala do"
  if (norm.length <= 60) {
    for (const [trig, feat] of EXACT_TRIGGER_MAP) {
      if (trig.length >= 9 && (norm === trig || norm.includes(trig))) {
        return feat;
      }
    }
  }
  return null;
}

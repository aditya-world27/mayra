#!/usr/bin/env python3
"""
MAYRA AI — Background Linux Voice Daemon (Global Always-On Control)
Lets you speak commands ("Mayra next song", "pause", "volume up", "open terminal",
"organize downloads", "play suzume") EVEN when you are in Firefox, YouTube, VS Code,
or Terminal — WITHOUT switching back to the MAYRA window!

How it works:
  1. Media control uses `playerctl` (MPRIS) first — directly skips/pauses YouTube tabs
     in Chrome/Firefox/Brave/Spotify/VLC in the background — falls back to `xdotool` media keys.
  2. Launches Linux apps, visible terminal commands, and folder organizer directly.
  3. Supports BOTH:
       - Continuous wake-word listening ("Mayra ..." via SpeechRecognition if installed)
       - Instant CLI trigger mode (`--cmd "next song"`) for Linux global hotkeys (Ctrl+Alt+M)!
"""

import argparse
import os
import re
import shlex
import subprocess
import sys
import urllib.parse
import webbrowser


def run_bg(cmd_list):
    try:
        subprocess.Popen(
            cmd_list,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )
        return True
    except FileNotFoundError:
        return False


def has_bin(name: str) -> bool:
    return subprocess.call(["which", name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) == 0


def media_action(action: str) -> str:
    """Controls YouTube/Spotify/VLC/Chrome/Firefox in the background via playerctl or media keys."""
    if has_bin("playerctl"):
        res = subprocess.run(["playerctl", action], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if res.returncode == 0:
            return f"playerctl {action} done"
    key_map = {
        "next": "XF86AudioNext",
        "previous": "XF86AudioPrev",
        "pause": "XF86AudioPlay",
        "play": "XF86AudioPlay",
        "play-pause": "XF86AudioPlay",
        "stop": "XF86AudioStop",
    }
    key = key_map.get(action)
    if key and has_bin("xdotool"):
        subprocess.run(["xdotool", "key", key], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return f"media key {key} sent"
    return f"no media controller available for {action} (install playerctl & xdotool)"


def volume_action(mode: str) -> str:
    if has_bin("pactl"):
        if mode == "up":
            subprocess.run(["pactl", "set-sink-volume", "@DEFAULT_SINK@", "+10%"])
        elif mode == "down":
            subprocess.run(["pactl", "set-sink-volume", "@DEFAULT_SINK@", "-10%"])
        elif mode == "toggle":
            subprocess.run(["pactl", "set-sink-mute", "@DEFAULT_SINK@", "toggle"])
        elif mode.isdigit():
            subprocess.run(["pactl", "set-sink-volume", "@DEFAULT_SINK@", f"{min(100, int(mode))}%"])
        return f"volume {mode} updated"
    return "pactl not found"


def open_terminal_with(command: str = "") -> str:
    for term in ("qterminal", "gnome-terminal", "xfce4-terminal", "konsole", "kitty", "x-terminal-emulator"):
        if has_bin(term):
            if command:
                if term == "gnome-terminal":
                    run_bg([term, "--", "bash", "-lc", f"{command}; echo; read -p 'Press Enter to close...'"])
                else:
                    run_bg([term, "-e", "bash", "-lc", f"{command}; echo; read -p 'Press Enter to close...'"])
            else:
                run_bg([term])
            return f"launched {term}"
    return "no terminal emulator found"


def handle_voice_command(raw: str) -> str:
    text = re.sub(r"^(?:hey|hi|ok|sun|suno)?\s*(?:mayra|maira|friday)[,.:!?\s]*", "", raw.strip(), flags=re.I).strip()
    low = text.lower()
    if not low:
        return "empty command"

    # Background music / YouTube controls (ZERO window switch needed!)
    if re.search(r"\b(next\s+song|next\s+track|agla\s+gaana|agla\s+song|change\s+song|next\s+play)\b", low):
        return media_action("next")
    if re.search(r"\b(previous\s+song|prev\s+song|pichla\s+gaana|last\s+song)\b", low):
        return media_action("previous")
    if re.search(r"\b(pause|gaana\s+roko|ruk\s+jao)\b", low):
        return media_action("pause")
    if re.search(r"\b(resume|continue\s+song|gaana\s+chalu)\b", low):
        return media_action("play")
    if re.search(r"\b(stop\s+music|stop\s+song|gaana\s+band)\b", low):
        return media_action("stop")
    if re.search(r"\b(volume\s+up|awaz\s+badhao|sound\s+badhao|louder)\b", low):
        return volume_action("up")
    if re.search(r"\b(volume\s+down|awaz\s+kam|sound\s+kam|quieter)\b", low):
        return volume_action("down")
    if re.search(r"\b(mute|unmute)\b", low):
        return volume_action("toggle")

    # Play song on YouTube directly
    play_m = re.match(r"^(?:play|bajao|chalao|lagao)\s+(.+?)(?:\s+on\s+youtube|\s+song|\s+gaana)?$", low)
    if play_m:
        query = play_m.group(1).strip()
        url = f"https://www.youtube.com/results?search_query={urllib.parse.quote_plus(query)}"
        webbrowser.open(url)
        return f"opened YouTube search for {query}"

    # Terminal commands
    term_run = re.match(r"^(?:terminal\s+mein|run\s+in\s+terminal|run\s+command|execute)\s+(.+)$", text, flags=re.I)
    if term_run:
        return open_terminal_with(term_run.group(1).strip())
    if re.search(r"\b(open\s+terminal|terminal\s+kholo|new\s+terminal)\b", low):
        return open_terminal_with()

    # Common Linux apps
    app_map = {
        "firefox": "firefox",
        "chrome": "google-chrome",
        "chromium": "chromium",
        "brave": "brave-browser",
        "vscode": "code",
        "vs code": "code",
        "files": "thunar",
        "downloads": "xdg-open ~/Downloads",
        "desktop": "xdg-open ~/Desktop",
        "calculator": "galculator",
        "vlc": "vlc",
        "spotify": "spotify",
        "discord": "discord",
        "wireshark": "wireshark",
    }
    for key, cmd in app_map.items():
        if re.search(rf"\b(?:open|kholo|launch)\s+{re.escape(key)}\b", low):
            parts = shlex.split(os.path.expanduser(cmd))
            if has_bin(parts[0]):
                run_bg(parts)
                return f"opened {key}"
            return f"{parts[0]} not installed"

    # Forward unrecognized command to local MAYRA Desktop Helper if running
    if has_bin("curl"):
        subprocess.run(
            ["curl", "-sS", "-X", "POST", "http://127.0.0.1:8765/voice/activate", "-H", "Content-Type: application/json", "-d", '{"source":"daemon"}'],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    return f"forwarded: {text}"


def listen_loop():
    try:
        import speech_recognition as sr  # type: ignore
    except ImportError:
        print("Install speechrecognition & pyaudio: pip3 install SpeechRecognition pyaudio")
        print("Or trigger commands via hotkey: python3 mayra_voice_daemon.py --cmd 'next song'")
        sys.exit(1)

    r = sr.Recognizer()
    r.energy_threshold = 280
    r.dynamic_energy_threshold = True
    print("[MAYRA Daemon] Background voice listener active! Say 'Mayra next song', 'Mayra pause', 'Mayra open terminal'...")

    with sr.Microphone() as source:
        r.adjust_for_ambient_noise(source, duration=0.8)
        while True:
            try:
                audio = r.listen(source, timeout=5, phrase_time_limit=6)
                text = r.recognize_google(audio, language="en-IN")
                print(f"[Heard] {text}")
                if re.search(r"\b(mayra|maira|friday|next\s+song|agla\s+gaana|pause|volume\s+up|volume\s+down|open\s+terminal)\b", text, flags=re.I):
                    result = handle_voice_command(text)
                    print(f"[Action] {result}")
                    if has_bin("notify-send"):
                        subprocess.run(["notify-send", "MAYRA AI", result], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            except sr.WaitTimeoutError:
                continue
            except sr.UnknownValueError:
                continue
            except Exception as e:
                print(f"[Warn] {e}")


def main():
    parser = argparse.ArgumentParser(description="MAYRA AI Background Linux Voice Daemon")
    parser.add_argument("--cmd", type=str, help="Run a single voice command immediately (for global hotkey binding)")
    parser.add_argument("--listen", action="store_true", help="Run continuous background wake-word listener")
    args = parser.parse_args()

    if args.cmd:
        print(handle_voice_command(args.cmd))
    else:
        listen_loop()


if __name__ == "__main__":
    main()

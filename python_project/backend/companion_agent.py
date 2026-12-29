"""
MAYRA AI — Paired Linux Desktop Companion Agent
Connects outbound via WebSocket to the MAYRA platform using your user-scoped Pairing Token
so ONLY your paired machine receives desktop automation, media, or local file requests.

Usage:
  MAYRA_WS_URL="wss://your-mayra-host/ws/companion" \
  MAYRA_PAIRING_TOKEN="mayra_agent_..." \
  python3 -m backend.companion_agent
"""

import argparse
import asyncio
import json
import os
import shutil
import time
from dotenv import load_dotenv
from backend.desktop_agent import DesktopAgent

load_dotenv()


async def handle_command(agent: DesktopAgent, action: str, payload: dict) -> dict:
    if action == "system_stats":
        try:
            import psutil  # type: ignore
            mem = psutil.virtual_memory()
            disk = psutil.disk_usage("/")
            uname = os.uname()
            load_avg = list(os.getloadavg()) if hasattr(os, "getloadavg") else [0.0, 0.0, 0.0]
            interfaces = []
            try:
                for name, addrs in psutil.net_if_addrs().items():
                    for a in addrs:
                        if getattr(a.family, "name", "") in ("AF_INET", "AF_INET6"):
                            interfaces.append({
                                "name": name,
                                "address": a.address,
                                "family": "IPv4" if a.family.name == "AF_INET" else "IPv6",
                                "internal": a.address.startswith("127.") or a.address == "::1",
                            })
            except Exception:
                pass
            processes = []
            try:
                for p in sorted(
                    psutil.process_iter(["pid", "name", "cpu_percent", "memory_percent"]),
                    key=lambda proc: proc.info.get("cpu_percent") or 0.0,
                    reverse=True,
                )[:12]:
                    processes.append({
                        "pid": str(p.info.get("pid", "")),
                        "command": str(p.info.get("name", "")),
                        "cpu": f"{(p.info.get('cpu_percent') or 0.0):.1f}",
                        "mem": f"{(p.info.get('memory_percent') or 0.0):.1f}",
                    })
            except Exception:
                pass
            return {
                "ok": True,
                "status": "verified",
                "detail": "Companion telemetry collected",
                "data": {
                    "hostname": uname.nodename,
                    "platform": f"{uname.sysname} {uname.release}",
                    "uptimeSec": int(time.time() - psutil.boot_time()),
                    "cpuModel": uname.machine,
                    "cpuCores": os.cpu_count() or 1,
                    "loadAvg": [round(x, 2) for x in load_avg],
                    "memory": {
                        "totalBytes": int(mem.total),
                        "usedBytes": int(mem.used),
                        "freeBytes": int(mem.available),
                        "usedPct": int(round(mem.percent)),
                    },
                    "disk": {
                        "totalKB": int(disk.total // 1024),
                        "usedKB": int(disk.used // 1024),
                        "availKB": int(disk.free // 1024),
                        "usePct": f"{int(round(disk.percent))}%",
                        "mount": "/",
                    },
                    "interfaces": interfaces,
                    "processes": processes,
                    "capabilities": {
                        "platform": f"{uname.sysname.lower()} ({uname.machine})",
                        "hasGuiDisplay": bool(os.getenv("DISPLAY") or os.getenv("WAYLAND_DISPLAY")),
                        "tools": {
                            tool: shutil.which(tool) is not None
                            for tool in ("xdotool", "wmctrl", "pactl", "amixer", "playerctl", "xdg-open", "scrot", "tesseract")
                        },
                    },
                    "memoryUsedPct": int(round(mem.percent)),
                    "diskUsePct": f"{int(round(disk.percent))}%",
                },
            }
        except Exception as exc:
            return {"ok": False, "status": "error", "detail": str(exc)}

    if action == "terminal":
        return agent.execute_terminal_command(str(payload.get("command", "")))
    if action == "open_app":
        return agent.open_app(str(payload.get("appName", "")))
    if action == "close_app":
        return agent.close_app(str(payload.get("appName", "")))
    if action == "media":
        return agent.media_control(
            str(payload.get("kind", "volume_up")),
            int(payload.get("levelPercent", 50)),
            str(payload.get("deviceName", "")),
        )
    if action == "file_op":
        return agent.scoped_file(
            str(payload.get("operation", "list")),
            str(payload.get("targetPath", ".")),
            str(payload.get("content", "")),
            str(payload.get("destinationPath", "")),
            str(payload.get("query", "")),
        )
    return {"ok": False, "status": "invalid_input", "detail": f"Unsupported action: {action}"}


async def run_companion(cli_url: str = "", cli_token: str = ""):
    try:
        import websockets  # type: ignore
    except ImportError:
        print("Install websockets first: pip install websockets")
        return

    ws_url = (cli_url or os.getenv("MAYRA_WS_URL", "ws://localhost:3000/ws/companion")).strip()
    token = (cli_token or os.getenv("MAYRA_PAIRING_TOKEN", "")).strip()
    if not token:
        print("Set MAYRA_PAIRING_TOKEN or pass --token from Settings -> Desktop Automation first.")
        return

    agent = DesktopAgent()
    separator = "&" if "?" in ws_url else "?"
    full_url = f"{ws_url}{separator}token={token}"

    print(f"Connecting MAYRA Desktop Companion to {ws_url} ...")
    async with websockets.connect(full_url) as ws:
        print("Companion paired and online.")

        async def heartbeat():
            while True:
                await asyncio.sleep(20)
                await ws.send(json.dumps({"type": "heartbeat"}))

        hb_task = asyncio.create_task(heartbeat())
        try:
            async for raw in ws:
                msg = json.loads(raw)
                req_id = msg.get("requestId")
                action = msg.get("action", "")
                payload = msg.get("payload") or {}
                result = await handle_command(agent, action, payload)
                await ws.send(json.dumps({"requestId": req_id, "result": result}))
        finally:
            hb_task.cancel()


def main():
    parser = argparse.ArgumentParser(description="MAYRA AI Paired Linux Desktop Companion Agent")
    parser.add_argument("--url", default="", help="WebSocket companion URL (e.g. wss://host/ws/companion)")
    parser.add_argument("--token", default="", help="Pairing token from Settings -> Desktop Automation")
    args = parser.parse_args()
    asyncio.run(run_companion(cli_url=args.url, cli_token=args.token))


if __name__ == "__main__":
    main()

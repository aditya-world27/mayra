"""System telemetry monitor using lazy psutil import.

Never fabricates metrics: returns the exact string 'Unavailable' for any sensor
or library missing on the current system.
"""

from __future__ import annotations

import shutil
import socket
from typing import Any, Dict, Union

UNAVAILABLE = "Unavailable"


def _load_psutil() -> Any:
    try:
        import psutil  # type: ignore
        return psutil
    except Exception:
        return None


def _read_cpu_temp(psutil_mod: Any) -> Union[float, str]:
    if psutil_mod is None or not hasattr(psutil_mod, "sensors_temperatures"):
        return UNAVAILABLE
    try:
        temps = psutil_mod.sensors_temperatures() or {}
        for key in ("coretemp", "k10temp", "cpu_thermal", "acpitz"):
            entries = temps.get(key)
            if entries:
                current = getattr(entries[0], "current", None)
                if isinstance(current, (int, float)):
                    return round(float(current), 1)
        for entries in temps.values():
            if entries:
                current = getattr(entries[0], "current", None)
                if isinstance(current, (int, float)):
                    return round(float(current), 1)
    except Exception:
        pass
    return UNAVAILABLE


def _check_network_status() -> str:
    try:
        hostname = socket.gethostname()
        ip = socket.gethostbyname(hostname)
        if ip and not ip.startswith("127."):
            return "Connected"
    except Exception:
        pass
    return "Local / Unknown"


def get_system_metrics() -> Dict[str, Any]:
    psutil_mod = _load_psutil()

    # Disk usage works via stdlib shutil even if psutil is missing.
    disk_percent: Union[float, str] = UNAVAILABLE
    disk_free_gb: Union[float, str] = UNAVAILABLE
    try:
        usage = shutil.disk_usage("/")
        disk_percent = round((usage.used / usage.total) * 100.0, 1) if usage.total else UNAVAILABLE
        disk_free_gb = round(usage.free / (1024 ** 3), 1)
    except Exception:
        pass

    if psutil_mod is None:
        return {
            "source": "stdlib_partial",
            "psutil_available": False,
            "cpu_percent": UNAVAILABLE,
            "ram_percent": UNAVAILABLE,
            "ram_used_gb": UNAVAILABLE,
            "ram_total_gb": UNAVAILABLE,
            "disk_percent": disk_percent,
            "disk_free_gb": disk_free_gb,
            "cpu_temp_c": UNAVAILABLE,
            "network_status": _check_network_status(),
        }

    cpu_percent: Union[float, str] = UNAVAILABLE
    ram_percent: Union[float, str] = UNAVAILABLE
    ram_used_gb: Union[float, str] = UNAVAILABLE
    ram_total_gb: Union[float, str] = UNAVAILABLE

    try:
        cpu_percent = round(float(psutil_mod.cpu_percent(interval=None)), 1)
    except Exception:
        pass

    try:
        vm = psutil_mod.virtual_memory()
        ram_percent = round(float(vm.percent), 1)
        ram_used_gb = round(float(vm.used) / (1024 ** 3), 1)
        ram_total_gb = round(float(vm.total) / (1024 ** 3), 1)
    except Exception:
        pass

    return {
        "source": "psutil",
        "psutil_available": True,
        "cpu_percent": cpu_percent,
        "ram_percent": ram_percent,
        "ram_used_gb": ram_used_gb,
        "ram_total_gb": ram_total_gb,
        "disk_percent": disk_percent,
        "disk_free_gb": disk_free_gb,
        "cpu_temp_c": _read_cpu_temp(psutil_mod),
        "network_status": _check_network_status(),
    }

"""Optional NVIDIA GPU monitor using lazy pynvml import with honest 'Unavailable' fallbacks."""

from __future__ import annotations

from typing import Any, Dict

UNAVAILABLE = "Unavailable"


def get_gpu_metrics() -> Dict[str, Any]:
    try:
        import pynvml  # type: ignore
    except Exception:
        return {
            "available": False,
            "name": UNAVAILABLE,
            "usage_percent": UNAVAILABLE,
            "memory_used_mb": UNAVAILABLE,
            "memory_total_mb": UNAVAILABLE,
            "temperature_c": UNAVAILABLE,
        }

    initialized = False
    try:
        pynvml.nvmlInit()
        initialized = True
        count = pynvml.nvmlDeviceGetCount()
        if count <= 0:
            return {
                "available": False,
                "name": UNAVAILABLE,
                "usage_percent": UNAVAILABLE,
                "memory_used_mb": UNAVAILABLE,
                "memory_total_mb": UNAVAILABLE,
                "temperature_c": UNAVAILABLE,
            }
        handle = pynvml.nvmlDeviceGetHandleByIndex(0)
        name_raw = pynvml.nvmlDeviceGetName(handle)
        name = name_raw.decode("utf-8", errors="replace") if isinstance(name_raw, bytes) else str(name_raw)
        util = pynvml.nvmlDeviceGetUtilizationRates(handle)
        mem = pynvml.nvmlDeviceGetMemoryInfo(handle)
        temp = pynvml.nvmlDeviceGetTemperature(handle, pynvml.NVML_TEMPERATURE_GPU)
        return {
            "available": True,
            "name": name,
            "usage_percent": round(float(util.gpu), 1),
            "memory_used_mb": round(float(mem.used) / (1024 ** 2), 0),
            "memory_total_mb": round(float(mem.total) / (1024 ** 2), 0),
            "temperature_c": round(float(temp), 1),
        }
    except Exception:
        return {
            "available": False,
            "name": UNAVAILABLE,
            "usage_percent": UNAVAILABLE,
            "memory_used_mb": UNAVAILABLE,
            "memory_total_mb": UNAVAILABLE,
            "temperature_c": UNAVAILABLE,
        }
    finally:
        if initialized:
            try:
                pynvml.nvmlShutdown()
            except Exception:
                pass

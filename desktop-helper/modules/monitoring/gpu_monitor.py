"""Optional NVIDIA GPU monitor using lazy pynvml import with one-shot CPU-only dormancy."""

from __future__ import annotations

from typing import Any, Dict

UNAVAILABLE = "Unavailable"

# Cache absence of discrete GPU after first check so CPU-only hosts stay dormant
_GPU_CHECKED = False
_GPU_AVAILABLE = False


def _unavailable_payload() -> Dict[str, Any]:
    return {
        "available": False,
        "dormant": True,
        "name": UNAVAILABLE,
        "usage_percent": UNAVAILABLE,
        "memory_used_mb": UNAVAILABLE,
        "memory_total_mb": UNAVAILABLE,
        "temperature_c": UNAVAILABLE,
    }


def reset_gpu_probe_cache() -> None:
    """Reset the one-shot GPU probe cache (used in tests or after hardware changes)."""
    global _GPU_CHECKED, _GPU_AVAILABLE
    _GPU_CHECKED = False
    _GPU_AVAILABLE = False


def get_gpu_metrics() -> Dict[str, Any]:
    global _GPU_CHECKED, _GPU_AVAILABLE
    if _GPU_CHECKED and not _GPU_AVAILABLE:
        return _unavailable_payload()

    try:
        import pynvml  # type: ignore
    except Exception:
        _GPU_CHECKED = True
        _GPU_AVAILABLE = False
        return _unavailable_payload()

    initialized = False
    try:
        pynvml.nvmlInit()
        initialized = True
        count = pynvml.nvmlDeviceGetCount()
        if count <= 0:
            _GPU_CHECKED = True
            _GPU_AVAILABLE = False
            return _unavailable_payload()
        _GPU_CHECKED = True
        _GPU_AVAILABLE = True
        handle = pynvml.nvmlDeviceGetHandleByIndex(0)
        name_raw = pynvml.nvmlDeviceGetName(handle)
        name = name_raw.decode("utf-8", errors="replace") if isinstance(name_raw, bytes) else str(name_raw)
        util = pynvml.nvmlDeviceGetUtilizationRates(handle)
        mem = pynvml.nvmlDeviceGetMemoryInfo(handle)
        temp = pynvml.nvmlDeviceGetTemperature(handle, pynvml.NVML_TEMPERATURE_GPU)
        return {
            "available": True,
            "dormant": False,
            "name": name,
            "usage_percent": round(float(util.gpu), 1),
            "memory_used_mb": round(float(mem.used) / (1024 ** 2), 0),
            "memory_total_mb": round(float(mem.total) / (1024 ** 2), 0),
            "temperature_c": round(float(temp), 1),
        }
    except Exception:
        _GPU_CHECKED = True
        _GPU_AVAILABLE = False
        return _unavailable_payload()
    finally:
        if initialized:
            try:
                pynvml.nvmlShutdown()
            except Exception:
                pass

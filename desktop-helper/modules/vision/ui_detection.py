"""UI element detection using Linux AT-SPI accessibility API + optional OpenCV heuristic fallback."""

from __future__ import annotations

import shutil
import subprocess
from typing import Any, Dict, List


class UiDetector:
    """Identifies active window, buttons, inputs, menus, and approximate coordinates."""

    def get_active_window(self) -> Dict[str, Any]:
        if shutil.which("xdotool"):
            try:
                wid = subprocess.check_output(["xdotool", "getactivewindow"], text=True, timeout=2).strip()
                title = subprocess.check_output(["xdotool", "getwindowname", wid], text=True, timeout=2).strip()
                return {"ok": True, "window_id": wid, "title": title, "app": title.split(" - ")[-1] if " - " in title else title}
            except Exception:
                pass
        return {"ok": False, "window_id": "", "title": "Unavailable", "app": "Unavailable"}

    def detect_via_atspi(self, max_items: int = 80) -> List[Dict[str, Any]]:
        """Reads structured UI controls on Linux via AT-SPI (no screenshots needed)."""
        try:
            import gi
            gi.require_version("Atspi", "2.0")
            from gi.repository import Atspi
        except Exception:
            return []

        results: List[Dict[str, Any]] = []
        try:
            desktop = Atspi.get_desktop(0)
            for i in range(desktop.get_child_count()):
                app = desktop.get_child_at_index(i)
                if not app:
                    continue
                stack = [app]
                while stack and len(results) < max_items:
                    node = stack.pop()
                    try:
                        role = node.get_role_name()
                        name = (node.get_name() or "").strip()
                        if role in ("push button", "text", "entry", "menu item", "link", "check box", "combo box") and name:
                            comp = node.get_component_iface()
                            rect = comp.get_extents(Atspi.CoordType.SCREEN) if comp else None
                            if rect and rect.width > 4 and rect.height > 4:
                                results.append({
                                    "kind": "input" if role in ("text", "entry") else ("menu" if role == "menu item" else "control"),
                                    "role": role,
                                    "label": name[:80],
                                    "x": int(rect.x),
                                    "y": int(rect.y),
                                    "width": int(rect.width),
                                    "height": int(rect.height),
                                    "confidence": 0.92,
                                    "source": "atspi",
                                })
                        for c in range(min(node.get_child_count(), 25)):
                            child = node.get_child_at_index(c)
                            if child:
                                stack.append(child)
                    except Exception:
                        continue
        except Exception:
            return []
        return results

    def detect_via_opencv(self, image_path: str, max_items: int = 50) -> List[Dict[str, Any]]:
        """Fallback bounding-box detection of rectangular buttons/cards/inputs via OpenCV contours."""
        try:
            import cv2
        except Exception:
            return []

        elements: List[Dict[str, Any]] = []
        try:
            img = cv2.imread(image_path)
            if img is None:
                return []
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            edges = cv2.Canny(gray, 50, 150)
            contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            for cnt in contours:
                x, y, w, h = cv2.boundingRect(cnt)
                if 28 <= w <= 900 and 18 <= h <= 360:
                    ratio = w / float(h)
                    kind = "input" if (w > 180 and 22 <= h <= 56) else ("control" if ratio > 1.2 else "unknown")
                    elements.append({
                        "kind": kind,
                        "label": f"{kind}_box",
                        "x": int(x),
                        "y": int(y),
                        "width": int(w),
                        "height": int(h),
                        "confidence": 0.45,
                        "source": "opencv",
                    })
                    if len(elements) >= max_items:
                        break
        except Exception:
            return []
        return elements

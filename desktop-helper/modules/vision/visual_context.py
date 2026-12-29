"""Builds structured privacy-respecting screen context from capture, OCR, and UI detection."""

from __future__ import annotations

import os
from typing import Any, Dict, List

from .screen_capture import ScreenCapture
from .text_recognition import TextRecognizer
from .ui_detection import UiDetector


class VisualContextBuilder:
    """Combines active window info, AT-SPI elements, optional OCR & OpenCV into one structured context."""

    def __init__(self) -> None:
        self.capturer = ScreenCapture()
        self.ocr = TextRecognizer()
        self.detector = UiDetector()

    def build(self, *, enable_ocr: bool = False, cleanup_capture: bool = True) -> Dict[str, Any]:
        win = self.detector.get_active_window()
        elements: List[Dict[str, Any]] = self.detector.detect_via_atspi()
        ocr_text = ""
        capture_meta: Dict[str, Any] = {"ok": False, "status": "skipped"}

        cap = self.capturer.capture()
        capture_meta = {k: v for k, v in cap.items() if k != "path"}
        if cap.get("ok") and cap.get("path"):
            img_path = str(cap["path"])
            try:
                if enable_ocr:
                    ocr_res = self.ocr.extract(img_path)
                    ocr_text = str(ocr_res.get("text") or "")
                    elements.extend(ocr_res.get("blocks", [])[:80])
                if not elements:
                    elements.extend(self.detector.detect_via_opencv(img_path))
            finally:
                if cleanup_capture:
                    try:
                        os.remove(img_path)
                    except OSError:
                        pass

        avg_conf = (
            round(sum(float(e.get("confidence", 0.0)) for e in elements) / len(elements), 3)
            if elements
            else 0.0
        )

        return {
            "active_app": win.get("app", "Unavailable"),
            "window_title": win.get("title", "Unavailable"),
            "detected_text": ocr_text,
            "detected_elements": elements[:160],
            "element_count": len(elements),
            "confidence": avg_conf,
            "capture": capture_meta,
        }

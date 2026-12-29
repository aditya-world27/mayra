"""Optional offline OCR wrapper using pytesseract + Tesseract binary."""

from __future__ import annotations

import shutil
import time
from typing import Any, Dict, List


class TextRecognizer:
    """Rate-limited local OCR returning text blocks with bounding boxes & confidence."""

    def __init__(self, min_interval_sec: float = 1.5) -> None:
        self.min_interval_sec = min_interval_sec
        self._last_ts = 0.0

    def is_available(self) -> bool:
        if not shutil.which("tesseract"):
            return False
        try:
            import pytesseract  # noqa: F401
            from PIL import Image  # noqa: F401
            return True
        except Exception:
            return False

    def extract(self, image_path: str, lang: str = "eng") -> Dict[str, Any]:
        now = time.monotonic()
        if now - self._last_ts < self.min_interval_sec:
            return {"ok": False, "status": "rate_limited", "text": "", "blocks": []}
        self._last_ts = now

        if not self.is_available():
            return {
                "ok": False,
                "status": "unavailable",
                "text": "",
                "blocks": [],
                "detail": "Install tesseract-ocr and pytesseract for offline OCR.",
            }

        try:
            import pytesseract
            from PIL import Image

            with Image.open(image_path) as img:
                data = pytesseract.image_to_data(img, lang=lang, output_type=pytesseract.Output.DICT)
            blocks: List[Dict[str, Any]] = []
            words: List[str] = []
            n = len(data.get("text", []))
            for i in range(n):
                txt = str(data["text"][i] or "").strip()
                conf_raw = float(data["conf"][i]) if str(data["conf"][i]).replace("-", "").isdigit() else -1.0
                if not txt or conf_raw < 35:
                    continue
                words.append(txt)
                blocks.append({
                    "kind": "text",
                    "label": txt,
                    "x": int(data["left"][i]),
                    "y": int(data["top"][i]),
                    "width": int(data["width"][i]),
                    "height": int(data["height"][i]),
                    "confidence": round(max(0.0, min(1.0, conf_raw / 100.0)), 3),
                })
            return {
                "ok": True,
                "engine": "tesseract",
                "text": " ".join(words)[:4000],
                "blocks": blocks[:200],
            }
        except Exception as exc:
            return {"ok": False, "status": "error", "text": "", "blocks": [], "detail": str(exc)}

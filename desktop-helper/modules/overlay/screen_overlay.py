"""Click-through transparent desktop overlay with PyQt6 (primary) & Tkinter (fallback) cursor rendering."""

from __future__ import annotations

import math
import os
import threading
import time
from typing import Any, Dict, List, Optional


class _TkCursorOverlay:
    """Lightweight X11 fallback cursor badge using stdlib Tkinter when PyQt6 is unavailable."""

    def __init__(self) -> None:
        self._thread: Optional[threading.Thread] = None
        self._stop_evt = threading.Event()
        self._lock = threading.Lock()
        self._state: Dict[str, Any] = {"cursor": {"visible": False, "x": 240, "y": 200, "label": ""}}
        self._ready = threading.Event()
        self._error: str = ""
        self.visible: bool = False

    def is_available(self) -> bool:
        if not os.environ.get("DISPLAY"):
            return False
        try:
            import tkinter  # noqa: F401
            return True
        except Exception:
            return False

    def start(self) -> Dict[str, Any]:
        if not self.is_available():
            return {"ok": False, "status": "unavailable", "detail": "Tkinter or DISPLAY unavailable."}
        if self._thread and self._thread.is_alive():
            self.visible = True
            return {"ok": True, "status": "running", "backend": "tkinter"}

        self._stop_evt.clear()
        self._ready.clear()
        self._error = ""

        def _runner() -> None:
            try:
                import tkinter as tk

                root = tk.Tk()
                root.overrideredirect(True)
                root.attributes("-topmost", True)
                try:
                    root.attributes("-alpha", 0.92)
                except Exception:
                    pass
                root.configure(bg="#020617")
                win_w, win_h = 220, 44
                root.geometry(f"{win_w}x{win_h}+240+200")

                canvas = tk.Canvas(root, width=win_w, height=win_h, bg="#020617", highlightthickness=0)
                canvas.pack(fill="both", expand=True)

                self.visible = True
                self._ready.set()

                def _tick() -> None:
                    if self._stop_evt.is_set():
                        try:
                            root.destroy()
                        except Exception:
                            pass
                        return
                    with self._lock:
                        cur = dict(self._state.get("cursor") or {})
                        ripple_ts = float(self._state.get("ripple_ts") or 0.0)
                        ripple_kind = str(self._state.get("ripple_kind") or "")
                    if cur.get("visible"):
                        x = int(round(float(cur.get("x", 240))))
                        y = int(round(float(cur.get("y", 200))))
                        label = str(cur.get("label") or "MAYRA")[:22]
                        color = str(cur.get("color") or "#38bdf8")
                        age = time.time() - ripple_ts
                        if age < 0.65:
                            accent = "#34d399" if "scroll" in ripple_kind else "#f43f5e"
                        else:
                            accent = color
                        # Offset slightly so cursor tip never blocks the actual click coordinate underneath
                        ox = max(0, x + 14)
                        oy = max(0, y + 14)
                        root.geometry(f"{win_w}x{win_h}+{ox}+{oy}")
                        root.deiconify()
                        canvas.delete("all")
                        canvas.create_oval(4, 4, 28, 28, outline=accent, width=2)
                        canvas.create_polygon(8, 6, 22, 14, 14, 17, 11, 25, fill=color, outline="#020617", width=1)
                        canvas.create_text(36, 16, anchor="w", text=label, fill="#e0f2fe", font=("TkDefaultFont", 9, "bold"))
                        if age < 0.55:
                            r = 10 + int((age / 0.55) * 10)
                            canvas.create_oval(16 - r, 16 - r, 16 + r, 16 + r, outline=accent, width=2)
                    else:
                        root.withdraw()
                    root.after(28, _tick)

                root.after(28, _tick)
                root.mainloop()
            except Exception as exc:
                self._error = str(exc)
                self.visible = False
                self._ready.set()

        self._thread = threading.Thread(target=_runner, daemon=True, name="mayra-tk-cursor")
        self._thread.start()
        self._ready.wait(timeout=1.5)
        if self._error:
            return {"ok": False, "status": "error", "detail": self._error}
        return {"ok": True, "status": "running", "backend": "tkinter", "click_through": True}

    def stop(self) -> None:
        self._stop_evt.set()
        self.visible = False

    def render_frame(
        self,
        cursor_state: Dict[str, Any],
        shapes: List[Dict[str, Any]],
        cards: List[Dict[str, Any]],
        ripple_kind: str = "",
    ) -> None:
        with self._lock:
            self._state["cursor"] = dict(cursor_state)
            self._state["shapes"] = list(shapes)
            self._state["cards"] = list(cards)
            if ripple_kind:
                self._state["ripple_ts"] = time.time()
                self._state["ripple_kind"] = ripple_kind


class ScreenOverlayWindow:
    """Renders real visible AI cursor, trail ribbon, click ripples, glow highlights, arrows & cards."""

    def __init__(self) -> None:
        self._available: Optional[bool] = None
        self._app = None
        self._window = None
        self._tk_fallback = _TkCursorOverlay()
        self.backend: str = "none"
        self.click_through: bool = True
        self.visible: bool = False

    def is_available(self) -> bool:
        if self._available is not None:
            return self._available
        try:
            import PyQt6.QtWidgets  # noqa: F401
            self._available = bool(os.environ.get("DISPLAY"))
            return self._available
        except Exception:
            self._available = self._tk_fallback.is_available()
            return self._available

    def start(self, click_through: bool = True) -> Dict[str, Any]:
        self.click_through = bool(click_through)
        if not os.environ.get("DISPLAY"):
            return {
                "ok": False,
                "status": "unavailable",
                "backend": "none",
                "detail": "No X11 DISPLAY detected (headless host). Visual overlay requires a desktop session.",
            }

        try:
            from PyQt6.QtCore import Qt, QPointF, QRectF, QTimer
            from PyQt6.QtGui import QColor, QFont, QPainter, QPainterPath, QPen, QPolygonF
            from PyQt6.QtWidgets import QApplication, QWidget

            class _MayraCursorCanvas(QWidget):
                def __init__(self) -> None:
                    super().__init__()
                    self._mayra_state: Dict[str, Any] = {
                        "cursor": {"visible": False, "x": 240, "y": 200, "color": "#38bdf8", "trail": [], "label": ""},
                        "shapes": [],
                        "cards": [],
                        "ripple_ts": 0.0,
                        "ripple_x": 0.0,
                        "ripple_y": 0.0,
                        "ripple_kind": "",
                    }
                    self._timer = QTimer(self)
                    self._timer.timeout.connect(self.update)
                    self._timer.start(33)

                def paintEvent(self, _event: Any) -> None:  # noqa: N802
                    st = self._mayra_state
                    cur = st.get("cursor") or {}
                    shapes = st.get("shapes") or []
                    ripple_age = time.time() - float(st.get("ripple_ts") or 0.0)
                    has_ripple = ripple_age < 0.75
                    if not cur.get("visible") and not shapes and not has_ripple:
                        return

                    painter = QPainter(self)
                    painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)

                    # Draw highlight shapes (rect / circle / arrow)
                    for shape in shapes:
                        stroke = QColor(str(shape.get("color") or "#38bdf8"))
                        fill = QColor(stroke)
                        fill.setAlpha(34)
                        pen = QPen(stroke, 2.5, Qt.PenStyle.DashLine)
                        painter.setPen(pen)
                        painter.setBrush(fill)
                        kind = str(shape.get("kind") or "rect")
                        if kind == "rect":
                            rx = float(shape.get("x", 80))
                            ry = float(shape.get("y", 80))
                            rw = float(shape.get("width", 180))
                            rh = float(shape.get("height", 64))
                            painter.drawRoundedRect(QRectF(rx, ry, rw, rh), 10, 10)
                            label = str(shape.get("label") or "")
                            if label:
                                painter.setPen(stroke)
                                painter.setFont(QFont("Sans", 10, QFont.Weight.Bold))
                                painter.drawText(int(rx + 6), max(16, int(ry - 8)), label)
                        elif kind == "circle":
                            cx = float(shape.get("cx", 200))
                            cy = float(shape.get("cy", 200))
                            rad = float(shape.get("radius", 36))
                            painter.drawEllipse(QPointF(cx, cy), rad, rad)
                        elif kind == "arrow":
                            x1, y1 = float(shape.get("x1", 120)), float(shape.get("y1", 120))
                            x2, y2 = float(shape.get("x2", 260)), float(shape.get("y2", 220))
                            painter.setPen(QPen(stroke, 3.0))
                            painter.drawLine(QPointF(x1, y1), QPointF(x2, y2))

                    # Draw expanding click / scroll ripple
                    if has_ripple:
                        rx = float(st.get("ripple_x") or cur.get("x", 0))
                        ry = float(st.get("ripple_y") or cur.get("y", 0))
                        prog = max(0.0, min(1.0, ripple_age / 0.75))
                        rad = 10.0 + prog * 46.0
                        rkind = str(st.get("ripple_kind") or "click")
                        rc = QColor("#34d399" if "scroll" in rkind else "#38bdf8")
                        rc.setAlpha(int((1.0 - prog) * 235))
                        painter.setBrush(Qt.BrushStyle.NoBrush)
                        painter.setPen(QPen(rc, 3.0 * (1.0 - prog * 0.45)))
                        painter.drawEllipse(QPointF(rx, ry), rad, rad)
                        if "scroll" in rkind:
                            dir_y = -18.0 if "up" in rkind else 18.0
                            painter.drawLine(QPointF(rx, ry - dir_y * 0.5), QPointF(rx, ry + dir_y * 0.8))

                    # Draw cursor ribbon trail + glowing pointer arrow + floating pill label
                    if cur.get("visible"):
                        color = QColor(str(cur.get("color") or "#38bdf8"))
                        trail = cur.get("trail") or []
                        if len(trail) >= 2:
                            path = QPainterPath(QPointF(float(trail[0][0]), float(trail[0][1])))
                            for pt in trail[1:]:
                                path.lineTo(QPointF(float(pt[0]), float(pt[1])))
                            tcol = QColor(color)
                            tcol.setAlpha(150)
                            painter.setBrush(Qt.BrushStyle.NoBrush)
                            painter.setPen(QPen(tcol, 3.5, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin))
                            painter.drawPath(path)

                        px = float(cur.get("x", 240))
                        py = float(cur.get("y", 200))
                        size = max(20.0, float(cur.get("size_px", 24)))

                        # Outer glow halo
                        halo = QColor(color)
                        halo.setAlpha(70)
                        painter.setBrush(halo)
                        painter.setPen(QPen(color, 1.8))
                        painter.drawEllipse(QPointF(px, py), size * 0.82, size * 0.82)

                        # Arrow polygon anchored precisely at (px, py)
                        arrow = QPolygonF([
                            QPointF(px, py),
                            QPointF(px + size * 0.92, py + size * 0.46),
                            QPointF(px + size * 0.48, py + size * 0.58),
                            QPointF(px + size * 0.34, py + size * 0.98),
                        ])
                        painter.setBrush(color)
                        painter.setPen(QPen(QColor("#020617"), 2.0))
                        painter.drawPolygon(arrow)

                        # Bright tip glint
                        painter.setBrush(QColor("#ffffff"))
                        painter.setPen(Qt.PenStyle.NoPen)
                        painter.drawEllipse(QPointF(px + 2, py + 2), 2.5, 2.5)

                        label = str(cur.get("label") or "").strip()
                        if label:
                            font = QFont("Sans", 9, QFont.Weight.Bold)
                            painter.setFont(font)
                            fm = painter.fontMetrics()
                            tw = fm.horizontalAdvance(label)
                            th = fm.height()
                            bx, by = px + size * 0.9, py + size * 0.65
                            bg = QColor("#020617")
                            bg.setAlpha(235)
                            painter.setBrush(bg)
                            painter.setPen(QPen(color, 1.4))
                            painter.drawRoundedRect(QRectF(bx, by, tw + 16, th + 8), 6, 6)
                            painter.setPen(QColor("#e0f2fe"))
                            painter.drawText(int(bx + 8), int(by + fm.ascent() + 4), label)

                    painter.end()

            self._app = QApplication.instance() or QApplication([])
            win = _MayraCursorCanvas()
            flags = (
                Qt.WindowType.FramelessWindowHint
                | Qt.WindowType.WindowStaysOnTopHint
                | Qt.WindowType.Tool
            )
            if self.click_through:
                flags |= Qt.WindowType.WindowTransparentForInput
            win.setWindowFlags(flags)
            win.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground, True)
            win.setAttribute(Qt.WidgetAttribute.WA_ShowWithoutActivating, True)

            screen = self._app.primaryScreen()
            if screen:
                win.setGeometry(screen.geometry())
            win.show()
            self._window = win
            self.backend = "pyqt6"
            self.visible = True
            return {"ok": True, "status": "running", "backend": "pyqt6", "click_through": self.click_through}
        except Exception as qt_exc:
            # Automatic fallback to stdlib Tkinter floating cursor badge on Kali Linux
            tk_res = self._tk_fallback.start()
            if tk_res.get("ok"):
                self.backend = "tkinter"
                self.visible = True
                return tk_res
            return {
                "ok": False,
                "status": "error",
                "backend": "none",
                "detail": f"PyQt6 failed ({qt_exc}); Tkinter fallback failed ({tk_res.get('detail', 'unavailable')}).",
            }

    def stop(self) -> None:
        if self._window is not None:
            try:
                self._window.close()
            except Exception:
                pass
            self._window = None
        if self.backend == "tkinter":
            self._tk_fallback.stop()
        self.backend = "none"
        self.visible = False

    def render_frame(
        self,
        cursor_state: Dict[str, Any],
        shapes: List[Dict[str, Any]],
        cards: List[Dict[str, Any]],
        ripple_kind: str = "",
    ) -> None:
        """Queues non-blocking state refresh on the active PyQt6 or Tkinter overlay."""
        if self.backend == "tkinter":
            self._tk_fallback.render_frame(cursor_state, shapes, cards, ripple_kind=ripple_kind)
            return
        if self._window is None:
            return
        try:
            st = getattr(self._window, "_mayra_state", {}) or {}
            st["cursor"] = dict(cursor_state)
            st["shapes"] = list(shapes)
            st["cards"] = list(cards)
            if ripple_kind:
                st["ripple_ts"] = time.time()
                st["ripple_x"] = float(cursor_state.get("x", 0))
                st["ripple_y"] = float(cursor_state.get("y", 0))
                st["ripple_kind"] = ripple_kind
            self._window._mayra_state = st
            self._window.update()
        except Exception:
            pass

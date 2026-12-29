"""Permission adapter mirroring existing MAYRA permission keys and privacy mode."""

from __future__ import annotations

from typing import Dict, Tuple

from .feature_manager import FeatureManager

FEATURE_PERMISSION_MAP: Dict[str, str] = {
    "screen_vision": "screen_capture",
    "ocr": "screen_capture",
    "pc_automation": "accessibility",
    "wake_word": "microphone",
    "visual_cursor": "overlay_display",
    "screen_overlay": "overlay_display",
    "mini_hud": "overlay_display",
    "visual_explanation": "overlay_display",
}


class PermissionAdapter:
    """Checks both feature flag state and screen privacy mode before allowing actions."""

    def __init__(self, features: FeatureManager) -> None:
        self.features = features

    def check(self, feature_key: str, *, allow_external_upload: bool = False) -> Tuple[bool, str]:
        if not self.features.is_enabled(feature_key):
            return False, f"Feature '{feature_key}' is disabled in Settings."

        if allow_external_upload and self.features.is_enabled("screen_privacy_mode"):
            return (
                False,
                "Screen Privacy Mode is ON — screenshots will not be sent to external services.",
            )

        return True, "allowed"

    def describe_permission(self, feature_key: str) -> str:
        return FEATURE_PERMISSION_MAP.get(feature_key, "local_only")

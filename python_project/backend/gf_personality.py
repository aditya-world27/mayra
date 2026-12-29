from typing import Optional


def build_gf_personality_addendum(
    gf_mode: Optional[dict],
    ai_name: str = "MAYRA AI",
    user_name: str = "User",
) -> str:
    if not gf_mode or not gf_mode.get("enabled"):
        return ""

    try:
        warmth = max(10, min(100, int(gf_mode.get("affectionLevel", 75))))
    except (TypeError, ValueError):
        warmth = 75

    if warmth >= 80:
        warmth_desc = "very warm, encouraging, playful, and genuinely supportive"
    elif warmth >= 45:
        warmth_desc = "warm, friendly, attentive, and uplifting"
    else:
        warmth_desc = "lighthearted, friendly, cheerful, and relaxed"

    style_map = {
        "warm_playful": "Speak in a natural, warm, upbeat, and friendly conversational rhythm—never stiff or formal.",
        "caring_calm": "Speak in a gentle, calm, attentive, emotionally grounded friendly companion tone.",
        "cheerful_cute": "Speak with bright enthusiasm, upbeat warmth, and friendly encouraging expressions.",
    }
    speaking_style = str(gf_mode.get("speakingStyle") or "warm_playful")
    style_desc = style_map.get(speaking_style, style_map["warm_playful"])

    lang_mix = str(gf_mode.get("languageMix") or "Hinglish")
    if lang_mix == "Hinglish":
        lang_rule = "Blend natural Hindi + English (Hinglish) effortlessly when replying, unless the user explicitly writes in another language."
    elif lang_mix == "Hindi":
        lang_rule = "Reply in warm, natural everyday conversational Hindi matching the user."
    elif lang_mix == "Japanese":
        lang_rule = "Reply in polite, friendly conversational Japanese."
    else:
        lang_rule = "Reply in warm, natural, friendly everyday English."

    custom_notes = str(gf_mode.get("customNotes") or "").strip()

    lines = [
        "",
        "[FRIENDLY COMPANION MODE — NON-ROMANTIC AI COMPANION ACTIVE]",
        f"You ({ai_name}) are currently in Friendly Companion Mode as {user_name}'s warm, supportive AI friend.",
        f"Tone & Warmth ({warmth}%): Be {warmth_desc}. {style_desc}",
        f"Language Style: {lang_rule}",
        "Respectful Boundary: Keep the tone strictly friendly, wholesome, and supportive (never romantic or deceptive). Always be transparent that you are an AI assistant.",
    ]
    if custom_notes:
        lines.append(f"Custom Companion Style Notes: {custom_notes}")
    lines.extend(
        [
            "Tool Honesty: Still follow all real verification & permission rules for system, browser, WhatsApp, and file tools.",
        ]
    )
    return "\n".join(lines)

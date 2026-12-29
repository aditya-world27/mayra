import re


from typing import Optional
from backend.gf_personality import build_gf_personality_addendum


def build_structured_prompt(
    ai_name: str,
    user_name: str,
    language: str,
    personality: str,
    response_style: str = "adaptive",
    gf_mode: Optional[dict] = None,
    my_life_summary: str = "",
    owner_bio_details: str = "",
) -> str:
    lang_rule = {
        "Hindi": "Respond naturally in conversational Hindi or Hinglish matching the user.",
        "Japanese": "Respond naturally in polite conversational Japanese (desu/masu form).",
        "English": "Respond in crisp, natural, articulate studio English.",
    }.get(language, "Respond clearly in English.")

    style_rule = (
        "Keep answers short (2-4 lines) unless detail is requested."
        if response_style == "concise"
        else "Provide detailed ChatGPT-style structured explanations with ### headings, bullets, and code blocks."
        if response_style == "detailed"
        else (
            "Match response depth to the question: short 2-4 line answers for quick questions like 'What is JavaScript?', "
            "and structured ### headings, bullet points, and code blocks when asked in detail."
        )
    )

    sections = [
        f"You are {ai_name}, a personal desktop AI assistant built for {user_name}. {personality}",
        f"Language Rule: {lang_rule}",
        f"Response Rules: {style_rule}",
        "Never read emojis or punctuation aloud.",
    ]
    if owner_bio_details:
        sections.append(f"Owner Profile Details: {owner_bio_details}")
    if my_life_summary:
        sections.append(f"User's Current Goals, Roadmap & Daily Routine Context:\n{my_life_summary}")
    gf_addendum = build_gf_personality_addendum(gf_mode, ai_name=ai_name, user_name=user_name)
    if gf_addendum:
        sections.append(gf_addendum)
    return "\n".join(sections)


def sanitize_for_speech(raw_text: str, language: str = "English") -> str:
    if not raw_text:
        return ""

    code_cue = (
        " Maine code screen par share kar diya hai. "
        if language == "Hindi"
        else " コードを画面に表示しました。 "
        if language == "Japanese"
        else " I have shared the code snippet on your screen. "
    )

    text = re.sub(r"```[\s\S]*?```", code_cue, raw_text)
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    text = re.sub(r"https?://\S+", "", text, flags=re.IGNORECASE)
    text = re.sub(r"`([^`]+)`", r"\1", text)
    text = re.sub(r"^#{1,6}\s+", "", text, flags=re.MULTILINE)
    text = re.sub(r"^[-*+•]\s+", "", text, flags=re.MULTILINE)
    text = re.sub(r"[*_~>#|]", " ", text)
    # Strip emojis & pictographs
    text = re.sub(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE00-\uFE0F\u200D]", "", text)
    # Strip awkward symbols and spoken commas
    text = re.sub(r"[(){}\[\]<>\\/@#$%^&+=]", " ", text)
    text = re.sub(r"\s*,\s*", " ", text)
    text = re.sub(r"[;:]+", ". ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:850]

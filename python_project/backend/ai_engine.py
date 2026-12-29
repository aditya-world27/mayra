import os
from pathlib import Path
import requests
from groq import Groq
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

GEMINI_MODELS = [
    {"id": "gemini-4-hydrogen", "label": "Gemini 4 Hydrogen (Fast & Smart)"},
    {"id": "gemini-3.1-flash-lite", "label": "Gemini 3.1 Flash Lite (Ultra Fast)"},
    {"id": "gemini-2.5-flash", "label": "Gemini 2.5 Flash"},
    {"id": "gemini-2.5-flash-lite", "label": "Gemini 2.5 Flash-Lite"},
    {"id": "gemini-2.5-pro", "label": "Gemini 2.5 Pro"},
    {"id": "gemini-4-neon", "label": "Gemini 4 Neon (Coding & Reasoning)"},
    {"id": "gemini-4-carbon", "label": "Gemini 4 Carbon (Deep Reasoning)"},
    {"id": "gemini-4-argon", "label": "Gemini 4 Argon (Balanced Pro)"},
]

GROQ_MODELS = [
    {"id": "llama-3.3-70b-versatile", "label": "Llama 3.3 70B Versatile"},
    {"id": "llama-3.1-8b-instant", "label": "Llama 3.1 8B Instant"},
    {"id": "meta-llama/llama-4-scout-17b-16e-instruct", "label": "Llama 4 Scout 17B"},
    {"id": "meta-llama/llama-4-maverick-17b-128e-instruct", "label": "Llama 4 Maverick 17B"},
    {"id": "openai/gpt-oss-120b", "label": "OpenAI GPT-OSS 120B"},
    {"id": "openai/gpt-oss-20b", "label": "OpenAI GPT-OSS 20B"},
]


class AIEngine:
    def __init__(self):
        self.gemini_api_key = os.getenv("GEMINI_API_KEY", "")
        self.groq_api_key = os.getenv("GROQ_API_KEY", "")
        self.default_gemini_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
        self.default_groq_model = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")

    def _try_gemini_chain(self, user_input, chat_history, system_context, g_key, g_model, auto_failover):
        candidates = (
            list(dict.fromkeys([g_model, "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-4-hydrogen"]))
            if auto_failover
            else [g_model]
        )
        last_err = None
        for m in candidates:
            text, err = self._call_gemini(user_input, chat_history, system_context, g_key, m)
            if text:
                return text, m, None
            last_err = err
        return None, g_model, last_err

    def _try_groq_chain(self, user_input, chat_history, system_context, gr_key, gr_model, auto_failover):
        candidates = (
            list(dict.fromkeys([gr_model, "llama-3.3-70b-versatile", "llama-3.1-8b-instant"]))
            if auto_failover
            else [gr_model]
        )
        last_err = None
        for m in candidates:
            text, err = self._call_groq(user_input, chat_history, system_context, gr_key, m)
            if text:
                return text, m, None
            last_err = err
        return None, gr_model, last_err

    def generate_response(
        self,
        user_input: str,
        chat_history: list,
        system_context: str,
        provider: str = "gemini",
        gemini_model: str = None,
        groq_model: str = None,
        gemini_key: str = None,
        groq_key: str = None,
        auto_failover: bool = True,
    ):
        g_key = gemini_key or self.gemini_api_key
        gr_key = groq_key or self.groq_api_key
        g_model = gemini_model or self.default_gemini_model
        gr_model = groq_model or self.default_groq_model

        if provider == "gemini":
            text, used_m, err = self._try_gemini_chain(
                user_input, chat_history, system_context, g_key, g_model, auto_failover
            )
            if text:
                return text, "gemini", used_m, None
            if auto_failover and gr_key:
                fb_text, fb_m, fb_err = self._try_groq_chain(
                    user_input, chat_history, system_context, gr_key, gr_model, True
                )
                if fb_text:
                    return fb_text, "groq", fb_m, None
                return None, "gemini", g_model, f"{err} | Groq fallback: {fb_err}"
            return None, "gemini", g_model, err

        text, used_m, err = self._try_groq_chain(
            user_input, chat_history, system_context, gr_key, gr_model, auto_failover
        )
        if text:
            return text, "groq", used_m, None
        if auto_failover and g_key:
            fb_text, fb_m, fb_err = self._try_gemini_chain(
                user_input, chat_history, system_context, g_key, g_model, True
            )
            if fb_text:
                return fb_text, "gemini", fb_m, None
            return None, "groq", gr_model, f"{err} | Gemini fallback: {fb_err}"
        return None, "groq", gr_model, err

    def _call_gemini(self, user_input, chat_history, system_context, api_key, model):
        if not api_key or api_key.startswith("your_") or api_key == "MY_GEMINI_API_KEY":
            return None, "GEMINI_API_KEY is not configured in .env."

        contents = []
        for msg in chat_history[-10:]:
            role = "user" if msg.get("role") == "user" else "model"
            contents.append({"role": role, "parts": [{"text": msg.get("content", "")}]})
        contents.append({"role": "user", "parts": [{"text": user_input}]})

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        try:
            res = requests.post(
                url,
                params={"key": api_key},
                json={
                    "contents": contents,
                    "system_instruction": {"parts": [{"text": system_context}]},
                },
                timeout=30,
            )
            if res.status_code == 200:
                data = res.json()
                text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                return text, None
            err_msg = res.json().get("error", {}).get("message", res.text)
            return None, f"Gemini Error ({res.status_code}): {err_msg}"
        except Exception as exc:
            return None, f"Gemini Connection Error: {exc}"

    def _call_groq(self, user_input, chat_history, system_context, api_key, model):
        if not api_key or api_key.startswith("your_") or api_key == "MY_GROQ_API_KEY":
            return None, "GROQ_API_KEY is not configured in .env."

        try:
            client = Groq(api_key=api_key)
            messages = [{"role": "system", "content": system_context}]
            for msg in chat_history[-10:]:
                role = "user" if msg.get("role") == "user" else "assistant"
                messages.append({"role": role, "content": msg.get("content", "")})
            messages.append({"role": "user", "content": user_input})

            completion = client.chat.completions.create(
                model=model or "llama-3.3-70b-versatile",
                messages=messages,
                temperature=0.7,
                max_tokens=1536,
            )
            return completion.choices[0].message.content.strip(), None
        except Exception as exc:
            return None, f"Groq Error: {exc}"

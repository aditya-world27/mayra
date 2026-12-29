import json
import os
from datetime import datetime


class MemoryManager:
    def __init__(self, data_file="data/user_profile.json"):
        self.data_file = data_file
        self.data = self._load_data()

    def _load_data(self):
        if os.path.exists(self.data_file):
            try:
                with open(self.data_file, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception:
                pass
        return {
            "profile": {
                "name": "Aditya",
                "username": "its.aditya.world",
                "bio": "Dream Big • Learn More • Grow Together",
                "ai_name": "MAYRA AI",
                "ai_owner": "Aditya",
                "assistant_personality": (
                    "You are MAYRA AI, a loyal, warm, highly capable personal AI assistant for Aditya. "
                    "Speak naturally and concisely. Match the user's selected language (Hindi, English, or Japanese)."
                ),
            },
            "memories": [
                {"id": 1, "text": "User name is Aditya", "cat": "Personal", "created": "2026-01-01"},
                {"id": 2, "text": "Prefers futuristic midnight purple anime UI", "cat": "Preferences", "created": "2026-01-01"},
            ],
            "chat_history": [],
        }

    def _save_memory(self):
        os.makedirs(os.path.dirname(self.data_file), exist_ok=True)
        with open(self.data_file, "w", encoding="utf-8") as f:
            json.dump(self.data, f, indent=4, ensure_ascii=False)

    def get_profile(self):
        return self.data.get("profile", {})

    def update_profile(self, name=None, username=None, bio=None, ai_name=None, ai_owner=None, personality=None):
        profile = self.data.setdefault("profile", {})
        if name is not None:
            profile["name"] = name
        if username is not None:
            profile["username"] = username
        if bio is not None:
            profile["bio"] = bio
        if ai_name is not None:
            profile["ai_name"] = ai_name
        if ai_owner is not None:
            profile["ai_owner"] = ai_owner
        if personality is not None:
            profile["assistant_personality"] = personality
        self._save_memory()
        return profile

    def list_memories(self):
        return self.data.setdefault("memories", [])

    def add_memory(self, text: str, cat: str = "Personal"):
        memories = self.data.setdefault("memories", [])
        item = {
            "id": int(datetime.now().timestamp() * 1000),
            "text": text,
            "cat": cat,
            "created": datetime.now().strftime("%Y-%m-%d"),
        }
        memories.insert(0, item)
        self._save_memory()
        return item

    def delete_memory(self, mem_id: int):
        memories = self.data.setdefault("memories", [])
        self.data["memories"] = [m for m in memories if m.get("id") != mem_id]
        self._save_memory()

    def add_message(self, role: str, content: str, engine_used: str = "gemini"):
        entry = {
            "role": role,
            "content": content,
            "engine": engine_used,
            "timestamp": datetime.now().isoformat(),
        }
        self.data.setdefault("chat_history", []).append(entry)
        if len(self.data["chat_history"]) > 150:
            self.data["chat_history"] = self.data["chat_history"][-150:]
        self._save_memory()

    def get_recent_history(self, limit: int = 12):
        return self.data.get("chat_history", [])[-limit:]

    def clear_history(self):
        self.data["chat_history"] = []
        self._save_memory()

    def get_system_context(self, language: str = "English"):
        p = self.get_profile()
        ai_name = p.get("ai_name", "MAYRA AI")
        owner = p.get("ai_owner", "Aditya")
        persona = p.get("assistant_personality", "")
        lang_instruction = {
            "Hindi": "Respond naturally in conversational Hindi (or natural Hinglish if user writes Hinglish) with warm feminine tone.",
            "Japanese": "Respond naturally in polite, friendly conversational Japanese (desu/masu form) with gentle tone.",
            "English": "Respond naturally in clear, articulate, friendly English.",
        }.get(language, "Respond in the user's preferred language.")

        return (
            f"You are {ai_name}, an intelligent personal AI assistant built exclusively for {owner}. {persona}\n"
            f"Active Language Mode: {language}. {lang_instruction}\n"
            f"Follow the user's exact instructions carefully without fabricating facts or going off-topic."
        )

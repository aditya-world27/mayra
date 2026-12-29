import asyncio
import io
import os
import tempfile
import edge_tts
from gtts import gTTS
import pyttsx3
from backend.response_rules import sanitize_for_speech


class VoiceEngine:
    """
    Three dedicated natural female voice models for Hindi, English, and Japanese.
    English uses en-US-AriaNeural for warm, crisp studio-grade clarity.
    """

    def __init__(self):
        self.models = {
            "hindi_girl": {
                "id": "hindi_girl",
                "label": "Hindi Girl (Swara Neural)",
                "language": "Hindi",
                "voice": "hi-IN-SwaraNeural",
                "engine": "edge-tts + gTTS fallback",
            },
            "english_girl": {
                "id": "english_girl",
                "label": "English Girl (Aria Studio Neural)",
                "language": "English",
                "voice": "en-US-AriaNeural",
                "engine": "edge-tts + gTTS fallback",
            },
            "japanese_girl": {
                "id": "japanese_girl",
                "label": "Japanese Girl (Nanami Neural)",
                "language": "Japanese",
                "voice": "ja-JP-NanamiNeural",
                "engine": "edge-tts + pyttsx3 fallback",
            },
        }

    def list_models(self):
        return list(self.models.values())

    @staticmethod
    def _format_rate(speed: float) -> str:
        pct = int(round((speed - 1.0) * 100))
        return f"+{pct}%" if pct >= 0 else f"{pct}%"

    @staticmethod
    def _format_pitch(pitch: float) -> str:
        hz = int(round((pitch - 1.0) * 40))
        return f"+{hz}Hz" if hz >= 0 else f"{hz}Hz"

    async def _synthesize_edge_tts(
        self, text: str, voice_name: str, speed: float = 1.0, pitch: float = 1.0
    ) -> io.BytesIO:
        communicate = edge_tts.Communicate(
            text=text,
            voice=voice_name,
            rate=self._format_rate(speed),
            pitch=self._format_pitch(pitch),
        )
        mp3_fp = io.BytesIO()
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                mp3_fp.write(chunk["data"])
        mp3_fp.seek(0)
        return mp3_fp

    def _hindi_voice(self, text: str, speed: float = 1.0, pitch: float = 1.0):
        try:
            audio_fp = asyncio.run(
                self._synthesize_edge_tts(text, "hi-IN-SwaraNeural", speed, pitch)
            )
            if audio_fp.getbuffer().nbytes > 0:
                return audio_fp, "audio/mpeg"
        except Exception:
            pass

        tts = gTTS(text=text, lang="hi", slow=False)
        mp3_fp = io.BytesIO()
        tts.write_to_fp(mp3_fp)
        mp3_fp.seek(0)
        return mp3_fp, "audio/mpeg"

    def _english_voice(self, text: str, speed: float = 1.0, pitch: float = 1.0):
        try:
            audio_fp = asyncio.run(
                self._synthesize_edge_tts(text, "en-US-AriaNeural", speed, pitch)
            )
            if audio_fp.getbuffer().nbytes > 0:
                return audio_fp, "audio/mpeg"
        except Exception:
            pass

        tts = gTTS(text=text, lang="en", tld="com", slow=False)
        mp3_fp = io.BytesIO()
        tts.write_to_fp(mp3_fp)
        mp3_fp.seek(0)
        return mp3_fp, "audio/mpeg"

    def _japanese_voice(self, text: str, speed: float = 1.0, pitch: float = 1.0):
        try:
            audio_fp = asyncio.run(
                self._synthesize_edge_tts(text, "ja-JP-NanamiNeural", speed, pitch)
            )
            if audio_fp.getbuffer().nbytes > 0:
                return audio_fp, "audio/mpeg"
        except Exception:
            pass

        try:
            tts = gTTS(text=text, lang="ja", slow=False)
            mp3_fp = io.BytesIO()
            tts.write_to_fp(mp3_fp)
            mp3_fp.seek(0)
            return mp3_fp, "audio/mpeg"
        except Exception:
            pass

        engine = pyttsx3.init()
        engine.setProperty("rate", int(155 * speed))
        voices = engine.getProperty("voices")
        for v in voices:
            if "ja" in v.id.lower() or "japan" in v.name.lower() or "haruka" in v.name.lower():
                engine.setProperty("voice", v.id)
                break

        fd, temp_path = tempfile.mkstemp(suffix=".wav")
        os.close(fd)
        try:
            engine.save_to_file(text, temp_path)
            engine.runAndWait()
            with open(temp_path, "rb") as f:
                audio_fp = io.BytesIO(f.read())
            audio_fp.seek(0)
            return audio_fp, "audio/wav"
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)

    def generate_speech(
        self,
        text: str,
        model: str = "english_girl",
        speed: float = 1.0,
        pitch: float = 1.0,
    ):
        lang = "Hindi" if model == "hindi_girl" else "Japanese" if model == "japanese_girl" else "English"
        clean_text = sanitize_for_speech(text, language=lang)
        if not clean_text:
            raise ValueError("Empty text for speech synthesis")

        if model == "hindi_girl":
            return self._hindi_voice(clean_text, speed, pitch)
        if model == "japanese_girl":
            return self._japanese_voice(clean_text, speed, pitch)
        return self._english_voice(clean_text, speed, pitch)

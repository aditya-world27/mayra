import json
import os
from flask import Flask, jsonify, request, send_file, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv
from backend.ai_engine import AIEngine, GEMINI_MODELS, GROQ_MODELS
from backend.desktop_agent import DesktopAgent
from backend.memory import MemoryManager
from backend.response_rules import build_structured_prompt, sanitize_for_speech
from backend.task_planner import TaskPlanner
from backend.voice import VoiceEngine

load_dotenv()

FRONTEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))
app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")
CORS(app, resources={r"/api/*": {"origins": "*"}})

memory = MemoryManager()
ai_engine = AIEngine()
voice_engine = VoiceEngine()
desktop_agent = DesktopAgent()
KEYS_FILE = "data/api_keys.json"


def load_keys():
    keys = {
        "gemini_key": os.getenv("GEMINI_API_KEY", ""),
        "groq_key": os.getenv("GROQ_API_KEY", ""),
        "primary": "gemini",
        "gemini_model": "gemini-4-hydrogen",
        "groq_model": "llama-3.3-70b-versatile",
    }
    if os.path.exists(KEYS_FILE):
        try:
            with open(KEYS_FILE, "r", encoding="utf-8") as f:
                saved = json.load(f)
                for k in keys:
                    if saved.get(k):
                        keys[k] = saved[k]
        except Exception:
            pass
    return keys


def save_keys_to_disk(data):
    os.makedirs("data", exist_ok=True)
    existing = load_keys()
    for field in ["gemini_key", "groq_key", "primary", "gemini_model", "groq_model"]:
        if data.get(field):
            existing[field] = data[field]
    with open(KEYS_FILE, "w", encoding="utf-8") as f:
        json.dump(existing, f, indent=4)
    return existing


@app.route("/")
def serve_ui():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/api/models", methods=["GET"])
def list_models():
    keys = load_keys()
    return jsonify(
        {
            "gemini_models": GEMINI_MODELS,
            "groq_models": GROQ_MODELS,
            "voice_models": voice_engine.list_models(),
            "gemini_configured": bool(keys.get("gemini_key")),
            "groq_configured": bool(keys.get("groq_key")),
            "primary": keys.get("primary", "gemini"),
            "gemini_model": keys.get("gemini_model", "gemini-4-hydrogen"),
            "groq_model": keys.get("groq_model", "llama-3.3-70b-versatile"),
        }
    )


@app.route("/api/keys", methods=["GET", "POST"])
def handle_keys():
    if request.method == "GET":
        k = load_keys()
        return jsonify(
            {
                "gemini_configured": bool(k.get("gemini_key")),
                "groq_configured": bool(k.get("groq_key")),
                "primary": k.get("primary", "gemini"),
                "gemini_model": k.get("gemini_model", "gemini-4-hydrogen"),
                "groq_model": k.get("groq_model", "llama-3.3-70b-versatile"),
            }
        )
    updated = save_keys_to_disk(request.json or {})
    return jsonify({"status": "saved", "primary": updated["primary"]})


@app.route("/api/test-connection", methods=["POST"])
def test_connection():
    data = request.json or {}
    provider = data.get("provider", "gemini")
    k = load_keys()
    reply, used_provider, used_model, err = ai_engine.generate_response(
        user_input="Reply with OK only.",
        chat_history=[],
        system_context="You are a connectivity test. Reply with OK.",
        provider=provider,
        gemini_model=data.get("gemini_model") or k.get("gemini_model"),
        groq_model=data.get("groq_model") or k.get("groq_model"),
        gemini_key=data.get("api_key") if provider == "gemini" else None,
        groq_key=data.get("api_key") if provider == "groq" else None,
        auto_failover=False,
    )
    return jsonify({"ok": not bool(err), "reply": reply, "provider": used_provider, "model": used_model, "error": err})


@app.route("/api/profile", methods=["GET", "POST"])
def manage_profile():
    if request.method == "GET":
        return jsonify(memory.get_profile())
    data = request.json or {}
    return jsonify(
        memory.update_profile(
            name=data.get("name"),
            username=data.get("username"),
            bio=data.get("bio"),
            ai_name=data.get("ai_name"),
            ai_owner=data.get("ai_owner"),
            personality=data.get("personality"),
        )
    )


@app.route("/api/memories", methods=["GET", "POST", "DELETE"])
def manage_memories():
    if request.method == "GET":
        return jsonify(memory.list_memories())
    if request.method == "POST":
        data = request.json or {}
        text = (data.get("text") or "").strip()
        if not text:
            return jsonify({"error": "Memory text is required"}), 400
        return jsonify(memory.add_memory(text, data.get("cat", "Personal")))
    mem_id = request.args.get("id", type=int)
    if mem_id:
        memory.delete_memory(mem_id)
    return jsonify({"ok": True})


@app.route("/api/permissions", methods=["GET", "POST"])
def handle_permissions():
    if request.method == "GET":
        return jsonify(
            {
                "permissions": desktop_agent.permissions.list(),
                "capabilities": desktop_agent.detect_capabilities(),
            }
        )
    data = request.json or {}
    updated = desktop_agent.permissions.set_status(data.get("key", ""), data.get("status", ""))
    if not updated:
        return jsonify({"error": "Invalid permission key or status"}), 400
    return jsonify(
        {
            "updated": updated,
            "permissions": desktop_agent.permissions.list(),
            "capabilities": desktop_agent.detect_capabilities(),
        }
    )


@app.route("/api/system/capabilities", methods=["GET"])
def system_capabilities():
    return jsonify(desktop_agent.detect_capabilities())


@app.route("/api/action", methods=["POST"])
def desktop_action():
    data = request.json or {}
    action = data.get("action", "")
    if action == "youtube":
        return jsonify(desktop_agent.open_youtube_song(data.get("query", "")))
    if action == "whatsapp":
        return jsonify(desktop_agent.open_whatsapp(data.get("phone", ""), data.get("message", "")))
    if action == "search":
        return jsonify(desktop_agent.search_web(data.get("query", "")))
    if action == "read_webpage":
        return jsonify(desktop_agent.read_webpage(data.get("url", "")))
    if action == "playwright_browse":
        return jsonify(desktop_agent.playwright_browse(data.get("url", ""), data.get("browser_action", "read"), data.get("selector", "")))
    if action == "open_app":
        return jsonify(desktop_agent.open_app(data.get("app", ""), data.get("target_arg", "")))
    if action == "close_app":
        return jsonify(desktop_agent.close_app(data.get("app", "")))
    if action == "search_apps":
        return jsonify(desktop_agent.search_apps(data.get("query", "")))
    if action == "window_control":
        return jsonify(desktop_agent.window_control(data.get("window_action", ""), data.get("target", "")))
    if action == "media":
        return jsonify(desktop_agent.media_control(data.get("media_action", "volume_up"), int(data.get("value", 50)), data.get("device", "")))
    if action == "input":
        return jsonify(
            desktop_agent.input_control(
                data.get("command", "click"),
                int(data.get("x", 0)),
                int(data.get("y", 0)),
                data.get("text", ""),
                data.get("key_combo", ""),
                int(data.get("scroll_delta", 3)),
            )
        )
    if action == "capture_screen":
        return jsonify(desktop_agent.capture_screen())
    if action == "extract_pdf":
        return jsonify(desktop_agent.extract_pdf_text(data.get("target_path", "")))
    if action == "terminal":
        return jsonify(desktop_agent.execute_terminal_command(data.get("command", "")))
    if action == "file":
        return jsonify(
            desktop_agent.scoped_file(
                data.get("operation", "list"),
                data.get("target_path", "."),
                data.get("content", ""),
                data.get("dest_path", ""),
                data.get("query", ""),
            )
        )
    if action == "world_time":
        return jsonify(desktop_agent.get_world_time(data.get("location", "India")))
    return jsonify({"error": "Unknown desktop action"}), 400


@app.route("/api/desktop/command", methods=["POST"])
def desktop_terminal_command():
    data = request.json or {}
    return jsonify(desktop_agent.execute_terminal_command(data.get("command", "")))


@app.route("/api/desktop/media", methods=["POST"])
def desktop_media():
    data = request.json or {}
    return jsonify(
        desktop_agent.media_control(
            data.get("action", "volume_up"),
            int(data.get("value", 50)),
            data.get("device", ""),
        )
    )


@app.route("/api/files/op", methods=["POST"])
def files_operation():
    data = request.json or {}
    return jsonify(
        desktop_agent.scoped_file(
            data.get("operation", "list"),
            data.get("path", "."),
            data.get("content", ""),
            data.get("destPath", ""),
            data.get("query", ""),
        )
    )


MY_LIFE_FILE = "data/my_life.json"


@app.route("/api/my-life", methods=["GET", "POST"])
def my_life_state():
    if request.method == "GET":
        if os.path.exists(MY_LIFE_FILE):
            try:
                with open(MY_LIFE_FILE, "r", encoding="utf-8") as f:
                    return jsonify(json.load(f))
            except Exception:
                pass
        return jsonify({"goals": [], "roadmap": [], "routine": []})
    os.makedirs("data", exist_ok=True)
    payload = request.json or {}
    with open(MY_LIFE_FILE, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)
    return jsonify({"ok": True, "saved": True})


@app.route("/api/plan", methods=["POST"])
def plan_task():
    data = request.json or {}
    msg = (data.get("message") or "").strip()
    if not msg:
        return jsonify({"error": "Message is required"}), 400
    return jsonify(TaskPlanner.build_plan(msg))


@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.json or {}
    msg = (data.get("message") or "").strip()
    if not msg:
        return jsonify({"response": "Please enter a message first."}), 400

    keys = load_keys()
    provider = data.get("provider") or keys.get("primary", "gemini")
    language = data.get("language", "English")
    gemini_model = data.get("gemini_model") or keys.get("gemini_model")
    groq_model = data.get("groq_model") or keys.get("groq_model")
    mems = data.get("memories", [])
    prof = memory.get_profile()

    execution_plan = TaskPlanner.build_plan(msg)
    plan_directive = TaskPlanner.format_plan_directive(execution_plan)

    structured_prompt = build_structured_prompt(
        ai_name=prof.get("ai_name", "MAYRA AI"),
        user_name=prof.get("name", "Aditya"),
        language=language,
        personality=prof.get("personality", "Helpful personal desktop assistant."),
        response_style=data.get("response_style", "adaptive"),
        gf_mode=data.get("gf_mode"),
        my_life_summary=data.get("my_life_summary", ""),
        owner_bio_details=data.get("owner_bio_details", ""),
    )
    sys_ctx = f"{structured_prompt}{plan_directive}\n{memory.get_system_context(language)}\nUser Memories: {', '.join(mems) if mems else 'None'}"
    history = memory.get_recent_history(10)

    reply, used_provider, used_model, err = ai_engine.generate_response(
        user_input=msg,
        chat_history=history,
        system_context=sys_ctx,
        provider=provider,
        gemini_model=gemini_model,
        groq_model=groq_model,
        gemini_key=keys.get("gemini_key"),
        groq_key=keys.get("groq_key"),
        auto_failover=bool(data.get("auto_failover", True)),
    )

    if err:
        return jsonify({"error": err, "response": f"Error: {err}"}), 502

    memory.add_message("user", msg, used_provider)
    memory.add_message("assistant", reply, used_provider)
    return jsonify(
        {
            "response": reply,
            "spoken_text": sanitize_for_speech(reply, language=language),
            "provider": used_provider,
            "model": used_model,
            "execution_plan": execution_plan,
        }
    )


@app.route("/api/speak", methods=["POST"])
def api_speak():
    data = request.json or {}
    text = (data.get("text") or "").strip()
    model = data.get("model", "english_girl")
    speed = float(data.get("speed", 1.0))
    pitch = float(data.get("pitch", 1.0))

    if not text:
        return jsonify({"error": "Text is empty"}), 400

    audio_fp, mime_type = voice_engine.generate_speech(text, model=model, speed=speed, pitch=pitch)
    return send_file(audio_fp, mimetype=mime_type)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)

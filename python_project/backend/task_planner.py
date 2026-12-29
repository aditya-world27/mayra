import re


CLAUSE_PATTERNS = [
    (re.compile(r"\b(capture screen|screenshot|ocr|inspect screen)\b", re.I), "capture_screen", "Capture & Analyze Screen"),
    (re.compile(r"\b(search google|google search|search web|search for|google)\b", re.I), "search", "Search Google"),
    (re.compile(r"https?://\S+|\b(read|summarize)\s+(this\s+)?(webpage|website|article|url)\b", re.I), "read_webpage", "Read & Summarize Webpage"),
    (re.compile(r"\b(open youtube|youtube|play\s+.+)\b", re.I), "youtube", "Open YouTube & Play Song"),
    (re.compile(r"\b(whatsapp|message)\b", re.I), "whatsapp", "Prepare WhatsApp Message"),
    (re.compile(r"\b(open|launch|close)\s+(chrome|firefox|vs ?code|vscode|terminal|vlc)\b", re.I), "open_app", "Control Desktop Application"),
    (re.compile(r"\b(click|type|scroll)\b", re.I), "input", "Desktop Input Action"),
    (re.compile(r"\b(save|write|read|list)\s+(a\s+)?(file|folder|draft)\b", re.I), "file", "Scoped File Operation"),
    (re.compile(r"\b(time in|current time|clock)\b", re.I), "world_time", "Check World Time"),
]


class TaskPlanner:
    """
    Decomposes complex multi-step user requests into ordered sequential execution steps
    (e.g. 'Search Google' -> 'Open YouTube' -> 'Play song') and formats execution directives
    for Gemini & Groq.
    """

    @staticmethod
    def split_clauses(message: str) -> list[str]:
        parts = re.split(
            r"\s*(?:->|→|;|\band\s+then\b|\bthen\b|\bafter\s+that\b|\baur\s+phir\b|\bphir\b|\bfir\b|,\s+|\band\s+(?=(?:search|open|play|message|send|write|read|click|type|close|save|check)\b))\s*",
            message.strip(),
            flags=re.I,
        )
        return [p.strip() for p in parts if len(p.strip()) > 1] or [message.strip()]

    @staticmethod
    def build_plan(message: str) -> dict:
        clauses = TaskPlanner.split_clauses(message)
        steps = []
        for clause in clauses:
            if re.search(r"\bopen\s+youtube\b", clause, re.I) and re.search(r"\bplay\b", clause, re.I):
                steps.append({
                    "id": len(steps) + 1,
                    "title": "Open YouTube",
                    "toolHint": "youtube",
                    "dependsOn": [len(steps)] if steps else [],
                    "status": "pending",
                })
                steps.append({
                    "id": len(steps) + 1,
                    "title": "Play song",
                    "toolHint": "youtube",
                    "dependsOn": [len(steps)],
                    "status": "pending",
                })
                continue

            for pattern, tool_hint, title in CLAUSE_PATTERNS:
                if pattern.search(clause):
                    steps.append({
                        "id": len(steps) + 1,
                        "title": title,
                        "toolHint": tool_hint,
                        "dependsOn": [len(steps)] if steps else [],
                        "status": "pending",
                    })
                    break

        return {
            "isComplex": len(steps) > 1,
            "goal": message.strip(),
            "strategy": "sequential" if len(steps) > 1 else "direct",
            "steps": steps,
            "plannerSource": "heuristic",
        }

    @staticmethod
    def format_plan_directive(plan: dict) -> str:
        steps = plan.get("steps") or []
        if not steps:
            return ""
        lines = [
            f"{s['id']}. {s['title']} -> `{s['toolHint']}`"
            + (f" [after step {','.join(map(str, s['dependsOn']))}]" if s.get("dependsOn") else "")
            for s in steps
        ]
        return "\n[TASK PLANNER — SEQUENTIAL EXECUTION PLAN]\n" + "\n".join(lines)

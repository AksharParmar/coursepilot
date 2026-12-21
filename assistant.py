"""CoursePilot Assistant: Gemini with the student's own courses and tasks as context."""

import os
from datetime import date

try:
    from google import genai
    from google.genai import types
except ImportError:  # the app still runs without the SDK, the assistant reports itself offline
    genai = None

MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")

SYSTEM = (
    "You are CoursePilot Assistant, a study helper for a university student. "
    "Be friendly, direct and brief: a few sentences or a short list. "
    "Use the student's courses, grades and tasks below when the question is about them, "
    "and say so when something is not in their data. Today is {today}.\n\n{context}"
)

_client = None


def available():
    return genai is not None and bool(os.environ.get("GOOGLE_API_KEY"))


def _get_client():
    global _client
    if _client is None:
        _client = genai.Client(api_key=os.environ["GOOGLE_API_KEY"])
    return _client


def build_context(user):
    lines = [f"Student: {user.name or user.email}"
             + (f", {user.major}" if user.major else "")
             + (f" at {user.school}" if user.school else "")]
    if user.term:
        lines.append(f"Term: {user.term}")
    gpa = user.term_gpa()
    if gpa is not None:
        lines.append(f"Estimated term GPA: {gpa:.2f}")
    if user.courses:
        lines.append("Courses:")
        for c in user.courses:
            standing = f"{c.percent:.1f}% ({c.letter})" if c.percent is not None else "no grades yet"
            lines.append(f"- {c.code} {c.name}, {c.credits:g} credits, currently {standing}, target {c.target:g}%")
            for a in c.assessments:
                w = f", worth {a.weight:g}%" if a.weight else ""
                lines.append(f"    {a.name}: {a.score:g}/{a.max_score:g}{w}")
    open_tasks = sorted((t for t in user.tasks if not t.is_done),
                        key=lambda t: (t.due_date or date.max))
    if open_tasks:
        lines.append("Open tasks:")
        for t in open_tasks[:40]:
            due = f" due {t.due_date.isoformat()}" if t.due_date else ""
            course = f" [{t.course.code}]" if t.course else ""
            lines.append(f"- {t.title}{course}{due}, {t.priority} priority")
    return "\n".join(lines)


def reply(user, message, history=()):
    contents = []
    for turn in list(history)[-10:]:
        role = "model" if turn.get("role") == "assistant" else "user"
        contents.append(types.Content(role=role, parts=[types.Part(text=str(turn.get("text", "")))]))
    contents.append(types.Content(role="user", parts=[types.Part(text=message)]))
    response = _get_client().models.generate_content(
        model=MODEL,
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM.format(today=date.today().isoformat(), context=build_context(user)),
        ),
    )
    return (response.text or "").strip()

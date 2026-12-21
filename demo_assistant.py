"""Demo mode for the assistant: answers common questions from the student's own data, no API.

Used when GOOGLE_API_KEY isn't set or Gemini fails. static/js/static-demo.js mirrors this
logic for the GitHub Pages demo, so keep the two in step.
"""

import re
from datetime import date, timedelta

PRIO = {"high": 0, "medium": 1, "low": 2}


def _due_phrase(d, today):
    n = (d - today).days
    if n == 0:
        return "today"
    if n == 1:
        return "tomorrow"
    if n < 0:
        return f"{-n} day{'s' if n != -1 else ''} overdue"
    if n < 7:
        return d.strftime("%A")
    return d.strftime("%b %-d")


def _task_line(t, today):
    course = f"{t.course.code}: " if t.course else ""
    return f"- {course}{t.title}, {_due_phrase(t.due_date, today) if t.due_date else 'no date'} ({t.priority})"


def _open_tasks(user):
    return sorted((t for t in user.tasks if not t.is_done),
                  key=lambda t: (t.due_date or date.max, PRIO[t.priority]))


def _gap(c):
    return c.target - c.percent if c.percent is not None else 0


def _course_summary(c):
    if c.percent is None:
        return f"{c.code} {c.name} has no grades yet. Add a graded item on its course page to see where you stand."
    lines = [f"{c.code} {c.name}: {c.percent:.1f}% ({c.letter}), target {c.target:g}%."]
    needed = c.needed_for_target()
    if c.percent >= c.target:
        lines.append("You're on target.")
    if needed is not None:
        remaining = 100 - c.weight_used
        if needed <= 0:
            lines.append(f"You've locked in {c.target:g}% even with zeros on the remaining {remaining:g}%.")
        elif needed > 100:
            lines.append(f"Reaching {c.target:g}% would take {needed:.1f}% on the remaining {remaining:g}%, so it may be worth adjusting the target or asking about extra credit.")
        else:
            lines.append(f"To finish at {c.target:g}%, average {needed:.1f}% on the remaining {remaining:g}% of the grade.")
    open_n = sum(1 for t in c.tasks if not t.is_done)
    if open_n:
        lines.append(f"{open_n} open task{'s' if open_n != 1 else ''} for this course.")
    return " ".join(lines)


def reply(user, message, today=None):
    today = today or date.today()
    text = message.lower()
    open_tasks = _open_tasks(user)
    graded = [c for c in user.courses if c.percent is not None]

    # A question about one course, by its code ("how am I doing in MATH 122?")
    squashed = re.sub(r"\s+", "", text)
    for c in user.courses:
        if re.sub(r"\s+", "", c.code.lower()) in squashed:
            return _course_summary(c)

    if "overdue" in text or "late" in text or "missed" in text:
        late = [t for t in open_tasks if t.is_overdue]
        if not late:
            return "Nothing is overdue. You're caught up."
        return "Overdue and still open:\n" + "\n".join(_task_line(t, today) for t in late)

    if any(w in text for w in ("plan", "schedule", "study", "prioriti", "what should i")):
        soon = [t for t in open_tasks if t.due_date and t.due_date <= today + timedelta(days=7)]
        soon.sort(key=lambda t: (not t.is_overdue, PRIO[t.priority], t.due_date))
        if not soon:
            return "Nothing is due in the next week, so it's a good time to review. " + (
                f"Start with {max(graded, key=_gap).code}, which is furthest from its target." if graded else "")
        blocks = ["9:00", "11:00", "14:00", "16:00"]
        lines = ["Here's a plan built from what's due soonest and matters most:"]
        for slot, t in zip(blocks, soon):
            course = f"{t.course.code}: " if t.course else ""
            lines.append(f"- {slot} {course}{t.title} ({_due_phrase(t.due_date, today)})")
        behind = [c for c in graded if c.percent < c.target]
        if behind:
            worst = max(behind, key=_gap)
            lines.append(f"- 18:00 Review for {worst.code}, it's {worst.target - worst.percent:.1f} points below your target")
        lines.append("Take a break between blocks, and tick tasks off on the dashboard as you finish them.")
        return "\n".join(lines)

    if any(w in text for w in ("due", "deadline", "this week", "upcoming", "coming up", "next")):
        week = [t for t in open_tasks if t.due_date and today <= t.due_date <= today + timedelta(days=7)]
        late = [t for t in open_tasks if t.is_overdue]
        answer = (f"{len(week)} open task{'s' if len(week) != 1 else ''} due in the next 7 days:\n"
                  + "\n".join(_task_line(t, today) for t in week)) if week else "Nothing is due in the next 7 days."
        if late:
            answer += "\n\nAlso overdue:\n" + "\n".join(_task_line(t, today) for t in late)
        return answer

    if any(w in text for w in ("attention", "struggl", "worst", "behind", "focus", "weak", "hardest", "help with")):
        if not graded:
            return "None of your courses have grades yet. Add scores on a course page and I can tell you where to focus."
        behind = [c for c in graded if c.percent < c.target]
        if not behind:
            best_margin = min(graded, key=lambda c: c.percent - c.target)
            return f"Every course is at or above its target. The closest call is {best_margin.code} at {best_margin.percent:.1f}% against {best_margin.target:g}%."
        worst = max(behind, key=_gap)
        return "Focus on this one first. " + _course_summary(worst)

    if "gpa" in text or "grade point" in text:
        gpa = user.term_gpa()
        if gpa is None:
            return "Add grades to a course and I can estimate your GPA."
        lines = [f"Your estimated term GPA is {gpa:.2f}, from current grades:"]
        lines += [f"- {c.code}: {c.letter} ({c.percent:.1f}%), {c.credits:g} credits" for c in graded]
        lines.append("Try what-if changes on the GPA calculator page.")
        return "\n".join(lines)

    if any(w in text for w in ("grade", "standing", "how am i doing", "courses", "classes")):
        if not user.courses:
            return "You haven't added any courses yet."
        return "Where each course stands:\n" + "\n".join(
            f"- {c.code}: {c.percent:.1f}% ({c.letter}), target {c.target:g}%" if c.percent is not None
            else f"- {c.code}: no grades yet" for c in user.courses)

    if re.search(r"\b(hi|hello|hey|thanks|thank you)\b", text):
        return "Hi. Ask me about your deadlines, grades, GPA, or for a study plan."

    return ("I'm running in demo mode, so I answer questions about your own term. Try:\n"
            "- What's due this week?\n- Which course needs the most attention?\n"
            "- Make me a study plan for tomorrow\n- What's my GPA?\n"
            + (f"- How am I doing in {user.courses[0].code}?" if user.courses else ""))

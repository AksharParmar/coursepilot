import json
import os
import secrets
import uuid
from datetime import date, timedelta
from functools import wraps

import click
from dotenv import load_dotenv
from flask import (Flask, abort, flash, g, jsonify, redirect, render_template, request,
                   send_from_directory, session, url_for)
from sqlalchemy import inspect, text

load_dotenv()

import assistant  # noqa: E402  (reads GOOGLE_API_KEY, so it loads after .env)
import grading  # noqa: E402
from models import PRIORITIES, Assessment, Course, Task, User, db, utcnow  # noqa: E402
from sample_data import seed_sample  # noqa: E402

app = Flask(__name__)
app.config.update(
    SECRET_KEY=os.environ.get("SECRET_KEY") or secrets.token_hex(32),
    SQLALCHEMY_DATABASE_URI=os.environ.get("DATABASE_URL", "sqlite:///coursepilot.db"),
    SQLALCHEMY_TRACK_MODIFICATIONS=False,
    MAX_CONTENT_LENGTH=2 * 1024 * 1024,
    PERMANENT_SESSION_LIFETIME=timedelta(days=30),
)
UPLOAD_DIR = os.path.join(app.instance_path, "uploads")
AVATAR_TYPES = {"png", "jpg", "jpeg", "gif", "webp"}

db.init_app(app)


def add_missing_columns():
    """Tiny SQLite migration: add columns that were added to a model after the table was created."""
    insp = inspect(db.engine)
    with db.engine.begin() as conn:
        for table in db.metadata.sorted_tables:
            if not insp.has_table(table.name):
                continue
            existing = {c["name"] for c in insp.get_columns(table.name)}
            for col in table.columns:
                if col.name not in existing:
                    default = col.default.arg if col.default is not None and not callable(col.default.arg) else None
                    ddl = f'ALTER TABLE "{table.name}" ADD COLUMN "{col.name}" {col.type.compile(db.engine.dialect)}'
                    if default is not None:
                        ddl += f" DEFAULT {int(default) if isinstance(default, bool) else repr(default)}"
                    conn.execute(text(ddl))


with app.app_context():
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    db.create_all()
    add_missing_columns()


# ---------------- Session, CSRF and helpers ----------------

@app.before_request
def load_user():
    g.user = db.session.get(User, session["user_id"]) if "user_id" in session else None
    if g.user is None:
        session.pop("user_id", None)
    if request.method in ("POST", "PATCH", "PUT", "DELETE"):
        sent = request.headers.get("X-CSRF-Token") or request.form.get("csrf_token")
        if not sent or sent != session.get("csrf_token"):
            abort(400, "Your session expired. Reload the page and try again")


def csrf_token():
    if "csrf_token" not in session:
        session["csrf_token"] = secrets.token_hex(16)
    return session["csrf_token"]


app.jinja_env.globals["csrf_token"] = csrf_token


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if g.user is None:
            if request.path.startswith("/api/"):
                return jsonify(error="Sign in required"), 401
            return redirect(url_for("login", next=request.path))
        return view(*args, **kwargs)
    return wrapped


def parse_date(value):
    try:
        return date.fromisoformat(value) if value else None
    except ValueError:
        return None


def parse_float(value, default=None):
    try:
        return float(value) if value not in (None, "") else default
    except (TypeError, ValueError):
        return default


def owned(model, obj_id):
    obj = db.session.get(model, obj_id)
    owner = obj.course.user_id if isinstance(obj, Assessment) else getattr(obj, "user_id", None)
    if obj is None or owner != g.user.id:
        abort(404)
    return obj


@app.template_filter("pct")
def fmt_pct(value):
    return "—" if value is None else f"{value:.1f}%"


@app.template_filter("short_date")
def fmt_short_date(value):
    return value.strftime("%b %-d") if value else ""


@app.template_filter("relative_due")
def fmt_relative_due(value):
    if not value:
        return "No date"
    days = (value - date.today()).days
    if days == 0:
        return "Today"
    if days == 1:
        return "Tomorrow"
    if days == -1:
        return "Yesterday"
    if days < 0:
        return f"{-days} days ago"
    if days < 7:
        return value.strftime("%A")
    return value.strftime("%b %-d")


@app.context_processor
def inject_globals():
    return {"assistant_on": assistant.available(), "today": date.today(), "priorities": PRIORITIES,
            "letters": grading.LETTERS, "grade_points": grading.POINTS}


# ---------------- Auth ----------------

@app.route("/")
def index():
    return redirect(url_for("dashboard" if g.user else "login"))


@app.route("/signup", methods=["GET", "POST"])
def signup():
    form = {}
    if request.method == "POST":
        form = request.form
        name = form.get("name", "").strip()
        email = form.get("email", "").strip().lower()
        password = form.get("password", "")
        if not name or not email:
            flash("Enter your name and email", "error")
        elif len(password) < 8:
            flash("Use at least 8 characters for your password", "error")
        elif User.query.filter_by(email=email).first():
            flash("That email already has an account. Sign in instead", "error")
        else:
            user = User(name=name, email=email, school=form.get("school", "").strip())
            user.set_password(password)
            db.session.add(user)
            db.session.commit()
            session.clear()
            session["user_id"] = user.id
            return redirect(url_for("welcome"))
    return render_template("signup.html", form=form)


@app.route("/login", methods=["GET", "POST"])
def login():
    if g.user:
        return redirect(url_for("dashboard"))
    email = ""
    if request.method == "POST":
        email = request.form.get("email", "").strip().lower()
        user = User.query.filter_by(email=email).first()
        if user and user.check_password(request.form.get("password", "")):
            session.clear()
            session["user_id"] = user.id
            session.permanent = request.form.get("remember") == "on"
            nxt = request.args.get("next", "")
            return redirect(nxt if nxt.startswith("/") and not nxt.startswith("//") else url_for("dashboard"))
        flash("That email and password don't match", "error")
    return render_template("login.html", email=email)


def suggested_term(today=None):
    """Drexel runs on quarters, so guess the term from the month."""
    today = today or date.today()
    if today.month == 12 and today.day >= 15:
        return f"Winter {today.year + 1}"
    if today.month >= 9:
        return f"Fall {today.year}"
    if today.month <= 3:
        return f"Winter {today.year}"
    if today.month <= 6:
        return f"Spring {today.year}"
    return f"Summer {today.year}"


DEMO_TTL = timedelta(hours=24)


@app.route("/demo")
def demo():
    """One click into a private, pre-filled account. Each visitor gets their own copy."""
    for old in User.query.filter(User.is_demo, User.created_at < utcnow() - DEMO_TTL):
        db.session.delete(old)
    user = User(name="Jordan Lee", email=f"demo-{secrets.token_hex(6)}@demo.coursepilot.app",
                school="Drexel University", major="Computer Science", term="Fall 2026",
                is_demo=True, onboarded=True)
    user.set_password(secrets.token_urlsafe(16))
    db.session.add(user)
    db.session.flush()
    seed_sample(user)
    db.session.commit()
    session.clear()
    session["user_id"] = user.id
    return redirect(url_for("dashboard"))


@app.route("/logout", methods=["POST"])
def logout():
    session.clear()
    return redirect(url_for("login"))


# ---------------- Dashboard ----------------

def calendar_tasks(user):
    return [t.to_dict() for t in user.tasks if t.due_date]


@app.route("/dashboard")
@login_required
def dashboard():
    user = g.user
    if not user.onboarded and not user.courses and not user.tasks:
        return redirect(url_for("welcome"))
    today = date.today()
    week_end = today + timedelta(days=7)
    open_tasks = [t for t in user.tasks if not t.is_done]
    upcoming = sorted((t for t in open_tasks if t.due_date and t.due_date <= today + timedelta(days=14)),
                      key=lambda t: (t.due_date, PRIORITIES.index(t.priority)))
    stats = {
        "gpa": user.term_gpa(),
        "graded_courses": sum(1 for c in user.courses if c.letter),
        "open": len(open_tasks),
        "done": sum(1 for t in user.tasks if t.is_done),
        "this_week": sum(1 for t in open_tasks if t.due_date and today <= t.due_date <= week_end),
        "overdue": sum(1 for t in open_tasks if t.is_overdue),
    }
    checklist = user.checklist()
    show_checklist = not (user.is_demo or user.checklist_dismissed or all(done for _, done, _ in checklist))
    return render_template("dashboard.html", stats=stats, upcoming=upcoming[:8],
                           checklist=checklist if show_checklist else None,
                           cal_tasks=json.dumps(calendar_tasks(user)))


@app.route("/sample-data", methods=["POST"])
@login_required
def sample_data():
    if g.user.courses or g.user.tasks:
        flash("Sample data only loads into an empty account", "error")
    else:
        seed_sample(g.user)
        g.user.onboarded = True
        db.session.commit()
        flash("Loaded a sample term with 4 courses and 12 tasks", "success")
    return redirect(url_for("dashboard"))


@app.route("/checklist/dismiss", methods=["POST"])
@login_required
def dismiss_checklist():
    g.user.checklist_dismissed = True
    db.session.commit()
    return redirect(url_for("dashboard"))


# ---------------- Onboarding ----------------

@app.route("/welcome", methods=["GET", "POST"])
@login_required
def welcome():
    user = g.user
    step = request.args.get("step", 1, type=int)
    if step not in (1, 2, 3):
        step = 1
    if request.method == "POST":
        f = request.form
        if step == 1:
            user.name = f.get("name", "").strip()[:120] or user.name
            user.school = f.get("school", "").strip()[:120]
            user.major = f.get("major", "").strip()[:120]
            user.term = f.get("term", "").strip()[:60]
        elif step == 2:
            for code, name, credits in zip(f.getlist("code"), f.getlist("name"), f.getlist("credits")):
                course = Course(user_id=user.id)
                if course_from_form(course, {"code": code, "name": name, "credits": credits}):
                    db.session.add(course)
        elif step == 3:
            for title, cid, due in zip(f.getlist("title"), f.getlist("course_id"), f.getlist("due_date")):
                if title.strip():
                    task = Task(user_id=user.id, title="")
                    apply_task_fields(task, {"title": title, "course_id": cid or None, "due_date": due})
                    db.session.add(task)
        db.session.commit()
    if request.method == "POST" or request.args.get("skip"):
        if step < 3:
            return redirect(url_for("welcome", step=step + 1))
        user.onboarded = True
        db.session.commit()
        flash("You're set up. Here's your term", "success")
        return redirect(url_for("dashboard"))
    return render_template("welcome.html", step=step, suggested_term=suggested_term())


# ---------------- Tasks ----------------

@app.route("/tasks")
@login_required
def tasks():
    return render_template("tasks.html", tasks_json=json.dumps([t.to_dict() for t in g.user.tasks]))


@app.route("/calendar")
@login_required
def calendar():
    return render_template("calendar.html", cal_tasks=json.dumps(calendar_tasks(g.user)))


def apply_task_fields(task, data):
    if "title" in data:
        title = (data.get("title") or "").strip()
        if not title:
            return "Give the task a title"
        task.title = title[:200]
    if "notes" in data:
        task.notes = (data.get("notes") or "").strip()[:500]
    if "due_date" in data:
        task.due_date = parse_date(data.get("due_date"))
    if "priority" in data:
        if data["priority"] not in PRIORITIES:
            return "Priority must be high, medium or low"
        task.priority = data["priority"]
    if "is_done" in data:
        task.is_done = bool(data["is_done"])
    if "course_id" in data:
        cid = data.get("course_id")
        task.course_id = owned(Course, int(cid)).id if cid else None
    return None


@app.route("/api/tasks", methods=["GET", "POST"])
@login_required
def api_tasks():
    if request.method == "GET":
        return jsonify([t.to_dict() for t in g.user.tasks])
    data = request.get_json(silent=True) or {}
    task = Task(user_id=g.user.id, title="")
    error = apply_task_fields(task, {"title": "", **data})
    if error:
        return jsonify(error=error), 400
    db.session.add(task)
    db.session.commit()
    return jsonify(task.to_dict()), 201


@app.route("/api/tasks/<int:task_id>", methods=["PATCH", "DELETE"])
@login_required
def api_task(task_id):
    task = owned(Task, task_id)
    if request.method == "DELETE":
        db.session.delete(task)
        db.session.commit()
        return jsonify(ok=True)
    error = apply_task_fields(task, request.get_json(silent=True) or {})
    if error:
        return jsonify(error=error), 400
    db.session.commit()
    return jsonify(task.to_dict())


# ---------------- Courses and grades ----------------

def course_from_form(course, form):
    course.code = form.get("code", "").strip().upper()[:20]
    course.name = form.get("name", "").strip()[:120]
    course.credits = parse_float(form.get("credits"), 3.0)
    course.target = parse_float(form.get("target"), 90.0)
    course.instructor = form.get("instructor", "").strip()[:120]
    return course.code and course.name


@app.route("/courses", methods=["GET", "POST"])
@login_required
def courses():
    if request.method == "POST":
        course = Course(user_id=g.user.id)
        if course_from_form(course, request.form):
            db.session.add(course)
            db.session.commit()
            flash(f"Added {course.code}", "success")
            return redirect(url_for("course_detail", course_id=course.id))
        flash("A course needs a code and a name", "error")
    return render_template("courses.html")


@app.route("/courses/<int:course_id>", methods=["GET", "POST"])
@login_required
def course_detail(course_id):
    course = owned(Course, course_id)
    if request.method == "POST":
        if course_from_form(course, request.form):
            db.session.commit()
            flash("Course updated", "success")
        else:
            db.session.rollback()
            flash("A course needs a code and a name", "error")
        return redirect(url_for("course_detail", course_id=course.id))
    return render_template("course_detail.html", course=course)


@app.route("/courses/<int:course_id>/delete", methods=["POST"])
@login_required
def course_delete(course_id):
    course = owned(Course, course_id)
    for task in course.tasks:
        task.course_id = None
    db.session.delete(course)
    db.session.commit()
    flash(f"Removed {course.code} and its grades", "success")
    return redirect(url_for("courses"))


@app.route("/courses/<int:course_id>/assessments", methods=["POST"])
@login_required
def assessment_add(course_id):
    course = owned(Course, course_id)
    name = request.form.get("name", "").strip()
    score = parse_float(request.form.get("score"))
    max_score = parse_float(request.form.get("max_score"), 100.0)
    weight = parse_float(request.form.get("weight"))
    if not name or score is None or not max_score or max_score <= 0:
        flash("Enter a name, a score and the points possible", "error")
    elif weight is not None and not 0 < weight <= 100:
        flash("Weight is a percent of the final grade, between 0 and 100", "error")
    else:
        db.session.add(Assessment(course_id=course.id, name=name[:120], score=score, max_score=max_score,
                                  weight=weight, category=request.form.get("category", "").strip()[:60]))
        db.session.commit()
        flash(f"Added {name}", "success")
    return redirect(url_for("course_detail", course_id=course.id))


@app.route("/assessments/<int:assessment_id>/delete", methods=["POST"])
@login_required
def assessment_delete(assessment_id):
    item = owned(Assessment, assessment_id)
    course_id = item.course_id
    db.session.delete(item)
    db.session.commit()
    return redirect(url_for("course_detail", course_id=course_id))


@app.route("/gpa")
@login_required
def gpa():
    rows = [{"name": f"{c.code} {c.name}", "letter": c.letter or "A", "credits": c.credits}
            for c in g.user.courses]
    return render_template("gpa.html", rows_json=json.dumps(rows))


# ---------------- Profile ----------------

@app.route("/profile", methods=["GET", "POST"])
@login_required
def profile():
    user = g.user
    if request.method == "POST":
        user.name = request.form.get("name", "").strip()[:120] or user.name
        user.school = request.form.get("school", "").strip()[:120]
        user.major = request.form.get("major", "").strip()[:120]
        user.term = request.form.get("term", "").strip()[:60]
        file = request.files.get("avatar")
        if file and file.filename:
            ext = file.filename.rsplit(".", 1)[-1].lower()
            if ext not in AVATAR_TYPES:
                flash("Use a PNG, JPG, GIF or WebP image", "error")
                return redirect(url_for("profile"))
            filename = f"{uuid.uuid4().hex}.{ext}"
            file.save(os.path.join(UPLOAD_DIR, filename))
            if user.avatar:
                try:
                    os.remove(os.path.join(UPLOAD_DIR, user.avatar))
                except OSError:
                    pass
            user.avatar = filename
        db.session.commit()
        flash("Profile saved", "success")
        return redirect(url_for("profile"))
    return render_template("profile.html")


@app.route("/profile/password", methods=["POST"])
@login_required
def change_password():
    if not g.user.check_password(request.form.get("current", "")):
        flash("Your current password is wrong", "error")
    elif len(request.form.get("new", "")) < 8:
        flash("Use at least 8 characters for your new password", "error")
    else:
        g.user.set_password(request.form["new"])
        db.session.commit()
        flash("Password changed", "success")
    return redirect(url_for("profile"))


@app.route("/avatars/<path:filename>")
@login_required
def avatar(filename):
    return send_from_directory(UPLOAD_DIR, filename)


# ---------------- Assistant ----------------

@app.route("/api/chat", methods=["POST"])
@login_required
def chat():
    data = request.get_json(silent=True) or {}
    message = (data.get("message") or "").strip()
    if not message:
        return jsonify(error="Type a question first"), 400
    if not assistant.available():
        return jsonify(error="The assistant is off. Add GOOGLE_API_KEY to .env and restart the app"), 503
    try:
        return jsonify(reply=assistant.reply(g.user, message[:2000], data.get("history") or []))
    except Exception as exc:  # network, key or quota errors from Gemini
        app.logger.exception("Gemini request failed")
        detail = str(exc)
        if any(code in detail for code in ("PERMISSION_DENIED", "API_KEY_INVALID", "401", "403")):
            message = "Gemini rejected the API key. Create a new one at aistudio.google.com and update GOOGLE_API_KEY"
        elif "RESOURCE_EXHAUSTED" in detail or "429" in detail:
            message = "Gemini's rate limit was hit. Wait a minute and try again"
        else:
            message = "Gemini didn't answer. Check your connection and try again"
        return jsonify(error=message), 502


# ---------------- Errors and CLI ----------------

@app.errorhandler(400)
@app.errorhandler(404)
def http_error(err):
    if request.path.startswith("/api/"):
        return jsonify(error=err.description), err.code
    return render_template("error.html", error=err), err.code


@app.cli.command("seed-demo")
@click.option("--email", default="demo@coursepilot.app")
@click.option("--password", default="coursepilot")
def seed_demo(email, password):
    """Create (or reset) a demo account with a sample term."""
    user = User.query.filter_by(email=email).first()
    if user:
        db.session.delete(user)
        db.session.commit()
    user = User(name="Jordan Lee", email=email, school="Drexel University",
                major="Computer Science", term="Fall 2026", onboarded=True)
    user.set_password(password)
    db.session.add(user)
    db.session.flush()
    seed_sample(user)
    db.session.commit()
    click.echo(f"Demo account ready: {email} / {password}")


if __name__ == "__main__":
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1", port=int(os.environ.get("PORT", 5000)))

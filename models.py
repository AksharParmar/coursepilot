from datetime import date, datetime, timezone

from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import check_password_hash, generate_password_hash

import grading

db = SQLAlchemy()


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False, default="")
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    school = db.Column(db.String(120), default="")
    major = db.Column(db.String(120), default="")
    term = db.Column(db.String(60), default="")
    avatar = db.Column(db.String(200), default="")
    is_demo = db.Column(db.Boolean, nullable=False, default=False)
    onboarded = db.Column(db.Boolean, nullable=False, default=False)
    checklist_dismissed = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, default=utcnow)

    courses = db.relationship("Course", backref="user", cascade="all, delete-orphan",
                              order_by="Course.code")
    tasks = db.relationship("Task", backref="user", cascade="all, delete-orphan")

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    @property
    def first_name(self):
        return (self.name or self.email).split()[0]

    @property
    def initials(self):
        parts = (self.name or self.email).split()
        return "".join(p[0] for p in parts[:2]).upper()

    def checklist(self):
        """Getting-started steps shown on the dashboard until they're done or dismissed."""
        return [
            ("Set your term", bool(self.term), "profile"),
            ("Add a course", bool(self.courses), "courses"),
            ("Enter a grade", any(c.assessments for c in self.courses), "courses"),
            ("Add a task with a due date", any(t.due_date for t in self.tasks), "tasks"),
        ]

    def term_gpa(self):
        return grading.gpa([(c.letter, c.credits) for c in self.courses if c.letter])


class Course(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    code = db.Column(db.String(20), nullable=False)
    name = db.Column(db.String(120), nullable=False)
    credits = db.Column(db.Float, nullable=False, default=3.0)
    target = db.Column(db.Float, nullable=False, default=90.0)
    instructor = db.Column(db.String(120), default="")

    assessments = db.relationship("Assessment", backref="course", cascade="all, delete-orphan",
                                  order_by="Assessment.id")
    tasks = db.relationship("Task", backref="course")

    def _items(self):
        return [(a.score, a.max_score, a.weight) for a in self.assessments]

    @property
    def percent(self):
        return grading.course_percent(self._items())

    @property
    def letter(self):
        p = self.percent
        return grading.letter_for(p) if p is not None else None

    @property
    def weighted(self):
        return grading.is_weighted(self._items())

    @property
    def weight_used(self):
        return sum(a.weight for a in self.assessments if a.weight) if self.weighted else None

    def needed_for_target(self):
        """Average needed on the remaining weight to finish at the target, or None."""
        return grading.needed_on_remaining(self._items(), self.target)


class Assessment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    course_id = db.Column(db.Integer, db.ForeignKey("course.id"), nullable=False)
    name = db.Column(db.String(120), nullable=False)
    category = db.Column(db.String(60), default="")
    score = db.Column(db.Float, nullable=False)
    max_score = db.Column(db.Float, nullable=False, default=100.0)
    weight = db.Column(db.Float)  # percent of the final grade, optional

    @property
    def percent(self):
        return 100.0 * self.score / self.max_score if self.max_score else 0.0


PRIORITIES = ("high", "medium", "low")


class Task(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    course_id = db.Column(db.Integer, db.ForeignKey("course.id"))
    title = db.Column(db.String(200), nullable=False)
    notes = db.Column(db.String(500), default="")
    due_date = db.Column(db.Date)
    priority = db.Column(db.String(10), nullable=False, default="medium")
    is_done = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, default=utcnow)

    @property
    def is_overdue(self):
        return bool(self.due_date and not self.is_done and self.due_date < date.today())

    def to_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "notes": self.notes or "",
            "due_date": self.due_date.isoformat() if self.due_date else None,
            "priority": self.priority,
            "is_done": self.is_done,
            "is_overdue": self.is_overdue,
            "course_id": self.course_id,
            "course_code": self.course.code if self.course else None,
        }

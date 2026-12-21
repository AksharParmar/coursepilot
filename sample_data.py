"""A realistic sample term, dated relative to today so the dashboard always has something due."""

from datetime import date, timedelta

from models import Assessment, Course, Task, db

COURSES = [
    ("CS 171", "Computer Programming I", 3, 93, "Prof. Kim", [
        ("Lab 1: Variables", "Labs", 10, 10, 5),
        ("Lab 2: Loops", "Labs", 9, 10, 5),
        ("Homework 1", "Homework", 46, 50, 10),
        ("Midterm", "Exams", 84, 100, 25),
    ]),
    ("MATH 122", "Calculus II", 4, 85, "Dr. Alvarez", [
        ("Quiz 1", "Quizzes", 8, 10, 5),
        ("Quiz 2", "Quizzes", 7, 10, 5),
        ("Problem set 1", "Homework", 38, 45, 10),
        ("Exam 1", "Exams", 76, 100, 20),
    ]),
    ("CI 102", "Computing and Informatics Design II", 3, 90, "Prof. Patel", [
        ("Personas", "Project", 19, 20, 10),
        ("Wireframes", "Project", 27, 30, 15),
        ("Usability test plan", "Project", 23, 25, 15),
    ]),
    ("ENGL 102", "Composition and Rhetoric II", 3, 90, "Dr. Morgan", [
        ("Rhetorical analysis", "Essays", 88, 100, 20),
        ("Annotated bibliography", "Essays", 92, 100, 15),
        ("Participation", "Participation", 95, 100, 10),
    ]),
]

# title, course code, days from today, priority, done
TASKS = [
    ("Lab 6: Recursion", "CS 171", 1, "high", False),
    ("Problem set 4", "MATH 122", 2, "high", False),
    ("Read chapter 9 and annotate", "ENGL 102", 3, "medium", False),
    ("Prototype review with team", "CI 102", 4, "medium", False),
    ("Office hours: ask about series convergence", "MATH 122", 5, "low", False),
    ("Homework 5", "CS 171", 8, "medium", False),
    ("Argument essay draft", "ENGL 102", 10, "high", False),
    ("Quiz 4 prep", "MATH 122", 12, "medium", False),
    ("Book advising appointment", None, 6, "low", False),
    ("Usability test sessions", "CI 102", -1, "high", False),
    ("Lab 5: Lists", "CS 171", -3, "medium", True),
    ("Problem set 3", "MATH 122", -5, "high", True),
]


def seed_sample(user):
    by_code = {}
    for code, name, credits, target, instructor, items in COURSES:
        course = Course(user_id=user.id, code=code, name=name, credits=credits,
                        target=target, instructor=instructor)
        for a_name, category, score, max_score, weight in items:
            course.assessments.append(Assessment(name=a_name, category=category, score=score,
                                                 max_score=max_score, weight=weight))
        db.session.add(course)
        by_code[code] = course
    db.session.flush()
    today = date.today()
    for title, code, offset, priority, done in TASKS:
        db.session.add(Task(user_id=user.id, title=title, course_id=by_code[code].id if code else None,
                            due_date=today + timedelta(days=offset), priority=priority, is_done=done))
    if not user.term:
        user.term = "Fall 2026"

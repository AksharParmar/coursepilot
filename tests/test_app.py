from datetime import date, timedelta

from models import Course, Task, User


def test_signup_goes_to_onboarding(client):
    from tests.conftest import csrf
    token = csrf(client)
    res = client.post("/signup", data={"name": "A B", "email": "a@b.edu", "password": "password123", "csrf_token": token})
    assert res.headers["Location"].endswith("/welcome")


def test_short_password_rejected(client):
    from tests.conftest import csrf
    token = csrf(client)
    res = client.post("/signup", data={"name": "A", "email": "a@b.edu", "password": "short", "csrf_token": token})
    assert b"at least 8 characters" in res.data
    assert User.query.count() == 0


def test_post_without_csrf_is_rejected(signed_in):
    res = signed_in.post("/api/tasks", json={"title": "No token"})
    assert res.status_code == 400


def test_onboarding_creates_courses_and_tasks(signed_in):
    t = signed_in.token
    signed_in.post("/welcome?step=1", data={"name": "Sam", "term": "Winter 2027", "csrf_token": t})
    signed_in.post("/welcome?step=2", data={"code": ["CS 171", ""], "name": ["Programming", ""],
                                            "credits": ["3", "3"], "csrf_token": t})
    course = Course.query.one()
    res = signed_in.post("/welcome?step=3", data={"title": ["Lab 1"], "course_id": [str(course.id)],
                                                  "due_date": [date.today().isoformat()], "csrf_token": t})
    assert res.headers["Location"].endswith("/dashboard")
    user = User.query.one()
    assert user.onboarded and user.term == "Winter 2027"
    assert Task.query.one().course_id == course.id


def test_task_crud_is_scoped_to_owner(signed_in, app):
    h = {"X-CSRF-Token": signed_in.token}
    due = (date.today() + timedelta(days=2)).isoformat()
    created = signed_in.post("/api/tasks", json={"title": "Essay", "due_date": due, "priority": "high"}, headers=h).get_json()
    assert created["priority"] == "high" and created["due_date"] == due
    updated = signed_in.patch(f"/api/tasks/{created['id']}", json={"is_done": True}, headers=h).get_json()
    assert updated["is_done"] is True

    other = app.test_client()
    from tests.conftest import csrf
    tok = csrf(other)
    other.post("/signup", data={"name": "Other", "email": "o@x.edu", "password": "password123", "csrf_token": tok})
    tok = csrf(other)
    assert other.get("/api/tasks").get_json() == []
    assert other.delete(f"/api/tasks/{created['id']}", headers={"X-CSRF-Token": tok}).status_code == 404


def test_course_grades_flow(signed_in):
    t = signed_in.token
    res = signed_in.post("/courses", data={"code": "math 122", "name": "Calculus II", "credits": "4", "target": "85", "csrf_token": t})
    course = Course.query.one()
    assert course.code == "MATH 122"
    signed_in.post(f"/courses/{course.id}/assessments", data={"name": "Exam 1", "score": "76", "max_score": "100", "weight": "20", "csrf_token": t})
    assert round(course.percent, 1) == 76.0
    page = signed_in.get(f"/courses/{course.id}").data
    assert b"remaining 80%" in page


def test_demo_needs_no_account(client):
    res = client.get("/demo")
    assert res.headers["Location"].endswith("/dashboard")
    page = client.get("/dashboard").data
    assert b"Demo account" in page and b"Course standing" in page
    assert User.query.filter_by(is_demo=True).count() == 1


def test_chat_answers_in_demo_mode_without_key(signed_in):
    h = {"X-CSRF-Token": signed_in.token}
    signed_in.post("/sample-data", data={"csrf_token": signed_in.token})
    ask = lambda q: signed_in.post("/api/chat", json={"message": q}, headers=h).get_json()

    due = ask("What's due this week?")
    assert due["mode"] == "demo" and "Lab 6: Recursion" in due["reply"]
    assert ask("Which course needs the most attention?")["reply"].startswith("Focus on this one first. MATH 122")
    assert "9:00" in ask("Make me a study plan for tomorrow")["reply"]
    assert "3.18" in ask("What's my GPA?")["reply"]
    assert "96.9%" in ask("how am i doing in cs171")["reply"]
    assert "demo mode" in ask("tell me a joke")["reply"]


def test_every_page_renders(signed_in):
    signed_in.post("/sample-data", data={"csrf_token": signed_in.token})
    course = Course.query.first()
    for url in ["/dashboard", "/tasks", "/calendar", "/courses", f"/courses/{course.id}", "/gpa", "/profile", "/welcome"]:
        assert signed_in.get(url).status_code == 200, url

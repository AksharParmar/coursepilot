import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ["DATABASE_URL"] = "sqlite://"  # in-memory, set before the app imports
os.environ["GOOGLE_API_KEY"] = ""  # set but empty, so .env can't turn Gemini on in tests

from app import app as flask_app  # noqa: E402
from models import db  # noqa: E402


@pytest.fixture
def app():
    flask_app.config.update(TESTING=True)
    with flask_app.app_context():
        db.drop_all()
        db.create_all()
        yield flask_app
        db.session.remove()


@pytest.fixture
def client(app):
    return app.test_client()


def csrf(client):
    client.get("/login", follow_redirects=True)
    with client.session_transaction() as s:
        return s["csrf_token"]


@pytest.fixture
def signed_in(client):
    token = csrf(client)
    client.post("/signup", data={"name": "Sam Rivera", "email": "sam@drexel.edu",
                                 "password": "password123", "csrf_token": token})
    client.token = csrf(client)  # signing in starts a fresh session with a new token
    return client

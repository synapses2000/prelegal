import pytest
from dotenv import load_dotenv
from fastapi.testclient import TestClient

from prelegal_backend.main import ROOT, create_app

# Lets the live model test run locally; it is skipped when there is no key.
load_dotenv(ROOT / ".env")


@pytest.fixture
def frontend(tmp_path):
    """A minimal stand-in for frontend/out, laid out as `trailingSlash: true` exports it."""
    out = tmp_path / "out"
    (out / "draft").mkdir(parents=True)
    (out / "index.html").write_text("login page")
    (out / "draft" / "index.html").write_text("draft page")
    (out / "404.html").write_text("not found page")
    return out


@pytest.fixture
def db_path(tmp_path):
    return tmp_path / "test.db"


@pytest.fixture
def client(frontend, db_path):
    with TestClient(create_app(frontend, db_path)) as c:
        yield c


def sign_up(client, email="ada@example.com", password="correct horse"):
    return client.post("/api/auth/signup", json={"email": email, "password": password})


@pytest.fixture
def signed_in(client):
    """The client, signed in as a newly registered user."""
    sign_up(client)
    return client

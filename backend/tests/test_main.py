import sqlite3

from fastapi.testclient import TestClient

from prelegal_backend.main import create_app


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_startup_creates_empty_users_table(client, db_path):
    with sqlite3.connect(db_path) as conn:
        assert conn.execute("SELECT count(*) FROM users").fetchone() == (0,)


def test_startup_discards_previous_database(frontend, db_path):
    with TestClient(create_app(frontend, db_path)):
        with sqlite3.connect(db_path) as conn:
            conn.execute("INSERT INTO users (email, password_hash) VALUES ('a@b.c', 'x')")
    with TestClient(create_app(frontend, db_path)):
        with sqlite3.connect(db_path) as conn:
            assert conn.execute("SELECT count(*) FROM users").fetchone() == (0,)


def test_serves_login_page_at_root(client):
    response = client.get("/")
    assert response.status_code == 200
    assert response.text == "login page"


def test_serves_draft_page(client):
    assert client.get("/draft/").text == "draft page"
    assert client.get("/draft").text == "draft page"  # redirected to /draft/


def test_unknown_page_is_404(client):
    response = client.get("/missing")
    assert response.status_code == 404
    assert response.text == "not found page"


def test_unknown_api_route_is_404(client):
    assert client.get("/api/missing").status_code == 404

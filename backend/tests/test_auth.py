import sqlite3
from typing import get_args

from conftest import sign_up

from prelegal_backend import auth
from prelegal_backend.auth import hash_password, verify_password


def test_password_hash_is_salted_and_verifies():
    first, second = hash_password("correct horse"), hash_password("correct horse")
    assert first != second
    assert "correct horse" not in first
    assert verify_password("correct horse", first)
    assert not verify_password("wrong horse", first)


def test_sign_up_signs_in_with_an_httponly_cookie(client, db_path):
    response = sign_up(client, email="Ada@Example.com")
    assert response.status_code == 201
    assert response.json() == {"id": 1, "email": "ada@example.com"}
    cookie = response.headers["set-cookie"]
    assert "session=" in cookie and "HttpOnly" in cookie and "SameSite=lax" in cookie
    assert client.get("/api/auth/me").json() == {"id": 1, "email": "ada@example.com"}
    with sqlite3.connect(db_path) as conn:
        [(stored,)] = conn.execute("SELECT password_hash FROM users").fetchall()
    assert "correct horse" not in stored


def test_sign_up_rejects_a_taken_email_in_any_case(client):
    sign_up(client)
    response = sign_up(client, email="ADA@example.com")
    assert response.status_code == 409
    assert response.json()["detail"] == "An account with this email already exists"


def test_sign_up_rejects_invalid_email_and_short_password(client):
    assert sign_up(client, email="not-an-email").status_code == 422
    assert sign_up(client, password="short").status_code == 422


def test_sign_in_with_correct_password(client):
    sign_up(client)
    client.post("/api/auth/signout")
    response = client.post(
        "/api/auth/signin", json={"email": "ADA@example.com", "password": "correct horse"}
    )
    assert response.status_code == 200
    assert client.get("/api/auth/me").json()["email"] == "ada@example.com"


def test_sign_in_gives_the_same_error_for_wrong_password_and_unknown_email(client):
    sign_up(client)
    client.post("/api/auth/signout")
    wrong = client.post("/api/auth/signin", json={"email": "ada@example.com", "password": "nope"})
    unknown = client.post("/api/auth/signin", json={"email": "bob@example.com", "password": "nope"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json() == {"detail": "Incorrect email or password"}
    assert client.get("/api/auth/me").json() is None


def test_sign_out_ends_the_session(signed_in):
    token = signed_in.cookies["session"]
    assert signed_in.post("/api/auth/signout").status_code == 204
    assert signed_in.get("/api/auth/me").json() is None
    signed_in.cookies.set("session", token)  # the old token is no longer valid
    assert signed_in.get("/api/auth/me").json() is None
    assert signed_in.get("/api/drafts").status_code == 401


def test_sessions_expire_after_30_days(signed_in, db_path):
    with sqlite3.connect(db_path) as conn:
        conn.execute("UPDATE sessions SET created_at = datetime('now', '-31 days')")
    assert signed_in.get("/api/auth/me").json() is None
    assert signed_in.get("/api/drafts").status_code == 401


def test_sign_in_rejects_an_oversized_password_before_hashing(client):
    body = {"email": "ada@example.com", "password": "x" * 201}
    assert client.post("/api/auth/signin", json=body).status_code == 422


def test_the_database_commits_before_the_response_is_sent():
    # The test client waits for the whole request, so it cannot see a commit that
    # lands after the response; the dependency's scope is what decides that.
    [dependency] = get_args(auth.Db)[1:]
    assert dependency.scope == "function"


def test_protected_endpoints_need_a_session(client):
    me = client.get("/api/auth/me")
    assert (me.status_code, me.json()) == (200, None)
    assert client.get("/api/drafts").status_code == 401
    assert client.get("/api/drafts/1").status_code == 401
    assert client.post("/api/chat", json={}).status_code in (401, 422)

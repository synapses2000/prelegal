"""Sign-up, sign-in and sessions, kept in an HttpOnly cookie."""

import hashlib
import hmac
import secrets
import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

from prelegal_backend import db

COOKIE = "session"
SESSION_DAYS = 30

router = APIRouter(prefix="/api/auth")
# "function" scope commits before the response is sent, not after it.
Db = Annotated[sqlite3.Connection, Depends(db.connection, scope="function")]


class SignIn(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=200)


class SignUp(BaseModel):
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=254)
    password: str = Field(min_length=8, max_length=200)


class User(BaseModel):
    id: int
    email: str


def hash_password(password: str) -> str:
    """A salted scrypt hash, stored as "salt$hash" in hex."""
    salt = secrets.token_bytes(16)
    return f"{salt.hex()}${_scrypt(password, salt).hex()}"


def verify_password(password: str, stored: str) -> bool:
    salt, expected = stored.split("$")
    return hmac.compare_digest(_scrypt(password, bytes.fromhex(salt)).hex(), expected)


def _scrypt(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)


def session_user(request: Request, conn: Db) -> User | None:
    """The user whose session cookie came with the request, if any."""
    row = conn.execute(
        "SELECT users.id, users.email FROM sessions JOIN users ON users.id = sessions.user_id"
        " WHERE sessions.token = ? AND sessions.created_at > datetime('now', ?)",
        (request.cookies.get(COOKIE, ""), f"-{SESSION_DAYS} days"),
    ).fetchone()
    return User(**row) if row else None


def current_user(user: Annotated[User | None, Depends(session_user)]) -> User:
    """FastAPI dependency: the signed-in user, or 401."""
    if not user:
        raise HTTPException(status_code=401, detail="Not signed in")
    return user


CurrentUser = Annotated[User, Depends(current_user)]


def start_session(conn: sqlite3.Connection, response: Response, user: User) -> User:
    token = secrets.token_urlsafe(32)
    conn.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?)", (token, user.id))
    response.set_cookie(
        COOKIE, token, max_age=SESSION_DAYS * 86400, httponly=True, samesite="lax"
    )
    return user


@router.post("/signup", status_code=201)
def sign_up(body: SignUp, response: Response, conn: Db) -> User:
    email = body.email.lower()
    try:
        cursor = conn.execute(
            "INSERT INTO users (email, password_hash) VALUES (?, ?)",
            (email, hash_password(body.password)),
        )
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    return start_session(conn, response, User(id=cursor.lastrowid, email=email))


@router.post("/signin")
def sign_in(body: SignIn, response: Response, conn: Db) -> User:
    row = conn.execute(
        "SELECT id, email, password_hash FROM users WHERE email = ?", (body.email.lower(),)
    ).fetchone()
    if not row or not verify_password(body.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    return start_session(conn, response, User(id=row["id"], email=row["email"]))


@router.post("/signout", status_code=204)
def sign_out(request: Request, response: Response, conn: Db) -> None:
    conn.execute("DELETE FROM sessions WHERE token = ?", (request.cookies.get(COOKIE, ""),))
    response.delete_cookie(COOKIE)


@router.get("/me")
def me(user: Annotated[User | None, Depends(session_user)]) -> User | None:
    """The signed-in user, or null: not an error, since the pages ask before signing in."""
    return user

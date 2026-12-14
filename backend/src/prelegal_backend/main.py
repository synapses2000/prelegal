"""FastAPI app: the /api endpoints plus the statically exported frontend."""

import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles

from prelegal_backend import auth, chat, db, documents, drafts
from prelegal_backend.auth import CurrentUser, Db
from prelegal_backend.documents import ROOT


class ChatRequest(chat.ChatRequest):
    draftId: int | None = None


class ChatTurn(chat.ChatResponse):
    """The reply and new state, plus the id of the saved draft once a document is chosen."""

    draftId: int | None


def create_app(frontend_dir: Path, db_path: Path) -> FastAPI:
    """Build the app, serving `frontend_dir` at / and using the SQLite file at `db_path`."""

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        db.reset(db_path)
        yield

    app = FastAPI(title="Prelegal", lifespan=lifespan)
    app.state.db_path = db_path
    app.include_router(auth.router)
    app.include_router(drafts.router)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/documents/{document_id}")
    def document(document_id: str) -> documents.Document:
        doc = documents.load().get(document_id)
        if not doc:
            raise HTTPException(status_code=404, detail="Unknown document")
        return doc

    @app.post("/api/chat")
    def chat_turn(request: ChatRequest, user: CurrentUser, conn: Db) -> ChatTurn:
        response = chat.reply(request)
        draft_id = request.draftId
        if response.documentId:
            messages = [*request.messages, chat.ChatMessage(role="assistant", content=response.reply)]
            state = chat.ChatState(
                documentId=response.documentId, nda=response.nda, draft=response.draft
            )
            draft_id = drafts.save(conn, user.id, draft_id, state, messages)
        return ChatTurn(**response.model_dump(), draftId=draft_id)

    # Mounted last so the /api routes above take precedence.
    app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")
    return app


def app_from_env() -> FastAPI:
    """App factory for uvicorn (`--factory`), configured by FRONTEND_DIR, DB_PATH and .env."""
    load_dotenv(ROOT / ".env")
    return create_app(
        frontend_dir=Path(os.environ.get("FRONTEND_DIR", ROOT / "frontend" / "out")),
        db_path=Path(os.environ.get("DB_PATH", ROOT / "backend" / "prelegal.db")),
    )

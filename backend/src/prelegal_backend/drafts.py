"""Each user's saved drafts: the chat and the document state, saved after every turn."""

import json
import sqlite3

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from prelegal_backend import documents
from prelegal_backend.auth import CurrentUser, Db
from prelegal_backend.chat import ChatMessage, ChatState

router = APIRouter(prefix="/api/drafts")


class DraftSummary(BaseModel):
    id: int
    documentId: str
    name: str
    parties: list[str]
    updatedAt: str


class SavedDraft(ChatState):
    id: int
    messages: list[ChatMessage]


def save(
    conn: sqlite3.Connection,
    user_id: int,
    draft_id: int | None,
    state: ChatState,
    messages: list[ChatMessage],
) -> int:
    """Creates the draft, or updates the user's draft `draft_id`; returns its id."""
    state_json = state.model_dump_json()
    messages_json = json.dumps([m.model_dump() for m in messages])
    if draft_id is None:
        cursor = conn.execute(
            "INSERT INTO drafts (user_id, state, messages) VALUES (?, ?, ?)",
            (user_id, state_json, messages_json),
        )
        return cursor.lastrowid
    cursor = conn.execute(
        "UPDATE drafts SET state = ?, messages = ?, updated_at = CURRENT_TIMESTAMP"
        " WHERE id = ? AND user_id = ?",
        (state_json, messages_json, draft_id, user_id),
    )
    if not cursor.rowcount:
        raise HTTPException(status_code=404, detail="Unknown draft")
    return draft_id


def companies(state: ChatState) -> list[str]:
    parties = state.nda.parties if state.documentId == documents.NDA_ID else state.draft.parties
    return [p.company for p in parties if p.company]


@router.get("")
def list_drafts(user: CurrentUser, conn: Db) -> list[DraftSummary]:
    """The user's drafts, most recently updated first."""
    rows = conn.execute(
        "SELECT id, state, updated_at FROM drafts WHERE user_id = ? ORDER BY updated_at DESC, id DESC",
        (user.id,),
    )
    summaries = []
    for row in rows:
        state = ChatState.model_validate_json(row["state"])
        summaries.append(
            DraftSummary(
                id=row["id"],
                documentId=state.documentId,
                name=documents.load()[state.documentId].name,
                parties=companies(state),
                updatedAt=row["updated_at"],
            )
        )
    return summaries


@router.get("/{draft_id}")
def get_draft(draft_id: int, user: CurrentUser, conn: Db) -> SavedDraft:
    row = conn.execute(
        "SELECT state, messages FROM drafts WHERE id = ? AND user_id = ?", (draft_id, user.id)
    ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Unknown draft")
    return SavedDraft(
        **json.loads(row["state"]), id=draft_id, messages=json.loads(row["messages"])
    )

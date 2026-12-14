import json
import os
from types import SimpleNamespace

import pytest
from pydantic import ValidationError

from prelegal_backend import chat

EMPTY_PARTY = {"name": "", "title": "", "company": "", "noticeAddress": "", "date": ""}
NDA = {
    "purpose": "Evaluating a partnership.",
    "effectiveDate": "",
    "mndaTerm": {"kind": "years", "years": 1},
    "confidentialityTerm": {"kind": "years", "years": 1},
    "governingLaw": "",
    "jurisdiction": "",
    "modifications": "",
    "parties": [EMPTY_PARTY, EMPTY_PARTY],
}
MESSAGES = [
    {"role": "assistant", "content": "Which state's law should govern?"},
    {"role": "user", "content": "Delaware, and confidentiality forever."},
]


def fake_llm(monkeypatch, content: str) -> list[dict]:
    """Replaces the LLM call with one returning `content`; returns the recorded calls."""
    calls = []

    def completion(**kwargs):
        calls.append(kwargs)
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=content))])

    monkeypatch.setattr(chat, "completion", completion)
    return calls


@pytest.fixture
def fake_completion(monkeypatch):
    updated = {**NDA, "governingLaw": "Delaware", "confidentialityTerm": {"kind": "open"}}
    return fake_llm(monkeypatch, json.dumps({"reply": "Got it. Which court?", "nda": updated}))


def test_chat_returns_reply_and_updated_document(client, fake_completion):
    response = client.post("/api/chat", json={"messages": MESSAGES, "nda": NDA})
    assert response.status_code == 200
    body = response.json()
    assert body["reply"] == "Got it. Which court?"
    assert body["nda"]["governingLaw"] == "Delaware"
    assert body["nda"]["confidentialityTerm"] == {"kind": "open"}


def test_chat_sends_document_and_history_to_cerebras(client, fake_completion):
    client.post("/api/chat", json={"messages": MESSAGES, "nda": NDA})
    [call] = fake_completion
    assert call["model"] == "openrouter/openai/gpt-oss-120b"
    assert call["extra_body"] == {"provider": {"order": ["cerebras"], "allow_fallbacks": False}}
    assert call["response_format"] is chat.ChatResponse
    system, *history = call["messages"]
    assert system["role"] == "system"
    assert '"purpose":"Evaluating a partnership."' in system["content"]
    assert history == MESSAGES


def test_chat_rejects_malformed_document(client, fake_completion):
    response = client.post("/api/chat", json={"messages": MESSAGES, "nda": {"purpose": "x"}})
    assert response.status_code == 422
    assert fake_completion == []


@pytest.mark.parametrize(
    "change",
    [
        {"mndaTerm": {"kind": "years", "years": 0}},
        {"mndaTerm": {"kind": "years"}},
        {"parties": [EMPTY_PARTY]},
        {"parties": [EMPTY_PARTY] * 3},
    ],
)
def test_reply_rejects_an_invalid_document_from_the_model(monkeypatch, change):
    fake_llm(monkeypatch, json.dumps({"reply": "x", "nda": {**NDA, **change}}))
    with pytest.raises(ValidationError):
        chat.reply(chat.ChatRequest.model_validate({"messages": MESSAGES, "nda": NDA}))


@pytest.mark.skipif(not os.environ.get("OPENROUTER_API_KEY"), reason="needs OPENROUTER_API_KEY")
def test_live_model_fills_fields_and_keeps_the_rest():
    request = chat.ChatRequest.model_validate({"messages": MESSAGES, "nda": NDA})
    result = chat.reply(request)
    assert result.reply
    assert result.nda.governingLaw == "Delaware"
    assert result.nda.confidentialityTerm.kind == "open"
    assert result.nda.purpose == NDA["purpose"]
    assert result.nda.mndaTerm.model_dump() == NDA["mndaTerm"]
    assert len(result.nda.parties) == 2

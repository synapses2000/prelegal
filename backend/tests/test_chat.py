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
EMPTY_DRAFT = {"fields": [], "parties": []}
NDA_STATE = {"documentId": "mutual-nda", "nda": NDA, "draft": EMPTY_DRAFT}
MESSAGES = [
    {"role": "assistant", "content": "Which state's law should govern?"},
    {"role": "user", "content": "Delaware, and confidentiality forever."},
]


def party(role: str, company: str = "") -> dict:
    return {**EMPTY_PARTY, "role": role, "company": company}


def fake_llm(monkeypatch, *replies: dict) -> list[dict]:
    """Replaces the LLM call with one returning `replies` in turn; returns the recorded calls."""
    calls = []

    def completion(**kwargs):
        content = json.dumps(replies[len(calls)])
        calls.append(kwargs)
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=content))])

    monkeypatch.setattr(chat, "completion", completion)
    return calls


@pytest.fixture
def fake_completion(monkeypatch):
    updated = {**NDA, "governingLaw": "Delaware", "confidentialityTerm": {"kind": "open"}}
    return fake_llm(monkeypatch, {**NDA_STATE, "reply": "Got it. Which court?", "nda": updated})


def test_chat_returns_reply_and_updated_nda(signed_in, fake_completion):
    response = signed_in.post("/api/chat", json={**NDA_STATE, "messages": MESSAGES})
    assert response.status_code == 200
    body = response.json()
    assert body["reply"] == "Got it. Which court?"
    assert body["documentId"] == "mutual-nda"
    assert body["nda"]["governingLaw"] == "Delaware"
    assert body["nda"]["confidentialityTerm"] == {"kind": "open"}


def test_chat_sends_state_and_history_to_cerebras(signed_in, fake_completion):
    signed_in.post("/api/chat", json={**NDA_STATE, "messages": MESSAGES})
    [call] = fake_completion
    assert call["model"] == "openrouter/openai/gpt-oss-120b"
    assert call["extra_body"] == {"provider": {"order": ["cerebras"]}}
    assert call["response_format"] is chat.ChatResponse
    system, *history = call["messages"]
    assert system["role"] == "system"
    assert "pilot-agreement: Pilot Agreement" in system["content"]
    assert "The chosen document is the Mutual Non-Disclosure Agreement" in system["content"]
    assert '"purpose":"Evaluating a partnership."' in system["content"]
    assert history == MESSAGES


def test_chat_rejects_malformed_state(signed_in, fake_completion):
    bad = {**NDA_STATE, "nda": {"purpose": "x"}, "messages": MESSAGES}
    assert signed_in.post("/api/chat", json=bad).status_code == 422
    assert signed_in.post("/api/chat", json={**bad, "nda": NDA, "documentId": "will"}).status_code == 422
    assert fake_completion == []


def test_choosing_a_document_asks_again_with_its_terms(signed_in, monkeypatch):
    chosen = {
        **NDA_STATE,
        "documentId": "pilot-agreement",
        "draft": {"fields": [], "parties": [party("Provider", "Initech")]},
        "reply": "A Pilot Agreement it is.",
    }
    filled = {
        **chosen,
        "draft": {
            "fields": [{"term": "Pilot Period", "value": "90 days"}, {"term": "Made Up", "value": "x"}],
            "parties": [party("Provider", "Initech"), party("Customer", "Acme")],
        },
        "reply": "How long should the pilot last?",
    }
    calls = fake_llm(monkeypatch, chosen, filled)
    body = signed_in.post(
        "/api/chat", json={**NDA_STATE, "documentId": None, "messages": MESSAGES}
    ).json()

    assert len(calls) == 2
    assert "No document is chosen yet." in calls[0]["messages"][0]["content"]
    second = calls[1]["messages"][0]["content"]
    assert "The chosen document is the Pilot Agreement" in second
    assert '"Pilot Period"' in second
    assert body["reply"] == "How long should the pilot last?"
    assert body["documentId"] == "pilot-agreement"
    fields = body["draft"]["fields"]
    assert [f["term"] for f in fields][:2] == ["Pilot Period", "Effective Date"]
    assert fields[0]["value"] == "90 days"
    assert "Made Up" not in [f["term"] for f in fields]
    assert [(p["role"], p["company"]) for p in body["draft"]["parties"]] == [
        ("Customer", "Acme"),
        ("Provider", "Initech"),
    ]


def test_staying_on_a_document_calls_the_model_once(signed_in, fake_completion):
    signed_in.post("/api/chat", json={**NDA_STATE, "messages": MESSAGES})
    assert len(fake_completion) == 1


def test_switching_documents_keeps_shared_values():
    state = chat.ChatState.model_validate(
        {
            "documentId": "csa",
            "nda": NDA,
            "draft": {
                "fields": [
                    {"term": "Governing Law", "value": "Delaware"},
                    {"term": "Pilot Period", "value": "90 days"},
                ],
                "parties": [party("Customer", "Acme"), party("Partner", "Globex")],
            },
        }
    )
    draft = chat.with_document_terms(state).draft
    values = {f.term: f.value for f in draft.fields}
    assert values["Governing Law"] == "Delaware"
    assert "Pilot Period" not in values
    assert [(p.role, p.company) for p in draft.parties] == [("Customer", "Acme"), ("Provider", "")]


@pytest.mark.parametrize(
    "change",
    [
        {"mndaTerm": {"kind": "years", "years": 0}},
        {"mndaTerm": {"kind": "years"}},
        {"parties": [EMPTY_PARTY]},
        {"parties": [EMPTY_PARTY] * 3},
    ],
)
def test_reply_rejects_an_invalid_nda_from_the_model(monkeypatch, change):
    fake_llm(monkeypatch, {**NDA_STATE, "reply": "x", "nda": {**NDA, **change}})
    with pytest.raises(ValidationError):
        chat.reply(chat.ChatRequest.model_validate({**NDA_STATE, "messages": MESSAGES}))


live = pytest.mark.skipif(not os.environ.get("OPENROUTER_API_KEY"), reason="needs OPENROUTER_API_KEY")
GREETING = {"role": "assistant", "content": "Hi! What kind of agreement do you need?"}
NOTHING_CHOSEN = {**NDA_STATE, "documentId": None}


@live
def test_live_model_fills_nda_fields_and_keeps_the_rest():
    result = chat.reply(chat.ChatRequest.model_validate({**NDA_STATE, "messages": MESSAGES}))
    assert result.reply
    assert result.documentId == "mutual-nda"
    assert result.nda.governingLaw == "Delaware"
    assert result.nda.confidentialityTerm.kind == "open"
    assert result.nda.purpose == NDA["purpose"]
    assert result.nda.mndaTerm.model_dump() == NDA["mndaTerm"]


@live
def test_live_model_picks_a_document_and_assigns_roles():
    text = "We're Initech. Acme Corp wants to try our analytics product for 90 days before buying."
    messages = [GREETING, {"role": "user", "content": text}]
    result = chat.reply(chat.ChatRequest.model_validate({**NOTHING_CHOSEN, "messages": messages}))
    assert result.documentId == "pilot-agreement"
    roles = {p.role: p.company for p in result.draft.parties}
    assert "Acme" in roles["Customer"]
    assert "Initech" in roles["Provider"]
    assert "90" in {f.term: f.value for f in result.draft.fields}["Pilot Period"]


@live
def test_live_model_declines_an_unsupported_document():
    text = "I need an employment contract for a new engineer."
    messages = [GREETING, {"role": "user", "content": text}]
    result = chat.reply(chat.ChatRequest.model_validate({**NOTHING_CHOSEN, "messages": messages}))
    assert result.documentId is None
    assert result.reply

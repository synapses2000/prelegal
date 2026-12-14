import pytest
from conftest import sign_up
from test_chat import MESSAGES, NDA, NDA_STATE, fake_llm, party

UNCHOSEN = {**NDA_STATE, "documentId": None}
ACME_NDA = {**NDA, "parties": [{**NDA["parties"][0], "company": "Acme Corp"}, NDA["parties"][1]]}


def turn(client, draft_id=None, state=NDA_STATE):
    return client.post("/api/chat", json={**state, "messages": MESSAGES, "draftId": draft_id})


@pytest.fixture
def nda_reply(monkeypatch):
    return lambda reply="Noted.": fake_llm(
        monkeypatch, {**NDA_STATE, "nda": ACME_NDA, "reply": reply}
    )


def test_no_draft_is_saved_until_a_document_is_chosen(signed_in, monkeypatch):
    fake_llm(monkeypatch, {**UNCHOSEN, "reply": "What do you need?"})
    assert turn(signed_in, state=UNCHOSEN).json()["draftId"] is None
    assert signed_in.get("/api/drafts").json() == []


def test_a_turn_saves_the_draft_with_its_chat(signed_in, nda_reply):
    nda_reply()
    draft_id = turn(signed_in).json()["draftId"]
    assert draft_id == 1

    [summary] = signed_in.get("/api/drafts").json()
    assert summary["id"] == 1
    assert summary["documentId"] == "mutual-nda"
    assert summary["name"] == "Mutual Non-Disclosure Agreement"
    assert summary["parties"] == ["Acme Corp"]

    saved = signed_in.get("/api/drafts/1").json()
    assert saved["id"] == 1
    assert saved["documentId"] == "mutual-nda"
    assert saved["nda"]["parties"][0]["company"] == "Acme Corp"
    assert saved["messages"] == [*MESSAGES, {"role": "assistant", "content": "Noted."}]
    assert "reply" not in saved


def test_later_turns_update_the_same_draft(signed_in, monkeypatch):
    fake_llm(monkeypatch, {**NDA_STATE, "reply": "One."}, {**NDA_STATE, "reply": "Two."})
    assert turn(signed_in).json()["draftId"] == 1
    assert turn(signed_in, draft_id=1).json()["draftId"] == 1
    assert len(signed_in.get("/api/drafts").json()) == 1
    assert signed_in.get("/api/drafts/1").json()["messages"][-1]["content"] == "Two."


def test_drafts_are_listed_newest_first_with_generic_parties(signed_in, monkeypatch):
    pilot = {
        "documentId": "pilot-agreement",
        "nda": NDA,
        "draft": {"fields": [], "parties": [party("Customer", "Acme"), party("Provider", "Initech")]},
    }
    fake_llm(monkeypatch, {**NDA_STATE, "reply": "NDA."}, {**pilot, "reply": "Pilot."})
    turn(signed_in)
    turn(signed_in, state=pilot)
    names = [(d["id"], d["name"], d["parties"]) for d in signed_in.get("/api/drafts").json()]
    assert names == [(2, "Pilot Agreement", ["Acme", "Initech"]), (1, "Mutual Non-Disclosure Agreement", [])]


def test_users_cannot_see_or_update_each_others_drafts(client, nda_reply):
    nda_reply()
    sign_up(client, email="ada@example.com")
    turn(client)
    client.post("/api/auth/signout")
    sign_up(client, email="bob@example.com")
    assert client.get("/api/drafts").json() == []
    assert client.get("/api/drafts/1").status_code == 404
    nda_reply()
    assert turn(client, draft_id=1).status_code == 404


def test_unknown_draft_is_404(signed_in):
    assert signed_in.get("/api/drafts/99").status_code == 404

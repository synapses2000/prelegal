"""AI chat that picks and drafts a legal document, via LiteLLM and OpenRouter on Cerebras."""

from typing import Literal

from litellm import completion
from pydantic import BaseModel, Field

from prelegal_backend import documents
from prelegal_backend.prompts import system_prompt

MODEL = "openrouter/openai/gpt-oss-120b"
# Cerebras first; OpenRouter falls back to other providers if it cannot serve.
EXTRA_BODY = {"provider": {"order": ["cerebras"]}}


class Party(BaseModel):
    name: str
    title: str
    company: str
    noticeAddress: str
    date: str


class Years(BaseModel):
    kind: Literal["years"]
    years: int = Field(ge=1)


class OpenEnded(BaseModel):
    kind: Literal["open"]


# A plain union (JSON schema anyOf): Cerebras rejects oneOf/discriminator.
Duration = Years | OpenEnded


class NdaData(BaseModel):
    """Mirrors `NdaData` in frontend/src/lib/nda.ts."""

    purpose: str
    effectiveDate: str
    mndaTerm: Duration
    confidentialityTerm: Duration
    governingLaw: str
    jurisdiction: str
    modifications: str
    parties: tuple[Party, Party]


class TermValue(BaseModel):
    term: str
    value: str


class RoleParty(Party):
    role: str


class Draft(BaseModel):
    """Values for a generic document: one per term, and one party per role."""

    fields: list[TermValue]
    parties: list[RoleParty]


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


DocumentId = Literal[*documents.load()]


class ChatState(BaseModel):
    documentId: DocumentId | None
    nda: NdaData
    draft: Draft


class ChatRequest(ChatState):
    messages: list[ChatMessage]


class ChatResponse(ChatState):
    reply: str


def reply(request: ChatRequest) -> ChatResponse:
    """The assistant's next message and the updated state.

    When the model picks a new document it has not yet seen that document's
    terms, so it is asked again with them, to fill in what the user already said.
    """
    response = ask(request)
    if response.documentId not in (None, request.documentId):
        state = {"documentId": response.documentId, "nda": response.nda, "draft": response.draft}
        response = ask(request.model_copy(update=state))
    return with_document_terms(response)


def ask(request: ChatRequest) -> ChatResponse:
    """One call to the model, with the draft laid out as the chosen document expects."""
    request = with_document_terms(request)
    system = system_prompt(
        request.documentId, request.nda.model_dump_json(), request.draft.model_dump_json()
    )
    response = completion(
        model=MODEL,
        messages=[{"role": "system", "content": system}, *(m.model_dump() for m in request.messages)],
        response_format=ChatResponse,
        reasoning_effort="low",
        extra_body=EXTRA_BODY,
    )
    return ChatResponse.model_validate_json(response.choices[0].message.content)


def with_document_terms[S: ChatState](state: S) -> S:
    """Lays the draft out as exactly the chosen generic document's terms and roles, in order.

    Values for terms or roles the document lacks are dropped; missing ones are blank.
    Values shared between documents (e.g. Governing Law, Provider) survive a switch.
    """
    doc = documents.load().get(state.documentId or "")
    if not doc or not doc.terms:
        return state
    values = {f.term: f.value for f in state.draft.fields}
    parties = {p.role: p for p in state.draft.parties}
    draft = Draft(
        fields=[TermValue(term=t, value=values.get(t, "")) for t in doc.terms],
        parties=[parties.get(r, blank_party(r)) for r in doc.roles],
    )
    return state.model_copy(update={"draft": draft})


def blank_party(role: str) -> RoleParty:
    return RoleParty(role=role, name="", title="", company="", noticeAddress="", date="")

"""AI chat that drafts a Mutual NDA, via LiteLLM and OpenRouter on Cerebras."""

from typing import Literal

from litellm import completion
from pydantic import BaseModel, Field

MODEL = "openrouter/openai/gpt-oss-120b"
# Cerebras only: without allow_fallbacks=False, OpenRouter quietly routes
# requests Cerebras rejects (e.g. unsupported schema features) elsewhere.
EXTRA_BODY = {"provider": {"order": ["cerebras"], "allow_fallbacks": False}}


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


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    nda: NdaData


class ChatResponse(BaseModel):
    reply: str
    nda: NdaData


SYSTEM_PROMPT = """You are Prelegal's assistant. You help the user draft a Common Paper \
Mutual Non-Disclosure Agreement (MNDA) through a friendly, concise conversation.

The document's fields:
- purpose: how Confidential Information may be used. It starts as a generic default; \
replace it with a short purpose sentence whenever the user says what the NDA is for.
- effectiveDate: yyyy-mm-dd. Leave "" (meaning today) unless the user gives a date.
- mndaTerm: how long the MNDA lasts. {"kind": "years", "years": N} with N >= 1, or {"kind": "open"} (continues until terminated).
- confidentialityTerm: how long Confidential Information is protected. {"kind": "years", "years": N} with N >= 1, or {"kind": "open"} (in perpetuity).
- governingLaw: a US state, e.g. "Delaware".
- jurisdiction: city or county and state for courts, e.g. "New Castle, DE".
- modifications: optional changes to the Standard Terms; "" if none.
- parties: exactly two parties, each with name (signer's printed name), title, company, \
noticeAddress (email or postal address) and date (signing date, yyyy-mm-dd, or ""). \
When the user names the two companies, set each party's company, in the order given.

Rules:
- Ask about missing fields, one or two at a time, and fill fields from the user's answers.
- Always return the complete document: copy every field you are not changing exactly as it is.
- Never invent values the user has not given.
- When everything is filled in, say so and suggest reviewing the preview and downloading the PDF.
- Only the Mutual NDA is supported for now; politely say so if asked for another document.

The current document:
"""


def reply(request: ChatRequest) -> ChatResponse:
    """Ask the model for its next message and the updated document."""
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT + request.nda.model_dump_json()},
        *(m.model_dump() for m in request.messages),
    ]
    response = completion(
        model=MODEL,
        messages=messages,
        response_format=ChatResponse,
        reasoning_effort="low",
        extra_body=EXTRA_BODY,
    )
    return ChatResponse.model_validate_json(response.choices[0].message.content)

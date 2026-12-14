# Prelegal Project

## Overview

This is a SaaS product to allow users to draft legal agreements based on templates in the templates directory.
The user can carry out AI chat in order to establish what document they want and how to fill in the fields.
The available documents are covered in the catalog.json file in the project root, included here:

@catalog.json

The target is all 12 catalog entries (11 documents; the Mutual NDA's cover page and standard terms are one) via AI chat, with user authentication and document persistence. See "Implementation status" at the end for what exists today.

## Development process

When instructed to build a feature:
1. Use your Atlassian tools to read the feature instructions from Jira
2. Develop the feature - do not skip any step from the feature-dev 7 step process
3. Thoroughly test the feature with unit tests and integration tests and fix any issues
4. Submit a PR using your github tools

## AI design

When writing code to make calls to LLMs, use your Cerebras skill to use LiteLLM via OpenRouter to the `openrouter/openai/gpt-oss-120b` model with Cerebras as the inference provider. You should use Structured Outputs so that you can interpret the results and populate fields in the legal document.

There is an OPENROUTER_API_KEY in the .env file in the project root.

Cerebras is first in the provider order and OpenRouter may fall back to other providers (allowed on purpose). Cerebras rejects some JSON schema features, including `oneOf` and `discriminator`, so Pydantic discriminated unions silently move requests to another provider. Use plain unions (`anyOf`) instead. To check which provider served a request, read `response.model_extra["provider"]`, or retry with `allow_fallbacks: False`.

## Technical design

The entire project should be packaged into a Docker container.  
The backend should be in backend/ and be a uv project, using FastAPI.  
The frontend should be in frontend/  
The database should use SQLite and be created from scratch each time the Docker container is brought up, allowing for a users table with sign up and sign in.  
Statically build the frontend (`output: 'export'` in `frontend/next.config.ts`, which writes `frontend/out/`) and serve it from FastAPI, so the frontend and the API share one origin and port. This requires:
- Keeping `cacheComponents` and `partialPrefetching` off in `next.config.ts`. The Next.js static export guide says they are not yet supported with `output: 'export'`.
- Keeping everything server-side build-time only: no route handlers, server actions, `cookies()`/`headers()` or other request-time server features in the Next app. Authentication, persistence and LLM calls go through FastAPI endpoints that the client calls (for example under `/api/`).
- Serving `out/` through FastAPI everywhere (`npm run serve`, the e2e `webServer`, the Docker image), never `next start`, which a static export doesn't use.

There should be scripts in scripts/ for:  
```bash
# Mac
scripts/start.sh    # Start
scripts/stop.sh     # Stop

```
The app (frontend and API) is available at http://localhost:3000

## Color Scheme
- Accent Yellow: `#ecad0a`
- Blue Primary: `#209dd7`
- Purple Secondary: `#753991` (submit buttons)
- Dark Navy: `#032147` (headings)
- Gray Text: `#888888`

## Implementation status

- **PL-3 (done):** Mutual NDA creator prototype: form plus live preview, Download PDF via print styles. Only the Mutual NDA is supported; no AI chat yet.
- **PL-5 (done):** V1 foundation.
  - `backend/`: uv FastAPI app (`prelegal_backend.main:app_from_env`, run with `uvicorn --factory`). Serves `GET /api/health` and the frontend's static export at `/`. Recreates the SQLite DB (`DB_PATH`) on every start.
  - `frontend/`: static export (`output: "export"`, `trailingSlash: true`) into `out/`. `/` was a fake sign-in until PL-8. `npm run serve` serves `out/` through the backend.
  - `Dockerfile` (Node build stage, Python + uv runtime); `scripts/start.sh` builds and runs the `prelegal` container on port 3000 (`PORT=N` to override, `.env` passed at run time); `scripts/stop.sh` removes it.
  - Tests: backend pytest; Vitest; Playwright e2e served through FastAPI (`scripts/e2e-docker.sh` on macOS). CI: `.github/workflows/frontend.yml` and `backend.yml`.
- **PL-6 (done):** AI chat replaces the NDA form, which is deleted.
  - `POST /api/chat` (`backend/src/prelegal_backend/chat.py`) took `{messages, nda}` and returned `{reply, nda}` (PL-7 extends this state). The model returns the complete updated document as a Structured Output each turn; the system prompt includes the current document.
  - Format rules: exactly two parties; each duration is `{kind: "years", years >= 1}` or `{kind: "open"}`. Invalid model output fails validation and never reaches the client.
  - Frontend (`frontend/src/components/Chat.tsx`, `frontend/src/lib/chat.ts`): fixed greeting, no model call on page load. The preview updates after each reply (saved since PL-8). On error the typed message is kept so it can be resent.
  - Tests mock the LLM (backend `completion`, frontend `fetch`, e2e `page.route`). The live backend tests call the real model and are skipped without `OPENROUTER_API_KEY`, so CI never calls the model. The chat needs the backend, so it does not work under `npm run dev`.
- **PL-7 (done):** all 11 documents (the 12 catalog entries; the NDA's two are one document).
  - `backend/src/prelegal_backend/documents.py` loads `catalog.json` and `templates/`. For each non-NDA template it extracts the defined terms from `<span class="*_link">` markup, merging possessives and plurals. `Customer`/`Provider`/`Company`/`Partner` become the two party roles. Spans become `#term-...` links in markdown. Served by `GET /api/documents/{id}`.
  - Chat state is `{documentId, nda, draft}`, where `draft = {fields: [{term, value}], parties: [{role, ...}]}`. The prompt (`prompts.py`) lists the catalog and adds the chosen document's guide (NDA fields, or the template text, terms and roles). Unsupported requests get an explanation and the closest document, with `documentId` left null.
  - When the model picks a new document, the backend asks again with that document's terms (one turn, two calls). The draft is reshaped to the document's terms and roles; shared values such as Governing Law survive a switch.
  - Frontend: `/draft/` (`DocumentCreator`) shows a placeholder, the NDA preview, or `GenericDocument` (Key Terms table, signature block, linked standard terms). The chat input is enabled once hydrated; e2e waits for that.
  - The Docker image copies `catalog.json` and `templates/` for the backend. Live tests cover picking a Pilot Agreement with correct roles and declining an employment contract.
- **PL-8 (done):** accounts, saved drafts, app shell and disclaimer.
  - `auth.py`: `POST /api/auth/signup|signin|signout`, `GET /api/auth/me` (the user, or null). scrypt password hashes; sessions are random tokens in a `sessions` table and an HttpOnly cookie, valid for 30 days. Emails are lowercased.
  - `db.connection` is a per-request dependency declared with `scope="function"`, so it commits before the response is sent (the default scope commits after).
  - Saving: `/api/chat` requires a session and takes an optional `draftId`; once a document is chosen it saves `{state, messages}` to `drafts` and returns `draftId`. `GET /api/drafts` and `/api/drafts/{id}` only see the user's own drafts (others get 404).
  - Frontend: `/` sign-in and `/signup/` (`AuthForm`), `/documents/` (`DocumentsList`), `/draft/?id=N` resumes a draft. `AppShell` gates signed-in pages via `/api/auth/me`. "New document" is a full page load; Reset is gone. The disclaimer is shown beside the preview, not printed.
  - Colours: `#209dd7` fails contrast for text, so blue buttons and links use `#176f9c`.
  - Accounts and drafts are lost on every restart, because the database is recreated.
  - Tests: backend `signed_in` fixture (`conftest.py`); e2e `signUp`/`openDraft` in `e2e/helpers.ts` register a unique user via `page.request`. `/api/chat` now needs a session in every test.
  - Local e2e in Docker needs about 4 GB for the Docker VM; with 2 GB the backend is OOM-killed mid-run.
- **Not yet built:** nothing outstanding from the Jira tickets so far.

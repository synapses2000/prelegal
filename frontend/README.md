# Prelegal frontend

A Next.js app built as a static export (`output: "export"`) into `out/`,
which the FastAPI backend in `../backend` serves. `/` is sign-in and
`/signup/` is sign-up (Jira PL-8); the session is an HttpOnly cookie set by
the backend. `/documents/` lists the user's saved drafts. `/draft/` is the
document creator (`/draft/?id=N` resumes draft N): the user chats with an AI assistant on
the left, which chooses one of the 11 Common Paper agreements in
`../catalog.json` (Jira PL-7) and fills it in; the preview on the right
updates after each reply. The Mutual NDA keeps its own cover page (PL-3,
PL-6); every other document gets a generated Key Terms page. **Download
PDF** opens the browser's print dialog, set up to print only the agreement.
The backend saves the draft after every reply once a document is chosen, and
a notice beside the preview says documents are drafts for legal review.

## Requirements

Node.js 24.15 or later in the 24 line, or 26+ (the jsdom test environment needs it), and [uv](https://docs.astral.sh/uv/) for `npm run serve`. `.nvmrc` selects Node 24, so with nvm:

```bash
nvm use
```

## Commands

```bash
npm install
npm run dev        # http://localhost:3000 (no backend, so the chat does not work)
npm test           # Vitest unit, component and template-drift tests
npm run lint
npm run typecheck
npm run build && npm run serve   # static export served by the backend, http://localhost:3000
npm run test:e2e   # Playwright end-to-end tests (Chromium, Firefox, WebKit, phone)
npm run test:e2e:docker   # the same, inside the Playwright Docker image
```

Run them from this `frontend/` directory: the app reads the agreement text
from `../templates/Mutual-NDA.md` at build time.

The end-to-end tests build the app and serve it through the backend on port 3200. Playwright
cannot install its browsers on some systems (for example macOS 13); there,
use `test:e2e:docker`, which needs Docker and runs the tests in the same
Linux image as CI. Extra arguments go to Playwright, for example
`npm run test:e2e:docker -- --project=chromium`.

## Tests and CI

| Layer | Where | What it covers |
| --- | --- | --- |
| Component | `src/__tests__/AuthForm.test.tsx` | Sign-in and sign-up: success, the backend's error message, the password hint, signed-in users sent on. |
| Component | `src/__tests__/AppShell.test.tsx` | Navigation and account once signed in; no session sends the user to sign in; sign-out. |
| Component | `src/__tests__/DocumentsList.test.tsx` | Saved drafts listed and linked, the empty state, load errors, timestamps. |
| Unit | `src/__tests__/nda.test.ts` | Dates, term wording, template preparation, cover-page links. |
| Component | `src/__tests__/DocumentCreator.test.tsx` | Chat-to-preview behaviour with `fetch` mocked: choosing the NDA or a generic document, Key Terms and links, saving and resuming drafts, the disclaimer, errors, print button. |
| Template drift | `src/__tests__/template-drift.test.tsx` | The cover page still matches `templates/Mutual-NDA-coverpage.md` word for word. |
| End to end | `e2e/` | Sign-up, sign-in and sign-out against the real backend, the documents list and resuming a draft, same-origin API, real-browser chat flows for the NDA and generic documents (`/api/chat` stubbed, real `/api/documents`), declining and switching documents, print layout, phone layout, axe WCAG 2.1 AA audit. Any browser console error fails a test, which catches hydration mismatches. |

`.github/workflows/frontend.yml` runs lint, typecheck, unit tests and the
build in one job, and the end-to-end tests in another, on every pull request
and push to `main`. When upgrading `@playwright/test`, update the image tag
in that workflow to match.

## How it works

| File | Role |
| --- | --- |
| `src/app/page.tsx`, `src/app/signup/page.tsx` | Sign-in and sign-up (`AuthForm`). |
| `src/app/documents/page.tsx` | My documents (`DocumentsList` in `AppShell`). |
| `src/app/draft/page.tsx` | Reads the Mutual NDA Standard Terms at build time and prerenders the document creator in `AppShell`. |
| `src/components/AuthForm.tsx` | Sign-in or sign-up beside a product panel; goes to `/documents/` on success. |
| `src/components/AppShell.tsx` | Top bar (logo, My documents, New document, account, Sign out). Shows the page only once `/api/auth/me` confirms a session; otherwise sends the user to `/`. |
| `src/components/DocumentsList.tsx` | The user's saved drafts, newest first, with an empty state. |
| `src/lib/api.ts`, `auth.ts`, `drafts.ts` | `fetch` helper that throws the backend's message; the auth and drafts endpoints. |
| `src/lib/hydration.ts` | `useHydrated`: inputs and buttons stay disabled until hydrated, so nothing is lost or posted natively. |
| `src/lib/nda.ts` | The `NdaData` model, defaults, cover-page wording and template preparation. Pure functions, unit tested. |
| `src/lib/chat.ts` | Chat and state types (`documentId`, `nda`, `draft`), the fixed greeting, and `sendChat`, which POSTs to `/api/chat`. |
| `src/lib/documents.ts` | `DocumentInfo` and `fetchDocument` for `GET /api/documents/{id}`; `termId`, matching the backend's anchors. |
| `src/components/DocumentCreator.tsx` | Client component holding the chat and state; loads `?id=N`, shows the NDA, a generic document or a placeholder, the draft disclaimer and Download PDF. |
| `src/components/Chat.tsx` | The chat: messages, input (enabled once hydrated), Send, "Thinking…" and error states. |
| `src/components/GenericDocument.tsx` | Key Terms table, signature block and standard terms for any document other than the NDA. |
| `src/components/SignatureTable.tsx` | The signature table shared by the NDA and generic documents. |
| `src/components/CoverPage.tsx` | Cover page, mirroring `templates/Mutual-NDA-coverpage.md`. Unfilled values show as highlighted `[placeholders]`. |
| `src/components/StandardTerms.tsx` | Renders standard terms markdown. Defined terms link to their value on the cover page or Key Terms table, with the value on hover. |

Template text is never copied into the code. For the NDA,
`prepareStandardTerms` turns each `<span class="coverpage_link">` into a link
to the matching cover-page field, and throws if the template names a field
the app does not know. For other documents the backend does the equivalent
(`backend/src/prelegal_backend/documents.py`).

Print styles live in `src/app/globals.css` (`@media print`): the chat and
header are hidden, the signature block is kept together, and the Standard
Terms start on a new page.

# Prelegal frontend

A Next.js app built as a static export (`output: "export"`) into `out/`,
which the FastAPI backend in `../backend` serves. `/` is a placeholder
sign-in page: any email and password lead into the platform (Jira PL-5).
`/nda/` is the Mutual NDA creator, which fills in the [Common Paper Mutual NDA](https://commonpaper.com/standards/mutual-nda/1.0)
(Jira PL-3). Since PL-6 the user chats with an AI assistant on the left,
which asks about the deal and fills in the agreement; the preview on the
right updates after each reply. **Download PDF** opens the browser's print
dialog, set up to print only the agreement.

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
| Component | `src/__tests__/LoginForm.test.tsx` | The placeholder sign-in leads to the NDA creator. |
| Unit | `src/__tests__/nda.test.ts` | Dates, term wording, template preparation, cover-page links. |
| Component | `src/__tests__/NdaCreator.test.tsx` | Chat-to-preview behaviour with `fetch` mocked, errors, Reset, cover-page links, print button. |
| Template drift | `src/__tests__/template-drift.test.tsx` | The cover page still matches `templates/Mutual-NDA-coverpage.md` word for word. |
| End to end | `e2e/` | Sign-in flow, same-origin API, real-browser NDA chat flows (`/api/chat` stubbed), print layout, phone layout, axe WCAG 2.1 AA audit. Any browser console error fails a test, which catches hydration mismatches. |

`.github/workflows/frontend.yml` runs lint, typecheck, unit tests and the
build in one job, and the end-to-end tests in another, on every pull request
and push to `main`. When upgrading `@playwright/test`, update the image tag
in that workflow to match.

## How it works

| File | Role |
| --- | --- |
| `src/app/page.tsx` | The sign-in page (`LoginForm`). |
| `src/app/nda/page.tsx` | Reads the Standard Terms template at build time and prerenders the NDA creator. |
| `src/components/LoginForm.tsx` | Placeholder sign-in; submitting goes to `/nda/` without checking anything. |
| `src/lib/nda.ts` | The `NdaData` model, defaults, cover-page wording and template preparation. Pure functions, unit tested. |
| `src/lib/chat.ts` | Chat message type, the fixed greeting, and `sendChat`, which POSTs the conversation and document to `/api/chat`. |
| `src/components/NdaCreator.tsx` | Client component holding the chat and document state; header with Reset and Download PDF. |
| `src/components/NdaChat.tsx` | The chat: messages, input, Send, "Thinking…" and error states. |
| `src/components/CoverPage.tsx` | Cover page, mirroring `templates/Mutual-NDA-coverpage.md`. Unfilled values show as highlighted `[placeholders]`. |
| `src/components/StandardTerms.tsx` | Renders the Standard Terms markdown. References to cover-page fields become defined terms linked to the cover page, with the filled-in value on hover. |

The Standard Terms text is never copied into the code: `prepareStandardTerms`
turns each `<span class="coverpage_link">` in the template into a link to the
matching cover-page field, and throws if the template names a field the app
does not know.

Print styles live in `src/app/globals.css` (`@media print`): the chat and
header are hidden, the signature block is kept together, and the Standard
Terms start on a new page.

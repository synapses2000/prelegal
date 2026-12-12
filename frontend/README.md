# Prelegal frontend: Mutual NDA Creator

A Next.js prototype that fills in the [Common Paper Mutual NDA](https://commonpaper.com/standards/mutual-nda/1.0)
(Jira PL-3). Fill in the form on the left and a preview of the finished
agreement updates as you type; **Download PDF** opens the browser's print
dialog, set up to print only the agreement.

## Requirements

Node.js 24.15 or later in the 24 line, or 26+ (the jsdom test environment needs it). `.nvmrc` selects Node 24, so with nvm:

```bash
nvm use
```

## Commands

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # Vitest unit and component tests
npm run lint
npm run build && npm start
```

Run them from this `frontend/` directory: the app reads the agreement text
from `../templates/Mutual-NDA.md` at build time.

## How it works

| File | Role |
| --- | --- |
| `src/app/page.tsx` | Server component; reads the Standard Terms template once and prerenders the page. |
| `src/lib/nda.ts` | The `NdaData` model, defaults, cover-page wording and template preparation. Pure functions, unit tested. |
| `src/components/NdaCreator.tsx` | Client component holding the form state; header with Reset and Download PDF. |
| `src/components/NdaForm.tsx` | The form. |
| `src/components/CoverPage.tsx` | Cover page, mirroring `templates/Mutual-NDA-coverpage.md`. Unfilled values show as highlighted `[placeholders]`. |
| `src/components/StandardTerms.tsx` | Renders the Standard Terms markdown. References to cover-page fields become defined terms linked to the cover page, with the filled-in value on hover. |

The Standard Terms text is never copied into the code: `prepareStandardTerms`
turns each `<span class="coverpage_link">` in the template into a link to the
matching cover-page field, and throws if the template names a field the app
does not know.

Print styles live in `src/app/globals.css` (`@media print`): the form and
header are hidden, the signature block is kept together, and the Standard
Terms start on a new page.

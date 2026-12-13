# Prelegal Project

## Overview

This is a SaaS product to allow users to draft legal agreements based on templates in the templates directory.
The user can carry out AI chat in order to establish what document they want and how to fill in the fields.
The available documents are covered in the catalog.json file in the project root, included here:

@catalog.json

The current implementation supports all 12 document types via AI chat with full user authentication and document persistence.

## Development process

When instructed to build a feature:
1. Use your Atlassian tools to read the feature instructions from Jira
2. Develop the feature - do not skip any step from the feature-dev 7 step process
3. Thoroughly test the feature with unit tests and integration tests and fix any issues
4. Submit a PR using your github tools

## AI design

When writing code to make calls to LLMs, use your Cerebras skill to use LiteLLM via OpenRouter to the `openrouter/openai/gpt-oss-120b` model with Cerebras as the inference provider. You should use Structured Outputs so that you can interpret the results and populate fields in the legal document.

There is an OPENROUTER_API_KEY in the .env file in the project root.

## Technical design

The entire project should be packaged into a Docker container.  
The backend should be in backend/ and be a uv project, using FastAPI.  
The frontend should be in frontend/  
The database should use SQLLite and be created from scratch each time the Docker container is brought up, allowing for a users table with sign up and sign in.  
Statically build the frontend (`output: 'export'` in `frontend/next.config.ts`, which writes `frontend/out/`) and serve it from FastAPI, so the frontend and the API share one origin and port. This requires:
- Turning off `cacheComponents` and `partialPrefetching` in `next.config.ts` (they are on today). The Next.js static export guide says they are not yet supported with `output: 'export'`.
- Keeping everything server-side build-time only: no route handlers, server actions, `cookies()`/`headers()` or other request-time server features in the Next app. Authentication, persistence and LLM calls go through FastAPI endpoints that the client calls (for example under `/api/`).
- Replacing `npm start` / `next start` (which a static export doesn't use) in the e2e `webServer` config and the scripts with serving `out/` through FastAPI.

There should be scripts in scripts/ for:  
```bash
# Mac
scripts/start.sh    # Start
scripts/stop.sh     # Stop

```
Backend available at http://localhost:3000

## Color Scheme
- Accent Yellow: `#ecad0a`
- Blue Primary: `#209dd7`
- Purple Secondary: `#753991` (submit buttons)
- Dark Navy: `#032147` (headings)
- Gray Text: `#888888`

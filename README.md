# prelegal

> **🚧 Status: Work in progress**
>
> This project is under active development and is expected to be completed by **December 19, 2026**. Until then, features, setup steps and documentation may change. Sections marked *To be added* will be filled in as the project takes shape.

## Overview

*To be added:* what prelegal is, the problem it solves and who it is for.

The repository currently holds:

- `templates/` and `catalog.json`: Common Paper legal agreement templates (CC BY 4.0).
- `frontend/`: the Next.js app, exported as static files. Users sign up or sign in, then draft agreements with an AI assistant that chooses one of the 11 agreements and fills it in through chat. Drafts are saved after every reply and listed under My documents. See [frontend/README.md](frontend/README.md).
- `backend/`: the FastAPI app (a uv project). It serves the frontend and the `/api` endpoints (`/api/chat`, which calls the LLM, and `/api/documents/{id}`, which reads the templates; `/api/auth/*` and `/api/drafts`) from one origin, and recreates a SQLite database (`users`, `sessions`, `drafts`) on every start, so accounts and drafts last until the container restarts.
- `Dockerfile`: builds the frontend and packages it with the backend in one image.

## Features

*To be added:* a list of the project's main features.

## Prerequisites

*To be added:* the tools, runtimes and accounts needed to run the project.

## Installation

```bash
git clone https://github.com/synapses2000/prelegal.git
cd prelegal
```

*To be added:* how to install dependencies.

## Usage

Needs Docker.

```bash
scripts/start.sh          # build and run the container: http://localhost:3000
scripts/stop.sh           # stop and remove it
```

Set `PORT=N` to use another port. Logs: `docker logs -f prelegal`. The
container reads `.env` from the project root if present.

To run without Docker (Node.js 24.15+ and uv):

```bash
cd frontend && npm install && npm run build && npm run serve   # http://localhost:3000
```

For frontend development with hot reload, run `npm run dev` in `frontend/` (the chat needs the backend, so it only works through `npm run serve` or Docker).

## Configuration

Put `OPENROUTER_API_KEY` in `.env` in the project root; the AI chat needs it.
`scripts/start.sh` passes `.env` to the container, and the backend loads it
when run locally.

## Development

Backend tests, run from `backend/`:

```bash
uv run pytest
```

Frontend checks, run from `frontend/`:

```bash
npm test                 # unit, component and template-drift tests
npm run lint
npm run typecheck
npm run build
npm run test:e2e         # end-to-end tests in real browsers
npm run test:e2e:docker  # the same in Docker, where Playwright has no local browsers
```

GitHub Actions (`.github/workflows/frontend.yml` and `backend.yml`) runs all
of these, and builds the Docker image, on every pull request and push to `main`. See [frontend/README.md](frontend/README.md#tests-and-ci).

## Contributing

Contributions are welcome. To propose a change:

1. Fork the repository and create a branch from `main`.
2. Make your changes, with clear commit messages.
3. Open a pull request that describes the change and links any related issue.

For bugs or feature requests, please [open an issue](https://github.com/synapses2000/prelegal/issues).

## License

This project is released under the [MIT License](LICENSE.txt).

The legal agreement templates in `templates/` come from [Common Paper](https://github.com/CommonPaper) and are licensed separately under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [templates/LICENSE.txt](templates/LICENSE.txt).

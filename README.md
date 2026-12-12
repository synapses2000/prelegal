# prelegal

> **🚧 Status: Work in progress**
>
> This project is under active development and is expected to be completed by **December 19, 2026**. Until then, features, setup steps and documentation may change. Sections marked *To be added* will be filled in as the project takes shape.

## Overview

*To be added:* what prelegal is, the problem it solves and who it is for.

The repository currently holds:

- `templates/` and `catalog.json`: Common Paper legal agreement templates (CC BY 4.0).
- `frontend/`: a Next.js prototype of a Mutual NDA creator. See [frontend/README.md](frontend/README.md).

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

To run the Mutual NDA creator prototype (needs Node.js 24.15+; the script
uses nvm to select it if nvm is installed):

```bash
scripts/start.sh          # dev server at http://localhost:3000, in the background
scripts/stop.sh           # stop it
```

Options: `scripts/start.sh --prod` builds and serves the production version,
and `--port N` picks another port. Logs are written to `.run/frontend.log`.
The first start installs the frontend's npm dependencies.

To run it in the foreground instead:

```bash
cd frontend
nvm use && npm install && npm run dev
```

## Configuration

*To be added:* environment variables and settings.

## Development

Frontend checks, run from `frontend/`:

```bash
npm test                 # unit, component and template-drift tests
npm run lint
npm run typecheck
npm run build
npm run test:e2e         # end-to-end tests in real browsers
npm run test:e2e:docker  # the same in Docker, where Playwright has no local browsers
```

GitHub Actions (`.github/workflows/frontend.yml`) runs all of these on every
pull request and push to `main`. See [frontend/README.md](frontend/README.md#tests-and-ci).

## Contributing

Contributions are welcome. To propose a change:

1. Fork the repository and create a branch from `main`.
2. Make your changes, with clear commit messages.
3. Open a pull request that describes the change and links any related issue.

For bugs or feature requests, please [open an issue](https://github.com/synapses2000/prelegal/issues).

## License

This project is released under the [MIT License](LICENSE.txt).

The legal agreement templates in `templates/` come from [Common Paper](https://github.com/CommonPaper) and are licensed separately under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [templates/LICENSE.txt](templates/LICENSE.txt).

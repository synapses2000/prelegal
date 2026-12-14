# Build the frontend as a static export, then serve it from the FastAPI backend.

FROM node:24-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY frontend/ ./
# The NDA page reads ../templates at build time.
COPY templates/ /app/templates/
RUN npm run build

FROM python:3.14-slim
COPY --from=ghcr.io/astral-sh/uv:0.11.19 /uv /bin/uv
ENV UV_PYTHON_DOWNLOADS=never UV_COMPILE_BYTECODE=1
WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY backend/src/ ./src/
RUN uv sync --frozen --no-dev
COPY --from=frontend /app/frontend/out /app/frontend/out
# The backend reads the catalog and templates to draft documents.
COPY catalog.json /app/catalog.json
COPY templates/ /app/templates/

ENV FRONTEND_DIR=/app/frontend/out DB_PATH=/app/data/prelegal.db
RUN mkdir -p /app/data
EXPOSE 3000
CMD ["/app/backend/.venv/bin/uvicorn", "prelegal_backend.main:app_from_env", "--factory", "--host", "0.0.0.0", "--port", "3000"]

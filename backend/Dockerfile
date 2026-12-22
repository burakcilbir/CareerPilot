FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

WORKDIR /app
# Dependencies first: this layer is cached until the lock file changes.
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev

COPY alembic.ini ./
COPY alembic ./alembic
COPY app ./app

EXPOSE 8000
# Apply migrations on every start (no-op when up to date), then serve.
CMD uv run --no-dev alembic upgrade head && uv run --no-dev fastapi run app/main.py --host 0.0.0.0 --port 8000

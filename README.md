# CareerPilot AI

[![CI](https://github.com/burakcilbir/CareerPilot/actions/workflows/ci.yml/badge.svg)](https://github.com/burakcilbir/CareerPilot/actions/workflows/ci.yml)

A personal career assistant for a junior software engineer's job search: track applications today; job fit scoring and CV tailoring (TR/EN) with Claude are next.

![Application tracker with status filter and search](docs/images/tracker.png)

## What works today

**Application Tracker** (backend API + React UI)
- Create, edit and delete job applications (company, position, status, applied date, notes)
- Filter by status (draft, applied, interview, offer, rejected, withdrawn) and search by company or position
- Side panel with an event timeline per application: interviews, emails, follow-ups, with timezone-aware times

![Application side panel with events](docs/images/application-panel.png)

**Career profiles and CVs**
- Four career profiles (Software, AI/Data, QA, E-commerce) with target titles, keywords, skills, languages and locations — the inputs for later per-profile job scoring
- Upload a CV as PDF: the text is extracted with pypdf and shown for review and correction before anything uses it; a warning appears when a PDF yields little or no text
- Several CVs (e.g. Turkish and English), exactly one master; the original PDF is stored in PostgreSQL and can be downloaded again

## Planned

AI infrastructure with per-call cost log and monthly budget → job posting fit scores per profile → CV and cover letter tailoring in Turkish and English, checked against the master CV so nothing is invented. See [progress.md](progress.md) and the [design doc](docs/superpowers/specs/2026-12-03-careerpilot-design.md).

## Quick start (Docker)

```bash
docker compose up --build
```

Open http://localhost:8080. This starts PostgreSQL, the backend (migrations are applied on start) and the frontend. Data is kept in a Docker volume; `docker compose down -v` removes it.

## Local development

Requires Python 3.12 with [uv](https://docs.astral.sh/uv/), Node 26 and PostgreSQL (`careerpilot` and `careerpilot_test` databases). Copy `.env.example` to `.env`.

```bash
cd backend && uv run alembic upgrade head && uv run fastapi dev app/main.py   # http://localhost:8000
cd frontend && npm install && npm run dev                                    # http://localhost:5173
```

## Tests

```bash
cd backend && uv run pytest        # 64 tests, against a real PostgreSQL test database
cd frontend && npm run check       # 39 tests + lint + type-checked build
```

CI runs both on every push, plus a Docker smoke test ([scripts/docker-smoke.sh](scripts/docker-smoke.sh)) that starts the whole stack, calls the API through the web server, restarts the backend and checks the data survived.

## Architecture

```
browser ──► nginx (Docker) / Vite proxy (dev) ──/api──► FastAPI ──► PostgreSQL
            serves the React build                      routers · schemas · models
```

A modular monolith: one FastAPI app with SQLAlchemy 2 models, Pydantic schemas and Alembic migrations; a React + TypeScript frontend using TanStack Query for server state.

## Engineering decisions

- **Tests hit a real database, and leave no trace.** Each test runs inside a transaction that is rolled back; a safety lock refuses any database whose name does not end in `_test`.
- **Migrations are tested too.** The test schema is built with the real Alembic migrations, and a drift check fails if models and migrations disagree.
- **Configuration is typed.** `pydantic-settings` validates `.env` at startup, so a bad value stops the app instead of failing later.
- **No CORS setup needed.** The browser only talks to `/api`; Vite (dev) and nginx (Docker) forward it to the backend.
- **Uploaded PDFs live in the database.** One backup, one Docker volume, and test rollback covers files too; a partial unique index allows at most one master CV.
- **Tests never use a real CV.** A small stdlib-only helper writes fictional PDFs; the Docker smoke test uploads one larger than nginx's default limit and checks it comes back byte-identical after the containers are recreated.
- **Validation errors are 422, never 500.** e.g. an explicit `null` for a required field in a PATCH is rejected before it reaches the database.

## Principles

- Never fabricates CV content; every generated document needs human approval.
- Never submits applications automatically.
- Only uses job sources that permit automated access.
- Tracks AI cost per call with a monthly budget limit.

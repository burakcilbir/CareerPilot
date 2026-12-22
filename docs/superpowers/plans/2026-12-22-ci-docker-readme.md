# CI, Docker and README Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tests run on every push, the whole app starts with `docker compose up`, and the README presents the project to employers.

**Architecture:** One GitHub Actions workflow with three jobs (backend, frontend, docker smoke test). Docker Compose runs `db` (PostgreSQL), `backend` (uv + FastAPI, migrations on start) and `frontend` (Vite build served by nginx, which proxies `/api/` to the backend and strips the prefix, exactly like the Vite dev proxy). README is rewritten with screenshots taken from fictional data in a throwaway database.

**Tech Stack:** GitHub Actions, Docker Compose, nginx, uv, PostgreSQL, Node 26.

**Spec:** `docs/superpowers/specs/2026-12-22-ci-docker-readme-design.md`

## Global Constraints

- No application behaviour, schema or test changes.
- No secrets in any committed file; DB credentials in compose/CI are local-only placeholders (`careerpilot` / `careerpilot`). No `ANTHROPIC_API_KEY` anywhere.
- No personal data in the repo or screenshots; screenshots use fictional entries in database `careerpilot_demo`, never `careerpilot`.
- Test DB name must end in `_test` (existing safety lock in `backend/tests/conftest.py`).
- The app is served at `http://localhost:8080`; compose publishes no other host port (Postgres.app already uses 5432, local dev uses 8000).
- README in English; AI features listed only as "planned".
- Pushing to GitHub is outward-facing: ask the user before the first `git push` of the branch.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Query strings and nested paths through nginx: `/api/applications?status=interview` and `/api/applications/1/events` must reach `/applications?status=interview` and `/applications/1/events` → covered by the smoke test in Task 2.
2. Backend starting before PostgreSQL accepts connections → `depends_on: condition: service_healthy`; smoke test uses `--wait`.
3. Restarting the stack: migrations must be idempotent and data must survive → smoke test restarts backend and re-reads a created record.
4. Host port collisions with Postgres.app / `fastapi dev` → only 8080 published; checked by `docker compose config` review in Task 2.
5. CI picking up the wrong database → CI `.env` sets `TEST_DATABASE_URL` to `.../careerpilot_test`; conftest lock refuses anything else.

---

### Task 1: CI for backend and frontend

**Files:**
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Produces: workflow named `CI`, jobs `backend`, `frontend` (Task 2 adds `docker`; Task 3 uses the badge URL `https://github.com/burakcilbir/CareerPilot/actions/workflows/ci.yml/badge.svg`).

- [ ] **Step 1: Write the workflow**
  - Triggers: `push` (all branches), `pull_request`.
  - `backend` job (`working-directory: backend`): service `postgres` (image `postgres:19`; if the tag does not exist on Docker Hub, use the newest available major and note it) with `POSTGRES_USER/PASSWORD=careerpilot`, `POSTGRES_DB=careerpilot_test`, port 5432, `pg_isready` health options. Steps: checkout, `astral-sh/setup-uv` (cache on), write repo-root `.env` containing `ENVIRONMENT=test`, `DATABASE_URL=postgresql+psycopg://careerpilot:careerpilot@localhost:5432/careerpilot_test`, `TEST_DATABASE_URL=` same URL; then `uv sync --locked`, `uv run ruff check .`, `uv run ruff format --check .`, `uv run pytest`.
  - `frontend` job (`working-directory: frontend`): checkout, `actions/setup-node` with `node-version: 26`, npm cache on `frontend/package-lock.json`, `npm ci`, `npm run check`.
  - Why the `.env` file instead of job env vars: `conftest.py`'s autouse fixture deletes `TEST_DATABASE_URL` from the environment, but `Settings` still reads the `.env` file.

- [ ] **Step 2: Verify locally what can be verified**

Run: `cd backend && uv run ruff check . && uv run ruff format --check . && uv run pytest -q` and `cd frontend && npm run check`
Expected: all pass (same commands CI runs).

- [ ] **Step 3: Commit, then (after asking the user) push the branch**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: run backend and frontend checks on every push"
```

- [ ] **Step 4: Verify on GitHub**

Run: `gh run watch --exit-status` (or `gh run list --workflow CI --limit 1`)
Expected: `backend` and `frontend` succeed. If `backend` fails on DB connection, fix the service/URL, not the tests.

### Task 2: Docker Compose with smoke test in CI

**Files:**
- Create: `backend/Dockerfile`, `backend/.dockerignore`
- Create: `frontend/Dockerfile`, `frontend/nginx.conf`, `frontend/.dockerignore`
- Create: `compose.yaml` (repo root)
- Modify: `.github/workflows/ci.yml` (add `docker` job)

**Interfaces:**
- Consumes: workflow `CI` from Task 1.
- Produces: `docker compose up` → app at `http://localhost:8080`; backend health at `http://localhost:8080/api/health/db` (Task 3's README documents both).

- [ ] **Step 1: Write the smoke test first — the `docker` CI job**
  Steps: checkout; `docker compose up -d --build --wait`; then with `curl -fsS`:
  - `GET http://localhost:8080/` body contains `<div id="root">`
  - `GET http://localhost:8080/api/health/db` → HTTP 200
  - `POST http://localhost:8080/api/applications` with a valid minimal body (read `backend/app/schemas/` for required fields) → 201; capture `id`
  - `GET http://localhost:8080/api/applications?status=<the status just used>` → JSON contains that `id`
  - `GET http://localhost:8080/api/applications/<id>/events` → 200
  - `docker compose restart backend && docker compose up -d --wait`, then `GET /api/applications/<id>` → 200 (migrations idempotent, data persisted)
  - always: `docker compose logs` on failure, `docker compose down -v` at the end.

- [ ] **Step 2: Commit the job alone and confirm it fails (no compose file yet)**

Expected: `docker` job FAILS with "no configuration file provided" (needs the user's OK to push, given in Task 1).

- [ ] **Step 3: Backend image**
  `backend/Dockerfile`: `python:3.12-slim`; install uv from the official `ghcr.io/astral-sh/uv` image; `uv sync --locked --no-dev`; copy `app/`, `alembic/`, `alembic.ini`; `CMD` runs `uv run alembic upgrade head && uv run fastapi run app/main.py --host 0.0.0.0 --port 8000` (shell form so `&&` works). `.dockerignore`: `.venv`, `__pycache__`, `.pytest_cache`, `.ruff_cache`, `tests`.

- [ ] **Step 4: Frontend image**
  `frontend/Dockerfile`: stage 1 `node:26-slim`, `npm ci`, `npm run build`; stage 2 `nginx:stable-alpine`, copy `dist/` to `/usr/share/nginx/html`, copy `nginx.conf` to `/etc/nginx/conf.d/default.conf`. `nginx.conf`: `listen 80`; `location /api/ { proxy_pass http://backend:8000/; }` (trailing slash strips `/api`, keeps query string); `location / { try_files $uri /index.html; }`. `.dockerignore`: `node_modules`, `dist`.

- [ ] **Step 5: `compose.yaml`**
  - `db`: same postgres image as CI, `POSTGRES_USER/PASSWORD/DB=careerpilot`, named volume `pgdata`, healthcheck `pg_isready -U careerpilot`. No `ports`.
  - `backend`: build `./backend`, `DATABASE_URL=postgresql+psycopg://careerpilot:careerpilot@db:5432/careerpilot`, `ENVIRONMENT=prod`, `depends_on: db: condition: service_healthy`, healthcheck with `python -c` + `urllib.request.urlopen("http://localhost:8000/health/db")`. No `ports`.
  - `frontend`: build `./frontend`, `ports: ["8080:80"]`, `depends_on: backend: condition: service_healthy`.
  - Comment at top: credentials are local-only placeholders.

- [ ] **Step 6: Push and verify**

Run: `gh run watch --exit-status`
Expected: all three jobs succeed. `docker compose config` (in CI log or locally once Docker is installed) shows only port 8080 published.

- [ ] **Step 7: Commit**

```bash
git add compose.yaml backend/Dockerfile backend/.dockerignore frontend/Dockerfile frontend/nginx.conf frontend/.dockerignore .github/workflows/ci.yml
git commit -m "feat: run the whole app with docker compose; smoke-test it in CI"
```

### Task 3: Recruiter-facing README with screenshots

**Files:**
- Modify: `README.md`
- Create: `docs/images/tracker.png`, `docs/images/application-panel.png` (and at most one more if a screen adds information)
- Modify: `progress.md`

**Interfaces:**
- Consumes: badge URL (Task 1), `docker compose up` and `http://localhost:8080` (Task 2).

- [ ] **Step 1: Screenshots from fictional data**
  `createdb careerpilot_demo`; run backend with `DATABASE_URL=postgresql+psycopg://localhost:5432/careerpilot_demo` (`alembic upgrade head`, then `fastapi dev`) and the Vite dev server; create 5–6 clearly fictional applications (e.g. "Example Corp", "Demo Analytics Ltd") with mixed statuses and a few events via the UI or API; screenshot the table and the side panel with the browser pane; then stop both and `dropdb careerpilot_demo`. Never point at `careerpilot`.

- [ ] **Step 2: Rewrite `README.md`**
  Sections, in order: title + one-line pitch + CI badge; screenshot; "What works today" (Application Tracker: applications & events CRUD, status filter, search) vs "Planned" (career profiles & CV upload, job discovery and fit scoring, CV/cover letter tailoring with Claude, cost tracking) — planned items must match `progress.md`/design doc; "Quick start" (`docker compose up --build` → `http://localhost:8080`); "Local development" (existing commands from `CLAUDE.md`); "Tests" (counts read from actual `pytest -q` / `npm test` output, real PostgreSQL, rollback isolation); "Architecture" (short text diagram browser → nginx/Vite proxy → FastAPI → PostgreSQL, modular monolith); "Engineering decisions" (4–6 one-line reasons: transactional test isolation, migration drift check, typed settings, no CORS via proxy, human approval for generated documents); "Principles" (keep existing list).

- [ ] **Step 3: Verify**
  Every command in the README run once (Docker commands only if the user has installed Docker; otherwise say so in the report); every image link resolves (`ls docs/images`); `git grep -n -i -E 'burak|@gmail|kpss'` over README and images' names returns nothing personal (the repo's own GitHub URL in the badge is expected).

- [ ] **Step 4: Update `progress.md`, commit**

```bash
git add README.md docs/images progress.md
git commit -m "docs: rewrite README for reviewers with screenshots"
```

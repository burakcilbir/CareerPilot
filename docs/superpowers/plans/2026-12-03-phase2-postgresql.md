# Phase 2 — PostgreSQL Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The backend talks to a local PostgreSQL: typed DB settings, a SQLAlchemy engine/session with a FastAPI dependency, a `/health/db` endpoint, a rollback-isolated test database fixture, and Alembic ready for the first real migration in Phase 3.

**Architecture:** `app/db.py` owns the engine, `SessionLocal`, the declarative `Base` and the `get_db()` dependency. Tests never touch the dev DB: `tests/conftest.py` connects to a separate `_test` database and wraps each test in a transaction that is rolled back. Alembic's `env.py` reads the URL from `get_settings()` and targets `Base.metadata`, so no URL is duplicated in `alembic.ini`. No tables are created in this phase — the Application Tracker tables are Phase 3's first migration.

**Tech Stack:** PostgreSQL (Postgres.app), SQLAlchemy 2, psycopg 3 (`psycopg[binary]`), Alembic, pytest.

**Spec:** `docs/superpowers/specs/2026-12-03-careerpilot-design.md`

## Global Constraints

- Dev DB `careerpilot`, test DB `careerpilot_test`, both on `localhost:5432`, Postgres.app default user (macOS username, no password).
- URL scheme `postgresql+psycopg://` (psycopg 3 driver).
- No secrets or credentials in code; URLs come from settings / `.env`.
- Tests must never run against a database whose name does not end in `_test`.
- Every task ends with `cd backend && uv run pytest -q` and `uv run ruff check .` green, then a commit.

## Review Focus

1. **Postgres not running** → DB tests fail with a clear message telling the user to start Postgres.app, not a raw psycopg traceback (Task 1 fixture).
2. **Test URL pointing at the dev DB** (e.g. `TEST_DATABASE_URL` mis-set) → the fixture refuses to run (Task 1 test).
3. **DB down while the app runs** → `/health/db` returns `503 {"database": "unavailable"}`, the app keeps serving `/health` (Task 2 test).
4. **Shell `DATABASE_URL` / `TEST_DATABASE_URL` set** → settings tests still see defaults (conftest `delenv`, Task 1).
5. **Error responses leaking connection details** → `/health/db` body never contains the URL or exception text (Task 2 test).

---

### Task 0 (user): Install Postgres.app and create databases

- [ ] **Step 1:** Download Postgres.app from https://postgresapp.com, drag it to Applications, open it, click **Initialize**. Expected: status shows "Running" on port 5432.
- [ ] **Step 2: Create the databases**

```bash
/Applications/Postgres.app/Contents/Versions/latest/bin/createdb careerpilot
/Applications/Postgres.app/Contents/Versions/latest/bin/createdb careerpilot_test
/Applications/Postgres.app/Contents/Versions/latest/bin/psql -l | grep careerpilot
```

Expected: two rows, `careerpilot` and `careerpilot_test`. (Postgres.app may ask once to allow the terminal app to connect — allow it.)

---

### Task 1: DB settings, engine/session, test DB fixture

**Files:**
- Modify: `backend/pyproject.toml` (deps), `backend/app/config.py`, `backend/tests/conftest.py`, `backend/tests/test_config.py`
- Create: `backend/app/db.py`, `backend/tests/test_db.py`

**Interfaces:**
- Consumes: `Settings`, `get_settings()` (Phase 1)
- Produces:
  - `Settings.database_url: str = "postgresql+psycopg://localhost:5432/careerpilot"`
  - `Settings.test_database_url: str = "postgresql+psycopg://localhost:5432/careerpilot_test"`
  - `app.db`: `engine` (`create_engine(get_settings().database_url, pool_pre_ping=True)`), `SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)`, `class Base(DeclarativeBase)`, `def get_db() -> Iterator[Session]` (yields a `SessionLocal()` and closes it)
  - `tests/conftest.py` fixture `db_session -> Session`: bound to a connection on `test_database_url`, inside an outer transaction rolled back after the test (`Session(bind=connection, join_transaction_mode="create_savepoint")`)
  - `tests/conftest.py` helper `assert_test_database(url: str) -> None`: raises `RuntimeError` unless the database name ends in `_test`

- [ ] **Step 1: Add dependencies**

```bash
cd backend && uv add "sqlalchemy>=2" "psycopg[binary]" alembic
```

- [ ] **Step 2: Write the failing tests**

`tests/test_config.py` — add:

```python
def test_database_url_defaults(tmp_path):
    s = Settings(_env_file=tmp_path / "missing.env")
    assert s.database_url == "postgresql+psycopg://localhost:5432/careerpilot"
    assert s.test_database_url == "postgresql+psycopg://localhost:5432/careerpilot_test"
```

`tests/test_db.py`:

```python
import pytest
from sqlalchemy import text
from tests.conftest import assert_test_database

def test_db_session_runs_query(db_session):
    assert db_session.execute(text("SELECT 1")).scalar_one() == 1

def test_db_session_uses_test_database(db_session):
    assert db_session.execute(text("SELECT current_database()")).scalar_one() == "careerpilot_test"

def test_refuses_non_test_database():
    with pytest.raises(RuntimeError):
        assert_test_database("postgresql+psycopg://localhost:5432/careerpilot")
```

Also extend the autouse `isolate_settings_env` fixture to `delenv` `DATABASE_URL` and `TEST_DATABASE_URL`.

- [ ] **Step 3: Run to verify they fail**

Run: `cd backend && uv run pytest -q`
Expected: FAIL — `AttributeError`/`ImportError` for `database_url`, `assert_test_database`, `db_session`

- [ ] **Step 4: Implement** the `Settings` fields, `app/db.py`, and in `conftest.py` the `assert_test_database` helper (parse with `sqlalchemy.engine.make_url(url).database`) and the `db_session` fixture. The fixture calls `assert_test_database` first, then connects; on `sqlalchemy.exc.OperationalError` it calls `pytest.fail("PostgreSQL'e bağlanılamadı — Postgres.app çalışıyor mu? (careerpilot_test veritabanı var mı?)")`.

- [ ] **Step 5: Verify**

Run: `cd backend && uv run pytest -q && uv run ruff check . && uv run ruff format --check .`
Expected: 11 passed; ruff clean

- [ ] **Step 6: Verify the "Postgres down" message** — quit Postgres.app, run `uv run pytest -q tests/test_db.py`. Expected: 2 failed with the Turkish "Postgres.app çalışıyor mu?" message, 1 passed. Restart Postgres.app.

- [ ] **Step 7: Commit**

```bash
git add backend/
git commit -m "feat(backend): add PostgreSQL engine, session and test DB fixture"
```

---

### Task 2: `/health/db` endpoint

**Files:**
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_health_db.py`

**Interfaces:**
- Consumes: `get_db`, `db_session` fixture (Task 1)
- Produces: `GET /health/db` → `200 {"database": "ok"}` after `SELECT 1`; on any `SQLAlchemyError` → `503 {"database": "unavailable"}`

- [ ] **Step 1: Write the failing tests** — `tests/test_health_db.py`

```python
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from app.db import get_db
from app.main import app

client = TestClient(app)

def test_health_db_ok(db_session):
    app.dependency_overrides[get_db] = lambda: db_session
    try:
        response = client.get("/health/db")
        assert response.status_code == 200
        assert response.json() == {"database": "ok"}
    finally:
        app.dependency_overrides.clear()

def test_health_db_unavailable_returns_503_without_details():
    # Real engine pointed at a closed port: connection is refused.
    dead = Session(bind=create_engine("postgresql+psycopg://localhost:1/nope"))
    app.dependency_overrides[get_db] = lambda: dead
    try:
        response = client.get("/health/db")
        assert response.status_code == 503
        assert response.json() == {"database": "unavailable"}
    finally:
        app.dependency_overrides.clear()
```

- [ ] **Step 2: Run to verify they fail**

Run: `cd backend && uv run pytest -q tests/test_health_db.py`
Expected: FAIL — 404 Not Found (route missing)

- [ ] **Step 3: Implement `health_db(db: Annotated[Session, Depends(get_db)]) -> JSONResponse`** in `app/main.py`; catch `SQLAlchemyError` only.

- [ ] **Step 4: Verify**

Run: `cd backend && uv run pytest -q && uv run ruff check . && uv run ruff format --check .`
Expected: 13 passed; ruff clean

- [ ] **Step 5: Commit**

```bash
git add backend/
git commit -m "feat(backend): add /health/db endpoint"
```

---

### Task 3: Alembic + run it for real + docs

**Files:**
- Create: `backend/alembic.ini`, `backend/alembic/` (via `alembic init`)
- Modify: `backend/alembic/env.py`, `backend/alembic.ini`, `.env.example`, `CLAUDE.md`, `progress.md`

- [ ] **Step 1: Initialize**

```bash
cd backend && uv run alembic init alembic
uv run ruff check . --fix && uv run ruff format .   # bring generated files to project style
```

- [ ] **Step 2: Wire `env.py`** — `config.set_main_option("sqlalchemy.url", get_settings().database_url)` and `target_metadata = Base.metadata`; in `alembic.ini` leave `sqlalchemy.url` empty with a comment that it comes from settings.

- [ ] **Step 3: Verify Alembic connects**

Run: `cd backend && uv run alembic current`
Expected: exits 0, no error output beyond Alembic's INFO lines (no revisions yet).

- [ ] **Step 4: Run the app for real**

Run: `cd backend && uv run fastapi dev app/main.py --port 8765`, then `curl localhost:8765/health/db`
Expected: `{"database":"ok"}`. Quit Postgres.app and repeat: HTTP 503 `{"database":"unavailable"}`, while `/health` still returns 200. Restart Postgres.app.

- [ ] **Step 5: Docs**
  - `.env.example` under `# Aşama 2`: add `TEST_DATABASE_URL=postgresql+psycopg://localhost:5432/careerpilot_test`
  - `CLAUDE.md` Komutlar: add `cd backend && uv run alembic upgrade head` and `uv run alembic revision --autogenerate -m "..."`; note DB tests need Postgres.app running
  - `progress.md`: Phase 2 done, next Phase 3; learnings (ORM/session, transaction rollback test isolation, migrations)

- [ ] **Step 6: Verify and commit**

Run: `cd backend && uv run pytest -q && uv run ruff check .`
Expected: 13 passed; ruff clean

```bash
git add backend/ .env.example CLAUDE.md progress.md
git commit -m "feat(backend): set up Alembic migrations; complete phase 2"
```

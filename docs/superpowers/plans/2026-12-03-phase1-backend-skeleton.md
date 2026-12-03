# Phase 1 — Backend Skeleton Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A runnable FastAPI app with a tested `/health` endpoint, typed settings loaded from `.env`, pytest and ruff — no database yet.

**Architecture:** `backend/` is a standalone uv project. `app/config.py` owns settings (pydantic-settings), exposed through a cached `get_settings()` used as a FastAPI dependency so tests can override it. `app/main.py` creates the app and the health route. Routers/services folders arrive with the first real module (Phase 3), not now.

**Tech Stack:** Python 3.12, uv, FastAPI (`fastapi[standard]`), pydantic-settings, pytest, ruff.

**Spec:** `docs/superpowers/specs/2026-12-03-careerpilot-design.md`

## Global Constraints

- Python `>=3.12`, managed by uv; `backend/.python-version` = `3.12`.
- No database code, no Claude API code in this phase.
- `.env` lives at the repo root (`CareerPilot/.env`), never committed; the app must start without it.
- No secret value may appear in any HTTP response.
- Every task ends with `uv run pytest` and `uv run ruff check .` green, then a commit.

## Review Focus

1. **No `.env` file present** → app starts with defaults (test in Task 2).
2. **`.env` contains keys for later phases** (`ANTHROPIC_API_KEY`, `DATABASE_URL`) → settings load without "extra field" errors (test in Task 2).
3. **Settings leaking into responses** → `/health` returns exactly `status`, `app`, `environment` and nothing else (test in Task 1).
4. **Invalid `ENVIRONMENT` value** (e.g. `staging`) → fails fast at startup with a validation error, not silently (test in Task 2).
5. **Running commands from the wrong directory** → all commands documented as `cd backend && ...`; pytest config sets `pythonpath` so `import app` works (verified in Task 1 Step 4).

---

### Task 1: uv project + `/health` endpoint

**Files:**
- Create: `backend/pyproject.toml`, `backend/.python-version`, `backend/uv.lock` (via uv)
- Create: `backend/app/__init__.py` (empty), `backend/app/main.py`
- Create: `backend/tests/__init__.py` (empty), `backend/tests/test_health.py`

**Interfaces:**
- Produces: `app.main.app: FastAPI`; route `GET /health` → `{"status": "ok", "app": str, "environment": str}`

- [ ] **Step 1: Create the project**

```bash
cd backend   # create the folder first: mkdir backend
uv init --app --bare --name careerpilot-backend --python 3.12 --no-workspace .
uv python pin 3.12          # --bare does not create .python-version
uv add "fastapi[standard]" pydantic-settings
uv add --dev pytest ruff
```

Then add to `pyproject.toml`:

```toml
[tool.pytest.ini_options]
pythonpath = ["."]
testpaths = ["tests"]

[tool.ruff]
line-length = 100
target-version = "py312"

[tool.ruff.lint]
select = ["E", "F", "I", "UP", "B"]
```

- [ ] **Step 2: Write the failing test** — `tests/test_health.py`

```python
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health_returns_ok():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"

def test_health_exposes_only_safe_fields():
    assert set(client.get("/health").json()) == {"status", "app", "environment"}
```

- [ ] **Step 3: Run to verify it fails**

Run: `cd backend && uv run pytest -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.main'`

- [ ] **Step 4: Implement `app/main.py`**

`app = FastAPI(title="CareerPilot AI")` and `GET /health` returning `{"status": "ok", "app": "CareerPilot AI", "environment": "dev"}` (hardcoded for now; Task 2 replaces with settings).

- [ ] **Step 5: Verify**

Run: `cd backend && uv run pytest -v && uv run ruff check . && uv run ruff format --check .`
Expected: 2 passed; ruff `All checks passed!`

- [ ] **Step 6: Commit**

```bash
git add backend/
git commit -m "feat(backend): add FastAPI app with /health endpoint"
```

---

### Task 2: Settings from `.env`

**Files:**
- Create: `backend/app/config.py`, `backend/tests/test_config.py`
- Modify: `backend/app/main.py`, `backend/tests/test_health.py`

**Interfaces:**
- Consumes: `app.main.app` (Task 1)
- Produces:
  - `class Settings(BaseSettings)` with `app_name: str = "CareerPilot AI"`, `environment: Literal["dev", "test", "prod"] = "dev"`; `model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore")` where `ENV_FILE = Path(__file__).resolve().parents[2] / ".env"` (repo root)
  - `get_settings() -> Settings`, wrapped in `functools.lru_cache`
  - `/health` takes `settings: Settings = Depends(get_settings)`

- [ ] **Step 1: Write the failing tests** — `tests/test_config.py`

```python
import pytest
from pydantic import ValidationError
from app.config import Settings

def test_defaults_when_env_file_missing(tmp_path):
    s = Settings(_env_file=tmp_path / "missing.env")
    assert s.app_name == "CareerPilot AI"
    assert s.environment == "dev"

def test_reads_env_file_and_ignores_unknown_keys(tmp_path):
    env = tmp_path / ".env"
    env.write_text("APP_NAME=Test App\nANTHROPIC_API_KEY=secret\nDATABASE_URL=x\n")
    assert Settings(_env_file=env).app_name == "Test App"

def test_environment_variable_overrides(monkeypatch, tmp_path):
    monkeypatch.setenv("ENVIRONMENT", "prod")
    assert Settings(_env_file=tmp_path / "missing.env").environment == "prod"

def test_invalid_environment_rejected(monkeypatch, tmp_path):
    monkeypatch.setenv("ENVIRONMENT", "staging")
    with pytest.raises(ValidationError):
        Settings(_env_file=tmp_path / "missing.env")
```

And add to `tests/test_health.py`:

```python
from app.config import Settings, get_settings

def test_health_uses_injected_settings():
    app.dependency_overrides[get_settings] = lambda: Settings(app_name="X", environment="test")
    try:
        assert client.get("/health").json() == {"status": "ok", "app": "X", "environment": "test"}
    finally:
        app.dependency_overrides.clear()
```

- [ ] **Step 2: Run to verify they fail**

Run: `cd backend && uv run pytest -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app.config'`

- [ ] **Step 3: Implement `app/config.py` and wire `/health` to `get_settings`** (per Interfaces above)

- [ ] **Step 4: Verify**

Run: `cd backend && uv run pytest -v && uv run ruff check . && uv run ruff format --check .`
Expected: 7 passed; ruff clean

- [ ] **Step 5: Commit**

```bash
git add backend/
git commit -m "feat(backend): load typed settings from .env"
```

---

### Task 3: Run it for real + docs

**Files:**
- Modify: `.env.example` (add `APP_NAME`, `ENVIRONMENT`), `progress.md`

- [ ] **Step 1: Start the server**

Run: `cd backend && uv run fastapi dev app/main.py`
Expected: `http://127.0.0.1:8000/health` → `{"status":"ok","app":"CareerPilot AI","environment":"dev"}`; `http://127.0.0.1:8000/docs` shows the Swagger UI with `/health`.

- [ ] **Step 2: Update `.env.example`** — add under a `# Aşama 1` heading: `APP_NAME=CareerPilot AI` and `ENVIRONMENT=dev`.

- [ ] **Step 3: Update `progress.md`** — Phase 1 done, next: Phase 2 (PostgreSQL); add learnings (dependency injection, pydantic-settings, TestClient).

- [ ] **Step 4: Commit and push** (push only with user approval)

```bash
git add .env.example progress.md
git commit -m "docs: complete phase 1 backend skeleton"
```

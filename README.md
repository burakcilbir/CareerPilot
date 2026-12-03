# CareerPilot AI

AI-powered personal career assistant: job discovery and fit scoring, ATS-friendly CV and cover letter tailoring (TR/EN), application tracking, portfolio project mentoring and career market analysis.

**Stack:** Python 3.12 · FastAPI · PostgreSQL · React + TypeScript · Claude API · Playwright

**Status:** Early development — see [progress.md](progress.md).

## Run locally
```bash
cd backend && uv run alembic upgrade head && uv run fastapi dev app/main.py
cd frontend && npm install && npm run dev   # http://localhost:5173
```

## Principles
- Never fabricates CV content; every generated document needs human approval.
- Never submits applications automatically.
- Only uses job sources that permit automated access.
- Tracks AI cost per call with a monthly budget limit.

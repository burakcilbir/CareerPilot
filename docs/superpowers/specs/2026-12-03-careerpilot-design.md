# CareerPilot AI — Design

Approved: 2026-12-03

## Intent
Personal career assistant for a junior software engineering graduate (no professional experience yet) to find a job, strengthen a GitHub portfolio, and manage the job search with AI. It is also a learning project: code must be understandable and explained, not just working.

## Goals
- Job Finder: collect, filter and score job postings (TR + EN; Turkey, abroad, remote).
- CV Optimizer: ATS-friendly CV and cover letter tailored per posting, in the posting's language.
- Application Tracker: applications, interviews, follow-ups.
- Project Mentor: portfolio project ideas and tasks based on profile gaps.
- Career Analyst: market view across career profiles.

## Non-goals (for now)
- Automatic application submission.
- Aggressive scraping or scraping sites whose terms forbid it (LinkedIn, Indeed, Kariyer.net: manual paste only).
- Multi-user, authentication, public deployment.

## Anti-goals (failure even if it works)
- Fabricating any CV content not present in the master CV.
- Committing API keys or personal data.
- Uncontrolled AI spending.

## Approaches considered
1. **Modular monolith (chosen):** one FastAPI app, one module per feature, single PostgreSQL DB. Simple to run and learn; enough for one user.
2. Microservices: per-module services. Rejected — operational complexity with no benefit for a single local user.
3. Script/CLI-only tools: rejected — tracker and dashboards need a UI; weaker portfolio piece.

## Architecture
```
React (Vite + TS) ──HTTP/JSON──▶ FastAPI
                                  ├─ routers/   HTTP endpoints
                                  ├─ services/  business logic
                                  ├─ ai/        the only gateway to Claude
                                  │   ├─ client.py  (call + cost log + budget check)
                                  │   ├─ models.py  (task → model routing table)
                                  │   └─ prompts/   (TR and EN)
                                  ├─ scrapers/  permitted sources only (API/RSS/public ATS boards)
                                  └─ models/    SQLAlchemy ──▶ PostgreSQL
```

## Stack
Python 3.12 (uv), FastAPI, SQLAlchemy 2, Alembic, pytest, ruff · React + TypeScript + Vite · PostgreSQL (Postgres.app locally) · Anthropic Python SDK · Playwright (only where permitted) · Git + GitHub.

## Model routing (cost)
| Task | Model |
|---|---|
| Language detection, simple filters | no AI (code) |
| Job scoring | claude-haiku-5-5 (Batch API for bulk) |
| CV / cover letter | claude-sonnet-5-5 |
| "Premium" rewrite | claude-opus-5-5, only on explicit user request |

Every call is logged to `ai_usage_log`; `AI_MONTHLY_BUDGET_USD` blocks calls once exceeded.

## Data model (draft)
- `career_profiles`: name (Software / AI-Data / QA / E-commerce), target_titles, keywords, must_have_skills, nice_to_have_skills, seniority, languages, locations, remote_ok
- `cv_documents`: title, raw_text, file_path, is_master
- `job_postings`: source, url (unique), title, company, location, remote_type, language (tr/en), description, salary_text, posted_at, fetched_at, status
- `job_matches`: job_id, profile_id, cv_id, score 0–100, strengths (jsonb), gaps (jsonb), model
- `generated_documents`: job_id, profile_id, cv_id, type (cv/cover_letter), language, content, approved
- `applications`: job_id (nullable), profile_id, company, position, status (draft/applied/interview/offer/rejected/withdrawn), applied_at, notes
- `application_events`: application_id, type (interview/email/follow_up), scheduled_at, notes
- `projects`, `project_tasks`: Project Mentor
- `ai_usage_log`: feature, model, input_tokens, output_tokens, cost_usd, created_at

## Roadmap
| # | Phase |
|---|---|
| 0 | Environment setup |
| 1 | Backend skeleton (no DB): FastAPI /health, config, pytest, ruff |
| 2 | PostgreSQL integration: SQLAlchemy, Alembic, test DB |
| 3 | Application Tracker API |
| 4 | Frontend skeleton + Tracker UI |
| 5 | Career profiles + CV upload |
| 6 | AI infrastructure: client, routing, cost log, budget |
| 7 | Job Finder v1: manual posting, language detection, per-profile score |
| 8 | CV Optimizer (TR/EN) with fabrication check |
| 9 | Job Finder v2: permitted automatic sources |
| 10 | Project Mentor |
| 11 | Career Analyst |
| 12 | Polish: CI, Docker, README |

MVP = phases 0–8.

## Risks
- Source terms of service → only permitted sources; checked per source in phase 9.
- AI fabrication → prompt rule + claim-vs-master-CV check + user approval.
- Personal data → CVs in `data/` (gitignored) and local DB.
- Cost → routing table, usage log, monthly budget.
- Scope creep → strict MVP boundary.

## Left to the builder
Exact column types, endpoint shapes and UI layout are decided per phase in that phase's plan.

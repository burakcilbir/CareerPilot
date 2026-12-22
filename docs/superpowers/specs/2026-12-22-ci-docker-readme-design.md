# CI, Docker and recruiter-facing README — design

Date: 2026-12-22 · Size: small project (one plan, a few tasks)

## Intent
Make CareerPilot a portfolio piece an employer can judge in two minutes: tests run
automatically on every push (green badge), the whole app starts with one command, and the
README shows what it does and why it is built this way. It answers "what did you do these two
years?" in interviews, and closes the Docker/CI gap seen repeatedly in junior job postings.

## Goals
- GitHub Actions CI on push and pull request: backend lint + tests against a real PostgreSQL,
  frontend `npm run check`, and a Docker image build.
- `docker compose up` starts PostgreSQL, the backend (migrations applied on start) and the
  built frontend; the app opens at `http://localhost:8080`.
- README rewritten for employers: one-line pitch, CI badge, screenshots, what exists today vs
  planned, architecture sketch, key engineering decisions and their reasons, how to run and test.

## Non-goals
- Public deployment, demo server, authentication (still out of scope per the main design).
- Changing application behaviour, schema or tests (except what CI strictly needs).
- Production hardening (TLS, secrets manager, scaling).

## Anti-goals
- Personal data anywhere in the repo or screenshots: screenshots use clearly fictional entries
  in a throwaway database, never the real tracker database.
- README claims about features that are not built (AI features are listed as "planned").
- Secrets in compose/CI files: only local-only placeholder DB credentials; no API key.

## Approaches considered
1. **CI + Docker + README, no server (chosen).** Free, consistent with the main design's
   "no public deployment", covers the gaps employers check.
2. CI + Docker + README + public demo (Render/Fly + Neon) with a reset-nightly demo mode.
   Stronger first impression but needs demo-mode code, conflicts with the main design, free tiers
   sleep. Revisit after authentication exists.
3. CI + README only. Fastest, but loses "runs with one command".

## Decided
- Approach 1 (user, 2026-12-22).
- Frontend in Docker: production build served by nginx; nginx proxies `/api/` to the backend and
  strips the prefix, mirroring the Vite dev proxy, so frontend code does not change.
- Backend container runs `alembic upgrade head` then `fastapi run`; configuration via environment
  variables (`DATABASE_URL`), no `.env` inside the image.
- CI writes a CI-only `.env` with `TEST_DATABASE_URL` pointing at the Postgres service
  (database name ends in `_test`, so the existing safety lock still applies).
- README stays in English (repo language); explanations to the user stay in Turkish.

## Constraints / facts
- Docker is not installed on the user's Mac. Installing it (Docker Desktop or OrbStack, both free
  for personal use) is the user's step; until then CI's image build is the check that the
  Dockerfiles work, and local `docker compose up` is verified after installation.
- Tests currently need PostgreSQL; local runs keep using Postgres.app unchanged.

## Left to the builder
- Exact image tags (PostgreSQL major should be one the migrations support), uv install method in
  the Dockerfile, caching in CI, whether `ruff format --check` is added (only if the code already
  passes it), screenshot count and GIF tooling.

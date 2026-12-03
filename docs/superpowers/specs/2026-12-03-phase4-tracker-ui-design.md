# Phase 4 — Frontend skeleton + Tracker UI (short design)

Parent spec: `2026-12-03-careerpilot-design.md` (roadmap row 4).

## Intent
A daily-use screen for the Application Tracker on top of the Phase 3 API, and the
frontend skeleton every later module (profiles, Job Finder, CV Optimizer) will plug into.
Also a learning project: the user should be able to read and explain every file.

## Goals
- See all applications at a glance; open one to view/edit it and its events.
- Create, edit (incl. status), delete applications; add/delete events.
- Filter by status (server-side, existing `?status=`) and search by company/position
  (client-side).

## Non-goals (this phase)
- Auth, routing/multiple pages, i18n/language switch, drag-and-drop, sorting UI,
  server-side search, mobile-optimized layout, deployment.

## Anti-goals
- A heavy UI framework that hides how React works.
- The UI ever sending anything outside the local backend.

## Decisions
- **Layout A:** table (company, position, status, applied date) + right side panel with
  the selected application's details and events. "+ New" opens the same panel as a form.
- **UI language: English.** User-entered text (notes, company names) is stored as typed.
- **Approach 2 (chosen):** React + TypeScript + Vite, **TanStack Query** for server
  state (loading/error/cache, refetch after mutations), plain CSS, no component library.
  Rejected: plain fetch+useState (repeated loading/error code), Mantine/MUI (heavy,
  hides learning).
- Vite dev proxy `/api` → `http://localhost:8000` (no CORS config in backend).
- Tests: Vitest + Testing Library; API mocked at the `fetch` boundary in component tests.
- No router (single screen).
- Delete actions ask for confirmation (`window.confirm`).

## Left to the builder (plan)
- File layout inside `frontend/src`, typed API client shape, CSS details.
- Error display style (inline message is enough).

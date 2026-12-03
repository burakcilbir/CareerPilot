# Phase 4 — Frontend skeleton + Tracker UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single-screen React UI (table + side panel) to create, view, edit and delete applications and their events through the Phase 3 API.

**Architecture:** `frontend/` is a Vite React-TS app. All HTTP goes through one typed client (`src/api/client.ts`) that talks to `/api/*`; Vite's dev proxy forwards that to the FastAPI backend on `localhost:8000` (strip `/api`). TanStack Query hooks (`src/api/queries.ts`) own server state; components own only UI state (selected row, form fields). No router, no component library, plain CSS.

**Tech Stack:** React + TypeScript + Vite, @tanstack/react-query, Vitest + @testing-library/react + @testing-library/user-event + @testing-library/jest-dom + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-03-phase4-tracker-ui-design.md` (parent: `2026-12-03-careerpilot-design.md`)

## Global Constraints

- UI text in English. Status labels: `draft→Draft, applied→Applied, interview→Interview, offer→Offer, rejected→Rejected, withdrawn→Withdrawn`; event labels: `interview→Interview, email→Email, follow_up→Follow-up`.
- The browser only ever calls relative `/api/...` URLs. No other host, no analytics, no CDN fonts.
- No component library, no router, no CSS framework.
- Tests never hit the real backend: `fetch` is stubbed with `vi.stubGlobal` via the shared helper (Task 1).
- Backend is unchanged in this phase.
- Every task ends with `cd frontend && npm test && npm run lint && npm run build` green, then a commit.

## Review Focus

1. **Backend not running** → the list shows "Cannot reach the server" instead of a blank screen (Task 2 + Task 3 tests).
2. **FastAPI 422 `detail` as a list of objects** → shown as readable text (`"company: String should have at least 1 character"`), never `[object Object]` (Task 2 test).
3. **Event time from `<input type="datetime-local">` has no offset** → the backend rejects naive datetimes, so the UI must send an offset-aware ISO string (Task 5 test).
4. **Empty optional fields** (`applied_at`, `notes`, `scheduled_at` left blank) → sent as `null`, never `""` (an empty date string would 422) (Task 4 + Task 5 tests).
5. **Deleting the open application** → panel closes and the row disappears; no stale panel (Task 6 test).

---

### Task 1: Scaffold `frontend/` with proxy, test setup and a smoke test

**Files:**
- Create: `frontend/` via `npm create vite@latest frontend -- --template react-ts`, then delete the template demo (counter, logos, `App.css` content, `assets/`).
- Create: `frontend/src/test/setup.ts` (imports `@testing-library/jest-dom/vitest`; `afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); })`)
- Create: `frontend/src/test/utils.tsx`
- Create: `frontend/src/App.test.tsx`
- Modify: `frontend/vite.config.ts`, `frontend/package.json` (script `"test": "vitest run"`), `frontend/index.html` (`<title>CareerPilot AI</title>`)
- Also commit the pending `.gitignore` (`.superpowers/`) change and the Phase 4 design doc.

**Interfaces:**
- Produces (in `src/test/utils.tsx`):
  - `renderWithClient(ui: ReactElement): RenderResult` — wraps in a fresh `QueryClientProvider` with `retry: false`.
  - `type ApiCall = { method: string; url: string; body: unknown }`
  - `mockApi(handler: (call: ApiCall) => { status: number; body?: unknown }): ApiCall[]` — stubs global `fetch`, records every call in the returned array, answers with a `Response` (JSON body; `null` body for 204).
- `vite.config.ts`: `server.proxy['/api'] = { target: 'http://localhost:8000', rewrite: p => p.replace(/^\/api/, '') }`; `test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' }` (use `/// <reference types="vitest/config" />`).

- [ ] **Step 1:** Scaffold, `npm install`, then `npm install @tanstack/react-query` and `npm install -D vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom`.
- [ ] **Step 2: Write the failing smoke test** — `App.test.tsx`: `renderWithClient(<App />)`; `expect(screen.getByRole('heading', { name: 'CareerPilot AI' })).toBeInTheDocument()`.
- [ ] **Step 3:** Run `npm test` → Expected: FAIL (template App has no such heading).
- [ ] **Step 4:** Replace `App.tsx` with a component rendering `<h1>CareerPilot AI</h1>`; `main.tsx` wraps `<App />` in `QueryClientProvider`.
- [ ] **Step 5:** `npm test && npm run lint && npm run build` → Expected: 1 passed, lint clean, build ok.
- [ ] **Step 6:** Manual: with backend running, `npm run dev` and open `http://localhost:5173/api/health` → Expected: `{"status":"ok",...}` JSON (proves the proxy).
- [ ] **Step 7: Commit** — `chore(frontend): scaffold Vite React-TS app with proxy and tests` (include `.gitignore`, design doc).

### Task 2: Typed API client

**Files:**
- Create: `frontend/src/api/types.ts`, `frontend/src/api/client.ts`, `frontend/src/api/client.test.ts`, `frontend/src/labels.ts`

**Interfaces:**
- Produces (`types.ts`), mirroring `backend/app/schemas/application.py`:
  - `type ApplicationStatus = 'draft'|'applied'|'interview'|'offer'|'rejected'|'withdrawn'`; `const APPLICATION_STATUSES: ApplicationStatus[]`
  - `type EventType = 'interview'|'email'|'follow_up'`; `const EVENT_TYPES: EventType[]`
  - `interface Application { id: number; company: string; position: string; status: ApplicationStatus; applied_at: string | null; notes: string | null; created_at: string; updated_at: string }`
  - `interface ApplicationInput { company: string; position: string; status: ApplicationStatus; applied_at: string | null; notes: string | null }`
  - `interface AppEvent { id: number; application_id: number; type: EventType; scheduled_at: string | null; notes: string | null; created_at: string }`
  - `interface EventInput { type: EventType; scheduled_at: string | null; notes: string | null }`
- Produces (`client.ts`):
  - `class ApiError extends Error { status: number }` (status `0` = network failure)
  - `listApplications(status?: ApplicationStatus): Promise<Application[]>`
  - `createApplication(input: ApplicationInput): Promise<Application>`
  - `updateApplication(id: number, patch: Partial<ApplicationInput>): Promise<Application>` (PATCH)
  - `deleteApplication(id: number): Promise<void>`
  - `listEvents(appId: number): Promise<AppEvent[]>`
  - `createEvent(appId: number, input: EventInput): Promise<AppEvent>`
  - `deleteEvent(appId: number, eventId: number): Promise<void>`
- Produces (`labels.ts`): `STATUS_LABELS: Record<ApplicationStatus, string>`, `EVENT_LABELS: Record<EventType, string>` (values in Global Constraints).

Error message rule: `detail` string → used as is; `detail` array → join items as `` `${loc.at(-1)}: ${msg}` `` with `"; "`; otherwise `` `Request failed (${status})` ``. `fetch` rejecting → `ApiError(0, 'Cannot reach the server')`.

- [ ] **Step 1: Write the failing tests** (`client.test.ts`, using `mockApi`):
  - `listApplications('interview')` → one call, `GET`, url `/api/applications?status=interview`; `listApplications()` → url `/api/applications`.
  - `createApplication(input)` → `POST /api/applications`, body equals `input`, `Content-Type: application/json`.
  - `deleteApplication(3)` with 204 → resolves `undefined`.
  - 404 `{detail: 'Application not found'}` → rejects `ApiError` with `status 404`, message `'Application not found'`.
  - 422 `{detail: [{loc: ['body','company'], msg: 'String should have at least 1 character'}]}` → message `'company: String should have at least 1 character'`.
  - `fetch` stubbed to reject → `ApiError` with `status 0`, message `'Cannot reach the server'`.
- [ ] **Step 2:** `npm test` → Expected: FAIL (module not found).
- [ ] **Step 3:** Implement with one private `request<T>(path, init?)` helper; the exported functions are one-liners over it.
- [ ] **Step 4:** `npm test && npm run lint && npm run build` → all green.
- [ ] **Step 5: Commit** — `feat(frontend): add typed API client`.

### Task 3: Query hooks + application table with filter and search

**Files:**
- Create: `frontend/src/api/queries.ts`, `frontend/src/components/ApplicationTable.tsx`, `frontend/src/components/ApplicationTable.test.tsx`

**Interfaces:**
- Consumes: Task 2 client, labels; Task 1 test utils.
- Produces (`queries.ts`):
  - `useApplications(status?: ApplicationStatus)` — key `['applications', status ?? 'all']`
  - `useCreateApplication()`, `useUpdateApplication()` (variables `{ id, patch }`), `useDeleteApplication()` — on success invalidate `['applications']`
  - `useEvents(appId: number)` — key `['events', appId]`
  - `useCreateEvent(appId: number)`, `useDeleteEvent(appId: number)` — on success invalidate `['events', appId]`
- Produces: `ApplicationTable({ selectedId, onSelect, onNew }: { selectedId: number | null; onSelect: (id: number) => void; onNew: () => void })`. Toolbar: search input (label `Search`), status `<select>` (label `Status`, first option `All`), button `+ New`. Columns: Company, Position, Status (label text), Applied (`applied_at` or `—`). Selected row gets `aria-selected="true"`.

- [ ] **Step 1: Write the failing tests:**
  - renders one row per API item with company, position, `Interview` label, `—` for null `applied_at`.
  - choosing `Interview` in Status → a call to `/api/applications?status=interview`.
  - typing `acme` in Search hides rows whose company **and** position don't contain it (case-insensitive).
  - empty list → text `No applications yet`; fetch rejects → text `Cannot reach the server`.
  - clicking a row calls `onSelect(id)`; clicking `+ New` calls `onNew`.
- [ ] **Step 2:** `npm test` → Expected: FAIL.
- [ ] **Step 3:** Implement `queries.ts` and `ApplicationTable.tsx`. Loading state text: `Loading…`.
- [ ] **Step 4:** `npm test && npm run lint && npm run build` → green.
- [ ] **Step 5: Commit** — `feat(frontend): add application table with status filter and search`.

### Task 4: Application form (create + edit)

**Files:**
- Create: `frontend/src/components/ApplicationForm.tsx`, `frontend/src/components/ApplicationForm.test.tsx`

**Interfaces:**
- Consumes: `useCreateApplication`, `useUpdateApplication`, `APPLICATION_STATUSES`, `STATUS_LABELS`.
- Produces: `ApplicationForm({ initial, onSaved, onCancel }: { initial?: Application; onSaved: (app: Application) => void; onCancel: () => void })`. Labeled fields: `Company`, `Position` (both `required`, `maxLength={200}`), `Status`, `Applied on` (`type="date"`), `Notes` (textarea). Buttons `Save`, `Cancel`. Without `initial` → POST; with `initial` → PATCH of all five fields.

- [ ] **Step 1: Write the failing tests:**
  - create: fill Company `Acme`, Position `Backend Jr`, Save → `POST /api/applications` body `{company:'Acme', position:'Backend Jr', status:'draft', applied_at:null, notes:null}`; `onSaved` called with the response.
  - edit: `initial` pre-fills fields; change Status to `Interview`, Save → `PATCH /api/applications/{id}` with `status:'interview'`.
  - server 422 → error message shown in the form (role `alert`), `onSaved` not called.
  - Save button disabled while the request is pending.
- [ ] **Step 2:** `npm test` → Expected: FAIL.
- [ ] **Step 3:** Implement; empty `applied_at`/`notes` (after trim for notes) → `null`.
- [ ] **Step 4:** `npm test && npm run lint && npm run build` → green.
- [ ] **Step 5: Commit** — `feat(frontend): add application create/edit form`.

### Task 5: Event list with add and delete

**Files:**
- Create: `frontend/src/components/EventList.tsx`, `frontend/src/components/EventList.test.tsx`

**Interfaces:**
- Consumes: `useEvents`, `useCreateEvent`, `useDeleteEvent`, `EVENT_TYPES`, `EVENT_LABELS`.
- Produces: `EventList({ applicationId }: { applicationId: number })`. Each event: label, `scheduled_at` via `new Date(v).toLocaleString()` (or `No date`), notes, `Delete` button. Add form: `Type` select, `When` (`datetime-local`), `Notes`, button `Add event`.

- [ ] **Step 1: Write the failing tests:**
  - renders events with `Email` label and notes; empty → `No events yet`.
  - add with When `2026-12-10T14:00` → `POST /api/applications/{id}/events` whose `scheduled_at` equals `new Date('2026-12-10T14:00').toISOString()` (ends with `Z`).
  - add with When empty → `scheduled_at: null`.
  - Delete with `window.confirm` → `true` sends `DELETE /api/applications/{id}/events/{eventId}`; → `false` sends nothing (`vi.spyOn(window, 'confirm')`).
- [ ] **Step 2:** `npm test` → Expected: FAIL.
- [ ] **Step 3:** Implement; reset the add form after success.
- [ ] **Step 4:** `npm test && npm run lint && npm run build` → green.
- [ ] **Step 5: Commit** — `feat(frontend): add event list with add and delete`.

### Task 6: Side panel + App wiring + layout, docs

**Files:**
- Create: `frontend/src/components/ApplicationPanel.tsx`, `frontend/src/App.test.tsx` (extend), `frontend/src/App.css`
- Modify: `frontend/src/App.tsx`, `progress.md`, `CLAUDE.md` (add `cd frontend && npm test`), `README.md` (how to run frontend)

**Interfaces:**
- Consumes: everything above.
- Produces: `ApplicationPanel({ application, onClose, onDeleted }: { application: Application; onClose: () => void; onDeleted: () => void })` — shows company · position, status label, applied date, notes; buttons `Edit` (swaps to `ApplicationForm` with `initial`), `Delete` (confirm → DELETE → `onDeleted`), `Close`; then `<EventList>`.
- `App` state: `selected: number | 'new' | null`. Panel content: `'new'` → `ApplicationForm` (on save select the new id); number → `ApplicationPanel` for the matching item from the `'all'` list; if not found, render no panel. Layout: CSS grid, table left (2fr), panel right (1fr) only when something is selected.

- [ ] **Step 1: Write the failing App tests:**
  - click a row → panel heading `Acme · Backend Jr` visible.
  - `+ New` → form; Save → panel shows the new application.
  - Delete in panel with confirm `true` → `DELETE` sent, panel gone, row gone after refetch.
- [ ] **Step 2:** `npm test` → Expected: FAIL.
- [ ] **Step 3:** Implement panel, wiring, CSS (readable table, highlighted selected row, status shown as text).
- [ ] **Step 4:** `npm test && npm run lint && npm run build` → green.
- [ ] **Step 5:** Manual end-to-end with backend + `npm run dev`: create, edit status, add/delete event, delete application; check the dev DB reflects it.
- [ ] **Step 6:** Update `progress.md` (Phase 4 done, next Phase 5), `CLAUDE.md`, `README.md`.
- [ ] **Step 7: Commit** — `feat(frontend): wire tracker screen with side panel; complete phase 4`.

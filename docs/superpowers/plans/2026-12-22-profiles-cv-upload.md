# Career Profiles + CV Upload Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Four editable career profiles and PDF CV upload with extracted, user-correctable text, stored in Postgres.

**Architecture:** Two new backend modules (`career_profiles`, `cv_documents`) following the existing applications pattern (model → Alembic migration → Pydantic schemas → router). PDF validation and text extraction live in `app/services/cv_text.py` (pypdf). The frontend gains top-level tabs (Applications | Profiles | CVs) with plain React state.

**Tech Stack:** FastAPI, SQLAlchemy 2, Alembic, pypdf, pytest · React + TS, TanStack Query, vitest · nginx, docker compose.

**Spec:** docs/superpowers/specs/2026-12-22-profiles-cv-upload-design.md

## Global Constraints
- No AI calls. No DOCX, no OCR. Profiles cannot be created or deleted; `name` is never editable.
- Seeded profile names, exactly: "Software", "AI/Data", "QA", "E-commerce". All other fields empty.
- No real or realistic personal data in tests or fixtures; test PDFs are generated in code.
- Upload limit 5 MB (backend); nginx `client_max_body_size 6m;`.
- `text_extracted` = extracted text has ≥ 200 non-whitespace characters.
- At most one master CV (partial unique index); first uploaded CV becomes master; no auto-promotion on delete.
- `title` 1–200 chars after stripping; on upload, blank/missing title → filename without `.pdf`.
- Profile list items: trimmed, empties dropped, duplicates dropped (first occurrence kept, order preserved).
- Download: `Content-Disposition: attachment; filename*=UTF-8''<percent-encoded name>`.
- UI copy in English. Tests only against a DB whose name ends in `_test`.
- Branch: `profiles-cv-upload` (never commit implementation to main).

## Review Focus
1. Turkish filename (`Özgeçmiş Örnek.pdf`) — upload keeps the name; download header is valid ASCII with `filename*`. Pinned in Task 2.
2. A file named `.pdf` that is not a PDF, and a file starting with `%PDF-` but corrupt — both 422 with a clear message, never 500. Pinned in Task 2.
3. Switching master from CV A to CV B — A is no longer master, B is; DB index never trips. Pinned in Task 2.
4. PATCH profile with `name` in the body — name unchanged. Pinned in Task 1.
5. Upload through Docker/nginx survives `down`/`up` and is downloadable byte-identical. Pinned in Task 5.

---

### Task 1: Career profiles API

**Files:**
- Create: `backend/app/models/career_profile.py`, `backend/app/schemas/career_profile.py`, `backend/app/routers/profiles.py`, `backend/alembic/versions/<rev>_create_career_profiles.py`, `backend/tests/test_profiles_api.py`
- Modify: `backend/app/models/__init__.py`, `backend/app/main.py`

**Interfaces:**
- Produces: `GET /profiles` → `ProfileRead[]` ordered by id; `PATCH /profiles/{id}` → `ProfileRead`.
- `ProfileRead`: `id, name, target_titles, keywords, must_have_skills, nice_to_have_skills, languages, locations: list[str]; seniority: str | None; remote_ok: bool; updated_at: datetime`.

- [ ] **Step 1: Branch.** Already created with the plan commit (`profiles-cv-upload`); confirm `git branch --show-current`.
- [ ] **Step 2: Write failing tests** in `test_profiles_api.py`:
  - `test_lists_four_seeded_profiles`: names == `["Software", "AI/Data", "QA", "E-commerce"]`; each list field == `[]`; `remote_ok is True`; `seniority is None`.
  - `test_patch_updates_lists_and_scalars`: PATCH `{"target_titles": ["Junior Backend"], "seniority": "junior", "remote_ok": false}` → returned and re-fetched values match.
  - `test_patch_normalizes_list_items`: `["  Python ", "", "Python", "SQL"]` → `["Python", "SQL"]`.
  - `test_patch_ignores_name`: PATCH `{"name": "Hacked", "keywords": ["x"]}` → 200, name unchanged.
  - `test_patch_rejects_null_list`: `{"keywords": null}` → 422.
  - `test_patch_unknown_profile_404`: id 999999 → 404.
- [ ] **Step 3: Run** `cd backend && uv run pytest tests/test_profiles_api.py -v` — Expected: FAIL (404 on `/profiles`).
- [ ] **Step 4: Implement.** Model `CareerProfile` (`career_profiles`): `name String(50) unique`, list fields `ARRAY(Text)` with `server_default="{}"`, `seniority String(50) nullable`, `remote_ok Boolean server_default true`, `updated_at` like `Application`. Autogenerate the migration, read it, then append `op.bulk_insert` of the four names. `ProfileUpdate`: all fields optional, `name` not declared (extra keys ignored), lists normalized by a `field_validator`, explicit null rejected (same pattern as `ApplicationUpdate.reject_explicit_null`). Router mirrors `applications.py` (`DbId`, `_get_or_404`, `exclude_unset`).
- [ ] **Step 5: Run** the file, then the whole suite `uv run pytest -q` — Expected: all pass (34 + 6). `uv run ruff check . && uv run ruff format --check .` clean.
- [ ] **Step 6: Commit** `feat: career profiles API with four seeded profiles`

### Task 2: CV upload API

**Files:**
- Create: `backend/app/services/__init__.py`, `backend/app/services/cv_text.py`, `backend/app/models/cv_document.py`, `backend/app/schemas/cv_document.py`, `backend/app/routers/cvs.py`, `backend/alembic/versions/<rev>_create_cv_documents.py`, `backend/tests/pdf_factory.py`, `backend/tests/test_cv_text.py`, `backend/tests/test_cvs_api.py`
- Modify: `backend/pyproject.toml` + `uv.lock` (`uv add pypdf`), `backend/app/models/__init__.py`, `backend/app/main.py`

**Interfaces:**
- `tests/pdf_factory.py`: `make_pdf(text: str) -> bytes` — stdlib only (no imports beyond stdlib), one page, Helvetica, ASCII text, one line per `\n`. Runnable as a script: `python3 backend/tests/pdf_factory.py OUT.pdf` writes a PDF with ≥ 200 chars of fictional text (Task 5 uses this).
- `app/services/cv_text.py`: `MAX_BYTES = 5 * 1024 * 1024`; `MIN_TEXT_CHARS = 200`; `class InvalidPdf(ValueError)`; `extract_text(data: bytes) -> str` (raises `InvalidPdf` for not `%PDF-`, over `MAX_BYTES`, or pypdf failure incl. encrypted); `has_enough_text(text: str) -> bool`.
- API: `POST /cvs` multipart (`file: UploadFile`, `title: str | None = Form(None)`) → 201 `CvRead`; `GET /cvs` → `CvSummary[]` newest first; `GET /cvs/{id}` → `CvRead`; `PATCH /cvs/{id}` (`title`, `raw_text`, `is_master`) → `CvRead`; `DELETE /cvs/{id}` → 204; `GET /cvs/{id}/file` → PDF bytes.
- `CvSummary`: `id, title, filename, is_master, text_extracted, created_at, updated_at`. `CvRead` = `CvSummary` + `raw_text: str`.

- [ ] **Step 1: Write failing tests.** `test_cv_text.py`: `make_pdf("A"*250)` → `extract_text` contains the text and `has_enough_text` True; `make_pdf("short")` → False; `b"hello"` → `InvalidPdf`; `b"%PDF-1.4 garbage"` → `InvalidPdf`; `b"%PDF-" + b"0" * MAX_BYTES` → `InvalidPdf`.
  `test_cvs_api.py`:
  - `test_upload_returns_text_and_first_is_master`: 201, `raw_text` contains the generated text, `is_master` True, `text_extracted` True, title == filename stem.
  - `test_second_upload_is_not_master`.
  - `test_upload_short_text_flags_not_extracted`: `text_extracted` False, still 201.
  - `test_upload_rejects_non_pdf` (`fake.pdf` with `b"hello"`) and `test_upload_rejects_corrupt_pdf` → 422, `detail` mentions PDF.
  - `test_upload_rejects_blank_title_falls_back`: title `"   "` → title == filename stem.
  - `test_list_has_no_raw_text`: list items have no `raw_text` key.
  - `test_patch_text_and_title`; `test_patch_title_empty_422`.
  - `test_switch_master`: upload A, B; PATCH B `is_master: true` → GET A `is_master` False, B True.
  - `test_unset_master_allowed`; `test_delete_master_promotes_nothing`.
  - `test_download_returns_same_bytes_with_turkish_name`: upload as `Özgeçmiş Örnek.pdf`; GET file → bytes equal, `content-type` `application/pdf`, `content-disposition` contains `filename*=UTF-8''%C3%96zge%C3%A7mi%C5%9F%20%C3%96rnek.pdf`; GET `/cvs/{id}` → `filename == "Özgeçmiş Örnek.pdf"`.
  - `test_unknown_cv_404` (GET, PATCH, DELETE, file).
- [ ] **Step 2: Run** both files — Expected: FAIL (`ModuleNotFoundError: app.services.cv_text` / 404).
- [ ] **Step 3: Implement.** `uv add pypdf`. Model `CvDocument` (`cv_documents`): `title String(200)`, `filename String(255)`, `file_data LargeBinary` with `deferred=True`, `raw_text Text server_default ""`, `is_master Boolean server_default false`, timestamps; `Index("uq_cv_documents_master", "is_master", unique=True, postgresql_where=text("is_master"))`. `text_extracted` is computed in the schema from `raw_text` via `has_enough_text` (not stored). Router: master switch = `UPDATE cv_documents SET is_master=false WHERE is_master AND id != :id`, then set, one commit. Download via `Response(content, media_type="application/pdf", headers=...)` with `urllib.parse.quote(filename)`. 422 via `HTTPException(422, detail=str(exc))` with messages like `"File is not a PDF"`, `"PDF could not be read"`, `"PDF is larger than 5 MB"`.
- [ ] **Step 4: Run** both files, then `uv run pytest -q`, ruff check + format — Expected: all pass, clean.
- [ ] **Step 5: Commit** `feat: CV upload with PDF text extraction stored in Postgres`

### Task 3: Tabs + Profiles screen

**Files:**
- Create: `frontend/src/components/ProfilesView.tsx`, `frontend/src/components/ProfilesView.test.tsx`
- Modify: `frontend/src/App.tsx`, `frontend/src/App.test.tsx`, `frontend/src/api/types.ts`, `client.ts`, `queries.ts`

**Interfaces:**
- Consumes: Task 1 API.
- Produces: `type Profile`, `listProfiles()`, `updateProfile(id, patch)`, `useProfiles()`, `useUpdateProfile()` (query key `['profiles']`). Tabs are buttons with `role="tab"` names `Applications`, `Profiles`, `CVs`; Applications selected by default.

- [ ] **Step 1: Write failing tests.** `App.test.tsx`: `test('tabs switch between views')` — Applications tab selected initially; clicking `Profiles` shows the `Software` heading. `ProfilesView.test.tsx`: renders four profile sections; editing "Target titles" of Software to `Junior Backend, Python Developer` and clicking Save sends `PATCH /api/profiles/1` with `target_titles: ["Junior Backend", "Python Developer"]`; shows the server's 422 message on failure.
- [ ] **Step 2: Run** `cd frontend && npm test` — Expected: new tests FAIL.
- [ ] **Step 3: Implement.** One form per profile (comma-separated inputs for the six lists, text input seniority, checkbox remote OK, Save button). Splitting on commas happens in the form; the server normalizes.
- [ ] **Step 4: Run** `npm run check` — Expected: tests, lint, build pass.
- [ ] **Step 5: Commit** `feat: tabs and career profiles screen`

### Task 4: CVs screen

**Files:**
- Create: `frontend/src/components/CvsView.tsx`, `frontend/src/components/CvsView.test.tsx`
- Modify: `frontend/src/api/types.ts`, `client.ts`, `client.test.ts`, `queries.ts`, `frontend/src/test/utils.tsx`, `App.tsx`

**Interfaces:**
- Consumes: Task 2 API.
- Produces: `type CvSummary`, `type Cv`, `listCvs()`, `getCv(id)`, `uploadCv(file: File, title?: string)`, `updateCv(id, patch)`, `deleteCv(id)`, `cvFileUrl(id) => '/api/cvs/${id}/file'`; hooks with keys `['cvs']`, `['cvs', id]`.

- [ ] **Step 1: Write failing tests.** `client.test.ts`: `uploadCv` sends a `FormData` body and no `Content-Type` header (the browser sets the multipart boundary). `mockApi` must record a FormData body as-is instead of `JSON.parse` — adjust `test/utils.tsx` first. `CvsView.test.tsx`: list shows titles with a master marker; selecting a CV shows its text in an editable textbox; Save sends `PATCH` with `raw_text`; a CV with `text_extracted: false` shows `No text found — paste your CV text here.`; "Make master" sends `is_master: true`; Download is a link to `/api/cvs/{id}/file`; Delete asks `window.confirm` then sends DELETE.
- [ ] **Step 2: Run** `npm test` — Expected: new tests FAIL.
- [ ] **Step 3: Implement.** In `client.ts` `request`, set the JSON content-type only when `typeof init.body === 'string'`. Upload via `<input type="file" accept="application/pdf">` + optional title input. Wire the `CVs` tab.
- [ ] **Step 4: Run** `npm run check` — Expected: pass.
- [ ] **Step 5: Commit** `feat: CVs screen with upload, text editing and download`

### Task 5: Docker, smoke test, docs

**Files:**
- Modify: `frontend/nginx.conf`, `scripts/docker-smoke.sh`, `README.md`, `progress.md`

- [ ] **Step 1: Extend the smoke test (RED in CI).** Before the restart: `python3 backend/tests/pdf_factory.py "$tmp/cv.pdf"` (temp dir from `mktemp -d`), make it larger than 1 MB by appending a PDF comment line (`%` + padding) so the nginx limit is exercised, `curl -fsS -F "file=@$tmp/cv.pdf;type=application/pdf" "$BASE/api/cvs"` → capture id; check `text_extracted` true. After `down`/`up`: `curl -fsS "$BASE/api/cvs/$cv_id/file" -o "$tmp/back.pdf"` and `cmp` the two files. Confirm `pypdf` tolerates the trailing comment padding locally first (`extract_text` test).
- [ ] **Step 2: Push the branch and watch CI** — Expected: `docker` job FAILS with HTTP 413 from nginx.
- [ ] **Step 3: Add** `client_max_body_size 6m;` to the server block of `frontend/nginx.conf`.
- [ ] **Step 4: Push; CI** — Expected: all three jobs pass, "Docker smoke test passed".
- [ ] **Step 5: Docs.** README "What works today": profiles + CV upload (no real CV in screenshots); test counts updated. `progress.md`: Aşama 5 line, current phase → Aşama 6, two "Öğrendiklerim" bullets (multipart upload; bytea vs. files).
- [ ] **Step 6: Commit** `ci: smoke-test CV upload through nginx; raise body limit` and `docs: phase 5 progress and README`

## Final checks
- `cd backend && uv run pytest -q && uv run ruff check . && uv run ruff format --check .` — all pass.
- `cd frontend && npm run check` — pass.
- `git grep -n -i -E "burak|@gmail|kpss" -- backend frontend scripts README.md` — only the existing badge URL.
- CI green on the branch.

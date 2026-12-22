# Phase 5 — Career profiles + CV upload — Design

Status: draft, awaiting approval (2026-12-22)
Parent design: docs/superpowers/specs/2026-12-03-careerpilot-design.md

## Intent
Phase 7 (job scoring) and phase 8 (CV optimizer) need two inputs: what the user is aiming for
(career profiles) and what the user has actually done (the master CV's text). This phase stores
both and lets the user check and correct them. The CV text matters more than the file: it is the
only source the later AI steps may draw claims from ("no content not in the master CV").

## Goals
- Four fixed career profiles (Software, AI/Data, QA, E-commerce), editable from the UI.
- Upload a CV as PDF; the server extracts its text; the user sees the text, corrects it, saves it.
- Several CVs may exist (e.g. a Turkish and an English one); exactly zero or one is the master.
- The original PDF can be downloaded again.

## Non-goals (this phase)
- Any AI call (phase 6+). Profile-to-job matching. Linking applications to profiles.
- DOCX or other formats. OCR for scanned PDFs.
- Creating or deleting profiles (the set of four is fixed by the parent design).

## Anti-goals
- A CV, real or fictional-looking personal data, committed to git (tests use a PDF generated in
  the test itself).
- Silently saving garbled or empty extracted text as if it were fine.
- Losing an uploaded CV when the Docker stack restarts.

## Constraints
- Stack and structure as in CLAUDE.md (models / schemas / routers; services only for real logic).
- Tests run against the `_test` DB with per-test rollback; no files written to disk.
- Docker: nginx in front of the backend; default 1 MB body limit must be raised for uploads.

## Approaches considered
Text extraction:
1. **pypdf (chosen):** small, pure-Python, permissive license. Weak on some designer-made PDFs —
   covered by showing the text for the user to correct.
2. PyMuPDF: better layout handling, but AGPL and heavier. Rejected.
3. Claude reads the PDF: AI infrastructure arrives in phase 6, and every read costs. Rejected.

File storage (user picked 1):
1. **PDF bytes in Postgres (`bytea`) (chosen):** survives Docker restarts via the existing
   `pgdata` volume, covered by test rollback, one thing to back up. Departs from the parent
   design's "CVs in `data/`"; privacy is the same (local only).
2. `data/cvs/` + path in DB: visible in Finder, but needs a second Docker volume, test cleanup,
   and DB/file drift.

## Design

### Data
`career_profiles` — seeded with the four rows by the migration; names unique.
- name (String, unique): "Software", "AI/Data", "QA", "E-commerce"
- target_titles, keywords, must_have_skills, nice_to_have_skills, languages, locations:
  Postgres `ARRAY(Text)`, default empty
- seniority (String, nullable), remote_ok (bool, default true), updated_at
- Seeded rows carry only the name; every other field starts empty (nothing is invented for the user).

`cv_documents`
- title (String), filename (String), file_data (`LargeBinary`, deferred so lists don't load it),
  raw_text (Text, may be empty), is_master (bool, default false), created_at, updated_at
- Partial unique index: at most one row with `is_master = true`.

### API
- `GET /profiles` → list of four. `PATCH /profiles/{id}` → update any field except name.
- `POST /cvs` (multipart: `file`, `title`) → validate, extract, store; returns the CV with raw_text.
  - Rejects with 422: not starting with `%PDF-`, over 5 MB, or pypdf cannot open it.
  - Empty extracted text is stored, not rejected; the response says so (`text_extracted: false`).
- `GET /cvs` (no file bytes), `GET /cvs/{id}`, `PATCH /cvs/{id}` (title, raw_text, is_master),
  `DELETE /cvs/{id}`, `GET /cvs/{id}/file` → the original PDF (`application/pdf`).
- Setting `is_master: true` clears it on the other CV in the same transaction.
- Extraction lives in `app/services/cv_text.py` (real logic: validation + pypdf).

### UI
Top-level tabs in `App`: **Applications | Profiles | CVs** (plain state, no router library).
```
[Applications] [Profiles] [CVs]
Profiles:  Software ▸ AI/Data ▸ QA ▸ E-commerce   (one form per profile, comma-separated lists)
CVs:       list (title · master ★ · uploaded)   [Upload PDF]
           selected CV: title · [master] · extracted text (editable textarea) · Save · Download · Delete
           warning when no text could be extracted: "No text found — paste your CV text here."
```
UI copy in English, like the existing tracker.

### Docker
`frontend/nginx.conf`: `client_max_body_size 6m;` (backend enforces 5 MB). Smoke test uploads a
generated PDF and downloads it after the `down`/`up` restart.

### Rules settled after the builder check (designer's calls)
- **Weak extraction:** `text_extracted` is false when the extracted text has fewer than 200
  non-whitespace characters (empty and near-empty both count). No heuristic for garbled text: the
  user always sees the text before saving, which is the real guard. The UI shows the warning
  whenever the open CV's text is under that threshold, not only right after upload.
- **Master:** the first uploaded CV becomes master automatically. `is_master: false` is allowed
  (zero masters is a valid state). Deleting the master leaves no master; nothing is promoted.
- **Validation:** `title` 1–200 chars, optional on upload (defaults to the filename without
  `.pdf`). `raw_text` has no cap. Profile list items are trimmed; empty items and duplicates are
  dropped. `seniority` is free text.
- **Size limit:** the endpoint reads the upload and checks its length (single local user; no
  streaming rejection).
- **Download:** `Content-Disposition: attachment` with an RFC 5987 `filename*` so Turkish
  filenames survive.
- **Tabs:** switching tabs unmounts the other views; tracker selection resets. Acceptable.

## Left to the builder
Exact component split, query keys, form layout details, how the test PDF is generated (pypdf can
write one), migration file contents beyond the above.

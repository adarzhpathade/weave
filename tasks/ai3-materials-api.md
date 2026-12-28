---
branch: feat/ai3-materials-api
base: feat/ai
model: gemini-4-hydrogen-high
files_allowed: lib/actions/facultyMaterials.ts, lib/actions/facultyMaterials.test.ts, lib/storage/**, lib/db/queries/faculty/materials.ts, lib/db/queries/materials.ts, app/api/files/materials/**, lib/ai/rag/ingest.ts, lib/ai/rag/ingest.test.ts, lib/ai/rag/extract.ts
subagents: not-allowed
shell: no
---

# ai3 — Teacher materials: upload, reading the PDF, access (server only)

1. `lib/storage/validation.ts`: key `materials/<userId>/<uuid>/<safe-name>.pdf` with its own builder and strict validator, sharing code with the announcement key (whose behaviour and tests stay as they are).
2. `lib/actions/facultyMaterials.ts`, copying the patterns of `facultyFiles.ts` and `facultyAnnouncements.ts`:
   - create: teacher signed in; title 1–120 chars; `canTeach(subject, division)` for **every** division; the unit belongs to the subject; valid key of this teacher; `verifyStoredPdf` (delete the object when it says so); insert resource + divisions with `db.batch`; then `after(() => processResource(id))`; `revalidatePath` for `/faculty/materials` and `/materials`.
   - update, retry, delete: only the uploader (inside the SQL WHERE). Retry is allowed for `failed`, or `processing` older than 10 minutes. Delete removes the row first, then the stored file; a failed file delete is logged, not shown.
3. `lib/ai/rag/extract.ts`: `extractPdfPages(bytes)` with `unpdf` (read `node_modules/unpdf/README.md`), text per page, tidy whitespace and hyphenated line breaks, drop NUL characters.
4. `lib/ai/rag/ingest.ts` `processResource`: claim the row atomically (`processing`, `processingStartedAt = now`, only if not already being processed by a run younger than 10 minutes) so two runs never mix chunks; download through a signed GET; extract; chunk; embed; then in one `db.batch`: delete old chunks, insert new ones, set `ready` and `pageCount`. The database driver has a request size limit, so insert chunks in several statements of at most 50 rows. Limits: 300 pages, 500 chunks. Errors set `failed` with `errorCode`: `no_text` (scanned PDF: fewer than about 40 characters per page on average), `too_long`, `unreadable` (damaged or password protected), `not_configured`, `busy`, `failed`. It never throws and never leaves a row in `processing` when it ends.
5. Queries. Teacher: own uploads, newest first, `statusMessage` in simple English per errorCode (e.g. "This PDF is a scan, so the AI can't read it. Students can still open it."), `canRetry`, units of the subjects they teach, `aiConfigured`. Student: material shared with their division for visible subjects, whatever the AI status is (a PDF the AI could not read is still useful), with unit label and teacher name. No N+1.
6. File route: copy `app/api/files/[announcementId]/route.ts` (same headers, same "not found" for not allowed). `#page=` in the URL is handled by the browser: do nothing for it.
7. Tests without network or database: key validator, action guards (not signed in, not teaching a division, wrong unit, foreign key), extract cleaning, ingest outcomes with mocks.

Read `AGENTS.md` and `tasks/ai-contract.md` completely first: its names, types, access rules and screen rules are binding. The foundation (`lib/ai/**`, tables, types) and quiz-aware progress are already in this branch: use them, do not change them. Other workers build the neighbouring parts right now; import what the contract names even if the file is not there yet.

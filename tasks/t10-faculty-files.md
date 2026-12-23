---
branch: feat/t10-faculty-files
base: feat/faculty-app
model: gemini-4-neon-high
files_allowed: lib/storage/**, lib/actions/facultyFiles.ts, lib/actions/facultyFiles.test.ts, lib/actions/facultyAnnouncements.ts, lib/actions/facultyAnnouncements.test.ts, app/api/files/**, components/faculty/announcements/**, components/nav/NotificationsPanel.tsx, proxy.ts
subagents: not-allowed
shell: no
---

# t10 — Attach a PDF to an announcement (teacher uploads, students open it from the bell)

## Goal
A teacher attaches one PDF to an announcement; students of that class open it from the bell panel. No new library, no new table: `announcements.file_key` already exists.

## Read first
`tasks/faculty-contract.md`, `tasks/faculty-design.md`, `AGENTS.md` §3, §9, §10, `lib/env.ts`, `lib/envSchema.ts` (AWS_* and STORAGE_BUCKET_MATERIALS), `lib/actions/facultyAnnouncements.ts`,
`lib/db/queries/notifications.ts`, `lib/db/queries/faculty/announcements.ts`, `components/faculty/announcements/**`, `components/nav/NotificationsPanel.tsx`,
`node_modules/next/dist/docs/` route handler docs.

## Facts (tested by the orchestrator)
Neon Object Storage is S3-compatible: path-style URLs `${AWS_ENDPOINT_URL_S3}/<bucket>/<key>`, SigV4, region `AWS_REGION`, private bucket. Presigned PUT/GET/DELETE with
`X-Amz-SignedHeaders=host` and `UNSIGNED-PAYLOAD` work, and browser PUT is allowed by CORS.

- Import `TextArea` from `@/components/faculty/ui/TextArea` (exact casing; Linux build). Never reassign an outer variable inside a `.map` during render (ESLint fails).

## Steps
1. `lib/storage/presign.ts` (server-only entry + a pure, testable signer): `presignUrl({ method: "PUT" | "GET" | "DELETE" | "HEAD", key, expiresInSeconds, query? })` with `node:crypto`. Encode each key segment (RFC 3986). Unit test against
   a fixed date and fake credentials. Never log URLs or credentials.
2. `lib/actions/facultyFiles.ts`: `createUploadUrl({ fileName, size })` → `ActionResult<{ url: string; fileKey: string }>`: teacher session required; PDF names only, 1 byte–20 MB; key
   `announcements/<userId>/<uuid>/<safe-file-name>.pdf` (safe = letters, digits, dash, dot, space→dash, max 80); URL valid 5 minutes.
3. `createAnnouncement` accepts optional `fileKey: string | null`. The server never trusts the client: the key must start with `announcements/<this teacher's userId>/`, match the exact key pattern (no `..`), and exist: HEAD the
   object, size ≤ 20 MB, and check the first 5 bytes are `%PDF-` with a ranged GET; otherwise delete it and return `BAD_FILE` "That file isn't a PDF we can use. Choose another one."
   With several divisions all rows share the key. `deleteAnnouncement` deletes the object only when the key matches the teacher's own key pattern and no other row uses it (failure is logged, not shown).
4. `app/api/files/[announcementId]/route.ts` (GET, Node runtime): allowed for a signed-in student only if the announcement is visible to them (same division and visible-subject rules as `getNotifications`), or for the teacher who wrote it.
   Redirect 302 to a presigned GET valid 60 seconds with `response-content-type=application/pdf` and `response-content-disposition=inline; filename=…`. No session 401, not visible or no file 404. `Cache-Control: private, no-store`. Never return the key.
   `proxy.ts` sends teachers away from non-`/faculty` paths: make the smallest change: a path starting with `/api/files/` passes through when EITHER a valid student or a valid teacher cookie is present, otherwise return 401 (no redirect). Change nothing else in it.
   Demo rows have keys whose object was never uploaded: HEAD the object first; missing → 404 plain text "This file is no longer available."
5. **Composer:** between message and button a quiet row "Attach a PDF" (clip icon, whole row is a file input label, also accepts drop). Chosen: file name, size, thin upload bar with real progress (XMLHttpRequest PUT with content type
   `application/pdf`), "Remove". States: uploading (Post waits and says "Uploading…"), failed ("Upload stopped. Try again."), too big, not a PDF. Uploading starts on choosing. The preview shows the file name.
   Teacher list rows: the file name opens `/api/files/<id>` in a new tab.
6. **Student bell panel:** an announcement with a file gets a small outlined pill "Open PDF" with an arrow under the text (`/api/files/<id>`, new tab, `rel="noopener"`), using the panel's night styles. Nothing else in the panel changes.
7. Tests: signer, key validation (other teacher's prefix, `..`, not .pdf), size limits, fake PDF refused. REPORT.md, then print TASK COMPLETE.

## Done when
- [ ] No new dependency, no hex/arbitrary values, no `any`, only files_allowed touched; a student of another division gets 404.

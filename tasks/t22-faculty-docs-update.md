---
branch: docs/t22-faculty-docs-update
base: feat/faculty-app
model: claude-haiku-5-5
files_allowed: docs/changes/2026-12-23-faculty-app.md, NOTES.md
subagents: not-allowed
shell: no
---

# t22 — Bring the change file up to date (facts only, simple English)

Edit `docs/changes/2026-12-23-faculty-app.md`; keep its structure. Read the files you describe; do not invent anything.
1. **What changed**, add: `components/faculty/shell/FacultySidebarNav.tsx`; `components/faculty/ui/FacultyPage.tsx` (new `side`, `sideLabel`, `sideFooter`, `sideBelow` props); `components/faculty/assignments/AssignmentsListSide.tsx`; `components/faculty/classes/ClassDetailSide.tsx`;
   PDF attachments: `lib/storage/{signer,presign,objects,validation}.ts`, `lib/actions/facultyFiles.ts`, `app/api/files/[announcementId]/route.ts`, `components/faculty/announcements/{PdfAttachmentRow.tsx,usePdfAttachment.ts}`, the "Open PDF" pill in `components/nav/NotificationsPanel.tsx`, and the `/api/files/` rule in `proxy.ts`.
2. **Design decisions**: replace the "1344 px frame" point: content uses the full width and every page has a fixed 376 px right sidebar from 1280 px (navigation on top, page info below, main button pinned at the bottom); the floating pill stays below 1280 px. User decision. Fix any other line that still mentions the old frame or a two-column `grid-cols-faculty` page.
3. **Not done**: remove the line saying PDF attachments are built separately. Add: Vercel preview deployments use the production database.
4. Tool line: add Claude Haiku for the last fixes.
5. `NOTES.md`: add two lines in its format, dated 2026-12-23: announcement PDFs (max 20 MB, PDF only) go straight to private storage and open through a link valid 60 seconds; "read" counts only after "Mark all read".

Finish with REPORT.md, then print TASK COMPLETE.

---
branch: feat/t20-sidebar-announcements
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: components/faculty/announcements/**, lib/storage/objects.ts, lib/storage/objects.test.ts, lib/actions/facultyAnnouncements.ts, lib/actions/facultyAnnouncements.test.ts
subagents: not-allowed
shell: no
---

# t20 — Announcements: full width + composer in the sidebar

Read `tasks/faculty-sidebar.md` first (contract and rules), then `components/faculty/ui/FacultyPage.tsx` and the files you own.

- `side` ("New announcement"): the composer (class, divisions, about, title, message, PDF, bell preview), `sideBelow="hidden"`. `sideFooter`: the Post button and its "Ctrl + Enter to post" hint, wrapped in `hidden xl:grid` (the frame stacks the footer below `xl`), so Post is always visible at 1440x900.
  Post must keep submitting the same form (use the `form` attribute if it sits outside).
- The composer sheet and the button that opens it now cover everything below `xl` (today they stop at `lg`). `?new=1` focuses the title at `xl` and opens the sheet below it. Never mount two composers that both hold a draft or an upload.
- Main: the list over the full width, read count at the far right, message text not wider than ~80 characters.
- Skeleton: same shape. Behaviour, texts and shortcuts do not change.

## Also fix (storage hiccup deletes a good file)
`verifyStoredPdf` in `lib/storage/objects.ts` returns `reason: "error"` with `shouldDelete: true` when the ranged GET fails or throws, so a network problem deletes a valid upload and tells the teacher it is not a PDF.
For `reason: "error"` never delete, and `createAnnouncement` returns code `FILE_CHECK_FAILED`, "Couldn't check the file right now. Please try again." (the attachment stays selected; the message shows as the submit error).
`missing`, `invalid_size` and `not_pdf` stay as they are. Add tests for both cases.

Finish with REPORT.md, then print TASK COMPLETE.

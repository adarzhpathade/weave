# Marks CSV export and student search
- Date / tool + model / branch: 2026-12-28 / agy gemini-4-hydrogen-high, reviewed by Claude Code (Sonnet 5.6) / feat/x-export-search

## What changed
- `components/faculty/export/*`, `lib/actions/facultyExport*.ts`, `lib/db/queries/faculty/export.ts`: CSV export for one assignment or a whole class, scoped to the teacher.
- `AssignmentPanel.tsx`, `MarkingSide.tsx`, `ClassDetailScreen.tsx`: download button.
- `app/(app)/search/*`, `components/search/*`, `lib/db/queries/search*.ts`: `/search` page.
- `components/nav/sections.ts`: Search added under Study.

## Design decisions
No new tokens. Existing secondary pill and hairline groups.

## Assumptions
Search opens from Study in the menu. Export contains saved marks only.

## Not done / follow-ups
Not pushed or deployed. Reduced motion and keyboard pass not checked by hand.

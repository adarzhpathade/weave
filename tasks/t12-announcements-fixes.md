---
branch: feat/t12-announcements-fixes
base: feat/t9-faculty-announcements
model: gemini-4-hydrogen-medium
files_allowed: components/faculty/announcements/**
subagents: not-allowed
shell: no
---

# t12 — Two small fixes in Announcements (urgent)

1. `components/faculty/announcements/AnnouncementComposer.tsx` imports `@/components/faculty/ui/Textarea`, but the file is `components/faculty/ui/TextArea.tsx`
   (capital A). The build fails: "Module not found". Change the path to `@/components/faculty/ui/TextArea`. Check the file-name casing of every other import in this folder.
2. `components/faculty/announcements/AnnouncementsScreen.tsx`, the `groupEntries` `useMemo` (~line 336): ESLint `react-hooks/immutability` fails because the outer
   `offset` variable is reassigned inside `groups.map`. Compute the same `startIndex` values without reassigning a variable captured by a callback
   (e.g. sum the lengths of the previous groups with `groups.slice(0, i).reduce(...)`). Same output, same names.

Change nothing else. Finish with REPORT.md, then print TASK COMPLETE.

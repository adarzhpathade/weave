---
branch: fix/t23-sw-faculty
base: feat/faculty-app
model: claude-haiku-5-5
files_allowed: public/sw.js, components/faculty/ui/FacultyPage.tsx, docs/pwa.md, docs/changes/2026-12-23-faculty-app.md
subagents: not-allowed
shell: no
---

# t23 — Never store teacher pages on the device; stray line on small screens

1. `public/sw.js`: navigations to `/faculty` and anything under `/faculty/` must never be written to or read from a cache (marks and class lists on shared staff computers). Network only; when the network fails show the cached `/offline` page (same final fallback as now). A path like `/facultyx` is not included.
   Change `VERSION` to `weave-v3` so old caches (which may hold teacher pages) are deleted on activate. Update the header comment. Everything else (student pages, assets, push) stays exactly the same.
2. `components/faculty/ui/FacultyPage.tsx`: the `sideFooter` wrapper keeps its border and padding below `xl` although every footer is only shown at `xl`, which leaves a stray line. Make the wrapper `hidden xl:block` and drop its classes for smaller sizes (`mt-6`, `pt-6`, `xl:mt-0` ...), keeping the `xl` look identical.
   If a page has only `sideFooter` and no `side`, nothing of the aside may show below `xl`. Update the prop comment.
3. `docs/pwa.md`: one line: teacher pages are never cached, so they don't work offline. `docs/changes/2026-12-23-faculty-app.md`: add `public/sw.js` with the reason.

Finish with REPORT.md, then print TASK COMPLETE.

---
branch: feat/t11-faculty-loop-fix
base: feat/faculty-app
model: gemini-4-hydrogen-medium
files_allowed: app/(faculty)/faculty/*missing*/**, app/(app)/**/page.tsx, app/(app)/layout.tsx, components/faculty/shell/**
subagents: not-allowed
shell: no
---

# t11 — Stop the redirect loop on unknown teacher pages (urgent, small)

## Bug
A signed-in teacher who opens a `/faculty/...` address with no page (e.g. `/faculty/xyz`) gets endless reloads (~40 in 9 s).
Cause: the address falls through to the STUDENT catch-all `app/(app)/[...soon]/page.tsx`. Its layout finds no student and does
`redirect("/login")`; `proxy.ts` sees a valid teacher cookie on `/login` and redirects to `/faculty`; repeat.

## Steps
1. Create `app/(faculty)/faculty/[...missing]/page.tsx`: a teacher "not found" page inside the teacher shell. Server Component,
   `metadata = { title: "Page not found" }`. Use the existing parts: `FacultyPage`, `PageHead` (label "Not found", title "This page", muted "doesn't exist."),
   and `EmptyState`-style body: "The link may be old or mistyped." with one ink link button to `/faculty` labelled "Go to Today".
   Read `components/faculty/ui/*` and `components/ui/button.tsx` first and follow how links are styled as buttons elsewhere.
   `cacheComponents` is on: do not await `params` or session data outside `<Suspense>` (this page needs neither).
2. In `app/(app)/layout.tsx` and every `app/(app)/**/page.tsx`: change each `redirect("/login")` that runs because the session/student is missing
   to `redirect("/login?expired=1")`. `proxy.ts` already clears stale cookies for that address. Change nothing else in those files.
3. `components/faculty/shell/`: the menu row "Today" shows "Today" again on its right. Show no meta text on that row (remove it in `sections.ts` AND in `FacultyShell.tsx`'s meta map).

## Done when
- No `redirect("/login")` is left under `app/(app)`.
- `/faculty/anything/unknown` has its own page in the teacher route group.
- No `any`, no hex, no arbitrary values; only files_allowed touched.
- Finish with REPORT.md, then print TASK COMPLETE.

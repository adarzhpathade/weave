---
branch: feat/t1-faculty-core
base: feat/faculty-app
model: gemini-4-neon-high
files_allowed: lib/db/schema/people.ts, lib/db/schema/relations.ts, lib/db/seed/**, lib/auth/**, lib/actions/auth.ts, lib/actions/auth.test.ts, lib/db/queries/faculty/shared.ts, lib/db/queries/faculty/shared.test.ts, proxy.ts, app/page.tsx, app/(public)/login/**, .env.example
subagents: not-allowed
shell: no
---

# t1 — Faculty core: who teaches what, teacher sign-in, seed data

## Goal
A teacher signs in on the **same `/login` page** as students and lands on `/faculty`. The server knows which classes they
teach. The seed gives a rich, believable Semester 5 demo. Backend + login wiring only.

## Read first
`tasks/faculty-contract.md` (exact names), `AGENTS.md` §3–4, `lib/auth/session.ts`, `lib/auth/cookie.ts`, `lib/actions/auth.ts`
and its test, `proxy.ts`, `app/(public)/login/*`, `lib/db/seed/*`, `lib/db/queries/visibleSubjects.ts`,
`lib/db/queries/subjects.ts` (how `colorIndex` is derived from the semester plan order).

## Steps
1. **Schema**: add `facultyTeaching` + relations exactly as in the contract. Do NOT write migration files (the orchestrator
   runs drizzle-kit generate).
2. **Session** `lib/auth/facultyCookie.ts` (pure, no server-only, used by proxy) + `lib/auth/faculty.ts`:
   - cookie `weave_faculty`, 30 days, same options as the student cookie. Token `userId.expiry.signature`, HMAC-SHA256 over
     `"faculty." + userId + "." + expiry` with `SESSION_SECRET`: the prefix keeps a student token from ever verifying as a
     faculty token. Constant-time compare. Do not change the behaviour of `cookie.ts`.
   - `getSessionFaculty`: one query (user with `role = 'faculty'` + teaching rows joined to subjects, divisions, programs,
     program_subjects for `colorIndex`), ordered by plan order then division name. Only divisions where the subject's plan
     semester equals `current_semester`. A teacher with no classes still gets a session with `teaching: []`.
     Bad/expired/tampered cookie or non-faculty user → null.
   - signing in as a teacher clears `weave_session`; signing in as a student clears `weave_faculty`.
3. **One login for both** in `lib/actions/auth.ts`:
   - `requestSignInCode` returns `{ demo: boolean; role: "student" | "faculty" }`; `verifySignInCode` returns
     `{ role: "student" | "faculty" }` (update callers). Look up the student list first, then `users` with role faculty.
   - Teachers get the same Neon Auth email code as students. After the code is verified, open the faculty session for the
     existing `users.id` found **by the verified email** (`verifyResult.user.email` must equal the requested email, lowercase).
   - Demo teacher: only when env `DEMO_FACULTY_EMAIL` is set and equals the email AND that user has role faculty → signed in
     without a code. **When the variable is missing or empty there is no demo teacher login** (fail closed, no default value).
   - Not on either list → existing `NOT_ON_LIST` code with message "This email isn't on the department list."
   - `signOutFaculty()` per contract. Update `auth.test.ts` and add cases: faculty demo ok, demo env unset → code is sent
     instead, faculty with code, unknown email refused, student flow unchanged.
4. **Login UI**: after success go to `/faculty` for teachers, `/home` for students. Change the footnote to "Only students and
   teachers on the department list can sign in." and the subline to "Syllabus, notes, deadlines and announcements for CSIT and
   CY." No other visual change.
5. **Routing**: `proxy.ts`: `/faculty` and `/faculty/**` need a valid faculty cookie, everything else needs the student cookie
   as today. Signed-in teacher on a student route → `/faculty`; signed-in student on `/faculty` → `/home`; nobody → `/login`.
   `/login` with a valid cookie redirects to the right home. **No redirect loops:** if the cookie signature is valid but the DB says no
   (layout redirects to `/login`), `/login` must not bounce back. Look at how the student side avoids this today; if it does not,
   have the layouts redirect to `/login?expired=1` and let the proxy show the login page and delete both cookies when `expired=1`
   is present. (You cannot edit `app/(app)/layout.tsx` or the faculty layout: list the needed one-line change under Requests.)
   `app/page.tsx`: teacher → `/faculty`, student → `/home`, else `/login`.
6. **`lib/db/queries/faculty/shared.ts`** exactly as in the contract, with unit tests for `istToDate`, `dateToIst` (month/year
   edges, 00:00) and `assignmentState`. Keep pure helpers importable in vitest (see how other tests mock `server-only`/db).
7. **Seed** (idempotent, deterministic `seedUuid`, upserts, batched inserts like the existing code):
   - Teachers (role faculty): "Prof. Meera Joshi" = `demo.faculty@weave.test` (key `user:faculty:demo`), plus three more mock
     teachers with `@weave.test` emails. Keep Dr. Rajesh Verma.
   - `faculty_teaching`: Meera Joshi teaches **CSIT-501 CN and CSIT-502 OS in both CSIT-1 and CSIT-2** (2024 batch, sem 5).
     Every other Sem 5 subject/elective option has one of the other teachers in both divisions.
   - Classmates' progress: `users` rows (role student, linked via `students.user_id` only when it is null) for the CSIT-1 and
     CSIT-2 2024 students, and per student a few short plain notes linked to CN and OS topics so coverage per student spreads from
     0% to ~95% (seeded random, class averages around 45–65%, early units higher than late ones). One note may link many topics;
     at most ~10 notes per student. Do not touch the demo student's existing notes. Note text: one generic sentence, no lorem.
   - Assignments for Meera's classes (created_by Meera; keep the existing six): (a) OS, both divisions, due 1 day ago, 20 marks,
     nobody marked; (b) CN, CSIT-1, due 3 days ago, 10 marks, 18 of the class marked (mix of statuses); (c) CN, both divisions, due in 2 days;
     (d) OS, CSIT-1, due in 6 days, no max marks; (e) CN, CSIT-2, due 12 days ago, everyone marked. Real CN/OS titles and one- or
     two-sentence instructions, each tied to a unit.
   - Three announcements by Meera (class, exam, material) over the last 5 days with a realistic number of `announcement_reads`.
   - The second run of the seed must change no row counts.
8. `.env.example`: add `DEMO_FACULTY_EMAIL=` with a comment: "Optional. Demo teacher who signs in without a code. Leave empty in production."
9. REPORT.md, then print TASK COMPLETE.

## Done when
- [ ] Contract names exact; no `any`; no `db.transaction`; no secrets or real emails; student sign-in behaviour unchanged.
- [ ] Demo teacher login impossible when `DEMO_FACULTY_EMAIL` is unset (tested).
- [ ] A student token never verifies as a faculty token and the reverse (tested).

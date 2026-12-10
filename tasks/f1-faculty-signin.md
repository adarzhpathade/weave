---
branch: feat/f1-faculty-signin
base: origin/main
owner: Aashi Sajjan
model: gemini (teammate, Antigravity IDE)
files_allowed: lib/db/schema/people.ts, lib/db/schema/relations.ts, lib/db/schema/index.ts, lib/db/migrations/**, lib/db/seed/**, lib/auth/faculty.ts, lib/auth/faculty.test.ts, lib/actions/facultyAuth.ts, lib/db/queries/faculty.ts, lib/db/queries/index.ts, docs/changes/**, NOTES.md
subagents: not-allowed
shell: yes
---

# f1 — Faculty sign-in (demo) and who teaches what

## Goal
A teacher can sign in (for now only the demo teacher, mock data) and the server knows which
subjects and divisions that teacher teaches. Every later faculty feature uses `requireFaculty()`
to check this. **Backend only, no screens.** This version covers **Semester 5 only**.

## Contract (exact)
Table `faculty_teaching` (in `lib/db/schema/people.ts`, with `...timestamps`):
`id uuid pk`, `user_id → users.id (cascade)`, `subject_id → subjects.id (restrict)`,
`division_id → divisions.id (restrict)`; unique index on (user_id, subject_id, division_id);
index on user_id. Teachers are rows in `users` with `role = 'faculty'`.

`lib/auth/faculty.ts` (`import "server-only";`):
```ts
export type SessionFaculty = {
  userId: string; name: string; email: string;
  teaching: { subjectId: string; subjectCode: string; subjectName: string; divisionId: string; divisionCode: string }[];
};
export async function createFacultySession(userId: string): Promise<void>;   // cookie "weave_faculty", 30 days
export async function getSessionFaculty(): Promise<SessionFaculty | null>;    // null if no/invalid cookie or user is not faculty
export async function requireFaculty(): Promise<SessionFaculty>;               // throws if not signed in as faculty
export function canTeach(f: SessionFaculty, subjectId: string, divisionId: string): boolean;
export async function destroyFacultySession(): Promise<void>;
```
- Use the **same HMAC helpers** as the student cookie (`lib/auth/cookie.ts`: `signSessionToken` /
  `verifySessionToken`) and `SESSION_SECRET`. Do not change `cookie.ts` or the student session.
  Hint: sign `userId` in both id slots, or write a small faculty-only signer in `faculty.ts`; explain the choice in NOTES.md.
- Cookie options exactly like the student cookie (httpOnly, sameSite lax, secure in production).

`lib/actions/facultyAuth.ts` (`"use server"`):
```ts
export async function signInFacultyDemo(email: string): Promise<ActionResult<{ name: string }>>;
export async function signOutFaculty(): Promise<ActionResult<null>>;
```
- Zod-validate the email. Only the email in env `DEMO_FACULTY_EMAIL` (default `demo.faculty@weave.test`
  when not set) can sign in, and only if that user has `role = 'faculty'`. Anyone else gets
  `{ ok: false, error: { code: "NOT_FACULTY", message: "This email is not on the faculty list." } }`.
- Real email-code sign-in for teachers is a later task. Do not add it now.

## Mock data (seed)
In `lib/db/seed/`, idempotent like the rest of the seed (deterministic UUIDs with `seedUuid`, upserts):
- 4 mock teachers (role `faculty`), one of them `demo.faculty@weave.test` ("Prof. Demo Faculty").
  Use clearly fake names and `@weave.test` emails.
- `faculty_teaching` rows for the **Semester 5 CSIT subjects** in divisions **CSIT-1 and CSIT-2**:
  every Sem 5 core subject and elective option has a teacher in both divisions.
  The demo teacher teaches **Computer Networking** and **Operating System** in **CSIT-2**
  (the demo student's division).

## Steps
1. Read `AGENTS.md` §3–4, `docs/database_schema.md`, `lib/auth/session.ts`, `lib/auth/cookie.ts`, `lib/actions/auth.ts`.
2. Add the table + relations; `npm run db:generate` (check the SQL only adds the new table), then `npm run db:migrate` on your branch.
3. Seed changes, then `npm run db:seed` twice (second run must change nothing).
4. Write `lib/auth/faculty.ts`, `lib/db/queries/faculty.ts` (the teaching list query: one query with joins), `lib/actions/facultyAuth.ts`.
5. Tests `lib/auth/faculty.test.ts`: `canTeach` true/false; cookie round trip; tampered cookie → null.
6. Under "Requests" in the PR: `proxy.ts` needs to let `/faculty/**` through to a faculty check (Adarsh does this with the faculty screens).

## Done when
- [ ] Migration adds only `faculty_teaching`; seed is idempotent; typecheck, lint, test, build pass.
- [ ] `signInFacultyDemo("demo.faculty@weave.test")` sets the cookie; `getSessionFaculty()` lists CN + OS in CSIT-2.
- [ ] A student email returns `NOT_FACULTY`. No `any`, no `db.transaction` (neon-http has no transactions).

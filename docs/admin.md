# Admin App Guide

The admin app (`/admin`) lets department staff manage students, teachers, class assignments, the syllabus, and semester transitions without touching the database directly.

---

## 1. Creating the first admin

Admins are stored in `users` with `role = 'admin'`. Create the first admin from your terminal using `lib/db/createAdmin.ts`:

```bash
npx tsx lib/db/createAdmin.ts "HOD CSIT" hod.csit@college.ac.in --host=<db-host>
```

- The script prints the hostname from `DATABASE_URL_UNPOOLED` (or `DATABASE_URL`) and stops unless `--host` matches it exactly.
- Emails are trimmed and lowercased.
- It refuses to create an admin if the email already exists in `users` with another role (`student` or `faculty`) or appears in `students`.

### Dev-only shortcut (`DEMO_ADMIN_EMAIL`)

- `DEMO_ADMIN_EMAIL` is optional and intended only for local development and automated tests.
- It is **disabled whenever `VERCEL_ENV === "production"`** and when unset. Never set it in production.
- All production admin sign-ins always require a 6-digit email code via Neon Auth (`5` code requests / 15 min, `10` verifications / 15 min per email).

---

## 2. Session & security model

- Cookie: `weave_admin` (`httpOnly`, `sameSite: "lax"`, **12-hour** expiry, signed with HMAC-SHA256 using an `"admin."` domain prefix so student/faculty tokens can never verify as admin tokens).
- Only one role cookie is active at a time (`createAdminSession` clears `weave_session` and `weave_faculty`, and student/teacher sign-ins clear `weave_admin`).
- Sign-in lookup order: **admin → student → teacher**.
- `proxy.ts` enforces `/admin` and `/admin/*` for admins, redirects signed-in admins away from `/login` and student/faculty routes to `/admin`, clears `weave_admin` on `/login?expired=1`, and keeps `/api/files/*` and `/api/tutor` closed (`401`) for admins.
- Every admin query and server action verifies `getSessionAdmin()` (re-checking `role = 'admin'` in the DB) before reading or writing.
- Privacy: admins never query or view student notes, quiz answers, or individual topic progress.

---

## 3. CSV import formats

All three CSV importers (`/admin/students?import=1`, `/admin/teachers?import=1`, `/admin/syllabus?import=1`) share the same rules:
- **Limits:** max **500 data rows** and **500 KB** per file.
- **Parser:** supports RFC-4180 quotes (`""` escaping, commas and newlines inside quotes), `CRLF`/`LF`, UTF-8 BOM, `,` or `;` separator, and header columns in any order and case.
- **Two-step flow:** **Check rows** runs full server validation without saving (`New / Changed / Same / Problem`). **Import N rows** re-parses and re-validates the CSV on the server before writing.
- **Non-destructive:** rows missing from a CSV never delete or deactivate existing records, and running the same file twice makes zero changes.

### Students CSV
Required headers: `enrollment_no,full_name,email,program,division,admission_year,phone` (matched by `enrollment_no`).

```csv
enrollment_no,full_name,email,program,division,admission_year,phone
0827CI241031,Aarav Sharma,aarav.sharma@college.ac.in,CSIT,CSIT-2,2024,9876543210
```

- Refuses emails belonging to a teacher, admin, or another student.
- Refuses email changes for students who have already signed in (`user_id` set).

### Teachers CSV
Required headers: `name,email,subject_code,program,division,admission_year` (one line per class taught, matched by `email`).

```csv
name,email,subject_code,program,division,admission_year
Prof. Meera Joshi,meera.joshi@college.ac.in,CSIT-501,CSIT,CSIT-2,2024
```

- Creates new `users` rows (`role = 'faculty'`) and inserts missing `faculty_teaching` rows.
- `subject_code` must exist in `program_subjects` for the division's current semester.

### Syllabus CSV
Required headers: `program,semester,kind,elective_group,subject_code,subject_name,short_name,unit_no,unit_title,topic`.

```csv
program,semester,kind,elective_group,subject_code,subject_name,short_name,unit_no,unit_title,topic
CSIT,5,core,,CSIT-501,Computer Networking,CN,1,Introduction,OSI Reference Model
```

- Adds and renames only; never deletes subjects, units, or topics.
- Matches units by `unit_no` (`units.order`) and topics by title within the unit.
- `kind` must be `core` (empty `elective_group`), `departmental_elective`, or `open_elective` (non-empty `elective_group`).

---

## 4. What each admin screen changes

- **Overview (`/admin`)**: reads active/signed-in student totals, teacher/class/subject counts, and lists actionable items needing attention (unassigned current-semester subjects, subjects without units/topics, teachers with no current classes, classes with no active students).
- **Students (`/admin/students`)**: adds/edits `students` rows (`full_name`, `email`, `enrollment_no`, `division_id`, `phone`) and toggles `status` (`active` / `inactive`). Never deletes records or exposes student notes/progress.
- **Teachers (`/admin/teachers`)**: creates/updates `users` (`role = 'faculty'`) and computes diffs on `faculty_teaching` for current-semester classes while preserving past-semester rows as read-only history. "Remove all classes" clears only current-semester `faculty_teaching` rows; assignments and marks stay.
- **Syllabus (`/admin/syllabus`)**: creates/updates `subjects` (including shared subjects across programs) and `program_subjects` semester placements (`3..8`); adds, renames, two-phase reorders (`+1000` then `1..N`), and safely deletes unused `units` and `topics` (blocked whenever `note_links`, `assignments`, `resources`, `quizzes`, or `quiz_attempts` reference them).
- **Classes (`/admin/classes`)**: creates `divisions`, renames divisions, and advances `current_semester` (`3..7` → `+1`) using an optimistic `WHERE current_semester = expected` guard to prevent double-click skips.

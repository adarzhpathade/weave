/*
 * Weave — Team progress data
 * --------------------------
 * How to update this file (this is the ONLY file you need to edit for content updates):
 * 1. Update `meta.lastUpdated`, `meta.commit`, `meta.commitUrl`, and `meta.deadline`
 *    ({ date: "YYYY-MM-DD", label: "..." }) when main advances or the deadline changes.
 * 2. Add, move, or update items in `areas` ("done", "in_progress", "next", "later") —
 *    the summary counts and overall % at the top of the page are computed automatically.
 * 3. Update teammate status or GitHub handles in `team`, and update `backendOwners` tasks.
 *    Each task has: `id`, `title`, `status` ("done" | "in_progress" | "next"), `desc`,
 *    `file` (repo-relative path or null), `due` ("YYYY-MM-DD" or null), `after` (text or null).
 *    Per-member % is computed automatically from each owner's tasks.
 * 4. Update `instructions` (steps and rules) if the teammate workflow changes.
 * 5. Add, remove, or edit file entries in `codeMap.groups` (use exact repo-relative paths;
 *    GitHub links are built automatically with encodeURIComponent per path segment).
 */
window.WEAVE_TEAM = {
  meta: {
    appName: "Weave",
    wordmark: "weave.",
    pageTitle: "Team progress",
    subtitle:
      "Where Weave stands, how each part works, and what every file in the repo does. This version: Semester 5 (RGPV) student, faculty, and admin apps; AI features built on branch, not live with real keys yet.",
    department: "Team DevZ · CSIT Department",
    lastUpdated: "26 Dec 2026",
    branch: "main",
    commit: "5e8405e",
    commitUrl: "https://github.com/adarzhpathade/weave/commit/5e8405e",
    deadline: {
      date: "2026-12-11",
      label: "Fri 11 Dec 2026"
    },
    repoUrl: "https://github.com/adarzhpathade/weave",
    repoBlobBase: "https://github.com/adarzhpathade/weave/blob/main",
    liveUrl: "https://weave-sigma-sepia.vercel.app",
    deckUrl: "https://weave-sigma-sepia.vercel.app/deck/index.html",
    demoEmail: "demo.student@weave.test",
    demoNote: "No code needed for demo sign-in.",
    checksNote:
      "Last full check (26 Dec 2026, not released yet): typecheck, lint, 415 Vitest tests, 8 end-to-end tests and the production build pass. AI tested with a fake provider only; load test and real-phone push not run."
  },

  areas: [
    {
      key: "done",
      label: "Done",
      items: [
        { title: "Sign-in and role routing", note: "Neon Auth 6-digit code, student-list gate, demo logins, and admin/student/faculty cookies (25 Dec 2026)" },
        { title: "Onboarding flow", note: "3-step first sign-in check: details, electives, reminders and install (25 Dec 2026)" },
        { title: "Home", note: "Dark Due Next card, calm countdown, Sem 5 progress, this week, keep writing" },
        { title: "Menu and bell panel", note: "Expanding rectangle menu, theme switch, full-screen bell panel with announcement PDFs" },
        { title: "Subjects to units and topics", note: "Stacked cards, unit progress bars, covered topics, quiz scores" },
        { title: "Notes", note: "Masonry wall and By subject view, 2-col desktop studio, topic/note links, NoteEditorSlot" },
        { title: "Offline note editing and sync", note: "IndexedDB queue, sequential sync on reconnect, conflict copies, core page background saving (25–26 Dec 2026)" },
        { title: "Assignments", note: "Pending/marked list, calendar view, detail sheet" },
        { title: "Profile", note: "Account details, electives editor, notification switches, install row, sign out (25 Dec 2026)" },
        { title: "Graph and desktop canvas", note: "Interactive SVG tree with notes as diamonds, progress view, and Obsidian-style pan/zoom canvas (23–26 Dec 2026)" },
        { title: "Faculty panel (PR #31)", note: "Today, classes, assignments, keyboard marking, announcements + PDF upload, class progress (23 Dec 2026)" },
        { title: "Admin app and CSV import", note: "Overview, students, teachers, syllabus, classes semester advance, and 3 CSV importers (25 Dec 2026)" },
        { title: "PWA install and offline page", note: "Manifest, icons, service worker (weave-v5), /offline fallback, install row, iOS guide" },
        { title: "Push subscriptions and Remind me", note: "Save/remove device keys, VAPID sender, Profile toggle, announcement push filter" },
        { title: "Deadline reminders (PR #17)", note: "Due in 2 days / today cron, new assignment, status marked" },
        { title: "Official Sem 5 syllabus (PR #25)", note: "RGPV units and topics across all 8 Sem 5 CSIT subjects" },
        { title: "Light / dark theme switch", note: "Warm Charcoal dark palette, nav pill toggle, and localStorage persistence (23 Dec 2026)" },
        { title: "Interactive ER diagram (PR #28)", note: "Chen-notation 8-entity diagram and guided tour at /er/index.html" }
      ]
    },
    {
      key: "in_progress",
      label: "In progress",
      items: [
        { title: "Teacher materials, AI tutor, and quizzes", note: "Screens and server logic built; tested with a fake provider only, real AI keys missing (24–26 Dec 2026)" },
        { title: "Sem 5 PYQs (PR #27)", note: "Farhin: s2 table, seed data, and queries open for review (migration needs renumbering to 0004)" },
        { title: "Desktop responsiveness", note: "Menu, Notes, Graph, Faculty, and Admin done; Subjects, Assignments, Profile desktop polish next" }
      ]
    },
    {
      key: "next",
      label: "Next",
      items: [
        { title: "Real AI key checks and tuning", note: "Test Groq/Gemini keys, tune similarity thresholds, apply migration 0002" },
        { title: "Load test, Lighthouse, and a11y pass", note: "k6 script exists in tests/load/; 200 VU load test, Lighthouse, and a11y checks not run" },
        { title: "Real-device push and division pilot", note: "Set cron schedule, test push on Android/iOS, add real teachers, and run pilot" },
        { title: "Academic deliverables", note: "Fix paper claims, update report with test results, PPT and viva prep" }
      ]
    },
    {
      key: "later",
      label: "Later",
      items: [
        { title: "Other semesters and switcher", note: "This version is Sem 5 only; student semester switcher is not wired yet" },
        { title: "React Flow graph layout", note: "Interactive React Flow layout on top of the built SVG tree and pan/zoom canvas" }
      ]
    }
  ],

  team: [
    {
      name: "Adarsh Pathade",
      role: "Lead · design, frontend, review and merges",
      github: "adarzhpathade",
      githubUrl: "https://github.com/adarzhpathade",
      inviteState: "Owner",
      stateKind: "done"
    },
    {
      name: "Aashi Bindal",
      role: "Backend · push and notifications",
      github: "AashiBindal",
      githubUrl: "https://github.com/AashiBindal",
      inviteState: "Has access",
      stateKind: "done"
    },
    {
      name: "Aashi Sajjan",
      role: "Backend · faculty tools",
      github: "aashi421",
      githubUrl: "https://github.com/aashi421",
      inviteState: "Invite sent (accept it on GitHub)",
      stateKind: "in_progress"
    },
    {
      name: "Farhin Khan",
      role: "Backend · syllabus and PYQs",
      github: "farhinkhan22",
      githubUrl: "https://github.com/farhinkhan22",
      inviteState: "Has access",
      stateKind: "done"
    }
  ],

  backendOwners: [
    {
      name: "Aashi Bindal",
      area: "Push and notifications",
      tasks: [
        {
          id: "b1",
          title: "b1 Real sign-in",
          status: "done",
          desc: "Email code sign-in with Neon Auth; only students on the list get in.",
          file: "tasks/b1-real-signin.md",
          due: null,
          after: null
        },
        {
          id: "b2",
          title: "b2 Push backend",
          status: "done",
          desc: "Saves each phone's push subscription and sends pushes; removes expired ones.",
          file: "tasks/b2-push-backend.md",
          due: null,
          after: null
        },
        {
          id: "b3",
          title: "b3 Deadline reminders",
          status: "done",
          desc: "Pushes 2 days before and on the due day, plus helpers for 'new assignment' and 'status marked'. Merged in PR #17; /api/cron/push-reminders is live.",
          file: "tasks/b3-push-reminders.md",
          due: "2026-12-11",
          after: null
        },
        {
          id: "announcements",
          title: "Announcements in the bell",
          status: "done",
          desc: "Teacher announcements show in the bell panel with PDF links and an announcement push toggle (23–25 Dec 2026).",
          file: null,
          due: null,
          after: "b3 is merged"
        }
      ]
    },
    {
      name: "Aashi Sajjan",
      area: "Faculty tools",
      tasks: [
        {
          id: "f1",
          title: "f1 Faculty sign-in",
          status: "done",
          desc: "Covered and merged in PR #31 (23 Dec 2026): faculty sign-in, faculty_teaching scope, and demo teacher login.",
          file: "tasks/f1-faculty-signin.md",
          due: "2026-12-11",
          after: null
        },
        {
          id: "f2",
          title: "f2 Assignments and marking",
          status: "done",
          desc: "Covered and merged in PR #31 (23 Dec 2026): create/edit/delete assignments, paper marking, and class progress totals.",
          file: "tasks/f2-faculty-assignments.md",
          due: null,
          after: "f1 and b3 are merged"
        }
      ]
    },
    {
      name: "Farhin Khan",
      area: "Syllabus and PYQs (Sem 5, RGPV)",
      tasks: [
        {
          id: "s1",
          title: "s1 Official Sem 5 syllabus",
          status: "done",
          desc: "Official RGPV units and topics for all 8 Sem 5 subjects seeded into live Neon main. Merged in PR #25.",
          file: "tasks/s1-sem5-syllabus.md",
          due: "2026-12-11",
          after: null
        },
        {
          id: "s2",
          title: "s2 Previous year questions",
          status: "in_progress",
          desc: "PR #27 open for review: RGPV exam questions, table, and queries (migration needs renumbering to 0004).",
          file: "tasks/s2-sem5-pyqs.md",
          due: null,
          after: "s1 is merged"
        }
      ]
    }
  ],

  instructions: {
    steps: [
      {
        parts: [
          "Accept the GitHub invite from adarzhpathade (check your email or ",
          { url: "https://github.com/notifications", label: "github.com/notifications" },
          "). Aashi Bindal already has access."
        ]
      },
      {
        parts: [
          "Get your env file from Adarsh ",
          { bold: "privately" },
          " (never in the group). Save it in Downloads. Never share or commit it. It points to your own copy of the database, so you can't break the live app."
        ]
      },
      {
        parts: [
          "Open Antigravity in an empty folder (e.g. ",
          { code: "D:\\code" },
          ")."
        ]
      },
      {
        parts: [
          "Open ",
          { file: "tasks/BACKEND_START_HERE.md" },
          ", copy the prompt, change the two lines: your task file and your branch name (the ",
          { code: "branch:" },
          " line at the top of your task file)."
        ]
      },
      {
        parts: [
          "Paste it into the Antigravity agent. It installs tools, gets the code, does the task and opens a pull request. You only click \"Yes\" on install pop-ups and log in to GitHub when it asks."
        ]
      },
      {
        parts: [
          "Sign in to the app on your computer with ",
          { code: "demo.student@weave.test" },
          " (no code) to check your work."
        ]
      },
      {
        parts: [
          "When the PR is open, send the link in the group. ",
          { bold: "Don't merge it" },
          ": Adarsh reviews and merges."
        ]
      },
      {
        parts: [
          "Stuck for more than 30 minutes? Message Adarsh with a screenshot of the error."
        ]
      }
    ],
    rules: [
      { parts: ["One task at a time"] },
      { parts: ["Only change files your task allows"] },
      { parts: ["Never commit ", { code: ".env.local" }] },
      { parts: ["No made-up data (syllabus and PYQs must come from real RGPV papers)"] }
    ]
  },

  howItWorks: [
    {
      title: "Sign-in",
      files: ["lib/actions/auth.ts", "lib/auth/session.ts", "lib/auth/faculty.ts", "lib/auth/admin.ts", "proxy.ts"],
      sentences: [
        "Every request starts in proxy.ts, which checks the role cookies (weave_session, weave_faculty, weave_admin) and redirects signed-out visitors to /login.",
        "When someone enters an email, lib/actions/auth.ts checks admin, student, then teacher rows in that order, with Postgres rate limits on code requests and checks.",
        "Neon Auth sends a 6-digit email code; once verified, the server sets one HMAC-signed httpOnly cookie and clears the other role cookies.",
        "A demo email skips the code only where it is set up: the demo student on the live app, teacher and admin on local builds. New students see /onboarding before Home."
      ]
    },
    {
      title: "How a screen gets data",
      files: ["app/(app)/home/page.tsx", "lib/db/queries/home.ts", "lib/actions/notes.ts"],
      sentences: [
        "Screens under app/(app)/ are React Server Components that call getSessionStudent() first and redirect to /login if the session is missing.",
        "Each page reads data directly from Neon Postgres through scoped functions in lib/db/queries/, keeping queries fast and avoiding N+1 loops.",
        "Client components never import database helpers or secrets; instead, user edits call Zod-validated server actions in lib/actions/.",
        "After writing to Postgres, server actions call revalidatePath so affected screens stay fresh."
      ]
    },
    {
      title: "Database",
      files: ["lib/db/index.ts", "lib/db/schema/index.ts", "lib/db/schema/syllabus.ts"],
      sentences: [
        "All data sits in Neon Postgres and is queried with Drizzle ORM over the serverless HTTP client in lib/db/index.ts.",
        "Schema files under lib/db/schema/ separate college structure, syllabus, people, notes, assignments, announcements, and push tables.",
        "A subject and its units and topics are stored once, while program_subjects places each subject into the right semester for CSIT and CY.",
        "Queries always scope rows to the active student's user ID, division, open semesters, and chosen electives."
      ]
    },
    {
      title: "Progress formula",
      files: ["lib/progress/index.ts", "lib/progress/class.ts"],
      sentences: [
        "All progress percentages come from pure functions in lib/progress/index.ts so cards, unit bars, and the graph always match.",
        "Practice quizzes are built and tested with a fake provider only (real AI keys missing); until a quiz is attempted in a unit, Unit % equals covered divided by total.",
        "Teachers see only class totals and averages from lib/progress/class.ts, never individual student notes or quiz scores."
      ],
      formula: [
        "Topic covered = >= 1 note linked to the topic AND (no quiz attempted OR best quiz score >= 50%)",
        "Unit %        = 0.7 * (covered topics / total topics) + 0.3 * unit quiz average",
        "                (no quiz attempted in the unit -> Unit % = covered topics / total topics)",
        "Subject %     = average of its units' %",
        "Semester %    = average of its subjects' %"
      ]
    },
    {
      title: "Notes and [[links]]",
      files: ["lib/actions/notes.ts", "lib/offline/sync.ts", "components/notes/NoteEditorSlot.tsx", "components/notes/markdown.tsx"],
      sentences: [
        "Notes are private to their owner and stored as Markdown in Postgres with a generated tsvector column for full-text search.",
        "NoteEditorSlot keeps the open editor matched to the URL under Next.js cacheComponents, and auto-save writes 800 ms after typing stops without rebuilding the open page.",
        "Offline edits queue in IndexedDB via lib/offline/idb.ts, replay sequentially on reconnect in lib/offline/sync.ts, and create a safe copy if the server has a newer version.",
        "In preview mode, components/notes/markdown.tsx renders safe React elements (no raw HTML) and turns [[Note title]] into clickable note links."
      ]
    },
    {
      title: "Assignments and push",
      files: ["lib/actions/push.ts", "lib/push/send.ts", "public/sw.js"],
      sentences: [
        "Assignments are submitted on paper in class, so Weave tracks deadlines, live countdowns, teacher marks, and remarks only.",
        "Tapping Remind me in an assignment sheet or the switch in Profile subscribes the browser and saves its endpoint keys via lib/actions/push.ts.",
        "On the server, lib/push/send.ts sends Web Push payloads with VAPID keys and deletes expired 404 or 410 device subscriptions automatically.",
        "In public/sw.js, the service worker receives the push event, displays the notification, and opens the target screen on tap."
      ]
    },
    {
      title: "PWA and deploy",
      files: ["app/manifest.ts", "public/sw.js", "components/pwa/OfflineNoteSync.tsx", "app/layout.tsx"],
      sentences: [
        "The web manifest in app/manifest.ts and icons in app/layout.tsx configure Weave as an installable standalone app on Android and iOS.",
        "In production builds, public/sw.js (weave-v5) caches static assets cache-first, serves student pages network-first with /offline fallback, and saves Home, Notes, and Assignments after sign-in.",
        "Admin, faculty, onboarding, login, and tutor routes stay network-only, and signing out clears cached student pages and the local offline queue.",
        "Every pull request merged into main deploys automatically to Vercel."
      ]
    }
  ],

  codeMap: {
    groups: [
      {
        id: "app",
        name: "app/",
        defaultOpen: true,
        files: [
          { path: "app/(admin)/admin/classes/page.tsx", desc: "Admin classes page for creating divisions and advancing semesters." },
          { path: "app/(admin)/admin/page.tsx", desc: "Admin overview page showing department counts and items needing attention." },
          { path: "app/(admin)/admin/profile/page.tsx", desc: "Admin profile page showing account info and sign-out." },
          { path: "app/(admin)/admin/students/page.tsx", desc: "Admin students page with search, filters, panel editor, and CSV import." },
          { path: "app/(admin)/admin/syllabus/page.tsx", desc: "Admin syllabus page for subjects, semester plans, units, topics, and CSV import." },
          { path: "app/(admin)/admin/teachers/page.tsx", desc: "Admin teachers page for assigning current classes and importing teachers via CSV." },
          { path: "app/(admin)/layout.tsx", desc: "Verifies the admin session and wraps admin pages in AdminShell." },
          { path: "app/(app)/[...soon]/page.tsx", desc: "Placeholder page for unbuilt routes with a link back to Home." },
          { path: "app/(app)/assignments/page.tsx", desc: "Loads the student's assignments and marks, then renders the assignments screen." },
          { path: "app/(app)/graph/page.tsx", desc: "Loads one subject's syllabus tree and linked notes for the graph screen." },
          { path: "app/(app)/home/page.tsx", desc: "Checks session, fetches dashboard items, and renders the student Home screen." },
          { path: "app/(app)/layout.tsx", desc: "Verifies the student session, enforces onboarding, loads notifications, and wraps screens in AppShell." },
          { path: "app/(app)/materials/page.tsx", desc: "Loads faculty PDFs shared with the student's division for the materials screen." },
          { path: "app/(app)/notes/[noteId]/page.tsx", desc: "Validates the note ID, loads that note, and renders NoteEditorSlot." },
          { path: "app/(app)/notes/new/page.tsx", desc: "Opens a blank note editor inside NoteEditorSlot, optionally pre-linked to a topic." },
          { path: "app/(app)/notes/page.tsx", desc: "Loads the student's private notes, optionally filtered by topic, into NotesScreen." },
          { path: "app/(app)/profile/page.tsx", desc: "Checks session, fetches account, electives, and notification settings, and renders ProfileScreen." },
          { path: "app/(app)/quizzes/[quizId]/page.tsx", desc: "Loads a practice quiz and renders the interactive quiz player." },
          { path: "app/(app)/quizzes/page.tsx", desc: "Loads eligible unit and topic quizzes with best scores for QuizzesScreen." },
          { path: "app/(app)/subjects/[subjectId]/page.tsx", desc: "Validates the subject ID and loads its units, topics, and note counts." },
          { path: "app/(app)/subjects/page.tsx", desc: "Fetches the student's current-semester subjects and progress percentages for SubjectsScreen." },
          { path: "app/(app)/tutor/page.tsx", desc: "Loads the student's tutor conversations and renders TutorScreen." },
          { path: "app/(faculty)/faculty/announcements/page.tsx", desc: "Teacher announcements page with audience filters, reader panel, and PDF composer." },
          { path: "app/(faculty)/faculty/assignments/[assignmentId]/edit/page.tsx", desc: "Teacher route for editing an existing assignment." },
          { path: "app/(faculty)/faculty/assignments/[assignmentId]/page.tsx", desc: "Teacher paper-marking route for recording submission status, marks, and remarks." },
          { path: "app/(faculty)/faculty/assignments/new/page.tsx", desc: "Teacher route for creating a new assignment with optional class prefill." },
          { path: "app/(faculty)/faculty/assignments/page.tsx", desc: "Teacher assignments list route with state and subject filters." },
          { path: "app/(faculty)/faculty/classes/[subjectId]/[divisionId]/page.tsx", desc: "Teacher class detail route showing aggregated progress, assignments, and student work." },
          { path: "app/(faculty)/faculty/classes/page.tsx", desc: "Teacher taught-classes grid route." },
          { path: "app/(faculty)/faculty/materials/page.tsx", desc: "Teacher materials page for uploading PDFs and checking AI indexing status." },
          { path: "app/(faculty)/faculty/page.tsx", desc: "Teacher Today dashboard route wrapped in Suspense." },
          { path: "app/(faculty)/faculty/profile/page.tsx", desc: "Teacher profile route showing account details, taught classes, and sign-out." },
          { path: "app/(faculty)/layout.tsx", desc: "Verifies the faculty session and wraps teacher pages in FacultyShell." },
          { path: "app/(public)/login/CodeStep.tsx", desc: "Client form for typing, verifying, and resending the 6-digit email sign-in code." },
          { path: "app/(public)/login/EmailStep.tsx", desc: "Client form that checks college email and requests a code or demo login." },
          { path: "app/(public)/login/LoginClient.tsx", desc: "Manages switching between the email entry step and the 6-digit code step." },
          { path: "app/(public)/login/page.tsx", desc: "Dark-themed sign-in page showing the Weave header and interactive login form." },
          { path: "app/api/cron/push-reminders/route.ts", desc: "Cron GET endpoint protected by CRON_SECRET triggering reminders and pruning expired rate limits." },
          { path: "app/api/files/[announcementId]/route.ts", desc: "Checks access and redirects to a short-lived signed URL for an announcement PDF." },
          { path: "app/api/files/materials/[resourceId]/route.ts", desc: "Checks access and redirects to a short-lived signed URL for a class material PDF." },
          { path: "app/api/tutor/route.ts", desc: "Streaming POST endpoint handling AI tutor questions and citations." },
          { path: "app/apple-icon.tsx", desc: "Generates the 180x180 PNG Apple touch icon using Next.js ImageResponse." },
          { path: "app/globals.css", desc: "Defines Tailwind CSS 4 color, type, radius, and motion tokens plus styles." },
          { path: "app/icon.tsx", desc: "Dynamically generates 192 px, 512 px, and maskable PNG app icons." },
          { path: "app/layout.tsx", desc: "Root layout loading Urbanist and JetBrains Mono fonts, PWA metadata, and service worker." },
          { path: "app/manifest.ts", desc: "Exports the PWA manifest with app name, standalone display, colors, and icons." },
          { path: "app/offline/page.tsx", desc: "Branded fallback page shown when a route is uncached and offline." },
          { path: "app/onboarding/layout.tsx", desc: "Metadata layout wrapper for the student onboarding pages." },
          { path: "app/onboarding/page.tsx", desc: "Loads student details and open-semester electives for the onboarding flow." },
          { path: "app/page.tsx", desc: "Checks the session cookie and redirects to Home or Login." }
        ]
      },
      {
        id: "components",
        name: "components/",
        defaultOpen: true,
        files: [
          { path: "components/admin/classes/ClassesScreen.tsx", desc: "Admin classes screen for adding, renaming, and advancing divisions to the next semester." },
          { path: "components/admin/csv/CsvImportPanel.tsx", desc: "Shared two-step CSV preview and import panel for students, teachers, and syllabus." },
          { path: "components/admin/overview/AdminOverviewScreen.tsx", desc: "Admin overview screen showing department totals and actionable attention items." },
          { path: "components/admin/shell/AdminShell.tsx", desc: "Admin navigation shell reusing MenuPanel and NavPill." },
          { path: "components/admin/students/StudentsScreen.tsx", desc: "Paginated admin students list with search, filters, and side-panel editing." },
          { path: "components/admin/syllabus/SyllabusScreen.tsx", desc: "Admin syllabus editor for subjects, semester plans, units, and topics." },
          { path: "components/admin/teachers/TeachersScreen.tsx", desc: "Admin teachers screen for editing current-semester class assignments." },
          { path: "components/assignments/AssignmentCard.tsx", desc: "Clickable assignment card showing subject, status chip, title, and countdown or marks." },
          { path: "components/assignments/AssignmentSheet.tsx", desc: "Detail sheet with live countdown, marks, remarks, Remind me button, and drag-to-close." },
          { path: "components/assignments/AssignmentsError.tsx", desc: "Error alert card for the assignments screen with a retry button." },
          { path: "components/assignments/AssignmentsScreen.tsx", desc: "Assignments screen switching between pending/marked lists, calendar view, and detail sheets." },
          { path: "components/assignments/AssignmentsSkeleton.tsx", desc: "Loading skeleton matching the assignments header and four card placeholders." },
          { path: "components/assignments/CalendarView.tsx", desc: "Month grid highlighting assignment due dates and listing items for tapped days." },
          { path: "components/assignments/Countdown.tsx", desc: "Renders remaining days, hours, minutes, and optional seconds until a deadline." },
          { path: "components/assignments/StatusChip.tsx", desc: "Pill badge labeling an assignment pending, overdue, submitted, late, or not submitted." },
          { path: "components/assignments/classes.ts", desc: "Small helper joining truthy CSS class strings for assignment components." },
          { path: "components/assignments/format.ts", desc: "Formats due dates, marks text, overdue checks, and countdown parts for assignments." },
          { path: "components/assignments/icons.tsx", desc: "Inline SVG icons for checkmarks, close buttons, clipboards, and calendar chevrons." },
          { path: "components/assignments/types.ts", desc: "TypeScript types for assignment statuses, assignment items, and page data." },
          { path: "components/assignments/useNow.ts", desc: "React hook keeping a ticking clock aligned with initial server time." },
          { path: "components/auth/LoginForm.tsx", desc: "Single-step college email form kept alongside the newer two-step login components." },
          { path: "components/faculty/announcements/AnnouncementsScreen.tsx", desc: "Teacher announcements list with audience badges, slide-out viewer, and composer panel." },
          { path: "components/faculty/assignments/AssignmentFormScreen.tsx", desc: "Two-column teacher assignment form with live student card preview in SidePanel." },
          { path: "components/faculty/assignments/AssignmentsListScreen.tsx", desc: "Full-width teacher assignments table opening SidePanel details on row click." },
          { path: "components/faculty/classes/ClassDetailScreen.tsx", desc: "Teacher class detail tabs showing aggregated progress bands, assignments, and student work." },
          { path: "components/faculty/classes/ClassesScreen.tsx", desc: "Teacher taught-classes summary strip and pastel class grid opening ClassPanel." },
          { path: "components/faculty/marking/MarkingScreen.tsx", desc: "Keyboard-first paper marking screen with sticky SaveBar and non-modal StudentPanel." },
          { path: "components/faculty/materials/MaterialsScreen.tsx", desc: "Teacher PDF materials screen with browser upload, class sharing, and AI indexing retry." },
          { path: "components/faculty/profile/FacultyProfileScreen.tsx", desc: "Teacher profile screen showing account rows, taught classes, and sign-out." },
          { path: "components/faculty/shell/FacultyShell.tsx", desc: "Teacher navigation shell using the floating bottom pill and expanding menu." },
          { path: "components/faculty/today/FacultyTodayScreen.tsx", desc: "Teacher Today dashboard showing marking queue, upcoming week, classes, and last announcement." },
          { path: "components/faculty/ui/SidePanel.tsx", desc: "Floating right-hand slide-out panel used across faculty and admin row views." },
          { path: "components/graph/GraphCanvas.tsx", desc: "Obsidian-style pan and zoom SVG graph canvas for tablet and desktop." },
          { path: "components/graph/GraphError.tsx", desc: "Error alert card for the graph screen with a retry button." },
          { path: "components/graph/GraphHoverCard.tsx", desc: "Floating hover detail card positioned next to hovered nodes on the desktop graph." },
          { path: "components/graph/GraphPanel.tsx", desc: "Right-hand detail panel showing unit, topic, or note connections on desktop." },
          { path: "components/graph/GraphScreen.tsx", desc: "Interactive subject-to-notes SVG tree with progress view, pan/zoom canvas, and detail panel." },
          { path: "components/graph/GraphSkeleton.tsx", desc: "Loading skeleton matching the graph header, subject chips, and tree layout." },
          { path: "components/graph/GraphSummary.tsx", desc: "Mobile progress summary strip above the syllabus tree on the graph screen." },
          { path: "components/graph/layout.ts", desc: "Computes node coordinates and curved SVG paths for subjects, units, topics, and notes." },
          { path: "components/graph/progress.ts", desc: "Computes subject, unit, and topic coverage status for graph nodes and edges." },
          { path: "components/graph/types.ts", desc: "TypeScript types for graph subjects, units, topics, notes, and view data." },
          { path: "components/graph/useCanvasView.ts", desc: "Hook handling pointer pan, cursor-centered wheel/pinch zoom, fit, and keyboard navigation." },
          { path: "components/home/Countdown.tsx", desc: "Minute-precision calm countdown synced from server time for the Home Due Next card." },
          { path: "components/home/HomeError.tsx", desc: "Error alert card for the Home screen with a retry button." },
          { path: "components/home/HomeScreen.tsx", desc: "Card-based student Home screen: dark Due Next hero, Sem 5 progress, This Week, Keep Writing." },
          { path: "components/home/HomeSkeleton.tsx", desc: "Loading skeleton matching the 4-card Home layout." },
          { path: "components/materials/MaterialsScreen.tsx", desc: "Student screen listing shared faculty PDFs by subject with AI readiness status." },
          { path: "components/nav/AppShell.tsx", desc: "Wraps app screens with navigation context, backdrop scrim, notifications, and expanding nav dock." },
          { path: "components/nav/MenuPanel.tsx", desc: "Upward-expanding rectangle menu with numbered accordion rows following light/dark theme." },
          { path: "components/nav/NavPill.tsx", desc: "Floating bottom bar showing current screen title, theme toggle, and Menu / Close button." },
          { path: "components/nav/NotificationsPanel.tsx", desc: "Full-screen bell panel listing unread and earlier announcements or marks with mark-all-read." },
          { path: "components/nav/ThemeToggle.tsx", desc: "Round theme toggle button measuring origin for circle-reveal light/dark switching." },
          { path: "components/nav/sections.ts", desc: "Defines menu links, route-to-section matching, and bottom pill label formatting helpers." },
          { path: "components/nav/time.ts", desc: "India-timezone date, greeting, weekday, and relative timestamp formatting helpers." },
          { path: "components/nav/types.ts", desc: "TypeScript type describing the student summary shown in the navigation shell." },
          { path: "components/nav/useFocusTrap.ts", desc: "Hook trapping Tab focus inside open dialogs and closing on Escape." },
          { path: "components/nav/useTheme.ts", desc: "Hook managing resolved light/dark theme, localStorage, OS sync, and View Transitions reveal." },
          { path: "components/notes/LinkChip.tsx", desc: "Renders colored topic or outlined note link pills with optional remove buttons." },
          { path: "components/notes/LinkPicker.tsx", desc: "Searchable picker panel for linking a syllabus topic or another note." },
          { path: "components/notes/NoteEditorScreen.tsx", desc: "2-column desktop note studio with auto-save, offline queue fallback, conflict banner, and right TOC." },
          { path: "components/notes/NoteEditorSlot.tsx", desc: "Keeps NoteEditorScreen matched to the current route so reopening /notes/new starts blank." },
          { path: "components/notes/NotesError.tsx", desc: "Error alert card for the notes list or editor with retry button." },
          { path: "components/notes/NotesScreen.tsx", desc: "Full-width variable-size bento notes screen with search, offline status badges, and subject chips." },
          { path: "components/notes/editorAddress.ts", desc: "Pure helper deciding if the active note editor matches the current URL pathname." },
          { path: "components/notes/icons.tsx", desc: "Inline SVG icons for book, link, back arrow, more menu, and close." },
          { path: "components/notes/markdown.tsx", desc: "Safe React Markdown previewer supporting headings, bullets, code, and wiki-style note links." },
          { path: "components/notes/styles.ts", desc: "Class-joining helper and shared compact pill button styles for notes screens." },
          { path: "components/notes/time.ts", desc: "Formats a note's updated timestamp into relative text like Yesterday or 2h ago." },
          { path: "components/notes/types.ts", desc: "TypeScript types for note chips, list items, editor data, and note actions." },
          { path: "components/onboarding/OnboardingFlow.tsx", desc: "3-step onboarding flow checking list details, saving electives, and offering push/install." },
          { path: "components/profile/ElectiveChangeSheet.tsx", desc: "Sheet allowing students to switch open-semester elective choices from Profile." },
          { path: "components/profile/ProfileError.tsx", desc: "Error alert card shown when Profile fails to load, with retry button." },
          { path: "components/profile/ProfileScreen.tsx", desc: "Profile screen showing student details, electives, notification toggles, install row, and sign out." },
          { path: "components/profile/ProfileSkeleton.tsx", desc: "Loading skeleton matching the Profile header, account rows, and notification switches." },
          { path: "components/profile/types.ts", desc: "TypeScript types for student profile data, notification preferences, and profile actions." },
          { path: "components/pwa/AppIconArt.tsx", desc: "Renders the Weave wave mark on lime background for generated app icons." },
          { path: "components/pwa/InstallRow.tsx", desc: "Hairline install trigger in Profile and Onboarding launching browser install or iOS steps." },
          { path: "components/pwa/IosInstallSheet.tsx", desc: "3-step Safari Add to Home Screen instructions sheet for iPhone and iPad." },
          { path: "components/pwa/OfflineBanner.tsx", desc: "Status bar above NavPill shown while the device is offline." },
          { path: "components/pwa/OfflineNoteSync.tsx", desc: "Triggers core page background caching and replays queued offline notes on reconnect." },
          { path: "components/pwa/PushToggle.tsx", desc: "Switch row in Profile and Onboarding to enable or disable Web Push on this device." },
          { path: "components/pwa/ServiceWorkerRegister.tsx", desc: "Registers /sw.js in production, captures install prompt, and shows an update refresh toast." },
          { path: "components/pwa/brand.ts", desc: "Brand hex colors and icon sizes shared by the manifest and icon generators." },
          { path: "components/pwa/useInstall.ts", desc: "Hook tracking standalone mode, iOS Safari detection, and beforeinstallprompt." },
          { path: "components/pwa/useOnlineStatus.ts", desc: "Hook subscribing to browser online and offline events." },
          { path: "components/pwa/usePush.ts", desc: "Client hook checking browser support, iOS install state, and Web Push subscriptions." },
          { path: "components/pwa/useSignOutFlow.ts", desc: "Checks unsaved work and unsynced offline notes before clearing caches and signing out." },
          { path: "components/quizzes/QuizPlayScreen.tsx", desc: "Interactive multiple-choice quiz runner showing questions, score, and feedback." },
          { path: "components/quizzes/QuizzesScreen.tsx", desc: "Lists unit and topic quizzes, best scores, and actions to start or generate variants." },
          { path: "components/subjects/SubjectDetailScreen.tsx", desc: "Subject detail screen with colored hero stats, collapsible units, and topic links." },
          { path: "components/subjects/SubjectsError.tsx", desc: "Error alert card shown when Subjects or a subject fails to load." },
          { path: "components/subjects/SubjectsScreen.tsx", desc: "Subjects screen with core/elective filters, search, and overlapping expandable subject cards." },
          { path: "components/subjects/SubjectsSkeleton.tsx", desc: "Loading skeletons for both the Subjects card stack and Subject detail screen." },
          { path: "components/subjects/format.ts", desc: "Helpers for subject card colors, kind labels, percentage clamping, and status bands." },
          { path: "components/subjects/icons.tsx", desc: "Inline SVG icons for checkmarks and back arrows in subject screens." },
          { path: "components/subjects/types.ts", desc: "TypeScript types for subject cards, units, topics, and subject detail data." },
          { path: "components/tutor/TutorScreen.tsx", desc: "AI tutor screen with conversation sidebar, streaming answers, citations, and stop/delete." },
          { path: "components/ui/FreshOnReturn.tsx", desc: "Refreshes form routes when reopened so Next.js cached state does not restore old inputs." },
          { path: "components/ui/button.tsx", desc: "Reusable pill button component with ink, lime, outline, and ghost variants." },
          { path: "components/ui/icons.tsx", desc: "Shared SVG icons including arrow, bell, search, lock, plus, spinner, and logo." },
          { path: "components/ui/input.tsx", desc: "Reusable text input component with default light and dark night-screen variants." }
        ]
      },
      {
        id: "lib",
        name: "lib/",
        defaultOpen: true,
        files: [
          { path: "lib/actions/adminClasses.ts", desc: "Server actions for admin division creation, renaming, and optimistic semester advancement." },
          { path: "lib/actions/adminCsvImport.ts", desc: "Server actions previewing and committing student, teacher, and syllabus CSV imports." },
          { path: "lib/actions/adminStudents.ts", desc: "Server actions for adding, editing, and activating or deactivating students." },
          { path: "lib/actions/adminSyllabus.ts", desc: "Server actions for subjects, semester plans, unit/topic reordering, and safe deletes." },
          { path: "lib/actions/adminTeachers.ts", desc: "Server actions creating faculty accounts and updating current-semester teaching rows." },
          { path: "lib/actions/auth.test.ts", desc: "Unit tests for email code sign-in, demo logins, rate limits, and sign-out actions." },
          { path: "lib/actions/auth.ts", desc: "Server actions for multi-role email codes, rate limits, demo logins, and sign-out." },
          { path: "lib/actions/facultyAnnouncements.ts", desc: "Server actions creating per-division announcements with pushes and deleting them." },
          { path: "lib/actions/facultyAssignments.ts", desc: "Server actions for teachers to create, edit, delete assignments, and save marks." },
          { path: "lib/actions/facultyFiles.ts", desc: "Server action issuing signed upload links for teacher announcement PDFs." },
          { path: "lib/actions/facultyMaterials.ts", desc: "Server actions registering, retrying, updating, and deleting faculty PDF materials." },
          { path: "lib/actions/notes.ts", desc: "Server actions saving notes with client UUIDs, conflict copies, and topic/note links." },
          { path: "lib/actions/notesHelpers.ts", desc: "Pure helpers checking note edit timestamps for conflicts and naming conflict copies." },
          { path: "lib/actions/notifications.ts", desc: "Server action marking all visible unread announcements as read for the student." },
          { path: "lib/actions/onboarding.ts", desc: "Server actions saving elective picks and completing student onboarding." },
          { path: "lib/actions/onboardingValidation.ts", desc: "Pure elective validation and onboarding redirect helpers shared by layouts and actions." },
          { path: "lib/actions/profile.ts", desc: "Server action saving a student's notification preference switches to Postgres." },
          { path: "lib/actions/push.test.ts", desc: "Unit tests for push subscription actions, VAPID lookup, and push notification sending." },
          { path: "lib/actions/push.ts", desc: "Server actions to save or remove push subscriptions and return the VAPID key." },
          { path: "lib/actions/quizzes.ts", desc: "Server actions generating or reusing practice quizzes and scoring attempts." },
          { path: "lib/actions/tutor.ts", desc: "Server actions creating, renaming, and deleting AI tutor conversations." },
          { path: "lib/actions/types.ts", desc: "Shared ActionResult and ActionError TypeScript types for server actions." },
          { path: "lib/admin/csv.ts", desc: "Pure RFC-4180 CSV parser supporting BOM, quotes, and row/size limits." },
          { path: "lib/admin/csvImportValidation.ts", desc: "Zod row validation schemas for student, teacher, and syllabus CSV imports." },
          { path: "lib/ai/access.ts", desc: "Server checks scoping student access to division materials, units, and subjects." },
          { path: "lib/ai/config.ts", desc: "Central AI provider routing (Groq primary, Gemini embeddings and fallback) and daily limits." },
          { path: "lib/ai/errors.ts", desc: "Maps AI SDK and provider failures into safe user-facing error codes and summaries." },
          { path: "lib/ai/generate.ts", desc: "Runs text, structured JSON, and stream calls with single-shot provider fallback." },
          { path: "lib/ai/prompts/quiz.ts", desc: "Prompt builders for generating multiple-choice practice quizzes from class material." },
          { path: "lib/ai/prompts/tutor.ts", desc: "System prompt enforcing source-only tutor answers and inline citations." },
          { path: "lib/ai/quiz/service.ts", desc: "Quiz retrieval, 3-variant cache, server-side scoring, and attempt persistence." },
          { path: "lib/ai/quota.ts", desc: "Tracks and enforces per-student and department daily IST limits for tutor and quizzes." },
          { path: "lib/ai/rag/chunk.ts", desc: "Splits PDF page text and notes into overlapping character chunks without crossing pages." },
          { path: "lib/ai/rag/embed.ts", desc: "Batched embedding generator using the fixed Google embedding model with backoff." },
          { path: "lib/ai/rag/extract.ts", desc: "Extracts per-page text from uploaded PDFs using unpdf and flags scanned files." },
          { path: "lib/ai/rag/ingest.ts", desc: "Background PDF ingestion pipeline from storage download to saved vector chunks." },
          { path: "lib/ai/rag/notes.ts", desc: "Indexes changed student notes on demand when asking the AI tutor." },
          { path: "lib/ai/rag/retrieve.ts", desc: "Searches eligible PDF and owned note chunks with pgvector similarity filtering." },
          { path: "lib/ai/schemas.ts", desc: "Zod schemas validating generated multiple-choice quiz outputs." },
          { path: "lib/ai/tutor/handleTutorRequest.ts", desc: "Handles AI tutor POST requests: limits, note indexing, retrieval, and citation streaming." },
          { path: "lib/auth/admin.ts", desc: "Server-only helpers managing admin sessions and reading active admin users." },
          { path: "lib/auth/adminCookie.ts", desc: "Signs and verifies 12-hour HMAC-SHA256 weave_admin cookies." },
          { path: "lib/auth/cookie.test.ts", desc: "Unit tests for signing, verifying, expiring, and validating session cookie tokens." },
          { path: "lib/auth/cookie.ts", desc: "Signs and verifies HMAC-SHA256 weave_session cookie tokens with 30-day expiry." },
          { path: "lib/auth/faculty.ts", desc: "Server-only helpers managing faculty sessions and checking taught-class access." },
          { path: "lib/auth/facultyCookie.ts", desc: "Signs and verifies HMAC-SHA256 weave_faculty cookies with a faculty prefix." },
          { path: "lib/auth/server.ts", desc: "Configures Neon Auth and wraps email OTP sending and verification helpers." },
          { path: "lib/auth/session.ts", desc: "Manages the httpOnly session cookie and loads the active student per request." },
          { path: "lib/db/createAdmin.ts", desc: "CLI script creating an admin user after verifying the database hostname." },
          { path: "lib/db/index.ts", desc: "Creates the Drizzle ORM client connected to Neon Postgres over HTTP." },
          { path: "lib/db/migrations/0000_vengeful_sunspot.sql", desc: "Initial SQL migration creating all database enums, tables, indexes, and constraints." },
          { path: "lib/db/migrations/0001_useful_shriek.sql", desc: "Migration adding the faculty_teaching table for teacher class assignments." },
          { path: "lib/db/migrations/0002_dear_captain_britain.sql", desc: "Migration enabling pgvector and creating the 10 AI materials, tutor, and quiz tables." },
          { path: "lib/db/migrations/0003_student_finish.sql", desc: "Migration adding onboarding/announcement columns on students and the rate_limits table." },
          { path: "lib/db/migrations/meta/0000_snapshot.json", desc: "Drizzle schema snapshot JSON recording columns, keys, and indexes for migration 0000." },
          { path: "lib/db/migrations/meta/_journal.json", desc: "Drizzle migration journal tracking applied SQL migrations and timestamps." },
          { path: "lib/db/queries/admin/classes.ts", desc: "Admin queries listing divisions with student counts for class management." },
          { path: "lib/db/queries/admin/overview.ts", desc: "Admin overview queries counting records and finding items needing attention." },
          { path: "lib/db/queries/admin/students.ts", desc: "Paginated admin student queries with search, division, and status filters." },
          { path: "lib/db/queries/admin/syllabus.ts", desc: "Admin syllabus queries loading programs, semester plans, units, and topics." },
          { path: "lib/db/queries/admin/teachers.ts", desc: "Admin teacher queries listing faculty accounts and current or past taught classes." },
          { path: "lib/db/queries/assignments.ts", desc: "Loads division assignments, faculty marks, and remarks scoped to the student." },
          { path: "lib/db/queries/electives.ts", desc: "Loads open-semester elective groups and onboarding data scoped to the student." },
          { path: "lib/db/queries/faculty/announcements.ts", desc: "Loads faculty-authored announcements with audience details and read counts." },
          { path: "lib/db/queries/faculty/assignments.ts", desc: "Loads faculty assignments, marking rosters, and assignment edit data." },
          { path: "lib/db/queries/faculty/classes.ts", desc: "Loads aggregated class progress and assignment stats scoped by faculty_teaching." },
          { path: "lib/db/queries/faculty/materials.ts", desc: "Loads uploaded PDFs and AI indexing status for the teacher materials screen." },
          { path: "lib/db/queries/faculty/today.ts", desc: "Loads the teacher Today dashboard data in parallel." },
          { path: "lib/db/queries/graph.ts", desc: "Loads one subject's syllabus tree, linked notes, and note-to-note links for Graph." },
          { path: "lib/db/queries/home.ts", desc: "Loads student Home data: next deadline, this week, last note, and unread count." },
          { path: "lib/db/queries/index.ts", desc: "Re-exports home, notification, elective, student, and push database query functions." },
          { path: "lib/db/queries/materials.ts", desc: "Loads class material PDFs visible to the active student by subject." },
          { path: "lib/db/queries/notes.ts", desc: "Loads private notes list, editor content, backlinks, and linkable topics or notes." },
          { path: "lib/db/queries/notifications.ts", desc: "Loads announcements and recent marks for the bell panel and marks announcements read." },
          { path: "lib/db/queries/profile.ts", desc: "Loads the active student's profile fields, electives, and notification switches." },
          { path: "lib/db/queries/push.ts", desc: "Database helpers to upsert, delete, query, and update student Web Push subscriptions." },
          { path: "lib/db/queries/quizScores.ts", desc: "Queries best practice quiz scores per topic and unit for progress calculations." },
          { path: "lib/db/queries/quizzes.ts", desc: "Loads eligible quiz scopes, saved quiz attempts, and quiz play data for students." },
          { path: "lib/db/queries/students.ts", desc: "Looks up active students by email and links student rows to user IDs." },
          { path: "lib/db/queries/subjects.ts", desc: "Loads semester subjects or one subject's units and topics with coverage percentages." },
          { path: "lib/db/queries/tutor.ts", desc: "Loads AI tutor conversations and saved messages scoped to the student." },
          { path: "lib/db/queries/visibleSubjects.ts", desc: "Returns core and chosen elective subject IDs visible in open semesters." },
          { path: "lib/db/schema/ai.ts", desc: "Defines the 10 Drizzle tables and enums for materials, pgvector chunks, tutor, and quizzes." },
          { path: "lib/db/schema/announcements.ts", desc: "Defines announcements and announcement_reads tables plus announcement kind enum." },
          { path: "lib/db/schema/assignments.ts", desc: "Defines assignments, assignment_divisions, assignment_marks tables and status enum." },
          { path: "lib/db/schema/college.ts", desc: "Defines departments, programs, and divisions tables with semester and year checks." },
          { path: "lib/db/schema/common.ts", desc: "Defines shared created_at/updated_at timestamps and custom Postgres tsvector column type." },
          { path: "lib/db/schema/index.ts", desc: "Re-exports all Drizzle schema tables, enums, and relations from one file." },
          { path: "lib/db/schema/limits.ts", desc: "Defines the rate_limits table storing fixed-window request counters in Postgres." },
          { path: "lib/db/schema/notes.ts", desc: "Defines private notes (with tsvector search column) and note_links tables." },
          { path: "lib/db/schema/people.ts", desc: "Defines users, students, student_electives, and faculty_teaching tables and enums." },
          { path: "lib/db/schema/push.ts", desc: "Defines push_subscriptions and push_log tables plus Web Push kind enum." },
          { path: "lib/db/schema/relations.ts", desc: "Defines Drizzle ORM relations connecting college, syllabus, users, notes, assignments, and push." },
          { path: "lib/db/schema/syllabus.ts", desc: "Defines subjects, program_subjects, units, and topics tables with order constraints." },
          { path: "lib/db/seed/data/csit-subjects.json", desc: "Lists RGPV CSIT core subjects and elective groups across semesters three through eight." },
          { path: "lib/db/seed/data/units-topics.json", desc: "Stores official RGPV Sem 5 units/topics (8 subjects) and drafted outlines for other semesters." },
          { path: "lib/db/seed/demoContent.ts", desc: "Defines sample CSIT-2 semester 5 assignments, announcements, and linked notes for seeding." },
          { path: "lib/db/seed/helpers.ts", desc: "Provides deterministic UUIDs, PRNG, production-seed guards, and 270 fake student builders." },
          { path: "lib/db/seed/index.ts", desc: "Idempotent seed script populating CSIT/CY syllabus, 270 students, and demo content." },
          { path: "lib/env.ts", desc: "Validates and exports parsed server environment variables at module startup." },
          { path: "lib/envSchema.test.ts", desc: "Unit tests verifying env defaults, domain normalization, optional blanks, and error messages." },
          { path: "lib/envSchema.ts", desc: "Zod schema validating required and optional environment variables for database, auth, storage, push." },
          { path: "lib/offline/cache.ts", desc: "Clears cached student pages and offline drafts on sign-out or student switch." },
          { path: "lib/offline/idb.ts", desc: "Zero-dependency IndexedDB store queuing offline note edits with revision checks." },
          { path: "lib/offline/sync.ts", desc: "Sequential offline note sync runner with Web Locks and conflict-copy handling." },
          { path: "lib/progress/class.ts", desc: "Computes aggregated class progress totals, unit averages, and band counts for teachers." },
          { path: "lib/progress/index.test.ts", desc: "Unit tests verifying topic coverage, unit, subject, semester percentages, and status bands." },
          { path: "lib/progress/index.ts", desc: "Single source of truth computing topic coverage, quiz weighting, and status bands." },
          { path: "lib/push/announcements.ts", desc: "Sends announcement push alerts to active students with announcement pushes enabled." },
          { path: "lib/push/config.ts", desc: "Reads VAPID keys from env and configures web-push on the server once." },
          { path: "lib/push/reminders.test.ts", desc: "Unit tests for IST deadline windows, payload builders, cron auth, and deduplication." },
          { path: "lib/push/reminders.ts", desc: "Runs 2-day/today deadline reminders and new-assignment or status-marked push helpers." },
          { path: "lib/push/send.ts", desc: "Sends Web Push notifications to a student's devices and removes expired 404/410 endpoints." },
          { path: "lib/rateLimit.ts", desc: "Fixed-window Postgres rate limiter hashing subjects for auth, notes, and pushes." },
          { path: "lib/storage/objects.ts", desc: "Checks uploaded object headers, verifies PDF magic bytes, and deletes files." },
          { path: "lib/storage/presign.ts", desc: "Builds presigned upload and download URLs for private Neon object storage." },
          { path: "lib/storage/signer.ts", desc: "Minimal AWS SigV4 URL signer for S3-compatible private object storage." },
          { path: "lib/storage/validation.ts", desc: "Validates PDF file names, sizes, and storage keys for announcements and materials." },
          { path: "lib/utils.test.ts", desc: "Unit tests verifying the Tailwind cn helper merges classes and skips falsy values." },
          { path: "lib/utils.ts", desc: "Re-exports the cn CSS class-merging utility from the cn package." }
        ]
      },
      {
        id: "root",
        name: "Root & config",
        defaultOpen: true,
        files: [
          { path: ".env.example", desc: "Template listing required and optional environment variable names without real secrets." },
          { path: ".gitattributes", desc: "Enforces LF text line endings and marks binary image, video, and font assets." },
          { path: ".gitignore", desc: "Excludes build output, logs, .env* secrets, and local reference images from Git." },
          { path: ".prettierignore", desc: "Lists build folders, lockfiles, migrations, and markdown files skipped by Prettier formatting." },
          { path: ".prettierrc.json", desc: "Prettier formatting rules: double quotes, semicolons, 100-column lines, and Tailwind class sorting." },
          { path: "AGENTS.md", desc: "Project handbook covering architecture, tech stack, domain rules, formulas, and AI guardrails." },
          { path: "CLAUDE.md", desc: "Orchestrator playbook for planning tasks, spawning Gemini or Claude workers, and reviewing PRs." },
          { path: "HANDOFF.md", desc: "Snapshot of live deployment, working screens, database state, and open next steps." },
          { path: "NOTES.md", desc: "Running log of project decisions, scope changes, database setup, and UI feedback." },
          { path: "README.md", desc: "Repository introduction explaining Weave, linking key docs, and pointing to agent handbooks." },
          { path: "WORKER_RULES.md", desc: "Rules for worker agents covering worktree location, allowed files, measurements, and REPORT.md." },
          { path: "components.json", desc: "shadcn/ui configuration setting Base UI style, Tailwind CSS path, and @/* aliases." },
          { path: "drizzle.config.ts", desc: "Drizzle Kit config pointing migrations at lib/db/schema while ignoring auth schema." },
          { path: "eslint.config.mjs", desc: "ESLint config enforcing Next.js rules, strict TypeScript (no any), and Prettier formatting." },
          { path: "next.config.ts", desc: "Next.js 16 config enabling cache components, partial prefetching, and Turbopack CSS loading." },
          { path: "package.json", desc: "Project manifest defining npm scripts, Node 24 engine, and app/test dependencies." },
          { path: "playwright.config.ts", desc: "Playwright E2E configuration testing mobile and desktop viewports against local dev server." },
          { path: "proxy.ts", desc: "Next.js 16 request proxy enforcing role cookies for student, faculty, and admin routes." },
          { path: "spawn.sh", desc: "Bash script creating task worktrees with node_modules junctions and launching workers." },
          { path: "tsconfig.json", desc: "TypeScript strict compiler settings with bundler module resolution and @/* path alias." },
          { path: "vitest.config.ts", desc: "Vitest unit test configuration running in Node with @ alias support." },
          { path: "watch.sh", desc: "Bash dashboard checking worker status, file scope compliance, retries, and worktree cleanup." }
        ]
      },
      {
        id: "docs",
        name: "docs/",
        defaultOpen: false,
        files: [
          { path: "docs/PROJECT_OVERVIEW.md", desc: "Explains Weave's goals, CSIT/CY branch layout, user roles, core screens, and future features." },
          { path: "docs/admin.md", desc: "Documents admin setup, session rules, CSV import formats, and admin screen behaviour." },
          { path: "docs/ai.md", desc: "Documents the built AI tutor, practice quizzes, PDF ingestion, limits, and open checks." },
          { path: "docs/architecture.md", desc: "Diagrams system layers, request flows, technical decisions, and Vercel plus Neon deployment." },
          { path: "docs/changes/2026-11-23-ai-groq-gemini.md", desc: "Change log recording choice of Groq primary chat and Gemini embeddings fallback." },
          { path: "docs/changes/2026-11-23-csit-syllabus.md", desc: "Change log for adding RGPV CSIT subjects, elective groups, and enrollment format." },
          { path: "docs/changes/2026-11-23-mvp-scope.md", desc: "Change log narrowing v1 scope to core student screens, CSIT/CY, and push." },
          { path: "docs/changes/2026-11-23-project-reset-docs.md", desc: "Change log for initial repo setup with handbooks, workflow scripts, and project docs." },
          { path: "docs/changes/2026-11-23-scaffold-and-neon.md", desc: "Change log for Next.js scaffold and Neon Postgres, auth, storage, and env validation." },
          { path: "docs/changes/2026-11-24-b1-real-signin.md", desc: "Change log for adding Neon Auth email code sign-in gated by student list." },
          { path: "docs/changes/2026-11-24-b2-push-backend.md", desc: "Change log for Web Push subscriptions, server sender, and service worker push handlers." },
          { path: "docs/changes/2026-11-24-core-screens.md", desc: "Change log for shipping all core student screens, schema, seed data, and PWA." },
          { path: "docs/changes/2026-11-24-login-code-push-ui.md", desc: "Change log for two-step email code login UI and push notification settings toggles." },
          { path: "docs/changes/2026-12-23-faculty-app.md", desc: "Change log for the faculty app, marking, announcements, and PDF attachments." },
          { path: "docs/changes/2026-12-23-release-and-docs.md", desc: "Change log for releasing the teacher app, graph progress, Warm Charcoal palette, and docs." },
          { path: "docs/changes/2026-12-24-ai-features.md", desc: "Change log summarizing the teacher materials, AI tutor, and practice quiz build." },
          { path: "docs/changes/2026-12-25-admin-app.md", desc: "Change log for the admin app, CSV importers, rate limits, and faculty phone fixes." },
          { path: "docs/changes/2026-12-25-student-finish.md", desc: "Change log for onboarding, electives in Profile, offline note sync, and k6/E2E tests." },
          { path: "docs/changes/2026-12-26-integration-and-note-fixes.md", desc: "Change log for merging AI, admin, and student-finish branches plus note editor fixes." },
          { path: "docs/database_schema.md", desc: "Documents v1 Postgres tables, relations, indexes, privacy boundaries, and seed strategy." },
          { path: "docs/design_system.md", desc: "Documents color, type, and motion tokens, UI components, and built screen status." },
          { path: "docs/pwa.md", desc: "Details the PWA manifest, service worker caching rules, offline page, and Web Push." },
          { path: "docs/requirements.md", desc: "Lists functional and non-functional requirements for auth, syllabus, notes, assignments, and PWA." },
          { path: "docs/roadmap.md", desc: "Breaks the build into Phases 0 through 5 from setup to final deliverables." },
          { path: "docs/scalability.md", desc: "Explains Neon pooling, hot-query indexes, Next.js caching, AI quotas, and k6 load testing." },
          { path: "docs/testing.md", desc: "Defines unit, integration, E2E, visual, and load testing plans and acceptance criteria." }
        ]
      },
      {
        id: "tasks",
        name: "tasks/",
        defaultOpen: false,
        files: [
          { path: "tasks/BACKEND_START_HERE.md", desc: "Step-by-step setup guide and copy-paste prompt for teammates starting backend tasks." },
          { path: "tasks/_TEMPLATE.md", desc: "Frontmatter and section template used to write new worker task specifications." },
          { path: "tasks/ai9-docs.md", desc: "Task spec aligning AI docs, schema docs, and env comments with the built AI code." },
          { path: "tasks/b3-push-reminders.md", desc: "Task spec for deadline reminder cron, new-assignment/mark push helpers, and push_log deduplication." },
          { path: "tasks/f1-faculty-signin.md", desc: "Task spec for faculty sign-in and teaching scope." },
          { path: "tasks/f2-faculty-assignments.md", desc: "Task spec for teacher assignment management and paper marking." },
          { path: "tasks/g1b-graph-canvas.md", desc: "Task spec for the desktop Obsidian-style pan/zoom graph canvas." },
          { path: "tasks/s1-sem5-syllabus.md", desc: "Task spec for seeding official Sem 5 RGPV CSIT units and topics." },
          { path: "tasks/s2-sem5-pyqs.md", desc: "Task spec for Sem 5 previous-year RGPV exam questions." }
        ]
      },
      {
        id: "public",
        name: "public/",
        defaultOpen: false,
        files: [
          { path: "public/deck/index.html", desc: "Standalone animated pitch deck presenting Weave with GSAP and keyboard slide controls." },
          { path: "public/er/index.html", desc: "Interactive Chen-notation ER diagram page with GSAP intro, guided tour, and entity details." },
          { path: "public/sw.js", desc: "Service worker (weave-v5) caching assets, saving core pages after sign-in, and showing Web Push." }
        ]
      },
      {
        id: "design",
        name: "design/",
        defaultOpen: false,
        files: [
          { path: "design/README.md", desc: "Guide explaining the design/ folders and mapping local reference screenshots to components." },
          { path: "design/ui-kit/index.html", desc: "Standalone HTML design kit previewing Weave tokens, components, motion, and phone screens." }
        ]
      },
      {
        id: "e2e",
        name: "e2e/",
        defaultOpen: false,
        files: [
          { path: "e2e/smoke.spec.ts", desc: "Playwright smoke test checking login, home, and safe target guards." },
          { path: "e2e/staff.spec.ts", desc: "Playwright tests covering faculty and admin flows." },
          { path: "e2e/student.spec.ts", desc: "Playwright student end-to-end test covering sign-in, offline note sync, delete, and sign-out." }
        ]
      },
      {
        id: "tests",
        name: "tests/",
        defaultOpen: false,
        files: [
          { path: "tests/load/makeSessions.ts", desc: "Generates signed student session cookies locally for k6 load testing." },
          { path: "tests/load/student-flow.js", desc: "k6 load-test script simulating student page traffic up to 200 virtual users." }
        ]
      }
    ]
  },

  startHere: {
    steps: [
      {
        tag: "Clone",
        title: "Get the repo",
        text: "Clone https://github.com/adarzhpathade/weave.git or use the setup prompt in tasks/BACKEND_START_HERE.md.",
        code: "git clone https://github.com/adarzhpathade/weave.git"
      },
      {
        tag: "Install",
        title: "Install packages",
        text: "Make sure Node 22+ (Node 24 in package.json) is installed, then install dependencies.",
        code: "npm install"
      },
      {
        tag: "Env file",
        title: "Add .env.local privately",
        text: "Ask Adarsh on DM for your .env.local file. It points to your dev database branch. Never commit or share it.",
        code: "git check-ignore .env.local"
      },
      {
        tag: "Run",
        title: "Start the local app",
        text: "Launch the Next.js dev server on localhost:3000 and sign in with demo.student@weave.test.",
        code: "npm run dev"
      },
      {
        tag: "Git + PR",
        title: "One branch per task",
        text: "Never commit directly to main. Work on a feature branch, pass checks, open a PR, and Adarsh reviews and merges it.",
        code: "git checkout -b feat/your-task-name"
      }
    ],
    mustRead: [
      {
        path: "AGENTS.md",
        label: "AGENTS.md",
        note: "Architecture, domain rules, progress formula, and non-negotiable rules."
      },
      {
        path: "tasks/BACKEND_START_HERE.md",
        label: "tasks/BACKEND_START_HERE.md",
        note: "Windows + Antigravity setup, GitHub CLI login, and backend task order."
      }
    ]
  },

  glossary: [
    {
      term: "PWA",
      meaning: "Progressive Web App: a site students install to their phone home screen that works full-screen and offline."
    },
    {
      term: "Server Component",
      meaning: "A React component that runs only on the server so it queries Postgres directly without sending DB code to browsers."
    },
    {
      term: "Server action",
      meaning: "A \"use server\" function called from client components to validate inputs with Zod and write to Postgres."
    },
    {
      term: "Drizzle",
      meaning: "Our TypeScript ORM that defines Postgres tables in code and builds type-safe SQL queries and migrations."
    },
    {
      term: "Neon",
      meaning: "Our serverless Postgres host (in Singapore) that also gives teammates isolated database branches and email OTP auth."
    },
    {
      term: "VAPID / Web Push",
      meaning: "Public/private key standard allowing the server to send deadline alerts straight to subscribed student devices."
    },
    {
      term: "Cron",
      meaning: "A scheduled HTTP job that runs on a timer to trigger due-soon assignment reminder pushes."
    },
    {
      term: "PR",
      meaning: "Pull Request on GitHub to review, run checks, and merge a task branch into main."
    },
    {
      term: "Zod",
      meaning: "A TypeScript validation library checking every server action input and environment variable at runtime."
    },
    {
      term: "Proxy (proxy.ts)",
      meaning: "Next.js 16's request gatekeeper (replacing middleware) that enforces session cookies on protected routes."
    }
  ]
};

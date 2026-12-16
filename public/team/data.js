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
      "Where Weave stands, how each part works, and what every file in the repo does. This version: Semester 5 (RGPV), mock data.",
    department: "Team DevZ · CSIT Department",
    lastUpdated: "16 Dec 2026",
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
    checksNote: "Checks at last merge: typecheck, lint, 70 Vitest tests, and production build pass."
  },

  areas: [
    {
      key: "done",
      label: "Done",
      items: [
        { title: "Sign-in with email code", note: "Neon Auth 6-digit code, student-list gate, demo login" },
        { title: "Home", note: "Dark Due Next card, calm countdown, Sem 5 progress, this week, keep writing" },
        { title: "Menu and bell panel", note: "Expanding rectangle menu, theme switch, full-screen bell panel" },
        { title: "Subjects to units and topics", note: "Stacked cards, unit progress bars, covered topics" },
        { title: "Notes", note: "Full-width variable cards, 2-col desktop studio with toolbar, split view & TOC" },
        { title: "Assignments", note: "Pending/marked list, calendar view, detail sheet" },
        { title: "Profile", note: "Account details, notification switches, sign out" },
        { title: "Graph", note: "Interactive SVG tree with notes shown as diamonds" },
        { title: "PWA install and offline page", note: "Manifest, icons, service worker, /offline fallback" },
        { title: "Push subscriptions and Remind me", note: "Save/remove device keys, VAPID sender, Profile toggle" },
        { title: "Deadline reminders (PR #17)", note: "Due in 2 days / today cron, new assignment, status marked" },
        { title: "Official Sem 5 syllabus (PR #25)", note: "RGPV units and topics across all 8 Sem 5 CSIT subjects" },
        { title: "Light / dark theme switch", note: "Nav pill toggle with circle reveal and localStorage persistence" },
        { title: "Interactive ER diagram (PR #28)", note: "Chen-notation 8-entity diagram and guided tour at /er/index.html" }
      ]
    },
    {
      key: "in_progress",
      label: "In progress",
      items: [
        { title: "Desktop responsiveness", note: "Menu & Notes done; Subjects, Assignments, Profile, Graph next" },
        { title: "Sem 5 PYQs (PR #27)", note: "Farhin: s2 table, seed data, and queries open for review" }
      ]
    },
    {
      key: "next",
      label: "Next",
      items: [
        { title: "Onboarding confirm", note: "Confirm your department list details on first sign-in" },
        { title: "Install button in Profile", note: "Guided install action inside Profile settings" },
        { title: "Faculty panel", note: "Assignments, offline submission marking, aggregated class progress" }
      ]
    },
    {
      key: "later",
      label: "Later",
      items: [
        { title: "Other semesters and switcher", note: "This version is Sem 5 only; the switcher is visual today" },
        { title: "Admin import", note: "CSV import of real student list and syllabus (mock data for now)" },
        { title: "Materials", note: "Faculty uploads to Neon object storage and student view" },
        { title: "AI tutor", note: "Answers from your notes and faculty material with citations" },
        { title: "Quizzes", note: "Practice quizzes per unit/topic feeding into the formula" },
        { title: "Advanced graph", note: "React Flow interactive layout on top of the tree" },
        { title: "Offline note editing", note: "Queue edits offline and sync back on reconnect" }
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
          status: "next",
          desc: "Teacher announcements show in the bell panel (task file coming).",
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
          status: "next",
          desc: "Demo teacher login (demo.faculty@weave.test), mock teachers for Sem 5, and a record of who teaches which subject in which division.",
          file: "tasks/f1-faculty-signin.md",
          due: "2026-12-11",
          after: null
        },
        {
          id: "f2",
          title: "f2 Assignments and marking",
          status: "next",
          desc: "Teachers create, edit and delete assignments, mark each student Submitted / Late / Not submitted, and see class progress as totals only.",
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
          status: "next",
          desc: "Questions from the last 5 RGPV exams for each Sem 5 subject, each tagged to its unit, plus the table and queries.",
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
      files: ["lib/actions/auth.ts", "lib/auth/session.ts", "proxy.ts"],
      sentences: [
        "Every request starts in proxy.ts, which checks for a valid weave_session cookie and redirects signed-out visitors to /login.",
        "When a student enters their college email, lib/actions/auth.ts checks allowed domains and verifies the email belongs to an active row in the students table.",
        "Neon Auth sends a 6-digit email code; once verified, the server links the student to their user row and writes an HMAC-signed httpOnly cookie for 30 days.",
        "Only the demo email skips the email code so anyone testing the app can enter straight away."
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
      files: ["lib/progress/index.ts"],
      sentences: [
        "All progress percentages come from pure functions in lib/progress/index.ts so cards, unit bars, and the graph always match.",
        "Quizzes are not enabled yet, so a topic is covered as soon as at least one owned note links to it, and Unit % equals covered divided by total.",
        "Every percentage maps to a named status band (Not started 0%, Low 1–39%, In progress 40–75%, Mastered > 75%) so progress never relies on color alone."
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
      files: ["lib/actions/notes.ts", "lib/db/queries/notes.ts", "components/notes/markdown.tsx"],
      sentences: [
        "Notes are private to their owner and stored as Markdown in Postgres with a generated tsvector column for full-text search.",
        "The editor auto-saves 800 ms after typing stops via lib/actions/notes.ts, while note_links records links to syllabus topics and other owned notes.",
        "In preview mode, components/notes/markdown.tsx renders safe React elements (no raw HTML) and turns [[Note title]] into clickable note links.",
        "Linked notes show reverse references under Also linked from, and linked topics mark themselves covered on Subjects and Graph."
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
      files: ["app/manifest.ts", "public/sw.js", "app/layout.tsx"],
      sentences: [
        "The web manifest in app/manifest.ts and icons in app/layout.tsx configure Weave as an installable standalone app on Android and iOS.",
        "In production builds, public/sw.js serves static assets cache-first, page routes network-first, and /offline when disconnected.",
        "Static folders inside public/ (such as /deck/index.html and /team/index.html) skip the login check in proxy.ts.",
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
          { path: "app/(app)/[...soon]/page.tsx", desc: "Placeholder page for unbuilt routes with a link back to Home." },
          { path: "app/(app)/assignments/page.tsx", desc: "Loads the student's assignments and marks, then renders the assignments screen." },
          { path: "app/(app)/graph/page.tsx", desc: "Loads one subject's syllabus tree and linked notes for the graph screen." },
          { path: "app/(app)/home/page.tsx", desc: "Checks session, fetches dashboard items, and renders the student Home screen." },
          { path: "app/(app)/layout.tsx", desc: "Verifies the student session, loads notifications, and wraps screens in AppShell." },
          { path: "app/(app)/notes/[noteId]/page.tsx", desc: "Validates the note ID, loads that note, and renders the editor." },
          { path: "app/(app)/notes/new/page.tsx", desc: "Opens a blank note editor, optionally pre-linked to a chosen syllabus topic." },
          { path: "app/(app)/notes/page.tsx", desc: "Loads the student's private notes, optionally filtered by topic, into NotesScreen." },
          { path: "app/(app)/profile/page.tsx", desc: "Checks session, fetches account and notification settings, and renders ProfileScreen." },
          { path: "app/(app)/subjects/[subjectId]/page.tsx", desc: "Validates the subject ID and loads its units, topics, and note counts." },
          { path: "app/(app)/subjects/page.tsx", desc: "Fetches the student's current-semester subjects and progress percentages for SubjectsScreen." },
          { path: "app/(public)/login/CodeStep.tsx", desc: "Client form for typing, verifying, and resending the 6-digit email sign-in code." },
          { path: "app/(public)/login/EmailStep.tsx", desc: "Client form that checks college email and requests a code or demo login." },
          { path: "app/(public)/login/LoginClient.tsx", desc: "Manages switching between the email entry step and the 6-digit code step." },
          { path: "app/(public)/login/page.tsx", desc: "Dark-themed sign-in page showing the Weave header and interactive login form." },
          { path: "app/api/cron/push-reminders/route.ts", desc: "Cron GET endpoint protected by CRON_SECRET triggering due-soon assignment push reminders." },
          { path: "app/apple-icon.tsx", desc: "Generates the 180x180 PNG Apple touch icon using Next.js ImageResponse." },
          { path: "app/globals.css", desc: "Defines Tailwind CSS 4 color, type, radius, and motion tokens plus styles." },
          { path: "app/icon.tsx", desc: "Dynamically generates 192 px, 512 px, and maskable PNG app icons." },
          { path: "app/layout.tsx", desc: "Root layout loading Urbanist and JetBrains Mono fonts, PWA metadata, and service worker." },
          { path: "app/manifest.ts", desc: "Exports the PWA manifest with app name, standalone display, colors, and icons." },
          { path: "app/offline/page.tsx", desc: "Branded fallback page shown when a route is uncached and offline." },
          { path: "app/page.tsx", desc: "Checks the session cookie and redirects to Home or Login." }
        ]
      },
      {
        id: "components",
        name: "components/",
        defaultOpen: true,
        files: [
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
          { path: "components/graph/GraphError.tsx", desc: "Error alert card for the graph screen with a retry button." },
          { path: "components/graph/GraphScreen.tsx", desc: "Interactive subject-to-notes SVG tree with mode toggle, subject chips, and detail bar." },
          { path: "components/graph/GraphSkeleton.tsx", desc: "Loading skeleton matching the graph header, subject chips, and tree layout." },
          { path: "components/graph/layout.ts", desc: "Computes node coordinates and curved SVG paths for subjects, units, topics, and notes." },
          { path: "components/graph/types.ts", desc: "TypeScript types for graph subjects, units, topics, notes, and view data." },
          { path: "components/home/Countdown.tsx", desc: "Minute-precision calm countdown synced from server time for the Home Due Next card." },
          { path: "components/home/HomeError.tsx", desc: "Error alert card for the Home screen with a retry button." },
          { path: "components/home/HomeScreen.tsx", desc: "Card-based student Home screen: dark Due Next hero, Sem 5 progress, This Week, Keep Writing." },
          { path: "components/home/HomeSkeleton.tsx", desc: "Loading skeleton matching the 4-card Home layout." },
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
          { path: "components/notes/NoteEditorScreen.tsx", desc: "2-column desktop note studio with auto-save, top toolbar, Write/Split/Preview, and right TOC." },
          { path: "components/notes/NotesError.tsx", desc: "Error alert card for the notes list or editor with retry button." },
          { path: "components/notes/NotesScreen.tsx", desc: "Full-width variable-size bento notes screen with search, status/subject filters, and topic chips." },
          { path: "components/notes/icons.tsx", desc: "Inline SVG icons for book, link, back arrow, more menu, and close." },
          { path: "components/notes/markdown.tsx", desc: "Safe React Markdown previewer supporting headings, bullets, code, and wiki-style note links." },
          { path: "components/notes/styles.ts", desc: "Class-joining helper and shared compact pill button styles for notes screens." },
          { path: "components/notes/time.ts", desc: "Formats a note's updated timestamp into relative text like Yesterday or 2h ago." },
          { path: "components/notes/types.ts", desc: "TypeScript types for note chips, list items, editor data, and note actions." },
          { path: "components/profile/ProfileError.tsx", desc: "Error alert card shown when Profile fails to load, with retry button." },
          { path: "components/profile/ProfileScreen.tsx", desc: "Profile screen showing student account rows, optimistic notification toggles, and sign out." },
          { path: "components/profile/ProfileSkeleton.tsx", desc: "Loading skeleton matching the Profile header, account rows, and notification switches." },
          { path: "components/profile/types.ts", desc: "TypeScript types for student profile data, notification preferences, and profile actions." },
          { path: "components/pwa/AppIconArt.tsx", desc: "Renders the Weave wave mark on lime background for generated app icons." },
          { path: "components/pwa/PushToggle.tsx", desc: "Switch row in Profile to enable or disable Web Push on this device." },
          { path: "components/pwa/ServiceWorkerRegister.tsx", desc: "Registers /sw.js in production so hot reload is never cached during development." },
          { path: "components/pwa/brand.ts", desc: "Brand hex colors and icon sizes shared by the manifest and icon generators." },
          { path: "components/pwa/usePush.ts", desc: "Client hook checking browser support, iOS install state, and Web Push subscriptions." },
          { path: "components/subjects/SubjectDetailScreen.tsx", desc: "Subject detail screen with colored hero stats, collapsible units, and topic links." },
          { path: "components/subjects/SubjectsError.tsx", desc: "Error alert card shown when Subjects or a subject fails to load." },
          { path: "components/subjects/SubjectsScreen.tsx", desc: "Subjects screen with core/elective filters, search, and overlapping expandable subject cards." },
          { path: "components/subjects/SubjectsSkeleton.tsx", desc: "Loading skeletons for both the Subjects card stack and Subject detail screen." },
          { path: "components/subjects/format.ts", desc: "Helpers for subject card colors, kind labels, percentage clamping, and status bands." },
          { path: "components/subjects/icons.tsx", desc: "Inline SVG icons for checkmarks and back arrows in subject screens." },
          { path: "components/subjects/types.ts", desc: "TypeScript types for subject cards, units, topics, and subject detail data." },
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
          { path: "lib/actions/auth.test.ts", desc: "Unit tests for email code sign-in, demo sign-in, and sign-out actions." },
          { path: "lib/actions/auth.ts", desc: "Server actions for requesting email codes, verifying codes, demo login, and sign-out." },
          { path: "lib/actions/notes.ts", desc: "Server actions to save, delete, and link or unlink student notes and topics." },
          { path: "lib/actions/notifications.ts", desc: "Server action marking all visible unread announcements as read for the student." },
          { path: "lib/actions/profile.ts", desc: "Server action saving a student's three notification preference switches to Postgres." },
          { path: "lib/actions/push.test.ts", desc: "Unit tests for push subscription actions, VAPID lookup, and push notification sending." },
          { path: "lib/actions/push.ts", desc: "Server actions to save or remove push subscriptions and return the VAPID key." },
          { path: "lib/actions/types.ts", desc: "Shared ActionResult and ActionError TypeScript types for server actions." },
          { path: "lib/auth/cookie.test.ts", desc: "Unit tests for signing, verifying, expiring, and validating session cookie tokens." },
          { path: "lib/auth/cookie.ts", desc: "Signs and verifies HMAC-SHA256 weave_session cookie tokens with 30-day expiry." },
          { path: "lib/auth/server.ts", desc: "Configures Neon Auth and wraps email OTP sending and verification helpers." },
          { path: "lib/auth/session.ts", desc: "Manages the httpOnly session cookie and loads the active student per request." },
          { path: "lib/db/index.ts", desc: "Creates the Drizzle ORM client connected to Neon Postgres over HTTP." },
          { path: "lib/db/migrations/0000_vengeful_sunspot.sql", desc: "Initial SQL migration creating all database enums, tables, indexes, and constraints." },
          { path: "lib/db/migrations/meta/0000_snapshot.json", desc: "Drizzle schema snapshot JSON recording columns, keys, and indexes for migration 0000." },
          { path: "lib/db/migrations/meta/_journal.json", desc: "Drizzle migration journal tracking applied SQL migrations and timestamps." },
          { path: "lib/db/queries/assignments.ts", desc: "Loads division assignments, faculty marks, and remarks scoped to the student." },
          { path: "lib/db/queries/graph.ts", desc: "Loads one subject's syllabus tree, linked notes, and note-to-note links for Graph." },
          { path: "lib/db/queries/home.ts", desc: "Loads student Home data: next deadline, this week, last note, and unread count." },
          { path: "lib/db/queries/index.ts", desc: "Re-exports home, notification, student, and push database query functions and types." },
          { path: "lib/db/queries/notes.ts", desc: "Loads private notes list, editor content, backlinks, and linkable topics or notes." },
          { path: "lib/db/queries/notifications.ts", desc: "Loads announcements and recent marks for the bell panel and marks announcements read." },
          { path: "lib/db/queries/profile.ts", desc: "Loads the active student's profile fields, division, semester, and notification switches." },
          { path: "lib/db/queries/push.ts", desc: "Database helpers to upsert, delete, query, and update student Web Push subscriptions." },
          { path: "lib/db/queries/students.ts", desc: "Looks up active students by email and links student rows to user IDs." },
          { path: "lib/db/queries/subjects.ts", desc: "Loads semester subjects or one subject's units and topics with coverage percentages." },
          { path: "lib/db/queries/visibleSubjects.ts", desc: "Returns core and chosen elective subject IDs visible in open semesters." },
          { path: "lib/db/schema/announcements.ts", desc: "Defines announcements and announcement_reads tables plus announcement kind enum." },
          { path: "lib/db/schema/assignments.ts", desc: "Defines assignments, assignment_divisions, assignment_marks tables and status enum." },
          { path: "lib/db/schema/college.ts", desc: "Defines departments, programs, and divisions tables with semester and year checks." },
          { path: "lib/db/schema/common.ts", desc: "Defines shared created_at/updated_at timestamps and custom Postgres tsvector column type." },
          { path: "lib/db/schema/index.ts", desc: "Re-exports all Drizzle schema tables, enums, and relations from one file." },
          { path: "lib/db/schema/notes.ts", desc: "Defines private notes (with tsvector search column) and note_links tables." },
          { path: "lib/db/schema/people.ts", desc: "Defines users, students, and student_electives tables plus role and status enums." },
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
          { path: "lib/progress/index.test.ts", desc: "Unit tests verifying topic coverage, unit, subject, semester percentages, and status bands." },
          { path: "lib/progress/index.ts", desc: "Single source of truth computing topic coverage, progress percentages, and status bands." },
          { path: "lib/push/config.ts", desc: "Reads VAPID keys from env and configures web-push on the server once." },
          { path: "lib/push/reminders.test.ts", desc: "Unit tests for IST deadline windows, payload builders, cron auth, and deduplication." },
          { path: "lib/push/reminders.ts", desc: "Runs 2-day/today deadline reminders and new-assignment or status-marked push helpers." },
          { path: "lib/push/send.ts", desc: "Sends Web Push notifications to a student's devices and removes expired 404/410 endpoints." },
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
          { path: "proxy.ts", desc: "Next.js 16 request proxy enforcing weave_session on app routes while skipping static files." },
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
          { path: "docs/ai.md", desc: "Plans Phase 4 AI tutor and quizzes using Groq, Gemini embeddings, and RAG." },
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
          { path: "tasks/b3-push-reminders.md", desc: "Task spec for deadline reminder cron, new-assignment/mark push helpers, and push_log deduplication." }
        ]
      },
      {
        id: "public",
        name: "public/",
        defaultOpen: false,
        files: [
          { path: "public/deck/index.html", desc: "Standalone animated pitch deck presenting Weave with GSAP and keyboard slide controls." },
          { path: "public/er/index.html", desc: "Interactive Chen-notation ER diagram page with GSAP intro, guided tour, and entity details." },
          { path: "public/sw.js", desc: "Service worker caching assets cache-first, pages network-first with /offline, and showing Web Push." }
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
          { path: "e2e/smoke.spec.ts", desc: "Playwright smoke test checking the home route loads and shows the Weave heading." }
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

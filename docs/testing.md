# Test plan

## Levels
| Level | Tool | What |
|---|---|---|
| Unit | Vitest | `lib/progress` formula, Zod schemas, elective validation & onboarding gate (`lib/actions/onboarding.test.ts`), note save/conflict/replay (`lib/actions/notes.test.ts`, `lib/offline/sync.test.ts`), announcement notification filter (`lib/push/announcements.test.ts`), rate limiting (`lib/rateLimit.test.ts`) |
| Integration | Vitest + Neon test branch | Server actions with guards (student can't read others' notes, future semester locked) |
| E2E | Playwright | Main flows on mobile (390×844) and desktop (1440×900) in `e2e/smoke.spec.ts` and `e2e/student.spec.ts`. Target refuses `weave-sigma-sepia.vercel.app` and `*.vercel.app` (`e2e/helpers.ts`). Uses `E2E_BASE_URL` when provided (without starting `webServer`), else `http://localhost:3000` |
| Visual | Playwright screenshots | Each screen vs. approved reference / baseline |
| Accessibility | axe (Playwright) | No serious violations per screen |
| Performance | Lighthouse (mobile) | Budgets from `AGENTS.md` §7 |
| PWA | Lighthouse + real devices | Install, offline, push on Android + iOS |
| Load | k6 | `tests/load/makeSessions.ts` (signs student cookies into git-ignored `tests/load/sessions.json`) + `tests/load/student-flow.js` (`SMOKE=1` 5 VUs/30 s, default 0→200 VUs over 2 m + hold 5 m, `p95 < 800 ms`, `errors < 1%`). Both refuse `*.vercel.app` |

## Test cases (to be expanded per feature)
| ID | Req | Case | Expected |
|---|---|---|---|
| TC-1 | FR-1.1 | Sign in with an email that is not on the student list | Signed out with "Ask your department to add you" |
| TC-2 | FR-1.2 | First sign-in of a listed student | Onboarding shows their list details; after it, Home |
| TC-3 | FR-3.1 | Select a future semester | Disabled with lock icon |
| TC-4 | FR-5.2 | Type in a note, wait 2 s | "Saved" shown; reload keeps text |
| TC-5 | NFR-5 | Student A requests student B's note ID | Not found / forbidden |
| TC-6 | FR-4.1 | CY student opens Subjects | Sees CY's plan (extra subjects, shifted semesters), not CSIT's |
| TC-7 | FR-4.2 | Write the first note on a topic | Topic becomes covered; unit, subject and semester % rise |
| TC-8 | FR-6.3 | Assignment due in 2 days | One push notification received (installed app), not repeated |
| TC-9 | FR-6.1 | CSIT-1 student opens Assignments | Sees only assignments for CSIT-1 |
| TC-10 | FR-8.2 | Go offline, open Home | Last data or branded offline page |
| TC-11 | NFR-2 | k6 200 VUs | p95 < 800 ms, errors < 1% |
| TC-12 | FR-1.3 | Sem 5 student picks "Artificial Intelligence" as open elective | Subjects shows AI, not Cyber Security or Web Technology |
| TC-13 | FR-5.3 | Edit a note offline, reconnect, reload | Shows `"Saved on this device"` offline, syncs on reconnect (`"Saved"`), persists after reload |
| TC-14 | NFR-5 | Sign out after viewing student pages | Student page cache (`weave-*-shell` excluding `/offline`) and offline note queue cleared |

## Results
not run yet

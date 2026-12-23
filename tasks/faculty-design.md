# Faculty app — design brief (every UI task reads this)

**Idea:** the teacher side is the same product as the student side, seen from the front of the classroom. Same paper
background, same Urbanist headlines, same pill. The student app asks "what's due?"; the teacher app asks "what's left to
mark?". A teacher has 30 seconds between lectures and a pile of paper: every screen has ONE obvious next action.

## Sources of truth
`design/ui-kit/index.html`, `app/globals.css` tokens, and these live components (copy their class patterns exactly):
`components/home/HomeScreen.tsx` (header row, greeting, dark hero card), `components/subjects/SubjectsScreen.tsx`
(filter chips, search, pastel cards), `components/subjects/SubjectDetailScreen.tsx` (pastel hero, stat pairs, unit bars),
`components/assignments/*` (StatusChip, sheet/dialog, List/Calendar toggle), `components/profile/ProfileScreen.tsx` (hairline rows).

## User's style rules (hard)
- Titles: ink + grey word. Never italic, never coloured, no mixed weights inside a title.
- **Hairlines, not white card boxes.** Sections are separated by 1px `border-line` and space. Filled surfaces are reserved
  for: ONE dark hero per screen, pastel subject cards/heroes, sheets/dialogs, inputs. No white card grids.
- No playful shapes, stickers, gradients, glass, emoji or icon-in-a-circle feature rows. No sidebar, no tab bar, no
  dashboard "KPI card" row.
- Status is always colour + word. Lime = submitted, amber = late, red = not submitted, outline = not marked.
- Numbers: Urbanist 800, `tabular-nums`. Labels/meta: JetBrains Mono, uppercase, `text-label`/`text-mono`, `text-muted`.
- Only tokens. No hex, no arbitrary `[...]` values, no inline styles except `--n` steps and bar widths in %.
- Never pass custom text-size tokens through `cn()` next to a colour (it drops one). Use plain strings or `cx` from
  `components/assignments/classes.ts`.

## Layout
- **Phone 390 (primary for marking):** one column, `px-4.5 pt-screen pb-screen`, gaps 16px. Touch targets ≥ 44px.
- **Desktop 1440 (primary for creating and reviewing):** `FacultyPage` container (max width token `--w-faculty` 1120px),
  centred, 40px gutters. Two columns where the screen has a main and a side: main `1fr`, side 320px (token `--cols-faculty`),
  48px gap, split by one vertical hairline. The pill floats at the bottom centre: nothing important under it.
- Tablet 768: one column, wider.
- Header row on every screen: mono label left, actions right. Then the big title. Then content.

## Motion
Existing utilities only: `animate-fade-up stagger`, `animate-lift delay-list`, `animate-grow` for bars, `animate-pop` for a
status that was just set, sheet/dialog animations. Buttons `active:scale-95`. Nothing longer than 760ms. Everything must be
visible and usable with reduced motion (globals.css already disables animations).

## Voice (simple, plain English, sentence case)
"12 papers to mark" · "All marked" · "Nothing due this week" · "Post" · "Save marks" · "You don't teach any classes yet. Ask the
department to add you." Buttons say what happens. Errors say what to do next. Never "successfully", never exclamation marks.

## States
Every screen: loading skeleton with the same layout (`skel` utility), empty (one plain sentence + the action), error
(`FacultyError` with Try again), and long content (long names truncate or wrap, 60 students, 0 students).

## Accessibility
Real buttons/links/labels, visible focus, `role="group"`/`aria-pressed` for toggles, radiogroup semantics for status choice,
`aria-live="polite"` for save results, contrast AA in light and dark, full keyboard use.

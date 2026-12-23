# Workflow and ER diagram page
- Date / tool + model / branch: 2026-12-15 / Claude Code, Opus 5.5 / main folder (uncommitted)
## What changed
- `docs/academic/diagrams/weave-flow-er.html` (new): a single page with the student workflow, the request path (behind the screens), the ER diagram of all 18 tables, and a card for each table with its columns. Built from `lib/db/schema/`.
## Design decisions
- Colours copied from `app/globals.css` (bg, surface, ink, lime, periwinkle, subject pastels); Urbanist + JetBrains Mono. Works in light and dark.
- ER table groups use the subject pastels: college `sub-4`, people `sub-1`, syllabus `sub-5`, notes `sub-2`, assignments `sub-6`, notifications `sub-3`.
- To keep the ER diagram readable it leaves out the audit links (`created_by`, `marked_by`, `author_user_id` → users) and `note_links.target_note_id`; the caption says so.
## Assumptions
- The progress formula shown is the current one, without quizzes (Phase 4).
## Not done / follow-ups
- Published privately as a claude.ai artifact; not committed yet.

## Update (same day)
- ER section redrawn in Chen notation: 12 entities (rectangles), 21 relationships (diamonds), every attribute as an oval (key underlined, `search_vector` dashed as derived, `notify` as a composite), cardinality 1 / N / M and double lines for total participation. Split into 3 parts (college + syllabus, students + notes, assignments + notifications); an entity drawn in another part is a dashed box. Added a notation key.
- The earlier table diagram is kept as "How the tables connect".
- Page is light only now (user request): fixed light tokens, header changed from dark band to white.
- Added one full ER diagram (all 12 entities, 21 relationships, every attribute) above the 3 parts; the parts stay as larger views of the same diagram.
- Added a simple ER diagram for drawing by hand (8 entities, 9 relationships, 2–3 attributes each) at the top of the ER section; simplified: Student writes Note (really User → Note).

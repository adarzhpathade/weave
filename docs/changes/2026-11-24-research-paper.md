# Research paper draft
- Date: 2026-11-24 / Claude Code (Opus 5.5) / branch: docs/handoff-2026-11-24-evening (uncommitted)

## What changed
- `docs/academic/paper/weave-paper.html`: new IEEE-style two-column paper source (11 sections, 3 SVG figures, 6 tables, 23 references).
- `docs/academic/paper/Weave-Research-Paper.pdf`: 6-page A4 PDF rendered from the HTML with Playwright Chromium.

## Design decisions
- Covers the full planned system (AI tutor, quizzes, faculty tools, offline editing). Table V marks each module as Implemented / In progress / Designed, so the paper does not claim unbuilt parts are finished.
- Evaluation results are yellow placeholders. No numbers were made up.

## Assumptions
- Authors: Team DevZ (Adarsh Pathade, Aashi Sajjan, Aashi Bindal, Farhin Khan). College, city, emails and guide name are still placeholders.

## Not done / follow-ups
- Fill in the placeholders. Run Lighthouse, k6, the SUS study and the tutor test set, then add the results.
- Re-render: `node docs/academic/paper/render.cjs docs/academic/paper/weave-paper.html docs/academic/paper/Weave-Research-Paper.pdf` (Playwright `page.pdf`, A4).

## Poster (same session)
- `docs/academic/poster/weave-poster.html`: A1 landscape poster in the app's style (Urbanist, app colour tokens, hairlines, lime accents). Sections: problem, solution, stakeholders, 5 app screenshots (reused from `public/deck/img/`), architecture, progress model, AI tutor, status, tech stack, future scope, QR codes (live app and GitHub), demo login. No guide name, as the user asked.
- `docs/academic/poster/render-poster.cjs`: renders `Weave-Poster-A1.pdf` (vector, 841 × 594 mm) and `Weave-Poster-preview.png`. Needs internet for Google Fonts and the QR library from cdnjs.
- Poster v2 (technical, as the teacher asked): replaced the v1 layout. No dark footer bar. 4-column grid with 14 sections: problem, solution + objectives, stakeholders, methodology, tech stack table, system architecture, ER diagram of 12 key tables, security, screens, sign-in sequence diagram (matches `lib/actions/auth.ts`), PWA caching + push pipeline, progress algorithm with real code from `lib/progress`, RAG tutor parameters (marked planned), testing + performance. The QR codes sit inside the last column.

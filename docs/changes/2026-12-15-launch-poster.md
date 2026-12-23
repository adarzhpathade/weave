# Launch poster (big type, less crowded)
- Date / tool + model / branch: 2026-12-15 / Claude Code, Sonnet 5.5 / main folder (uncommitted)
## What changed
- `docs/academic/poster/weave-poster-launch.html` (new): A1 landscape launch-style poster, 3 panels: violet hero (Acropolis logo, "Weave" wordmark, tagline, team), three phone screenshots + QR code to the live app, black panel with 3 reasons (link notes to topics, see your progress, never miss a deadline) and 3 pills.
- `docs/academic/poster/render-launch.cjs` (new): renders the HTML to `Weave-Poster-Launch-A1.pdf` and `Weave-Poster-Launch-preview.png`.
- The old dense poster (`weave-poster.html`, `Weave-Poster-A1.pdf`) is untouched.
## Design decisions
- Smallest text is 25pt (URL under the QR code), body 30–34pt, headings 46–66pt, wordmark 262pt, for reading from a distance. About 70 words in total (the old poster had about 450).
- Poster uses its own palette (violet, lime, black, cream), not the app tokens, as the user allowed. Urbanist + JetBrains Mono.
- Removed on purpose: data model, architecture, tech stack and stats (stats were from the old seed and may be stale).
## Not done / follow-ups
- Not committed. Put the dense technical content in the report / a second poster if the guide wants it.

# Interactive ER diagram page
- Date / tool + model / branch: 2026-12-15 / Claude Code, Sonnet 5.5 / docs/er-diagram-page
## What changed
- `public/er/index.html` (new, static, served at `/er/index.html`): interactive simplified ER diagram (8 entities, 9 relationships, Chen notation). Click an entity or relationship to see what it means, its table, attributes and connections, with unrelated parts dimmed. Guided tour (Back/Next, arrow keys), attributes on/off, replay. Lists of all entities and relationships below the diagram. GSAP 3.13.0 from jsDelivr (same as `public/deck`): intro timeline (entities pop in, lines draw, labels and attributes fade in) and dimming tweens.
## Design decisions
- Light only, colours copied from `app/globals.css` tokens (surface, ink, lime, periwinkle, subject pastels), Urbanist + JetBrains Mono. Static page like `public/team` and `public/deck`, so hex values are used directly in this file.
- `prefers-reduced-motion`: no intro, instant highlight. Entities/relationships are keyboard focusable (Tab, Enter/Space).
- Only GSAP is used (no second animation library). Hover effects are CSS on a different element from the GSAP one.
## Assumptions
- "Student writes Note" is a simplification: in the database a note belongs to the user (login). The page footer says so.
## Not done / follow-ups
- Add a link to `/er/index.html` from the team page after merge.

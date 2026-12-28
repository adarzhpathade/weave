---
branch: feat/ai7-tutor-ui
base: feat/ai
model: gemini-4-hydrogen-high
files_allowed: app/(app)/tutor/**, components/tutor/**, components/notes/markdown.tsx, app/globals.css
subagents: not-allowed
shell: no
---

# ai7 — AI tutor screen

`/tutor`, `/tutor?c=…`, `/tutor?subject=…`. Quality bar: feels like a finished native app, calm, typographic, clearly Weave (look at Home, Notes and the note editor before you start). No robot icons, no gradients, no chat bubbles with tails, no sparkle icons.

**Layout at 1440:** full-width head like Notes: eyebrow (`"12 of 20 questions left today"`), h1 "Tutor", right side buttons "Past chats" and "New chat"; under it a hairline row with subject chips (All + subjects, one active). Conversation in a readable centre column (`max-w-column` or the closest token, wide enough for code), composer fixed above the pill menu and never hidden by it or by the phone keyboard. The page scrolls, not an inner box.
- **Student message:** right side, quiet `bg-surface` block. **Answer:** plain text on the page, left, no box, with a small mono label "Weave". Citations `[1]` are small round buttons inside the text; under the answer a row "Sources" with number, title and page. Clicking either opens `SidePanel`: title, page, the passage, "Open PDF" (new tab) or "Open note". Actions after a finished answer: "Copy", and "Save as note" as a link to `/notes/new` only if that page already accepts prefilled text; otherwise leave it out.
- **Past chats** open in the same `SidePanel` pattern: list with age, current one marked, delete with a confirm.
- **Empty chat:** a big two-tone line ("Ask about" / "your syllabus."), one sentence: "Answers come only from your teachers' PDFs and your own notes.", and 3 starter questions made from the active subject's name (they fill the composer, they are not sent). When `hasMaterial` is false: say what is missing and link to Notes and Materials.
- **Not covered:** the sentence, then with a suggestion "Closest topic: …" with a link "Write a note" → `/notes/new?topic=<id>`.
- **States:** waiting ("Looking through your material…" with three calm dots, static with reduced motion), streaming with a "Stop" button, error with "Try again", limit reached (composer disabled, says when it resets: midnight), `configured: false` ("AI tutor isn't set up yet", composer hidden), signed out (link to login).
- **Composer:** growing textarea up to 6 lines, Enter sends, Shift+Enter new line, no send while composing with an IME, 1000 characters with a counter from 900, focus on open on desktop only, focus stays after sending.

**Behaviour:** `useChat<TutorUIMessage>` with `DefaultChatTransport` and `prepareSendMessagesRequest` that sends only `{ conversationId, subjectId, message }`. Read error bodies (`{ error: { code, message } }`) and show their message. On `data-conversation` keep the id and update the URL with `window.history.replaceState` without a reload. New chat and opening an old chat reset the hook cleanly (key by conversation). Picking another subject in a running chat starts a new chat. Follow the stream only while the reader is at the bottom; otherwise a small "New text" button. Announce finished answers through a polite live region, not every token. Unfinished Markdown while streaming must not jump or show raw marks where avoidable.

**Markdown:** extend `components/notes/markdown.tsx` (its header comment too) with `###`, numbered lists, fenced code (scrolls inside itself) and an optional `renderCitation(n)`; still React elements only, never raw HTML; notes render exactly as before.

`app/globals.css` is yours: add only what is missing (composer position, typing dots) as tokens and utilities in the existing style. Page file with Suspense and `TutorSkeleton`, `notFound()` when the query returns null.

Read `AGENTS.md` and `tasks/ai-contract.md` completely first: its names, types, access rules and screen rules are binding. The foundation (`lib/ai/**`, tables, types) and quiz-aware progress are already in this branch: use them, do not change them. Other workers build the neighbouring parts right now; import what the contract names even if the file is not there yet.

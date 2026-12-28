---
branch: feat/ai4-tutor-api
base: feat/ai
model: gemini-4-hydrogen-high
files_allowed: app/api/tutor/**, lib/ai/tutor/**, lib/actions/tutor.ts, lib/db/queries/tutor.ts, proxy.ts
subagents: not-allowed
shell: no
---

# ai4 — AI tutor server: route, retrieval, saving, access

`app/api/tutor/route.ts` stays thin; the logic lives in `lib/ai/tutor/` as small testable functions. Order of work in one request:
1. Session (401), body with Zod (400), `getStudentAiScope`; `subjectId`, if given, must be in the scope (404); `isAiConfigured()` (503). A given `conversationId` must belong to this student (404). Its stored subject wins over the body.
2. `consumeQuota(userId, "tutor")` (429 with the limit in the message). From here on, any failure of ours or the AI's calls `refundQuota` exactly once; a normal answer, "not covered" and a stop by the student do not refund.
3. `syncNoteChunks`, then `embedQuery`. For a short follow-up ("explain more", under 60 characters) embed the previous student question together with it. If syncing notes fails, go on with what is indexed.
4. `searchMaterial` + `searchNotes`, merged by similarity, only `>= RETRIEVAL.minSimilarity`, best `RETRIEVAL.maxSources`, not two nearly identical chunks. The excerpt sent to the client is the chunk text. `href`: material `/api/files/materials/<id>#page=<page>`, note `/notes/<id>`.
5. Nothing found → **no model call**: answer `NOT_COVERED_TEXT`, no sources, and a `suggestion` when a topic of the allowed subjects matches words of the question (Postgres full text on topic titles; none when nothing matches).
6. Otherwise `streamAnswer` with the instructions, the last 4 stored messages and the prompt with numbered sources, `maxOutputTokens` 600, `request.signal`. If the model answers `NOT_COVERED_TEXT`, treat it like step 5 (send no sources). Get the first text **before** returning the Response, so a busy AI becomes a clean 503. An error in the middle: end the stream with an error the client can show ("The answer stopped. Try again."), save nothing.
7. Stream with `createUIMessageStream` / `createUIMessageStreamResponse`: transient `data-conversation`, then `data-sources`, then text parts.
8. Save when it finished or the student stopped it with some text: conversation (new uuid made at the start; title = the question cut at a word to 60 characters) and both messages in one `db.batch`, `updatedAt` of the conversation moves, `createdAt` of the answer strictly after the question. Remove citation numbers that point to no source. Store only the sources that were sent.
- `lib/db/queries/tutor.ts`: page data; messages as `TutorUIMessage` with a `data-sources` part before the text part; at most 30 conversations and the last 40 messages; `hasMaterial` = anything ready for the student, or any own note.
- `lib/actions/tutor.ts`: delete own conversation, `revalidatePath("/tutor")`.
- `proxy.ts`: for `/api/tutor`, no valid student cookie → 401 JSON `{ error: { code: "UNAUTHORIZED", message } }` instead of a redirect to a page. Nothing else changes.
- Tests with mock models, no network or database: ranking and threshold, follow-up query, not covered without a model call, refund exactly once, citation cleanup, title cutting, error before and in the middle of the stream.

Read `AGENTS.md` and `tasks/ai-contract.md` completely first: its names, types, access rules and screen rules are binding. The foundation (`lib/ai/**`, tables, types) and quiz-aware progress are already in this branch: use them, do not change them. Other workers build the neighbouring parts right now; import what the contract names even if the file is not there yet.

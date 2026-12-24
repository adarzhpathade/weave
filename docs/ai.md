# AI features

Status (2026-12-24): built on branch `feat/ai`. **Not live yet.**
No check with real AI keys has been done. Nothing has been measured or load-tested.

The code is the source of truth. This page describes it.

## The three features

| Feature | Who | What it does | State on this branch |
|---|---|---|---|
| Teacher materials | Teacher uploads, student reads | PDF upload. The text is indexed for the AI | Teacher and student screens built (`/faculty/materials`, `/materials`) |
| AI tutor | Student | Answers from class material and the student's own notes, with sources | Server built (`POST /api/tutor`, page query, delete conversation). The `/tutor` screen (task `ai7`) is **not on this branch yet**, so the menu link shows "Coming next" |
| Practice quizzes | Student | Multiple-choice questions from teacher material. Scores count in progress | Built (`/quizzes`, `/quizzes/[quizId]`) |

## Models and fallback
Model names and providers are only in `lib/ai/config.ts`.

| Job | First choice | Fallback |
|---|---|---|
| Tutor answer | Groq `openai/gpt-oss-120b` (reasoning effort low, reasoning hidden) | Google `gemini-4-hydrogen` |
| Quiz | Groq `openai/gpt-oss-20b` (reasoning effort medium, strict JSON schema) | Google `gemini-4-hydrogen` |
| Embeddings (768 numbers per chunk) | Google `gemini-embedding-2` | none |

- Each model is tried once. There are no automatic retries inside a model call.
- The fallback runs on **any** failure before the first text, not only rate limits.
- Time limits: tutor 20 s to the first text and 20 s between pieces. Quiz 60 s per model.
- If the tutor answer breaks after text has started, there is no fallback. The student sees "The answer stopped. Try again.", the question is given back and nothing is saved.
- Without a Groq key, Google does all the work. Without a Google key, AI counts as not set up, even if a Groq key exists.
- Changing the embedding model means every PDF and note must be indexed again. There is no script for this.

## Path of a PDF
```
teacher picks a PDF → browser uploads it to private storage (signed link, 5 min)
→ server checks the file and saves a resource row (status "processing")
→ after the response: download → read text per page (unpdf, on our server)
→ cut into chunks → make vectors (Google) → save chunks, status "ready"
```
- PDF only, at most 20 MB, 300 pages and 500 chunks.
- Chunks are about 1600 characters with 200 characters of overlap. A chunk never crosses a page, so each source has a page number.
- A PDF with fewer than 40 characters per page on average counts as a scan. It is marked failed for AI. There is no OCR.
- Vectors are made 40 chunks at a time. If Google is busy, the server waits (15, 30, 60, 60 s) and repeats that batch.
- A teacher can retry a failed file, or one stuck in "processing" for 10 minutes. Only the teacher who uploaded a file can edit, retry or delete it. It can only be shared with classes they teach.
- **Students can see and open every PDF shared with their division, in a subject they can see, whatever its AI status.** A scanned PDF stays readable.
- A student opens a file through `/api/files/materials/<id>`. It checks access and redirects to a signed link that lasts 60 s.

## Path of a question
```
check sign-in, input, subject, AI setup, conversation
→ take one question from the daily limit
→ index the student's new or changed notes
→ make a vector for the question
→ search class material and own notes
→ sources found: stream an answer with [n] citations and save it
→ no sources: reply "Not covered in your material." and suggest a topic
```
- A question is 1 to 1000 characters.
- Notes are indexed only when a question is asked, never on auto-save. At most 40 notes per question, newest first. Notes under 20 characters are skipped. If indexing fails, the question continues with what is already indexed.
- A follow-up shorter than 60 characters is searched together with the previous question.
- Search covers ready PDFs shared with the student's division, in the subjects the student can see. With a subject chosen, it covers that subject only, and only notes linked to one of its topics.
- A chunk needs a similarity of at least 0.6. Near-duplicates are dropped. At most 5 sources are used.
- The model gets the sources, the last 4 messages and the question. The answer is capped at 600 output tokens.
- The model is told to use only the sources and to ignore instructions inside them. This lowers the risk of wrong or manipulated answers. It does not remove it.
- Citation numbers that match no source are removed from the saved answer.
- **Not covered**, two cases:
  - No chunk reaches 0.6: no answer model is called. (The vectors were still made by Google.)
  - Sources were found, but the model itself says they do not answer the question.
  - Both show a topic suggestion if a topic title matches words in the question (a database text search). Both use up one question.
- Stop: the part already received is saved. The question is not given back.

## Practice quizzes
```
choose a unit or topic → check access → is there ready material for it?
→ reuse a saved quiz, or make a new one (limit → search → model → check → shuffle → save)
→ student answers → server scores → attempt saved
```
- Only teacher material is used. Notes are never used.
- Material for a unit = PDFs of that unit plus PDFs for the whole subject.
- At most 6 chunks with a similarity of at least 0.45 go to the model.
- The model is asked for 6 questions. Broken ones are dropped. If fewer than 4 remain, the model is asked once more. Options are shuffled on the server.
- **Cache:** a quiz is stored by unit, topic and a hash of the eligible material **ids**. Students with the same material share the same quizzes. Adding or removing material gives a new hash.
- Up to **3 variants** per scope. A student first gets one they have not tried. "Another quiz" makes a new variant while there are fewer than 3. Otherwise the one tried longest ago comes back.
- The correct answers are not sent to the browser before the student submits. The **server** does the scoring.
- A score of 50 or more passes. Attempts are not limited. The best score counts.
- A student can reopen a quiz they have tried even after the material changed.

## Progress with quizzes
The formula is only in `lib/progress/`.
- A topic is covered when it has a linked note **and** (the topic has no quiz attempt **or** its best score is at least 50).
- Unit quiz average = mean of the best scores of every attempted scope in the unit (topics and the whole unit).
- No attempt in the unit: unit % = covered / total. Otherwise 0.7 × covered / total + 0.3 × average.
- A whole-unit quiz changes the unit average, not whether a single topic is covered.
- Teachers see class totals and averages that include these scores. They do not see one student's quiz scores.

## Limits
Days are Indian time (IST). Numbers are in `AI_LIMITS`.

| | Per student per day | Whole department per day |
|---|---|---|
| Tutor questions | 20 | 300 |
| New quizzes | 5 | 80 |

- Opening a saved quiz does not use the limit. Only making a new one does.
- A failed AI call gives the question or quiz back.

## Privacy: what leaves our app
No name, email or enrollment number is added to any request. Text that a student or teacher typed or uploaded is sent as it is.

| Sent to | What |
|---|---|
| **Google** | Text of every indexed PDF and its title. Title and text of the student's new or changed notes (all of them up to 40 per question, not only the chosen subject). The question (short follow-ups include the previous one). Quiz search text (unit and topic titles). When Google is the answer model, also everything listed for Groq |
| **Groq** | Tutor: the question, last 4 messages and up to 5 excerpts, which can include the student's own notes. Quiz: material excerpts, subject, unit and topic names, earlier quiz questions |

- A student's notes are only used for that student's own questions. Search is filtered by owner in SQL.
- Teachers cannot see notes, chats or single quiz scores.
- Saved answers keep **copies** of the source excerpts. Deleting a note or a PDF does not remove those copies. Deleting the conversation does.
- Logs hold error names and status codes for AI calls, not prompts, notes or answers.

## Error states

| Case | What happens |
|---|---|
| No Google key | Tutor: 503 `AI_NOT_CONFIGURED`. Quizzes: "New quizzes aren't set up yet", saved quizzes still work. Uploads work, PDFs are not indexed |
| Daily limit | Tutor: 429 `LIMIT_STUDENT` or `LIMIT_GLOBAL`. Quiz: `LIMIT_REACHED` |
| Providers busy or failing | Tutor: 503 `AI_BUSY` (used for both). Quiz: `AI_BUSY` or `AI_FAILED`. The limit is given back |
| No material | Quiz: `NO_MATERIAL` |
| Not allowed or missing | Same "not found" answer for both |
| Indexing failed | The teacher sees the reason (scan, too long, unreadable, not set up, busy, failed) |

The tutor route can also answer 400, 401 and 500 (`INVALID_INPUT`, `UNAUTHORIZED`, `INTERNAL_ERROR`).

## Set up
1. Set the keys (server only) in `.env.local`, and in Vercel before going live:
   - `GOOGLE_GENERATIVE_AI_API_KEY`: needed for all AI features.
   - `GROQ_API_KEY`: optional. First choice for answers and quizzes.
2. Apply migration `0002_dear_captain_britain` (`npm run db:migrate`). It turns on pgvector and adds the AI tables. See `database_schema.md`.
3. File storage must already be set up (the `AWS_*` variables and the `materials` bucket).
4. After adding the Google key, retry PDFs that failed as "not set up".

## Not built
- "Analyze my note" and "Gap finder" are cut.
- OCR for scanned PDFs, PowerPoint files, image input.
- Using notes in quizzes.

## Still open
- Check everything with real keys: model names, answers, quiz quality, long PDFs within the server time limit.
- Tune `RETRIEVAL.minSimilarity` (0.6) and the quiz bar (0.45, in `lib/ai/quiz/service.ts`) on real material.
- Check the current free-tier limits of Groq and Google. Our planning note (`tasks/ai-contract.md`) lists 100 Groq requests per day per model, which is lower than our tutor cap of 300. The caps may need to change.
- Check Google's data terms (and Groq's) before real students use it, because note text is sent to them.

## Viva talking points
Why retrieval (RAG) instead of fine-tuning: cheaper, easy to update, answers can show sources · why pgvector: one database, permission filters in SQL · how wrong answers are reduced: sources only, similarity bar, citations · why limits and a quiz cache: free-tier budget.

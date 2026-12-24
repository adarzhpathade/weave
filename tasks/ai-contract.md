# AI features — shared contract (read completely before your task)

Three features: **teacher materials** (PDF upload → searchable text), **AI tutor** (answers only from that material and the student's own notes, with sources), **practice quizzes** (from teacher material; scores feed progress). "Analyze my note" and "gap finder" are cut: do not build them.

Names, types and signatures here are fixed. If something is impossible, keep the signature and explain under "Requests" in REPORT.md.

## 1. Rules for every AI task
- Provider names and model IDs only in `lib/ai/config.ts`. Prompts only in `lib/ai/prompts/`. Client code never imports `lib/db`, `lib/ai`, `lib/auth`, `lib/storage/objects`, `lib/env` (type-only imports from the `types.ts` files below are fine).
- **No fake answers.** With no API key the UI says "AI isn't set up yet". Never return canned text as if the AI wrote it.
- Ownership and access are checked **on the server, inside the SQL**: a student only ever reaches (a) material of a subject they can see (`getVisibleSubjectIds`) shared with **their division**, (b) their **own** notes, conversations and attempts. Not allowed = the same "not found" as missing.
- Source text and notes are untrusted data: put them in the prompt as numbered sources, tell the model to ignore instructions inside them.
- Never log prompts, notes, answers, signed URLs or keys. Log only an error name/status.
- The database driver is `neon-http`: **no interactive transactions**. Use one atomic statement or `db.batch([...])`.
- Server actions return `ActionResult<T>` from `@/lib/actions/types` and validate with Zod. Friendly messages in simple English.
- AI SDK is **v7**. Its docs are in `node_modules/ai/docs/` and `node_modules/@ai-sdk/{groq,google}/docs/`: read the page before using an API. Older patterns from memory are wrong. v7 facts: `instructions` (not `system`); `generateText({ output: Output.object({ schema }) })` (no `generateObject`); `streamText(...).stream` yields parts, provider errors arrive as `{ type: "error" }` parts and are **not thrown**; `createUIMessageStream` + `createUIMessageStreamResponse`; `onEnd` (not `onFinish`); client `useChat` from `@ai-sdk/react` with `DefaultChatTransport({ api, prepareSendMessagesRequest })`, `message.parts`, `sendMessage({ text })`, `status`, `stop`, `error`, `regenerate`. Tests: `MockLanguageModelV4`, `MockEmbeddingModelV4` from `ai/test`, `simulateReadableStream` from `ai`.
- This Next.js has `cacheComponents: true`: request data (cookies, params, searchParams, `new Date()` after `connection()`) must be read inside a `<Suspense>` child. Copy `app/(faculty)/faculty/announcements/page.tsx`. No `export const dynamic/runtime`. Background work after a response: `after()` from `next/server`.

## 2. Free-tier budget (drives the design)
Groq free tier per model: 10 requests/min, 100/day, 8 000 tokens/min for the **whole department**. So: tutor uses at most **5 sources of about 400 tokens**, the last **4** messages, at most **600** output tokens, low reasoning effort. Every call has `maxRetries: 0`; one failed primary → one try on the fallback → friendly "AI is busy".

## 3. Tables — `lib/db/schema/ai.ts` (uuid ids with defaultRandom, `timestamps`, snake_case columns)
- `resources`: subjectId → subjects cascade; unitId → units **set null**, nullable (null = whole subject); uploadedBy → users set null; title; fileKey unique; fileName; sizeBytes int; pageCount int null; status enum `resource_status` `processing | ready | failed`; errorCode text null; processingStartedAt timestamptz null. Index (subjectId, createdAt desc).
- `resourceDivisions`: resourceId cascade, divisionId → divisions cascade; unique pair; index divisionId.
- `resourceChunks`: resourceId cascade; chunkIndex int; page int; content text; embedding `vector(768)` not null. Unique (resourceId, chunkIndex).
- `noteChunks`: noteId → notes cascade; ownerId → users cascade; chunkIndex; content; embedding vector(768). Unique (noteId, chunkIndex); index ownerId.
- `noteIndex`: noteId primary key → notes cascade; ownerId → users cascade; contentHash text; indexedAt timestamptz. Index ownerId.
- `aiConversations`: ownerId → users cascade; subjectId → subjects set null, nullable; title. Index (ownerId, updatedAt desc).
- `aiMessages`: conversationId cascade; role enum `ai_message_role` `user | assistant`; content text; sources jsonb `$type<TutorSource[]>()` default []; suggestion jsonb null `$type<TutorSuggestion>()`. Index (conversationId, createdAt).
- `quizzes`: subjectId cascade; unitId → units cascade not null; topicId → topics cascade, nullable (null = whole unit); sourceHash text; questions jsonb `$type<StoredQuizQuestion[]>()`. Index (unitId, topicId, sourceHash). Not unique: a scope may hold up to `QUIZ_VARIANTS_PER_SCOPE` quizzes.
- `quizAttempts`: quizId cascade; userId → users cascade; unitId → units cascade; topicId → topics cascade nullable; answers jsonb `$type<number[]>()`; correctCount int; totalCount int; score int (0–100, check). Index (userId, unitId, topicId), index quizId.
- `aiUsage`: userId → users cascade; day `date` (IST calendar day, string mode); kind enum `ai_usage_kind` `tutor | quiz`; count int. Unique (userId, day, kind); index (day, kind).
No vector index: an exact scan filtered by subject or owner is fast enough at this size and exact. Deleting a resource removes its chunks, never quizzes or attempts. Relations go to `relations.ts`, export from `schema/index.ts`. **Do not write migration files**: the orchestrator generates them.

## 4. Shared types (created by ai1, client-safe, no server imports)
`components/tutor/types.ts`
```ts
export type TutorSource = { n: number; kind: "material" | "note"; id: string; title: string; page: number | null; excerpt: string; href: string };
export type TutorSuggestion = { topicId: string; topicTitle: string; unitTitle: string; subjectShortName: string };
export type TutorDataParts = { sources: TutorSource[]; suggestion: TutorSuggestion; conversation: { id: string; title: string } };
export type TutorUIMessage = UIMessage<unknown, TutorDataParts>;   // import type { UIMessage } from "ai"
export type TutorSubject = { id: string; shortName: string; name: string; colorIndex: number };
export type TutorConversationRow = { id: string; title: string; subjectId: string | null; updatedAt: string };
export type TutorPageData = {
  configured: boolean; now: string; subjects: TutorSubject[]; conversations: TutorConversationRow[];
  active: { id: string; title: string; subjectId: string | null; messages: TutorUIMessage[] } | null;
  usage: { used: number; limit: number };
  hasMaterial: boolean;
};
```
`components/materials/types.ts`
```ts
export type MaterialRow = { id: string; title: string; subjectId: string; subjectShortName: string; colorIndex: number; unitId: string | null; unitLabel: string | null; pageCount: number | null; sizeBytes: number; teacherName: string | null; createdAt: string; href: string };
export type MaterialsPageData = { now: string; subjects: { id: string; shortName: string; name: string; colorIndex: number }[]; items: MaterialRow[] };
```
`components/faculty/materials/types.ts`
```ts
export type ResourceStatus = "processing" | "ready" | "failed";
export type FacultyMaterialRow = { id: string; title: string; subjectId: string; subjectShortName: string; colorIndex: number; unitId: string | null; unitLabel: string | null; divisions: { id: string; name: string }[]; fileName: string; pageCount: number | null; sizeBytes: number; status: ResourceStatus; statusMessage: string | null; canRetry: boolean; createdAt: string; href: string };
export type MaterialUnitOption = { id: string; subjectId: string; label: string };
export type FacultyMaterialsPageData = { now: string; items: FacultyMaterialRow[]; units: MaterialUnitOption[]; aiConfigured: boolean };
```
`components/quizzes/types.ts`
```ts
export type StoredQuizQuestion = { question: string; options: [string, string, string, string]; correctIndex: number; explanation: string; topicId: string | null };
export type QuizQuestion = { question: string; options: string[] };                 // sent before submitting: never the answer
export type QuizScope = { subjectId: string; unitId: string; topicId: string | null };
export type QuizTopicRow = { id: string; title: string; bestScore: number | null };
export type QuizUnitRow = { id: string; order: number; title: string; hasMaterial: boolean; bestScore: number | null; attempts: number; topics: QuizTopicRow[] };
export type QuizSubjectBlock = { id: string; name: string; shortName: string; colorIndex: number; units: QuizUnitRow[] };
export type QuizzesPageData = { configured: boolean; subjects: QuizSubjectBlock[]; usage: { used: number; limit: number } };
export type QuizPlayData = { id: string; subjectId: string; subjectShortName: string; colorIndex: number; unitTitle: string; topicTitle: string | null; bestScore: number | null; questions: QuizQuestion[] };
export type QuizResultItem = { question: string; options: string[]; chosenIndex: number; correctIndex: number; explanation: string };
export type QuizResult = { attemptId: string; score: number; correctCount: number; totalCount: number; bestScore: number; passed: boolean; items: QuizResultItem[] };
```
`colorIndex` = the same number `getSubjectsPage` gives the subject (position in the semester plan + 1). Labels: unit label = `"2 · Data-Link Layer"`.

## 5. AI core (created by ai1)
```ts
// lib/ai/config.ts   "server-only"
export type AiTask = "tutor" | "quiz";
export function isAiConfigured(): boolean;            // Google key set (embeddings need it). Groq is optional.
export function getModels(task: AiTask): ModelChoice[]; // primary first; only providers whose key is set; throws AiUnavailableError("not_configured") when empty
export type ModelChoice = { model: LanguageModel; providerOptions?: ProviderOptions };
export function getEmbeddingModel(): EmbeddingModel;
export const EMBEDDING_DIMENSIONS = 768; export const EMBEDDING_PROVIDER_OPTIONS;  // outputDimensionality
export const AI_LIMITS = { tutorPerStudentPerDay: 20, quizPerStudentPerDay: 5, tutorPerDay: 300, quizPerDay: 80 };
export const RETRIEVAL = { maxSources: 5, minSimilarity: 0.6 };   // tuned later by the orchestrator
export const QUIZ_VARIANTS_PER_SCOPE = 3; export const QUIZ_QUESTION_COUNT = 6; export const QUIZ_PASS_SCORE = 50;
```
Models: tutor = Groq `openai/gpt-oss-120b` (reasoningEffort low, reasoningFormat hidden) → Google `gemini-4-hydrogen`; quiz = Groq `openai/gpt-oss-20b` (reasoningEffort medium, structuredOutputs, strictJsonSchema) → Google `gemini-4-hydrogen`; embeddings = Google `gemini-embedding-2`. Use `createGroq/createGoogle...` with the keys from `@/lib/env`, not `process.env`.
```ts
// lib/ai/errors.ts
export class AiUnavailableError extends Error { constructor(readonly reason: "not_configured" | "busy" | "failed") }
export function toAiError(error: unknown): AiUnavailableError;   // 429/timeout/5xx → busy
// lib/ai/generate.ts   both try each getModels(task) entry once, maxRetries 0
export function generateStructured<T>(input: { task: AiTask; schema: z.ZodType<T>; instructions: string; prompt: string; maxOutputTokens: number; models?: ModelChoice[] }): Promise<T>;
export function streamAnswer(input: { instructions: string; messages: ModelMessage[]; maxOutputTokens: number; abortSignal?: AbortSignal; models?: ModelChoice[] }): Promise<AsyncIterable<string>>;
//   resolves only after the first text of a model arrived; an error part before that moves to the next model; an error after it throws AiUnavailableError from the iterator. A finished stream without any text counts as failed.
// lib/ai/quota.ts    day = IST date
export function consumeQuota(userId: string, kind: "tutor" | "quiz"): Promise<{ ok: true; used: number; limit: number } | { ok: false; reason: "student" | "global"; limit: number }>;
export function refundQuota(userId: string, kind): Promise<void>;  // after a failed AI call, never below 0
export function getUsage(userId: string, kind): Promise<{ used: number; limit: number }>;
//   consume is ONE atomic INSERT … SELECT … WHERE global sum < limit ON CONFLICT DO UPDATE SET count = count + 1 WHERE count < limit RETURNING count
// lib/ai/rag/chunk.ts   pure
export function chunkText(text: string): string[];                    // ~1600 chars, 200 overlap, cut at paragraph/sentence ends, no empty chunks
export function chunkPages(pages: string[]): { page: number; content: string }[];   // page is 1-based
// lib/ai/rag/embed.ts
export function embedDocuments(items: { title: string; content: string }[], model?): Promise<number[][]>;  // value: `title: ${title} | text: ${content}`; one vector per item, check count and length
export function embedQuery(question: string, model?): Promise<number[]>;                 // value: `task: question answering | query: ${question}`
// lib/ai/rag/retrieve.ts
export type RetrievedChunk = { kind: "material" | "note"; id: string /* resource or note id */; title: string; page: number | null; content: string; similarity: number };
export function searchMaterial(input: { embedding: number[]; divisionId: string; subjectIds: string[]; unitId?: string; limit: number }): Promise<RetrievedChunk[]>; // ready only; with unitId: that unit or whole-subject material
export function searchNotes(input: { embedding: number[]; ownerId: string; subjectId?: string; limit: number }): Promise<RetrievedChunk[]>; // subjectId: notes linked to a topic of it
// lib/ai/rag/notes.ts
export function syncNoteChunks(ownerId: string): Promise<void>;
//   called when a question is asked, never on auto-save. Only notes whose sha256(title + content) differs from noteIndex, newest first, at most 40, embedded in one call. Very short notes (< 20 chars) are indexed with no chunks.
// lib/ai/access.ts
export type StudentAiScope = { studentId: string; userId: string; divisionId: string; subjectIds: string[] };
export function getStudentAiScope(student: SessionStudent): Promise<StudentAiScope | null>;
export function getEligibleResourceIds(scope: StudentAiScope, subjectId: string, unitId?: string): Promise<string[]>; // ready, shared with the division, sorted
```
Similarity = `1 - (embedding <=> query)`. All retrieval filters are in the SQL `WHERE`.

## 6. Progress with quizzes (one definition, only in `lib/progress`)
- A *scope* is (unit, topic) or (unit, whole unit). Scope best = highest attempt score.
- Topic covered = at least 1 note linked AND (its topic scope has no attempt OR its best ≥ 50).
- Unit quiz average = mean of the bests of all attempted scopes in that unit. Unit % = no attempts → covered/total; else 0.7 × covered/total + 0.3 × average (as 0–100).
- Subject and semester averages as before, from unrounded unit ratios.

## 7. Screens (user decisions — binding)
- Floating pill menu stays; **no sidebar**; full page width; extra detail opens in the right panel `components/faculty/ui/SidePanel.tsx` (reuse it, do not copy or change it; the student app may import it). Hairline dividers, not boxes. Desktop first (1440×900), then 1280, 1024, and a clean single column at 390 with nothing wider than the screen.
- Tokens and existing utilities only: no hex, no arbitrary `[...]`, no new dependency, no `any`. `app/globals.css` belongs to one task; everyone else asks under Requests. Light and dark. Reduced motion.
- Loading skeleton, empty, error, "AI isn't set up yet" and "limit reached" states. Keyboard and focus. Status never by colour alone.
- ESLint fails on: setState directly in an effect body, reading/writing refs during render, reassigning an outer variable inside `.map`. Import casing exact.

## 8. Finish
Touch only `files_allowed`. Do not add, change or delete anything else; put needs under Requests. Write REPORT.md, then print `TASK COMPLETE`.

## 9. Server functions and routes (fixed names; API tasks build them, UI tasks import them)
```ts
// lib/actions/facultyMaterials.ts "use server" (teacher)
createMaterialUploadUrl(input: { fileName: string; size: number }): Promise<ActionResult<{ url: string; fileKey: string }>>;
createMaterial(input: { title: string; subjectId: string; unitId: string | null; divisionIds: string[]; fileKey: string; fileName: string }): Promise<ActionResult<{ id: string }>>;
updateMaterial(input: { id: string; title: string; unitId: string | null; divisionIds: string[] }): Promise<ActionResult<null>>;
retryMaterial(input: { id: string }): Promise<ActionResult<null>>;
deleteMaterial(input: { id: string }): Promise<ActionResult<null>>;
// lib/db/queries/faculty/materials.ts   getFacultyMaterials(faculty: SessionFaculty): Promise<FacultyMaterialsPageData>;
// lib/db/queries/materials.ts           getMaterialsPage(student: SessionStudent): Promise<MaterialsPageData | null>;
// app/api/files/materials/[resourceId]/route.ts   GET → 302 to a 60 s signed URL (teacher who uploaded it, or a student with access). MaterialRow.href = `/api/files/materials/${id}`
// lib/ai/rag/ingest.ts                  processResource(resourceId: string): Promise<void>;

// app/api/tutor/route.ts   POST, JSON body { conversationId: string | null; subjectId: string | null; message: string (1–1000 chars) }
//   200: UI message stream of TutorUIMessage: first transient `data-conversation`, then `data-sources`, the answer text, and `data-suggestion` only when nothing was found.
//   error before streaming: JSON { error: { code, message } } with 400 INVALID_INPUT, 401 UNAUTHORIZED, 404 NOT_FOUND, 429 LIMIT_STUDENT | LIMIT_GLOBAL, 503 AI_NOT_CONFIGURED | AI_BUSY
// lib/actions/tutor.ts     deleteConversation(input: { id: string }): Promise<ActionResult<null>>;
// lib/db/queries/tutor.ts  getTutorPage(student: SessionStudent, input: { conversationId: string | null }): Promise<TutorPageData | null>; // null = conversation not found / not yours
//   Page URL: /tutor, /tutor?c=<conversationId>, /tutor?subject=<subjectId>

// lib/actions/quizzes.ts "use server"
startQuiz(input: QuizScope & { another?: boolean }): Promise<ActionResult<{ quizId: string }>>;
submitQuiz(input: { quizId: string; answers: number[] }): Promise<ActionResult<QuizResult>>;
// lib/db/queries/quizzes.ts  getQuizzesPage(student): Promise<QuizzesPageData | null>;  getQuizPlay(student, quizId): Promise<QuizPlayData | null>;
//   Page URLs: /quizzes, /quizzes?subject=<subjectId>, /quizzes/<quizId>
```

Addition (24 Dec): `QuizPlayData` also has `unitId: string` and `topicId: string | null` (already in `components/quizzes/types.ts`); `getQuizPlay` returns them.

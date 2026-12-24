import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import type { StoredQuizQuestion } from "@/components/quizzes/types";
import type { TutorSource, TutorSuggestion } from "@/components/tutor/types";
import { divisions } from "./college";
import { timestamps } from "./common";
import { notes } from "./notes";
import { users } from "./people";
import { subjects, topics, units } from "./syllabus";

export const resourceStatusEnum = pgEnum("resource_status", ["processing", "ready", "failed"]);

export const aiMessageRoleEnum = pgEnum("ai_message_role", ["user", "assistant"]);

export const aiUsageKindEnum = pgEnum("ai_usage_kind", ["tutor", "quiz"]);

export const resources = pgTable(
  "resources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    unitId: uuid("unit_id").references(() => units.id, { onDelete: "set null" }),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    fileKey: text("file_key").notNull(),
    fileName: text("file_name").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    pageCount: integer("page_count"),
    status: resourceStatusEnum("status").notNull().default("processing"),
    errorCode: text("error_code"),
    processingStartedAt: timestamp("processing_started_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("resources_file_key_uidx").on(table.fileKey),
    index("resources_subject_created_at_idx").on(table.subjectId, table.createdAt.desc()),
  ],
);

export const resourceDivisions = pgTable(
  "resource_divisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    resourceId: uuid("resource_id")
      .notNull()
      .references(() => resources.id, { onDelete: "cascade" }),
    divisionId: uuid("division_id")
      .notNull()
      .references(() => divisions.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("resource_divisions_resource_division_uidx").on(table.resourceId, table.divisionId),
    index("resource_divisions_division_id_idx").on(table.divisionId),
  ],
);

export const resourceChunks = pgTable(
  "resource_chunks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    resourceId: uuid("resource_id")
      .notNull()
      .references(() => resources.id, { onDelete: "cascade" }),
    chunkIndex: integer("chunk_index").notNull(),
    page: integer("page").notNull(),
    content: text("content").notNull(),
    embedding: vector("embedding", { dimensions: 768 }).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("resource_chunks_resource_chunk_index_uidx").on(table.resourceId, table.chunkIndex),
  ],
);

export const noteChunks = pgTable(
  "note_chunks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    noteId: uuid("note_id")
      .notNull()
      .references(() => notes.id, { onDelete: "cascade" }),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    chunkIndex: integer("chunk_index").notNull(),
    content: text("content").notNull(),
    embedding: vector("embedding", { dimensions: 768 }).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("note_chunks_note_chunk_index_uidx").on(table.noteId, table.chunkIndex),
    index("note_chunks_owner_id_idx").on(table.ownerId),
  ],
);

export const noteIndex = pgTable(
  "note_index",
  {
    noteId: uuid("note_id")
      .primaryKey()
      .references(() => notes.id, { onDelete: "cascade" }),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    contentHash: text("content_hash").notNull(),
    indexedAt: timestamp("indexed_at", { withTimezone: true }).notNull().defaultNow(),
    ...timestamps,
  },
  (table) => [index("note_index_owner_id_idx").on(table.ownerId)],
);

export const aiConversations = pgTable(
  "ai_conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    ...timestamps,
  },
  (table) => [index("ai_conversations_owner_updated_at_idx").on(table.ownerId, table.updatedAt.desc())],
);

export const aiMessages = pgTable(
  "ai_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => aiConversations.id, { onDelete: "cascade" }),
    role: aiMessageRoleEnum("role").notNull(),
    content: text("content").notNull(),
    sources: jsonb("sources").$type<TutorSource[]>().notNull().default([]),
    suggestion: jsonb("suggestion").$type<TutorSuggestion>(),
    ...timestamps,
  },
  (table) => [index("ai_messages_conversation_created_at_idx").on(table.conversationId, table.createdAt)],
);

export const quizzes = pgTable(
  "quizzes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => units.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id").references(() => topics.id, { onDelete: "cascade" }),
    sourceHash: text("source_hash").notNull(),
    questions: jsonb("questions").$type<StoredQuizQuestion[]>().notNull(),
    ...timestamps,
  },
  (table) => [
    index("quizzes_unit_topic_source_hash_idx").on(table.unitId, table.topicId, table.sourceHash),
  ],
);

export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    quizId: uuid("quiz_id")
      .notNull()
      .references(() => quizzes.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => units.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id").references(() => topics.id, { onDelete: "cascade" }),
    answers: jsonb("answers").$type<number[]>().notNull(),
    correctCount: integer("correct_count").notNull(),
    totalCount: integer("total_count").notNull(),
    score: integer("score").notNull(),
    ...timestamps,
  },
  (table) => [
    index("quiz_attempts_user_unit_topic_idx").on(table.userId, table.unitId, table.topicId),
    index("quiz_attempts_quiz_id_idx").on(table.quizId),
    check("quiz_attempts_score_chk", sql`${table.score} >= 0 AND ${table.score} <= 100`),
  ],
);

export const aiUsage = pgTable(
  "ai_usage",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    kind: aiUsageKindEnum("kind").notNull(),
    count: integer("count").notNull().default(0),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("ai_usage_user_day_kind_uidx").on(table.userId, table.day, table.kind),
    index("ai_usage_day_kind_idx").on(table.day, table.kind),
    check("ai_usage_count_chk", sql`${table.count} >= 0`),
  ],
);

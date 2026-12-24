import "server-only";
import { and, asc, desc, eq, inArray, isNull, lte, or } from "drizzle-orm";
import type {
  TutorConversationRow,
  TutorPageData,
  TutorSource,
  TutorSubject,
  TutorSuggestion,
  TutorUIMessage,
} from "@/components/tutor/types";
import { getStudentAiScope } from "@/lib/ai/access";
import { isAiConfigured } from "@/lib/ai/config";
import { getUsage } from "@/lib/ai/quota";
import type { SessionStudent } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  aiConversations,
  aiMessages,
  divisions,
  notes,
  programSubjects,
  resourceDivisions,
  resources,
  subjects,
  topics,
  units,
} from "@/lib/db/schema";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_CONVERSATIONS = 30;
const MAX_ACTIVE_MESSAGES = 40;
const MAX_STARTER_TOPICS = 200;

type StoredMessageRow = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: TutorSource[];
  suggestion: TutorSuggestion | null;
};

function toTutorUIMessage(row: StoredMessageRow): TutorUIMessage {
  if (row.role === "user") {
    return {
      id: row.id,
      role: "user",
      parts: [{ type: "text", text: row.content }],
    };
  }

  const parts: TutorUIMessage["parts"] = [];
  if (row.sources.length > 0) {
    parts.push({ type: "data-sources", data: row.sources });
  }
  parts.push({ type: "text", text: row.content });
  if (row.suggestion) {
    parts.push({ type: "data-suggestion", data: row.suggestion });
  }

  return {
    id: row.id,
    role: "assistant",
    parts,
  };
}

/**
 * Loads the student's AI tutor page state: visible subjects, up to 30 recent
 * conversations, the active conversation's last 40 messages (or null), daily
 * tutor quota usage, and whether any ready material or own note exists.
 * Returns null if the student is invalid or a requested conversationId does not
 * exist or belong to the student.
 */
export async function getTutorPage(
  student: SessionStudent,
  input: { conversationId: string | null },
): Promise<TutorPageData | null> {
  if (input.conversationId !== null && !UUID_PATTERN.test(input.conversationId)) {
    return null;
  }

  const scope = await getStudentAiScope(student);
  if (!scope) {
    return null;
  }

  const [divisionRow, activeConversationRows] = await Promise.all([
    db
      .select({
        programId: divisions.programId,
        currentSemester: divisions.currentSemester,
      })
      .from(divisions)
      .where(eq(divisions.id, scope.divisionId))
      .limit(1)
      .then((rows) => rows[0] ?? null),
    input.conversationId !== null
      ? db
          .select({
            id: aiConversations.id,
            title: aiConversations.title,
            subjectId: aiConversations.subjectId,
          })
          .from(aiConversations)
          .where(
            and(
              eq(aiConversations.id, input.conversationId),
              eq(aiConversations.ownerId, student.userId),
            ),
          )
          .limit(1)
      : Promise.resolve([]),
  ]);

  if (!divisionRow) {
    return null;
  }

  const activeConversation = activeConversationRows[0] ?? null;
  if (input.conversationId !== null && !activeConversation) {
    return null;
  }

  const visibleSubjectSet = new Set(scope.subjectIds);

  const [
    planRows,
    conversationRows,
    activeMessageRowsDesc,
    usage,
    readyMaterialRows,
    ownNoteRows,
  ] = await Promise.all([
    scope.subjectIds.length > 0
      ? db
          .select({
            id: subjects.id,
            shortName: subjects.shortName,
            name: subjects.name,
            semester: programSubjects.semester,
          })
          .from(programSubjects)
          .innerJoin(subjects, eq(programSubjects.subjectId, subjects.id))
          .where(
            and(
              eq(programSubjects.programId, divisionRow.programId),
              lte(programSubjects.semester, divisionRow.currentSemester),
            ),
          )
          .orderBy(
            desc(programSubjects.semester),
            asc(programSubjects.order),
            asc(subjects.code),
          )
      : Promise.resolve([]),
    db
      .select({
        id: aiConversations.id,
        title: aiConversations.title,
        subjectId: aiConversations.subjectId,
        updatedAt: aiConversations.updatedAt,
      })
      .from(aiConversations)
      .where(eq(aiConversations.ownerId, student.userId))
      .orderBy(desc(aiConversations.updatedAt), desc(aiConversations.createdAt))
      .limit(MAX_CONVERSATIONS),
    activeConversation
      ? db
          .select({
            id: aiMessages.id,
            role: aiMessages.role,
            content: aiMessages.content,
            sources: aiMessages.sources,
            suggestion: aiMessages.suggestion,
          })
          .from(aiMessages)
          .where(eq(aiMessages.conversationId, activeConversation.id))
          .orderBy(desc(aiMessages.createdAt), desc(aiMessages.id))
          .limit(MAX_ACTIVE_MESSAGES)
      : Promise.resolve([]),
    getUsage(student.userId, "tutor"),
    scope.subjectIds.length > 0
      ? db
          .selectDistinct({
            subjectId: resources.subjectId,
            title: topics.title,
            unitOrder: units.order,
            topicOrder: topics.order,
          })
          .from(resources)
          .innerJoin(resourceDivisions, eq(resourceDivisions.resourceId, resources.id))
          .leftJoin(
            units,
            and(
              eq(units.subjectId, resources.subjectId),
              or(isNull(resources.unitId), eq(units.id, resources.unitId)),
            ),
          )
          .leftJoin(topics, eq(topics.unitId, units.id))
          .where(
            and(
              eq(resources.status, "ready"),
              eq(resourceDivisions.divisionId, scope.divisionId),
              inArray(resources.subjectId, scope.subjectIds),
            ),
          )
          .orderBy(asc(units.order), asc(topics.order))
          .limit(MAX_STARTER_TOPICS)
      : Promise.resolve([]),
    db
      .select({ id: notes.id })
      .from(notes)
      .where(eq(notes.ownerId, student.userId))
      .limit(1),
  ]);

  const countBySemester = new Map<number, number>();
  const tutorSubjects: TutorSubject[] = [];
  for (const row of planRows) {
    if (!visibleSubjectSet.has(row.id)) {
      continue;
    }
    const posInSemester = countBySemester.get(row.semester) ?? 0;
    countBySemester.set(row.semester, posInSemester + 1);
    tutorSubjects.push({
      id: row.id,
      shortName: row.shortName,
      name: row.name,
      colorIndex: posInSemester + 1,
    });
  }

  const conversations: TutorConversationRow[] = conversationRows.map((row) => ({
    id: row.id,
    title: row.title,
    subjectId: row.subjectId,
    updatedAt: row.updatedAt.toISOString(),
  }));

  const active = activeConversation
    ? {
        id: activeConversation.id,
        title: activeConversation.title,
        subjectId: activeConversation.subjectId,
        messages: [...activeMessageRowsDesc].reverse().map(toTutorUIMessage),
      }
    : null;

  return {
    configured: isAiConfigured(),
    now: new Date().toISOString(),
    subjects: tutorSubjects,
    conversations,
    active,
    usage,
    hasMaterial: readyMaterialRows.length > 0 || ownNoteRows.length > 0,
    starterTopics: readyMaterialRows.flatMap((row) =>
      row.title !== null ? [{ subjectId: row.subjectId, title: row.title }] : [],
    ),
  };
}

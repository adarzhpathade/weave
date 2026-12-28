import { relations } from "drizzle-orm";
import {
  aiConversations,
  aiMessages,
  aiUsage,
  noteChunks,
  noteIndex,
  quizAttempts,
  quizzes,
  resourceChunks,
  resourceDivisions,
  resources,
} from "./ai";
import { announcementReads, announcements } from "./announcements";
import { assignmentDivisions, assignmentMarks, assignments } from "./assignments";
import { departments, divisions, programs } from "./college";
import { noteLinks, notes } from "./notes";
import { facultyTeaching, studentElectives, students, users } from "./people";
import { pushLog, pushSubscriptions } from "./push";
import { programSubjects, subjects, topics, units } from "./syllabus";

export const departmentsRelations = relations(departments, ({ many }) => ({
  programs: many(programs),
  subjects: many(subjects),
}));

export const programsRelations = relations(programs, ({ one, many }) => ({
  department: one(departments, {
    fields: [programs.departmentId],
    references: [departments.id],
  }),
  divisions: many(divisions),
  programSubjects: many(programSubjects),
  studentElectives: many(studentElectives),
}));

export const divisionsRelations = relations(divisions, ({ one, many }) => ({
  program: one(programs, {
    fields: [divisions.programId],
    references: [programs.id],
  }),
  students: many(students),
  facultyTeaching: many(facultyTeaching),
  assignmentDivisions: many(assignmentDivisions),
  announcements: many(announcements),
  resourceDivisions: many(resourceDivisions),
}));

export const subjectsRelations = relations(subjects, ({ one, many }) => ({
  department: one(departments, {
    fields: [subjects.departmentId],
    references: [departments.id],
  }),
  programSubjects: many(programSubjects),
  units: many(units),
  studentElectives: many(studentElectives),
  facultyTeaching: many(facultyTeaching),
  assignments: many(assignments),
  announcements: many(announcements),
  resources: many(resources),
  aiConversations: many(aiConversations),
  quizzes: many(quizzes),
}));

export const programSubjectsRelations = relations(programSubjects, ({ one }) => ({
  program: one(programs, {
    fields: [programSubjects.programId],
    references: [programs.id],
  }),
  subject: one(subjects, {
    fields: [programSubjects.subjectId],
    references: [subjects.id],
  }),
}));

export const unitsRelations = relations(units, ({ one, many }) => ({
  subject: one(subjects, {
    fields: [units.subjectId],
    references: [subjects.id],
  }),
  topics: many(topics),
  assignments: many(assignments),
  resources: many(resources),
  quizzes: many(quizzes),
  quizAttempts: many(quizAttempts),
}));

export const topicsRelations = relations(topics, ({ one, many }) => ({
  unit: one(units, {
    fields: [topics.unitId],
    references: [units.id],
  }),
  noteLinks: many(noteLinks),
  quizzes: many(quizzes),
  quizAttempts: many(quizAttempts),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  student: one(students, {
    fields: [users.id],
    references: [students.userId],
  }),
  facultyTeaching: many(facultyTeaching),
  notes: many(notes),
  createdAssignments: many(assignments),
  markedAssignments: many(assignmentMarks),
  authoredAnnouncements: many(announcements),
  announcementReads: many(announcementReads),
  pushSubscriptions: many(pushSubscriptions),
  uploadedResources: many(resources),
  noteChunks: many(noteChunks),
  noteIndexEntries: many(noteIndex),
  aiConversations: many(aiConversations),
  quizAttempts: many(quizAttempts),
  aiUsage: many(aiUsage),
}));

export const studentsRelations = relations(students, ({ one, many }) => ({
  user: one(users, {
    fields: [students.userId],
    references: [users.id],
  }),
  division: one(divisions, {
    fields: [students.divisionId],
    references: [divisions.id],
  }),
  electives: many(studentElectives),
  assignmentMarks: many(assignmentMarks),
  pushLogs: many(pushLog),
}));

export const studentElectivesRelations = relations(studentElectives, ({ one }) => ({
  student: one(students, {
    fields: [studentElectives.studentId],
    references: [students.id],
  }),
  program: one(programs, {
    fields: [studentElectives.programId],
    references: [programs.id],
  }),
  subject: one(subjects, {
    fields: [studentElectives.subjectId],
    references: [subjects.id],
  }),
}));

export const facultyTeachingRelations = relations(facultyTeaching, ({ one }) => ({
  user: one(users, {
    fields: [facultyTeaching.userId],
    references: [users.id],
  }),
  subject: one(subjects, {
    fields: [facultyTeaching.subjectId],
    references: [subjects.id],
  }),
  division: one(divisions, {
    fields: [facultyTeaching.divisionId],
    references: [divisions.id],
  }),
}));

export const notesRelations = relations(notes, ({ one, many }) => ({
  owner: one(users, {
    fields: [notes.ownerId],
    references: [users.id],
  }),
  outgoingLinks: many(noteLinks, { relationName: "noteOutgoingLinks" }),
  incomingLinks: many(noteLinks, { relationName: "noteIncomingLinks" }),
  chunks: many(noteChunks),
  indexEntry: one(noteIndex, {
    fields: [notes.id],
    references: [noteIndex.noteId],
  }),
}));

export const noteLinksRelations = relations(noteLinks, ({ one }) => ({
  note: one(notes, {
    fields: [noteLinks.noteId],
    references: [notes.id],
    relationName: "noteOutgoingLinks",
  }),
  topic: one(topics, {
    fields: [noteLinks.topicId],
    references: [topics.id],
  }),
  targetNote: one(notes, {
    fields: [noteLinks.targetNoteId],
    references: [notes.id],
    relationName: "noteIncomingLinks",
  }),
}));

export const assignmentsRelations = relations(assignments, ({ one, many }) => ({
  subject: one(subjects, {
    fields: [assignments.subjectId],
    references: [subjects.id],
  }),
  unit: one(units, {
    fields: [assignments.unitId],
    references: [units.id],
  }),
  creator: one(users, {
    fields: [assignments.createdBy],
    references: [users.id],
  }),
  divisions: many(assignmentDivisions),
  marks: many(assignmentMarks),
  pushLogs: many(pushLog),
}));

export const assignmentDivisionsRelations = relations(assignmentDivisions, ({ one }) => ({
  assignment: one(assignments, {
    fields: [assignmentDivisions.assignmentId],
    references: [assignments.id],
  }),
  division: one(divisions, {
    fields: [assignmentDivisions.divisionId],
    references: [divisions.id],
  }),
}));

export const assignmentMarksRelations = relations(assignmentMarks, ({ one }) => ({
  assignment: one(assignments, {
    fields: [assignmentMarks.assignmentId],
    references: [assignments.id],
  }),
  student: one(students, {
    fields: [assignmentMarks.studentId],
    references: [students.id],
  }),
  marker: one(users, {
    fields: [assignmentMarks.markedBy],
    references: [users.id],
  }),
}));

export const announcementsRelations = relations(announcements, ({ one, many }) => ({
  author: one(users, {
    fields: [announcements.authorUserId],
    references: [users.id],
  }),
  division: one(divisions, {
    fields: [announcements.divisionId],
    references: [divisions.id],
  }),
  subject: one(subjects, {
    fields: [announcements.subjectId],
    references: [subjects.id],
  }),
  reads: many(announcementReads),
}));

export const announcementReadsRelations = relations(announcementReads, ({ one }) => ({
  user: one(users, {
    fields: [announcementReads.userId],
    references: [users.id],
  }),
  announcement: one(announcements, {
    fields: [announcementReads.announcementId],
    references: [announcements.id],
  }),
}));

export const pushSubscriptionsRelations = relations(pushSubscriptions, ({ one }) => ({
  user: one(users, {
    fields: [pushSubscriptions.userId],
    references: [users.id],
  }),
}));

export const pushLogRelations = relations(pushLog, ({ one }) => ({
  assignment: one(assignments, {
    fields: [pushLog.assignmentId],
    references: [assignments.id],
  }),
  student: one(students, {
    fields: [pushLog.studentId],
    references: [students.id],
  }),
}));

export const resourcesRelations = relations(resources, ({ one, many }) => ({
  subject: one(subjects, {
    fields: [resources.subjectId],
    references: [subjects.id],
  }),
  unit: one(units, {
    fields: [resources.unitId],
    references: [units.id],
  }),
  uploader: one(users, {
    fields: [resources.uploadedBy],
    references: [users.id],
  }),
  divisions: many(resourceDivisions),
  chunks: many(resourceChunks),
}));

export const resourceDivisionsRelations = relations(resourceDivisions, ({ one }) => ({
  resource: one(resources, {
    fields: [resourceDivisions.resourceId],
    references: [resources.id],
  }),
  division: one(divisions, {
    fields: [resourceDivisions.divisionId],
    references: [divisions.id],
  }),
}));

export const resourceChunksRelations = relations(resourceChunks, ({ one }) => ({
  resource: one(resources, {
    fields: [resourceChunks.resourceId],
    references: [resources.id],
  }),
}));

export const noteChunksRelations = relations(noteChunks, ({ one }) => ({
  note: one(notes, {
    fields: [noteChunks.noteId],
    references: [notes.id],
  }),
  owner: one(users, {
    fields: [noteChunks.ownerId],
    references: [users.id],
  }),
}));

export const noteIndexRelations = relations(noteIndex, ({ one }) => ({
  note: one(notes, {
    fields: [noteIndex.noteId],
    references: [notes.id],
  }),
  owner: one(users, {
    fields: [noteIndex.ownerId],
    references: [users.id],
  }),
}));

export const aiConversationsRelations = relations(aiConversations, ({ one, many }) => ({
  owner: one(users, {
    fields: [aiConversations.ownerId],
    references: [users.id],
  }),
  subject: one(subjects, {
    fields: [aiConversations.subjectId],
    references: [subjects.id],
  }),
  messages: many(aiMessages),
}));

export const aiMessagesRelations = relations(aiMessages, ({ one }) => ({
  conversation: one(aiConversations, {
    fields: [aiMessages.conversationId],
    references: [aiConversations.id],
  }),
}));

export const quizzesRelations = relations(quizzes, ({ one, many }) => ({
  subject: one(subjects, {
    fields: [quizzes.subjectId],
    references: [subjects.id],
  }),
  unit: one(units, {
    fields: [quizzes.unitId],
    references: [units.id],
  }),
  topic: one(topics, {
    fields: [quizzes.topicId],
    references: [topics.id],
  }),
  attempts: many(quizAttempts),
}));

export const quizAttemptsRelations = relations(quizAttempts, ({ one }) => ({
  quiz: one(quizzes, {
    fields: [quizAttempts.quizId],
    references: [quizzes.id],
  }),
  user: one(users, {
    fields: [quizAttempts.userId],
    references: [users.id],
  }),
  unit: one(units, {
    fields: [quizAttempts.unitId],
    references: [units.id],
  }),
  topic: one(topics, {
    fields: [quizAttempts.topicId],
    references: [topics.id],
  }),
}));

export const aiUsageRelations = relations(aiUsage, ({ one }) => ({
  user: one(users, {
    fields: [aiUsage.userId],
    references: [users.id],
  }),
}));

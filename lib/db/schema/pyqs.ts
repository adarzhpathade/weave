import { index, integer, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { timestamps } from "./common";
import { subjects, units } from "./syllabus";

export const pyqQuestions = pgTable(
  "pyq_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    unitId: uuid("unit_id").references(() => units.id, { onDelete: "set null" }),
    exam: text("exam").notNull(),
    year: integer("year").notNull(),
    questionNo: text("question_no").notNull(),
    text: text("text").notNull(),
    marks: integer("marks"),
    sourceUrl: text("source_url"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("pyq_questions_subject_exam_no_uidx").on(
      table.subjectId,
      table.exam,
      table.questionNo,
    ),
    index("pyq_questions_unit_id_idx").on(table.unitId),
  ],
);

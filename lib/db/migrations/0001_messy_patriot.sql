CREATE TABLE "pyq_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject_id" uuid NOT NULL,
	"unit_id" uuid,
	"exam" text NOT NULL,
	"year" integer NOT NULL,
	"question_no" text NOT NULL,
	"text" text NOT NULL,
	"marks" integer,
	"source_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pyq_questions" ADD CONSTRAINT "pyq_questions_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pyq_questions" ADD CONSTRAINT "pyq_questions_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pyq_questions_subject_exam_no_uidx" ON "pyq_questions" USING btree ("subject_id","exam","question_no");--> statement-breakpoint
CREATE INDEX "pyq_questions_unit_id_idx" ON "pyq_questions" USING btree ("unit_id");
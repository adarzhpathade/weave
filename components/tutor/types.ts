import type { UIMessage } from "ai";

export type TutorSource = {
  n: number;
  kind: "material" | "note";
  id: string;
  title: string;
  page: number | null;
  excerpt: string;
  href: string;
};

export type TutorSuggestion = {
  topicId: string;
  topicTitle: string;
  unitTitle: string;
  subjectShortName: string;
};

export type TutorDataParts = {
  sources: TutorSource[];
  suggestion: TutorSuggestion;
  conversation: { id: string; title: string };
};

export type TutorUIMessage = UIMessage<unknown, TutorDataParts>;

export type TutorSubject = {
  id: string;
  shortName: string;
  name: string;
  colorIndex: number;
};

export type TutorConversationRow = {
  id: string;
  title: string;
  subjectId: string | null;
  updatedAt: string;
};

export type TutorPageData = {
  configured: boolean;
  now: string;
  subjects: TutorSubject[];
  conversations: TutorConversationRow[];
  active: {
    id: string;
    title: string;
    subjectId: string | null;
    messages: TutorUIMessage[];
  } | null;
  usage: { used: number; limit: number };
  hasMaterial: boolean;
  /** Topics of units that have a readable PDF, in syllabus order: the starter questions are built from them. */
  starterTopics: { subjectId: string; title: string }[];
};

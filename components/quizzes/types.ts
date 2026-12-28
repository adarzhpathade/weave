export type StoredQuizQuestion = {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  topicId: string | null;
};

export type QuizQuestion = {
  question: string;
  options: string[];
};

export type QuizScope = {
  subjectId: string;
  unitId: string;
  topicId: string | null;
};

export type QuizTopicRow = {
  id: string;
  title: string;
  bestScore: number | null;
};

export type QuizUnitRow = {
  id: string;
  order: number;
  title: string;
  hasMaterial: boolean;
  bestScore: number | null;
  attempts: number;
  topics: QuizTopicRow[];
};

export type QuizSubjectBlock = {
  id: string;
  name: string;
  shortName: string;
  colorIndex: number;
  units: QuizUnitRow[];
};

export type QuizzesPageData = {
  configured: boolean;
  subjects: QuizSubjectBlock[];
  usage: { used: number; limit: number };
};

export type QuizPlayData = {
  unitId: string;
  topicId: string | null;
  id: string;
  subjectId: string;
  subjectShortName: string;
  colorIndex: number;
  unitTitle: string;
  topicTitle: string | null;
  bestScore: number | null;
  questions: QuizQuestion[];
};

export type QuizResultItem = {
  question: string;
  options: string[];
  chosenIndex: number;
  correctIndex: number;
  explanation: string;
};

export type QuizResult = {
  attemptId: string;
  score: number;
  correctCount: number;
  totalCount: number;
  bestScore: number;
  passed: boolean;
  items: QuizResultItem[];
};

export enum QuestionType {
  MCQ = 0,
  MultipleCorrect = 1,
  TrueFalse = 2,
  Subjective = 3,
  LongAnswer = 4,
  CodeEvaluation = 5,
  FillInTheBlanks = 6,
  MatchFollowing = 7,
  AssertionReason = 8,
  Numerical = 9,
  PassageBased = 10,
}

export interface MatchPair {
  left: string;
  right: string;
}

export enum QuestionStatus {
  Draft = 0,
  PendingReview = 1,
  Approved = 2,
  Rejected = 3,
  Published = 4,
  Archived = 5,
}

export interface QuestionOption {
  id: string;
  displayId?: string;
  text: string;
  imageUrl?: string | null;
}

export interface ReviewLog {
  reviewerId: string;
  action: QuestionStatus;
  comment: string;
  timestamp: string;
}

export interface QuestionDto {
  id: string;
  displayQuestionId?: string;
  questionText: string;
  type: QuestionType;
  options: QuestionOption[];
  difficultyId: string;
  categoryId?: string | null;
  subjectId?: string | null;
  topicId?: string | null;
  subtopicId?: string | null;
  chapterId?: string | null;
  language?: string | null;
  imageUrl?: string | null;
  codeSnippet?: string | null;
  matchPairs?: MatchPair[] | null;
  assertionText?: string | null;
  reasonText?: string | null;
  numericalAnswer?: number | null;
  numericalTolerance?: number | null;
  numericalUnit?: string | null;
  passageText?: string | null;
  correctAnswer?: string | null;
  correctOptions?: string[];
  explanation?: string | null;
  status: QuestionStatus;
  version: number;
  isExamExclusive?: boolean;
  exclusiveExamId?: string | null;
  createdAt: string;
}

export interface QuestionWithAnswer extends QuestionDto {
  reviewHistory: ReviewLog[];
}

export interface QuestionEntity extends QuestionWithAnswer {
  createdBy: string;
  updatedBy?: string | null;
  updatedAt?: string | null;
  isActive: boolean;
}

export interface CreateQuestionRequest {
  questionText: string;
  type: QuestionType;
  options: QuestionOption[];
  difficultyId: string;
  categoryId?: string | null;
  subjectId?: string | null;
  topicId?: string | null;
  subtopicId?: string | null;
  chapterId?: string | null;
  language?: string | null;
  imageUrl?: string | null;
  codeSnippet?: string | null;
  matchPairs?: MatchPair[] | null;
  assertionText?: string | null;
  reasonText?: string | null;
  numericalAnswer?: number | null;
  numericalTolerance?: number | null;
  numericalUnit?: string | null;
  passageText?: string | null;
  correctAnswer?: string | null;
  correctOptions?: string[];
  explanation?: string | null;
}

export interface Category {
  id: string;
  name: string;
  description?: string | null;
  createdAt: string;
}

export interface Subject {
  id: string;
  categoryId: string;
  name: string;
  createdAt: string;
}

export interface Topic {
  id: string;
  subjectId: string;
  name: string;
  createdAt: string;
}

export interface CsvImportError {
  rowNumber: number;
  questionPreview: string;
  error: string;
}

export interface BulkQuestionImportResult {
  message: string;
  dryRun: boolean;
  totalRows: number;
  importedCount: number;
  failedCount: number;
  errors: CsvImportError[];
  questions: QuestionDto[];
}

export interface CsvImportOptions {
  dryRun?: boolean;
  skipInvalidRows?: boolean;
  defaultCategoryId?: string;
  defaultSubjectId?: string;
  defaultTopicId?: string;
  defaultStatus?: QuestionStatus;
}

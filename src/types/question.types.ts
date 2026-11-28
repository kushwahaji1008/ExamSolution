export enum QuestionType {
  MCQ = 0,
  MultipleCorrect = 1,
  TrueFalse = 2,
  Subjective = 3,
  LongAnswer = 4,
  CodeEvaluation = 5,
  FillInTheBlanks = 6,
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
  questionText: string;
  type: QuestionType;
  options: QuestionOption[];
  marks: number;
  difficultyId: string;
  categoryId?: string | null;
  subjectId?: string | null;
  topicId?: string | null;
  imageUrl?: string | null;
  codeSnippet?: string | null;
  status: QuestionStatus;
  version: number;
  isExamExclusive?: boolean;
  exclusiveExamId?: string | null;
  createdAt: string;
}

export interface QuestionWithAnswer extends QuestionDto {
  correctAnswer?: string | null;
  correctOptions: string[];
  explanation?: string | null;
  reviewHistory: ReviewLog[];
}

export interface QuestionEntity extends QuestionWithAnswer {
  negativeMarks?: number | null;
  createdBy: string;
  updatedBy?: string | null;
  updatedAt?: string | null;
  isActive: boolean;
}

export interface CreateQuestionRequest {
  questionText: string;
  type: QuestionType;
  options: QuestionOption[];
  correctAnswer?: string | null;
  correctOptions: string[];
  marks: number;
  negativeMarks?: number | null;
  difficultyId: string;
  categoryId?: string | null;
  subjectId?: string | null;
  topicId?: string | null;
  explanation?: string | null;
  imageUrl?: string | null;
  codeSnippet?: string | null;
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

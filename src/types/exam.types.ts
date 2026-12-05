import type { QuestionDto } from './question.types';

export enum ExamType {
  MCQ = 0,
  Subjective = 1,
  Mixed = 2,
  CodeEvaluation = 3,
}

export enum ExamStatus {
  Draft = 0,
  Published = 1,
  Scheduled = 2,
  Active = 3,
  Completed = 4,
  Cancelled = 5,
  Archived = 6,
}

export interface ExamSection {
  id: string;
  title: string;
  description: string;
  orderIndex: number;
  marksPerQuestion?: number;
  negativeMarksPerQuestion?: number;
  totalMarks?: number;
  questionIds: string[];
  questionCount?: number;
}

export interface ExamSettings {
  randomizeQuestions: boolean;
  randomizeSections: boolean;
  allowReview: boolean;
  showResultsImmediately: boolean;
  requireProctoring: boolean;
  preventTabSwitch: boolean;
  enableAutoSubmit: boolean;
  gracePeriodMinutes?: number | null;
}

export interface ExamGrading {
  enableNegativeMarking: boolean;
  negativeMarkingPercentage: number;
  sectionalPassMarksEnabled: boolean;
}

export interface ExamAnswerKeyItem {
  questionId: string;
  correctAnswer?: string | null;
  correctOptions: string[];
  updatedBy: string;
  updatedAt: string;
}

export interface AnswerKeyOptionItem {
  id: string;
  optionNo?: number;
  displayId?: string;
  label: string;
  text: string;
}

export interface AnswerKeyQuestionRow {
  questionId: string;
  questionNo?: number;
  displayQuestionId?: string;
  questionText: string;
  type: string;
  options: AnswerKeyOptionItem[];
  correctAnswer?: string | null;
  correctOptions: string[];
}

export interface AnswerKeyWorkspaceSection {
  id: string;
  title: string;
  orderIndex: number;
  marksPerQuestion: number;
  negativeMarksPerQuestion: number;
  questions: AnswerKeyQuestionRow[];
}

export interface AnswerKeyWorkspace {
  examId: string;
  title: string;
  hasAnswerKey: boolean;
  answerKeyUploadedAt?: string | null;
  answerKeyUploadedBy?: string | null;
  sections: AnswerKeyWorkspaceSection[];
  unsectionedQuestions: AnswerKeyQuestionRow[];
  answerKey: ExamAnswerKeyItem[];
}

export interface SaveExamAnswerKeyRequest {
  entries: Array<{
    questionId: string;
    correctAnswer?: string | null;
    correctOptions: string[];
  }>;
  autoEvaluate?: boolean;
  publishResults?: boolean;
}

export interface ExamAnswerKeyEvaluationSummary {
  examId: string;
  attemptsFound: number;
  evaluatedCount: number;
  publishedCount: number;
  awaitingManualCount: number;
  answerKeyCount: number;
  message: string;
}

export interface ExamAnswerKeyCsvImportResult {
  message: string;
  totalRows: number;
  matchedCount: number;
  failedCount: number;
  errors: ExamCsvError[];
  savedEntries: ExamAnswerKeyItem[];
  evaluation?: ExamAnswerKeyEvaluationSummary | null;
}

export interface Exam {
  id: string;
  examId: string;
  courseId: string;
  examSeriesId?: string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  durationMinutes: number;
  scheduledStartTime?: string | null;
  scheduledEndTime?: string | null;
  type: ExamType;
  status: ExamStatus;
  createdBy: string;
  createdAt: string;
  updatedAt?: string | null;
  questionIds: string[];
  questionCount?: number;
  sections: ExamSection[];
  settings: ExamSettings;
  grading: ExamGrading;
  instructionsHtml?: string | null;
  defaultMarksPerQuestion?: number;
  defaultNegativeMarksPerQuestion?: number;
  totalMarks: number;
  passingMarks: number;
  hasAnswerKey?: boolean;
  answerKeyUploadedAt?: string | null;
  answerKeyUploadedBy?: string | null;
  allowedStudents: string[];
  blockedStudents: string[];
  version: string;
  parentExamId?: string | null;
  isLatestVersion: boolean;
}

export interface ExamDto {
  id: string;
  examId: string;
  courseId: string;
  examSeriesId?: string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  durationMinutes: number;
  scheduledStartTime?: string | null;
  scheduledEndTime?: string | null;
  type: ExamType;
  status: ExamStatus;
  createdBy: string;
  createdAt: string;
  version: string;
  questionCount: number;
  sectionCount: number;
  defaultMarksPerQuestion?: number;
  defaultNegativeMarksPerQuestion?: number;
  totalMarks: number;
  passingMarks: number;
  hasAnswerKey?: boolean;
  answerKeyUploadedAt?: string | null;
  settings: ExamSettings;
  grading: ExamGrading;
}

export interface CreateExamRequest {
  courseId: string;
  examSeriesId?: string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  durationMinutes: number;
  scheduledStartTime?: string | null;
  scheduledEndTime?: string | null;
  type: ExamType;
  status?: ExamStatus;
  questionIds: string[];
  sections?: ExamSection[];
  settings: ExamSettings;
  grading: ExamGrading;
  defaultMarksPerQuestion?: number;
  defaultNegativeMarksPerQuestion?: number;
  totalMarks: number;
  passingMarks: number;
  allowedStudents: string[];
  blockedStudents?: string[];
  instructionsHtml?: string | null;
}

export interface ExamCsvError {
  rowNumber: number;
  questionPreview: string;
  error: string;
}

export interface ExamCsvImportedSection {
  sectionTitle: string;
  questionCount: number;
  totalMarks: number;
  questionIds: string[];
  questions: QuestionDto[];
}

export interface ExamCsvImportResponse {
  message: string;
  dryRun: boolean;
  totalRows: number;
  importedCount: number;
  failedCount: number;
  errors: ExamCsvError[];
  sections: ExamCsvImportedSection[];
}

export interface AutoQuestionRule {
  sectionTitle?: string;
  category?: string;
  subject?: string;
  topic?: string;
  difficulty?: string;
  questionType?: number;
  count: number;
  marksPerQuestion?: number;
  negativeMarksPerQuestion?: number;
}

export interface AutoGenerateExamQuestionsRequest {
  onlyPublished?: boolean;
  allowPartial?: boolean;
  rules: AutoQuestionRule[];
}

export interface AutoGeneratedSection {
  sectionTitle: string;
  requestedCount: number;
  selectedCount: number;
  marksPerQuestion?: number;
  negativeMarksPerQuestion?: number;
  totalMarks: number;
  questionIds: string[];
  questions: QuestionDto[];
}

export interface AutoGenerateExamQuestionsResponse {
  success: boolean;
  message: string;
  totalQuestions: number;
  totalMarks: number;
  sections: AutoGeneratedSection[];
}

export interface AutoCreateExamRequest extends AutoGenerateExamQuestionsRequest {
  courseId?: string;
  title: string;
  description?: string;
  thumbnailUrl?: string;
  durationMinutes: number;
  type: ExamType;
  status: ExamStatus;
  passingMarks?: number;
  defaultMarksPerQuestion?: number;
  defaultNegativeMarksPerQuestion?: number;
  instructionsHtml?: string | null;
}

export interface ExamEnrollment {
  id: string;
  enrollmentId: string;
  userId: string;
  examId: string;
  coinsPaid: number;
  walletTransactionId: string;
  status: number;
  enrolledAt: string;
}

export interface ExamSeriesEnrollment {
  id: string;
  enrollmentId: string;
  userId: string;
  seriesId: string;
  coinsPaid: number;
  walletTransactionId: string;
  status: number;
  enrolledAt: string;
}

export interface ExamSeries {
  id: string;
  seriesId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  price: number;
  discountPrice: number;
  isPublished: boolean;
  examIds: string[];
  createdBy: string;
  createdAt: string;
  updatedAt?: string | null;
}

export interface CreateExamSeriesRequest {
  title: string;
  description: string;
  thumbnailUrl?: string;
  price: number;
  discountPrice?: number;
  isPublished?: boolean;
  examIds?: string[];
}

export interface UpdateExamSeriesRequest {
  title: string;
  description: string;
  thumbnailUrl?: string;
  price: number;
  discountPrice: number;
  isPublished: boolean;
  examIds?: string[];
}

export enum AttemptStatus {
  NotStarted = 0,
  InProgress = 1,
  Paused = 2,
  Submitted = 3,
  Evaluated = 4,
  Expired = 5,
  Terminated = 6,
  Invalidated = 7,
  Submitting = 8,
}

export enum EventType {
  Started = 0,
  Paused = 1,
  Resumed = 2,
  Submitted = 3,
  ForceSubmitted = 4,
  Terminated = 5,
  Invalidated = 6,
  Restored = 7,
  TimeExtended = 8,
  AnswerSaved = 9,
  FlagToggled = 10,
  Navigation = 11,
  WindowBlurred = 12,
  WindowFocused = 13,
  Disconnected = 14,
  Reconnected = 15,
  Sync = 16,
}

export interface Answer {
  questionId: string;
  selectedOption?: string | null;
  selectedOptions: string[];
  textAnswer?: string | null;
  codeAnswer?: string | null;
  answeredAt?: string | null;
  lastModifiedAt?: string | null;
  isCorrect: boolean;
  marksAwarded: number;
}

export interface AttemptEvent {
  type: EventType;
  description: string;
  timestamp: string;
  questionId?: string | null;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  studentId: string;
  studentName: string;
  startedAt: string;
  expiresAt?: string | null;
  baseDurationMinutes?: number;
  allowedQuestionIds?: string[];
  submittedAt?: string | null;
  actualEndTime?: string | null;
  lastSyncedAt?: string | null;
  lastPausedAt?: string | null;
  totalPausedSeconds: number;
  extraTimeGrantedMinutes: number;
  terminationReason?: string | null;
  invalidationReason?: string | null;
  status: AttemptStatus;
  answers: Answer[];
  questionFlags: Record<string, boolean>;
  visitedQuestions: string[];
  timeSpentMinutes: number;
  score?: number | null;
  percentage?: number | null;
  result?: string | null;
  autoSubmitted: boolean;
  activityLog: AttemptEvent[];
}

export interface AttemptDto {
  id: string;
  examId: string;
  studentId: string;
  studentName: string;
  startedAt: string;
  expiresAt?: string | null;
  baseDurationMinutes?: number;
  allowedQuestionIds?: string[];
  submittedAt?: string | null;
  status: AttemptStatus;
  timeSpentMinutes: number;
  extraTimeGrantedMinutes: number;
  score?: number | null;
  percentage?: number | null;
  result?: string | null;
  totalQuestions: number;
  answeredQuestions: number;
  flaggedQuestions: number;
}

export interface SubmitAnswerRequest {
  selectedOption?: string | null;
  selectedOptions: string[];
  textAnswer?: string | null;
  codeAnswer?: string | null;
  revision?: number;
  clientRequestId?: string;
}

export interface SaveResponseResult {
  success: boolean;
  conflict: boolean;
  idempotentReplay: boolean;
  status: string;
  message: string;
  questionId: string;
  revision: number;
  savedAtUtc: string;
  timeRemainingSeconds: number;
}

export interface AttemptTimerResponse {
  attemptId: string;
  timeRemainingSeconds: number;
  extraTimeGrantedMinutes: number;
  status: string;
  serverUtcNow: string;
  expiresAt?: string | null;
  isExpired: boolean;
}

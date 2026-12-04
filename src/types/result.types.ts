export enum ResultStatus {
  PendingCalculation = 0,
  AwaitingManualGrading = 1,
  Calculated = 2,
  Finalized = 3,
  Published = 4,
}

export interface QuestionGrade {
  questionId: string;
  displayQuestionId?: string;
  sectionId?: string;
  sectionTitle?: string;
  sectionOrderIndex?: number;
  marksPerQuestion?: number;
  negativeMarksPerQuestion?: number;
  score: number;
  maxScore: number;
  isCorrect: boolean;
  attempted?: boolean;
  needsManualGrading: boolean;
  evaluatorId?: string | null;
  overrideReason?: string | null;
}

export interface SectionGrade {
  sectionId: string;
  sectionTitle: string;
  orderIndex: number;
  marksPerQuestion: number;
  negativeMarksPerQuestion: number;
  totalQuestions: number;
  attemptedQuestions: number;
  correctCount: number;
  wrongCount: number;
  unattemptedCount: number;
  positiveScore: number;
  negativeDeduction: number;
  totalScore: number;
  maxScore: number;
  percentage: number;
}

export interface ExamResult {
  id: string;
  attemptId: string;
  examId: string;
  userId: string;
  status: ResultStatus;
  isAwaitingAnswerKey?: boolean;
  totalScore: number;
  maxScore: number;
  passingScore: number;
  isPassed: boolean;
  percentage: number;
  breakdown: QuestionGrade[];
  sectionBreakdown?: SectionGrade[];
  calculatedAt?: string | null;
  finalizedAt?: string | null;
  publishedAt?: string | null;
}

export interface Certificate {
  id: string;
  resultId: string;
  userId: string;
  examId: string;
  issuedAt: string;
  certificateUrl: string;
  verificationCode: string;
}

export interface PublicCertificateVerification {
  id: string;
  resultId: string;
  examId: string;
  issuedAt: string;
  certificateUrl: string;
  verificationCode: string;
  userId?: string;
}

export interface CertificateVerificationResponse {
  valid: boolean;
  message?: string;
  certificate?: PublicCertificateVerification;
}

export interface LeaderboardEntry {
  rank: number;
  resultId: string;
  userId: string;
  studentName: string;
  profilePicture?: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  isPassed: boolean;
  calculatedAt?: string | null;
  publishedAt?: string | null;
}

export interface MyExamRankSummary {
  rank: number;
  totalStudents: number;
  percentile: number;
  resultId: string;
  userId: string;
  studentName?: string;
  profilePicture?: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  isPassed: boolean;
  publishedAt?: string | null;
}

export interface ExamLeaderboardResponse {
  examId: string;
  examTitle: string;
  examThumbnailUrl?: string;
  totalParticipants: number;
  leaderboard: LeaderboardEntry[];
  myRank?: MyExamRankSummary | null;
}

export interface MyExamRankItem {
  resultId: string;
  examId: string;
  examTitle: string;
  examThumbnailUrl?: string;
  courseId?: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  isPassed: boolean;
  rank: number;
  totalStudents: number;
  percentile: number;
  publishedAt?: string | null;
}

export interface ReleasedExamSummary {
  examId: string;
  examTitle: string;
  examThumbnailUrl?: string;
  participantCount: number;
  topScore: number;
  maxScore: number;
  latestPublishedAt?: string | null;
  myResultId?: string | null;
  myRank?: number | null;
  myTotalStudents?: number;
  myPercentile?: number | null;
  myScore?: number | null;
  myPercentage?: number | null;
  myIsPassed?: boolean | null;
}

export interface MyRanksOverviewResponse {
  myRanks: MyExamRankItem[];
  releasedExams: ReleasedExamSummary[];
  awaitingReleaseCount: number;
}

export interface StaffExamResultSummary {
  examId: string;
  title: string;
  courseId: string;
  thumbnailUrl?: string;
  status: string;
  createdBy: string;
  createdAt: string;
  scheduledStartTime?: string | null;
  hasAnswerKey: boolean;
  answerKeyCount: number;
  totalQuestions: number;
  totalMarks: number;
  passingMarks: number;
  totalAttempts: number;
  completedAttempts: number;
  inProgressAttempts: number;
  evaluatedCount: number;
  awaitingEvaluationCount: number;
  publishedCount: number;
  passedCount: number;
  averagePercentage: number;
  highestScore: number;
  latestAttemptAt?: string | null;
}

export interface StaffExamStudentSubmission {
  attemptId: string;
  examId: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  profilePicture?: string;
  attemptStatus: string;
  attemptStartedAt: string;
  attemptSubmittedAt?: string | null;
  timeSpentMinutes: number;
  totalQuestions: number;
  answeredCount: number;
  resultId?: string | null;
  resultStatus?: ResultStatus | null;
  isAwaitingAnswerKey: boolean;
  totalScore?: number | null;
  maxScore?: number | null;
  passingScore?: number | null;
  percentage?: number | null;
  isPassed?: boolean | null;
  rank?: number | null;
  calculatedAt?: string | null;
  publishedAt?: string | null;
  certificateId?: string | null;
  certificateVerificationCode?: string | null;
}

export interface StaffExamSubmissionsResponse {
  exam: StaffExamResultSummary;
  submissions: StaffExamStudentSubmission[];
}

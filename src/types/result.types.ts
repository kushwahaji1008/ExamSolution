export enum ResultStatus {
  PendingCalculation = 0,
  AwaitingManualGrading = 1,
  Calculated = 2,
  Finalized = 3,
  Published = 4,
}

export interface QuestionGrade {
  questionId: string;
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

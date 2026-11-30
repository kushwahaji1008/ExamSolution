export enum ResultStatus {
  PendingCalculation = 0,
  AwaitingManualGrading = 1,
  Calculated = 2,
  Finalized = 3,
  Published = 4,
}

export interface QuestionGrade {
  questionId: string;
  score: number;
  maxScore: number;
  isCorrect: boolean;
  needsManualGrading: boolean;
  evaluatorId?: string | null;
  overrideReason?: string | null;
}

export interface ExamResult {
  id: string;
  attemptId: string;
  examId: string;
  userId: string;
  status: ResultStatus;
  totalScore: number;
  maxScore: number;
  passingScore: number;
  isPassed: boolean;
  percentage: number;
  breakdown: QuestionGrade[];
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

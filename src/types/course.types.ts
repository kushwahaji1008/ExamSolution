export enum CourseStatus {
  Draft = 0,
  Published = 1,
  Archived = 2,
}

export enum CourseLevel {
  Beginner = 0,
  Intermediate = 1,
  Advanced = 2,
  AllLevels = 3,
}

export enum CurriculumType {
  Video = 0,
  Document = 1,
  Quiz = 2,
  Assignment = 3,
}

export interface CurriculumItem {
  id: string;
  title: string;
  type: CurriculumType;
  contentUrl: string;
  orderIndex: number;
  isFreePreview: boolean;
  durationSeconds: number;
}

export interface CourseSection {
  id: string;
  title: string;
  orderIndex: number;
  items: CurriculumItem[];
}

export interface Course {
  id: string;
  courseId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  status: CourseStatus;
  level: CourseLevel;
  coursePrice: number;
  discountCoursePrice: number;
  enrollmentCount: number;
  createdBy: string;
  instructorIds: string[];
  createdAt: string;
  updatedAt?: string | null;
  sections: CourseSection[];
}

export interface CreateCourseRequest {
  title: string;
  description: string;
  thumbnailUrl?: string;
  level: CourseLevel;
  coursePrice: number;
}

export interface CreateSectionRequest {
  title: string;
}

export interface CreateCurriculumItemRequest {
  title: string;
  type: CurriculumType;
  contentUrl: string;
  isFreePreview: boolean;
  durationSeconds: number;
}

export interface MediaAccessResponse {
  streamUrl: string;
  isLocalHosted: boolean;
  itemType?: CurriculumType;
  title: string;
  durationSeconds: number;
  watermarkText: string;
  expiresAt: string;
}

export enum EnrollmentStatus {
  PendingPayment = 1,
  Active = 2,
  Expired = 3,
  Revoked = 4,
}

export interface Enrollment {
  id: string;
  enrollmentId: string;
  userId: string;
  courseId: string;
  coinsPaid: number;
  walletTransactionId: string;
  status: EnrollmentStatus;
  enrolledAt: string;
  validUntil?: string | null;
}

export interface PracticeSubjectInfo {
  id: string;
  name: string;
  categoryId: string;
  questionCount: number;
}

export interface PracticeTopicInfo {
  id: string;
  name: string;
  subjectId: string;
  questionCount: number;
}

export interface PracticeBankCatalog {
  totalAvailableQuestions: number;
  subjects: PracticeSubjectInfo[];
  topics: PracticeTopicInfo[];
}

export interface CoursePracticeOptionItem {
  id: string;
  optionNo: number;
  text: string;
}

export interface CoursePracticeQuestionItem {
  questionId: string;
  questionNo: number;
  questionText: string;
  type: string;
  options: CoursePracticeOptionItem[];
  codeSnippet?: string | null;
  imageUrl?: string | null;
  selectedOption?: string | null;
  selectedOptions: string[];
  textAnswer?: string | null;
  isCorrect: boolean;
  correctAnswer?: string | null;
  correctOptions: string[];
  explanation?: string | null;
}

export interface CoursePracticeSession {
  id: string;
  sessionId: string;
  courseId: string;
  subjectId?: string | null;
  subjectName: string;
  topicId?: string | null;
  topicName: string;
  difficultyId?: string | null;
  status: string;
  totalQuestions: number;
  score: number;
  maxScore: number;
  percentage: number;
  startedAtUtc: string;
  submittedAtUtc?: string | null;
  items: CoursePracticeQuestionItem[];
}

export interface CoursePracticeHistoryItem {
  id: string;
  sessionId: string;
  courseId: string;
  subjectName: string;
  topicName: string;
  difficultyId: string;
  status: string;
  totalQuestions: number;
  score: number;
  maxScore: number;
  percentage: number;
  startedAtUtc: string;
  submittedAtUtc?: string | null;
}

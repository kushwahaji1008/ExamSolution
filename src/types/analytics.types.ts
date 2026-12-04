export enum ReportStatus {
  Pending = 0,
  Processing = 1,
  Completed = 2,
  Failed = 3,
}

export interface AnalyticsReport {
  id: string;
  name: string;
  type: string;
  status: ReportStatus;
  requestedBy: string;
  createdAt: string;
  generatedAt?: string | null;
  downloadUrl?: string | null;
  errorMessage?: string | null;
  filters: Record<string, string>;
}

export interface CreateReportRequest {
  name: string;
  type: string;
  filters: Record<string, string>;
}

export interface AdminDashboardStats {
  totalUsers: number;
  activeExams: number;
  revenue: number;
}

export interface StudentDashboardStats {
  examsTaken: number;
  averageScore: number;
  upcomingExams: number;
}

export interface InstructorDashboardStats {
  coursesCreated: number;
  totalStudentsEnrolled: number;
}

export interface PlatformOverviewStats {
  uptime: string;
  activeConnections: number;
}

export interface AdvancedSectionAnalyticsItem {
  sectionId: string;
  sectionTitle: string;
  orderIndex: number;
  questionCount: number;
  maxSectionMarks: number;
  attemptedAnswers: number;
  correctAnswers: number;
  wrongAnswers: number;
  unattemptedCount: number;
  accuracyPercentage: number;
  averageMarksEarned: number;
  totalNegativeDeductions: number;
}

export interface AdvancedQuestionAnalyticsItem {
  questionId: string;
  displayQuestionId: string;
  sectionTitle: string;
  appearances: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  accuracyPercentage: number;
  skipRatePercentage: number;
  negativeDeductions: number;
}

export interface ExamProctoringAnalyticsSummary {
  totalSessions: number;
  flaggedSessions: number;
  suspendedSessions: number;
  totalViolations: number;
  averageRiskScore: number;
  violationsByType: Record<string, number>;
}

export interface AdvancedExamAnalyticsSnapshot {
  examId: string;
  examTitle: string;
  createdBy: string;
  questionCount: number;
  totalMarks: number;
  passingMarks: number;
  totalAttempts: number;
  inProgressAttempts: number;
  completedAttempts: number;
  droppedAttempts: number;
  evaluatedResults: number;
  passedCount: number;
  failedCount: number;
  passRatePercentage: number;
  completionRatePercentage: number;
  dropoutRatePercentage: number;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  averagePercentage: number;
  medianPercentage: number;
  averageCompletionTimeMinutes: number;
  scoreDistributionBuckets: number[];
  sectionBreakdown: AdvancedSectionAnalyticsItem[];
  questionBreakdown: AdvancedQuestionAnalyticsItem[];
  proctoring: ExamProctoringAnalyticsSummary;
}

export interface AnalyticsCourseMetricItem {
  courseId: string;
  title: string;
  status: string;
  enrollments: number;
  revenueCoins: number;
  linkedExamCount: number;
}

export interface AnalyticsSeriesMetricItem {
  seriesId: string;
  title: string;
  isPublished: boolean;
  enrollments: number;
  revenueCoins: number;
  examCount: number;
}

export interface AnalyticsExamSummaryItem {
  examId: string;
  title: string;
  status: string;
  totalAttempts: number;
  completedAttempts: number;
  evaluatedCount: number;
  passedCount: number;
  passRatePercentage: number;
  averagePercentage: number;
  averageCompletionMinutes: number;
  proctoringAlerts: number;
}

export interface DailyActivityPoint {
  date: string;
  attempts: number;
  completed: number;
  enrollments: number;
  revenueCoins: number;
}

export interface TeacherAdvancedAnalyticsSnapshot {
  teacherId: string;
  totalCourses: number;
  publishedCourses: number;
  totalSeries: number;
  totalExams: number;
  activeExams: number;
  totalEnrollments: number;
  totalRevenueCoins: number;
  totalAttempts: number;
  evaluatedResults: number;
  overallPassRatePercentage: number;
  averageScorePercentage: number;
  certificatesIssued: number;
  totalProctoringAlerts: number;
  courses: AnalyticsCourseMetricItem[];
  series: AnalyticsSeriesMetricItem[];
  exams: AnalyticsExamSummaryItem[];
  trend14Days: DailyActivityPoint[];
}

export interface TeacherPerformanceSummaryItem {
  teacherId: string;
  teacherName: string;
  coursesCount: number;
  examsCount: number;
  totalAttempts: number;
  averagePassRatePercentage: number;
}

export interface AdminAdvancedAnalyticsSnapshot {
  totalUsers: number;
  studentsCount: number;
  teachersCount: number;
  adminsCount: number;
  newUsersLast7Days: number;
  activeToday: number;
  totalCourses: number;
  publishedCourses: number;
  totalSeries: number;
  totalExams: number;
  activeExams: number;
  totalQuestions: number;
  totalEnrollments: number;
  courseRevenueCoins: number;
  seriesRevenueCoins: number;
  totalWalletCredits: number;
  totalWalletDebits: number;
  certificatesIssued: number;
  totalAttempts: number;
  inProgressAttempts: number;
  submittedAttempts: number;
  evaluatedResults: number;
  droppedAttempts: number;
  overallPassRatePercentage: number;
  averageScorePercentage: number;
  totalProctoringSessions: number;
  flaggedProctoringSessions: number;
  totalProctoringViolations: number;
  topViolationTypes: Record<string, number>;
  topCourses: AnalyticsCourseMetricItem[];
  topSeries: AnalyticsSeriesMetricItem[];
  topExams: AnalyticsExamSummaryItem[];
  teacherBreakdown: TeacherPerformanceSummaryItem[];
  trend14Days: DailyActivityPoint[];
}

import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error: unknown) => {
        const status = (error as { response?: { status?: number } })?.response?.status;
        if (status && status >= 400 && status < 500) return false;
        return failureCount < 1;
      },
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
});

export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
    security: ['auth', 'security'] as const,
    sessions: ['auth', 'sessions'] as const,
    devices: ['auth', 'devices'] as const,
    activity: (page: number) => ['auth', 'activity', page] as const,
    mfa: ['auth', 'mfa'] as const,
  },
  users: {
    list: (filters: Record<string, unknown>) => ['users', 'list', filters] as const,
    detail: (userId: string) => ['users', 'detail', userId] as const,
    sessions: (userId: string) => ['users', 'sessions', userId] as const,
    activity: (userId: string) => ['users', 'activity', userId] as const,
  },
  courses: {
    all: ['courses', 'all'] as const,
    detail: (courseId: string) => ['courses', 'detail', courseId] as const,
    sections: (courseId: string) => ['courses', 'sections', courseId] as const,
    access: (courseId: string) => ['courses', 'access', courseId] as const,
    myEnrollments: ['enrollments', 'my'] as const,
  },
  wallet: {
    balance: ['wallet', 'balance'] as const,
    transactions: (page = 1, type = 'ALL') => ['wallet', 'transactions', page, type] as const,
    referral: ['wallet', 'referral'] as const,
  },
  exams: {
    all: ['exams', 'all'] as const,
    active: ['exams', 'active'] as const,
    upcoming: ['exams', 'upcoming'] as const,
    detail: (examId: string) => ['exams', 'detail', examId] as const,
    access: (examId: string) => ['exams', 'access', examId] as const,
    myPurchases: ['exams', 'myPurchases'] as const,
    mySeries: ['exam-series', 'my'] as const,
    attempts: (examId: string) => ['exams', 'attempts', examId] as const,
    userAttempts: (userId: string) => ['attempts', 'user', userId] as const,
    attempt: (attemptId: string) => ['attempts', 'detail', attemptId] as const,
    series: ['exam-series', 'all'] as const,
    seriesDetail: (seriesId: string) => ['exam-series', 'detail', seriesId] as const,
  },
  questions: {
    list: (categoryId?: string, difficultyId?: string, subjectId?: string, topicId?: string) =>
      ['questions', 'list', categoryId ?? 'all', difficultyId ?? 'all', subjectId ?? 'all', topicId ?? 'all'] as const,
    detail: (questionId: string) => ['questions', 'detail', questionId] as const,
    categories: ['questions', 'categories'] as const,
    subjects: (categoryId?: string) => ['questions', 'subjects', categoryId ?? 'all'] as const,
    topics: (subjectId?: string) => ['questions', 'topics', subjectId ?? 'all'] as const,
  },
  results: {
    all: ['results', 'all'] as const,
    detail: (resultId: string) => ['results', 'detail', resultId] as const,
    userResults: (userId: string) => ['results', 'user', userId] as const,
    examResults: (examId: string) => ['results', 'exam', examId] as const,
    attemptResult: (attemptId: string) => ['results', 'attempt', attemptId] as const,
    userCertificates: (userId: string) => ['certificates', 'user', userId] as const,
    allCertificates: ['certificates', 'all'] as const,
  },
  proctoring: {
    examSessions: (examId: string) => ['proctoring', 'exam', examId] as const,
    attemptSession: (attemptId: string) => ['proctoring', 'attempt', attemptId] as const,
    session: (sessionId: string) => ['proctoring', 'session', sessionId] as const,
  },
  notifications: {
    list: (unreadOnly: boolean) => ['notifications', 'list', unreadOnly] as const,
    unreadCount: ['notifications', 'unreadCount'] as const,
    preferences: ['notifications', 'preferences'] as const,
  },
  videos: {
    courses: (status?: number, category?: number) => ['videos', 'courses', status ?? 'all', category ?? 'all'] as const,
    course: (courseId: string) => ['videos', 'course', courseId] as const,
    chapters: (courseId: string) => ['videos', 'chapters', courseId] as const,
    lesson: (lessonId: string) => ['videos', 'lesson', lessonId] as const,
    comments: (lessonId: string) => ['videos', 'comments', lessonId] as const,
    myProgress: ['videos', 'progress', 'my'] as const,
    courseProgress: (courseId: string) => ['videos', 'progress', courseId] as const,
    liveUpcoming: ['videos', 'live', 'upcoming'] as const,
    liveActive: ['videos', 'live', 'active'] as const,
    liveDetail: (liveClassId: string) => ['videos', 'live', liveClassId] as const,
  },
  analytics: {
    dashboard: ['analytics', 'dashboard'] as const,
    adminDashboard: ['analytics', 'admin'] as const,
    studentDashboard: ['analytics', 'student'] as const,
    instructorDashboard: ['analytics', 'instructor'] as const,
    platform: ['analytics', 'platform'] as const,
    reports: ['analytics', 'reports'] as const,
    exam: (examId: string) => ['analytics', 'exam', examId] as const,
    user: (userId: string) => ['analytics', 'user', userId] as const,
  },
};

import { apiClient } from '@/lib/apiClient';

export interface StudyDashboardResponse {
  profile: {
    timeZoneId: string;
    dailyGoalMinutes: number;
    minStreakMinutes: number;
    currentStreak: number;
    longestStreak: number;
    totalActiveDays: number;
    lastQualifiedLocalDate?: string | null;
    milestonesUnlocked: number[];
  };
  totals: {
    todayStudySeconds: number;
    todayStudyMinutes: number;
    weeklyStudySeconds: number;
    weeklyStudyMinutes: number;
    monthlyStudySeconds: number;
    monthlyStudyMinutes: number;
    totalStudySeconds: number;
    totalStudyMinutes: number;
    weeklyConsistencyPercentage: number;
    monthlyConsistencyPercentage: number;
    todayGoalMet: boolean;
    todaySessions: number;
    todayLessonsCompleted: number;
    todayVideosWatched: number;
    todayMaterialsAccessed: number;
    todayTestsAttempted: number;
    todayQuestionsPracticed: number;
  };
  calendar: Array<{
    localDate: string;
    studyMinutes: number;
    studySeconds: number;
    sessionsCount: number;
    lessonsCompleted: number;
    videosWatched: number;
    materialsAccessed: number;
    testsAttempted: number;
    questionsPracticed: number;
    goalMet: boolean;
    streakQualified: boolean;
  }>;
  courseProgress: Array<{
    courseId: string;
    courseTitle: string;
    category: string;
    completedItems: number;
    totalItems: number;
    completionPercentage: number;
    watchedMinutes: number;
    lastAccessedAtUtc?: string | null;
  }>;
  recentActivities: Array<{
    id: string;
    eventType: string;
    courseId?: string | null;
    examSeriesId?: string | null;
    resourceId?: string | null;
    durationSeconds: number;
    quantity: number;
    localDate: string;
    occurredAtUtc: string;
  }>;
}

export interface CourseProgressResponse {
  courseId: string;
  totalItems: number;
  completedCount: number;
  completionPercentage: number;
  completedItemIds: string[];
}

export const studyApi = {
  getDashboard: async (days = 30): Promise<StudyDashboardResponse> => {
    const { data } = await apiClient.get<{ data: StudyDashboardResponse }>('/api/v1/study/dashboard', {
      params: { days },
    });
    return data.data;
  },

  updateGoals: async (payload: { dailyGoalMinutes: number; minStreakMinutes: number; timeZoneId: string }) => {
    const { data } = await apiClient.put('/api/v1/study/goals', payload);
    return data;
  },

  startSession: async (payload: {
    courseId?: string;
    examSeriesId?: string;
    contentType?: string;
    resourceId?: string;
    clientSessionNonce?: string;
    timeZoneId?: string;
  }) => {
    const { data } = await apiClient.post<{
      session: { sessionId: string; isActive: boolean; activeSeconds: number; timeZoneId: string };
    }>('/api/v1/study/sessions/start', payload);
    return data.session;
  },

  heartbeatSession: async (
    sessionId: string,
    payload: { isTabVisible: boolean; isUserActive: boolean; clientElapsedSeconds: number; timeZoneId?: string },
  ) => {
    const { data } = await apiClient.post(`/api/v1/study/sessions/${sessionId}/heartbeat`, payload);
    return data;
  },

  endSession: async (sessionId: string, elapsedSeconds = 0) => {
    const { data } = await apiClient.post(`/api/v1/study/sessions/${sessionId}/end`, null, {
      params: { elapsedSeconds },
    });
    return data;
  },

  recordActivity: async (payload: {
    eventType: string;
    courseId?: string;
    examSeriesId?: string;
    resourceId?: string;
    durationSeconds?: number;
    questionsCount?: number;
    correctCount?: number;
    timeZoneId?: string;
    dedupeKey?: string;
  }) => {
    const { data } = await apiClient.post('/api/v1/study/events/record', payload);
    return data;
  },

  getCourseProgress: async (courseId: string): Promise<CourseProgressResponse> => {
    const { data } = await apiClient.get<{ data: CourseProgressResponse }>(
      `/api/v1/study/course-progress/${encodeURIComponent(courseId)}`,
    );
    return data.data;
  },

  updateCourseItemProgress: async (
    courseId: string,
    payload: { itemId: string; contentType?: string; watchedSecondsDelta?: number; markCompleted?: boolean; timeZoneId?: string },
  ): Promise<{ completedItemIds: string[]; isCompleted: boolean }> => {
    const { data } = await apiClient.post<{ data: { completedItemIds: string[]; isCompleted: boolean } }>(
      `/api/v1/study/course-progress/${encodeURIComponent(courseId)}`,
      payload,
    );
    return data.data;
  },
};

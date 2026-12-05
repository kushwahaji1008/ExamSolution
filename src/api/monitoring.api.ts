import { apiClient } from '@/lib/apiClient';
import type { PointRule } from './leaderboard.api';

export interface LiveMonitoringResponse {
  generatedAtUtc: string;
  heartbeatWindowSeconds: number;
  scope: string;
  connectedTeachersCount: number;
  overview: {
    totalRegisteredStudents: number;
    activeStudentsNow: number;
    totalRegisteredTeachers: number;
    activeTeachersNow: number;
    activeAdminsNow: number;
    totalOnlineNow: number;
    studentsCurrentlyStudying: number;
    studentsCurrentlyAttemptingExams: number;
    totalCourses: number;
    totalExamSeries: number;
    totalExams: number;
    totalEnrollments: number;
    dau: number;
    wau: number;
    mau: number;
  };
  liveUsers: Array<{
    userId: string;
    fullName: string;
    email: string;
    profilePicture?: string | null;
    role: string;
    currentActivity: string;
    activeCourseId?: string | null;
    activeExamId?: string | null;
    activeSeriesId?: string | null;
    lastHeartbeatAtUtc: string;
  }>;
}

export const monitoringApi = {
  heartbeat: async (payload: {
    currentActivity: string;
    activeCourseId?: string;
    activeExamId?: string;
    activeSeriesId?: string;
    isTabActive: boolean;
    timeZoneId?: string;
  }) => {
    const { data } = await apiClient.post('/api/v1/presence/heartbeat', payload);
    return data;
  },

  getLive: async (params?: { courseId?: string; seriesId?: string }): Promise<LiveMonitoringResponse> => {
    const { data } = await apiClient.get<{ data: LiveMonitoringResponse }>('/api/v1/monitoring/live', { params });
    return data.data;
  },

  getTeachers: async (): Promise<{
    scope: string;
    teachers: Array<{
      teacherUserId: string;
      fullName: string;
      email: string;
      profilePicture?: string | null;
      isOnline: boolean;
      currentActivity: string;
      lastHeartbeatAtUtc?: string | null;
      coursesCount: number;
      examSeriesCount: number;
      examsCount: number;
      uniqueStudentsCount: number;
      totalAttemptsCount: number;
    }>;
  }> => {
    const { data } = await apiClient.get('/api/v1/monitoring/teachers');
    return data.data;
  },

  getCoursesAnalytics: async (search?: string) => {
    const { data } = await apiClient.get('/api/v1/monitoring/courses', { params: search ? { search } : undefined });
    return data.data as {
      courses: Array<{
        courseId: string;
        title: string;
        category: string;
        createdBy: string;
        isPublished: boolean;
        totalCurriculumItems: number;
        enrolledStudents: number;
        averageCompletionPercentage: number;
        linkedExamsCount: number;
        examAttemptsCount: number;
      }>;
    };
  },

  getCourseStudents: async (courseId: string) => {
    const { data } = await apiClient.get(`/api/v1/monitoring/courses/${encodeURIComponent(courseId)}/students`);
    return data.data as {
      course: { courseId: string; title: string; category: string; totalCurriculumItems: number; enrolledCount: number };
      students: Array<{
        userId: string;
        fullName: string;
        email: string;
        profilePicture?: string | null;
        enrolledAtUtc: string;
        completedItems: number;
        totalItems: number;
        completionPercentage: number;
        studyMinutes: number;
        examsAttempted: number;
        averageExamPercentage: number;
        isOnline: boolean;
        liveActivity: string;
        lastActivityAtUtc?: string | null;
      }>;
    };
  },

  getSeriesAnalytics: async (search?: string) => {
    const { data } = await apiClient.get('/api/v1/monitoring/exam-series', { params: search ? { search } : undefined });
    return data.data as {
      examSeries: Array<{
        seriesId: string;
        title: string;
        createdBy: string;
        isPublished: boolean;
        isArchived: boolean;
        examsCount: number;
        materialsCount: number;
        enrolledStudents: number;
        totalAttempts: number;
        participationRatePercentage: number;
        averageScorePercentage: number;
        passRatePercentage: number;
      }>;
    };
  },

  getSeriesStudents: async (seriesId: string) => {
    const { data } = await apiClient.get(`/api/v1/monitoring/exam-series/${encodeURIComponent(seriesId)}/students`);
    return data.data as {
      series: { seriesId: string; title: string; totalExams: number; enrolledCount: number };
      students: Array<{
        userId: string;
        fullName: string;
        email: string;
        profilePicture?: string | null;
        enrolledAtUtc: string;
        examsCompleted: number;
        totalExamsInSeries: number;
        averagePercentage: number;
        passedCount: number;
        isOnline: boolean;
        liveActivity: string;
      }>;
    };
  },

  getSuperAdminOverview: async () => {
    const { data } = await apiClient.get('/api/v1/super-admin/system-overview');
    return data.data;
  },

  getSuperAdminDbHealth: async () => {
    const { data } = await apiClient.get('/api/v1/super-admin/database-health');
    return data.data;
  },

  updatePointRule: async (ruleKey: string, payload: { points: number; dailyCap: number; cooldownSeconds: number; isActive: boolean }): Promise<PointRule> => {
    const { data } = await apiClient.put<{ rule: PointRule }>(`/api/v1/super-admin/point-rules/${ruleKey}`, payload);
    return data.rule;
  },
};

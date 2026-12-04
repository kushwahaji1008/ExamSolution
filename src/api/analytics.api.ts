import { apiClient } from '@/lib/apiClient';
import type {
  AdminAdvancedAnalyticsSnapshot,
  AdminDashboardStats,
  AdvancedExamAnalyticsSnapshot,
  AnalyticsReport,
  CreateReportRequest,
  InstructorDashboardStats,
  PlatformOverviewStats,
  StudentDashboardStats,
  TeacherAdvancedAnalyticsSnapshot,
} from '@/types/analytics.types';

export const analyticsApi = {
  getAdminDashboard: async (): Promise<AdminDashboardStats> => {
    const { data } = await apiClient.get<AdminDashboardStats>('/api/v1/analytics/admin-dashboard');
    return data;
  },

  getStudentDashboard: async (): Promise<StudentDashboardStats> => {
    const { data } = await apiClient.get<StudentDashboardStats>('/api/v1/analytics/student-dashboard');
    return data;
  },

  getInstructorDashboard: async (): Promise<InstructorDashboardStats> => {
    const { data } = await apiClient.get<InstructorDashboardStats>('/api/v1/analytics/instructor-dashboard');
    return data;
  },

  getPlatformOverview: async (): Promise<PlatformOverviewStats> => {
    const { data } = await apiClient.get<PlatformOverviewStats>('/api/v1/analytics/platform');
    return data;
  },

  getUserAnalytics: async (userId: string) => {
    const [summary, performance, progress, accuracy, attempts, timeSpent, strengths, weaknesses] = await Promise.all([
      apiClient.get<{ userId: string; totalScore: number }>(`/api/v1/analytics/users/${userId}`),
      apiClient.get<{ percentile: number; gpa: number }>(`/api/v1/analytics/users/${userId}/performance`),
      apiClient.get<{ courseCompletionRate: string }>(`/api/v1/analytics/users/${userId}/progress`),
      apiClient.get<{ overallAccuracy: string }>(`/api/v1/analytics/users/${userId}/accuracy`),
      apiClient.get<{ totalAttempts: number; passed: number }>(`/api/v1/analytics/users/${userId}/attempts`),
      apiClient.get<{ totalHours: number }>(`/api/v1/analytics/users/${userId}/time-spent`),
      apiClient.get<{ topTopics: string[] }>(`/api/v1/analytics/users/${userId}/strengths`),
      apiClient.get<{ weakTopics: string[] }>(`/api/v1/analytics/users/${userId}/weaknesses`),
    ]);

    return {
      summary: summary.data,
      performance: performance.data,
      progress: progress.data,
      accuracy: accuracy.data,
      attempts: attempts.data,
      timeSpent: timeSpent.data,
      strengths: strengths.data,
      weaknesses: weaknesses.data,
    };
  },

  getExamAnalytics: async (examId: string) => {
    const [overview, performance, completion, distribution, timing] = await Promise.all([
      apiClient.get<{ examId: string; totalAttempts: number }>(`/api/v1/analytics/exams/${examId}`),
      apiClient.get<{ averageScore: number; highestScore: number }>(`/api/v1/analytics/exams/${examId}/performance`),
      apiClient.get<{ completionRate: string }>(`/api/v1/analytics/exams/${examId}/completion`),
      apiClient.get<{ bellCurveData: number[] }>(`/api/v1/analytics/exams/${examId}/distribution`),
      apiClient.get<{ averageCompletionTime: string }>(`/api/v1/analytics/exams/${examId}/timing`),
    ]);

    return {
      overview: overview.data,
      performance: performance.data,
      completion: completion.data,
      distribution: distribution.data,
      timing: timing.data,
    };
  },

  // Reports CRUD
  getReports: async (): Promise<AnalyticsReport[]> => {
    const { data } = await apiClient.get<AnalyticsReport[]>('/api/v1/analytics/reports');
    return data;
  },

  createReport: async (payload: CreateReportRequest): Promise<AnalyticsReport> => {
    const { data } = await apiClient.post<AnalyticsReport>('/api/v1/analytics/reports', payload);
    return data;
  },

  generateReport: async (reportId: string): Promise<{ success: boolean }> => {
    const { data } = await apiClient.post<{ success: boolean }>(`/api/v1/analytics/reports/${reportId}/generate`);
    return data;
  },

  downloadReport: async (reportId: string): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>(`/api/v1/analytics/reports/${reportId}/download`, {
      responseType: 'blob',
    });
    return data;
  },

  deleteReport: async (reportId: string): Promise<{ success: boolean }> => {
    const { data } = await apiClient.delete<{ success: boolean }>(`/api/v1/analytics/reports/${reportId}`);
    return data;
  },

  getTeacherAdvanced: async (teacherId?: string): Promise<TeacherAdvancedAnalyticsSnapshot> => {
    const { data } = await apiClient.get<TeacherAdvancedAnalyticsSnapshot>('/api/v1/analytics/teacher/advanced', {
      params: teacherId ? { teacherId } : undefined,
    });
    return data;
  },

  getAdminAdvanced: async (): Promise<AdminAdvancedAnalyticsSnapshot> => {
    const { data } = await apiClient.get<AdminAdvancedAnalyticsSnapshot>('/api/v1/analytics/admin/advanced');
    return data;
  },

  getExamAdvanced: async (examId: string): Promise<AdvancedExamAnalyticsSnapshot> => {
    const { data } = await apiClient.get<AdvancedExamAnalyticsSnapshot>(`/api/v1/analytics/exams/${examId}/advanced`);
    return data;
  },
};

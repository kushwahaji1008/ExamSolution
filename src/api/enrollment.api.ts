import { apiClient } from '@/lib/apiClient';
import type { Enrollment } from '@/types/course.types';
import type { ExamEnrollment, ExamSeriesEnrollment } from '@/types/exam.types';
import type { MessageResponse } from '@/types/common.types';

export interface PurchaseableSeriesSummary {
  seriesId: string;
  title: string;
  price: number;
  discountPrice: number;
  effectivePrice: number;
  isPublished: boolean;
}

export interface ExamAccessStatus {
  hasAccess: boolean;
  isPurchased: boolean;
  requiresCourseOrSeries: boolean;
  courseId?: string;
  containingSeries?: PurchaseableSeriesSummary[];
  price: number;
  discountPrice: number;
  effectivePrice: number;
}

export const enrollmentApi = {
  buyCourse: async (courseId: string, price: number): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/Enrollment/buy', { courseId, price });
    return data;
  },

  getMyCourses: async (): Promise<Enrollment[]> => {
    const { data } = await apiClient.get<Enrollment[]>('/api/v1/Enrollment/my-courses');
    return data;
  },

  checkAccess: async (courseId: string): Promise<{ hasAccess: boolean }> => {
    const { data } = await apiClient.get<{ hasAccess: boolean }>(`/api/v1/Enrollment/check-access/${courseId}`);
    return data;
  },

  getMyExams: async (): Promise<ExamEnrollment[]> => {
    const { data } = await apiClient.get<ExamEnrollment[]>('/api/v1/Enrollment/my-exams');
    return data;
  },

  checkExamAccess: async (examId: string): Promise<ExamAccessStatus> => {
    const { data } = await apiClient.get<ExamAccessStatus>(`/api/v1/Enrollment/check-exam-access/${examId}`);
    return data;
  },

  buySeries: async (seriesId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/Enrollment/buy-series', { seriesId });
    return data;
  },

  getMySeries: async (): Promise<ExamSeriesEnrollment[]> => {
    const { data } = await apiClient.get<ExamSeriesEnrollment[]>('/api/v1/Enrollment/my-series');
    return data;
  },

  checkSeriesAccess: async (seriesId: string): Promise<{ hasAccess: boolean }> => {
    const { data } = await apiClient.get<{ hasAccess: boolean }>(`/api/v1/Enrollment/check-series-access/${seriesId}`);
    return data;
  },
};

import { apiClient } from '@/lib/apiClient';
import type {
  Certificate,
  CertificateVerificationResponse,
  ExamLeaderboardResponse,
  ExamResult,
  MyRanksOverviewResponse,
  QuestionGrade,
  StaffExamResultSummary,
  StaffExamSubmissionsResponse,
} from '@/types/result.types';

export const resultsApi = {
  getAll: async (): Promise<ExamResult[]> => {
    const { data } = await apiClient.get<ExamResult[]>('/api/v1/results');
    return data;
  },

  getById: async (resultId: string): Promise<ExamResult> => {
    const { data } = await apiClient.get<ExamResult>(`/api/v1/results/${resultId}`);
    return data;
  },

  getBreakdown: async (resultId: string): Promise<{
    resultId: string;
    totalScore: number;
    maxScore: number;
    percentage: number;
    totalQuestions: number;
    correctCount: number;
    incorrectCount: number;
    pendingManualCount: number;
    sections?: import('@/types/result.types').SectionGrade[];
    questions: QuestionGrade[];
  }> => {
    const { data } = await apiClient.get(`/api/v1/results/${resultId}/breakdown`);
    return data;
  },

  calculate: async (resultId: string): Promise<{ success: boolean }> => {
    const { data } = await apiClient.post<{ success: boolean }>(`/api/v1/results/${resultId}/calculate`);
    return data;
  },

  finalize: async (resultId: string): Promise<{ success: boolean }> => {
    const { data } = await apiClient.post<{ success: boolean }>(`/api/v1/results/${resultId}/finalize`);
    return data;
  },

  unfinalize: async (resultId: string): Promise<{ success: boolean }> => {
    const { data } = await apiClient.post<{ success: boolean }>(`/api/v1/results/${resultId}/unfinalize`);
    return data;
  },

  publish: async (resultId: string): Promise<{ success: boolean }> => {
    const { data } = await apiClient.post<{ success: boolean }>(`/api/v1/results/${resultId}/publish`);
    return data;
  },

  unpublish: async (resultId: string): Promise<{ success: boolean }> => {
    const { data } = await apiClient.post<{ success: boolean }>(`/api/v1/results/${resultId}/unpublish`);
    return data;
  },

  bulkPublish: async (resultIds: string[]): Promise<{ success: boolean }> => {
    const { data } = await apiClient.post<{ success: boolean }>('/api/v1/results/bulk-publish', { resultIds });
    return data;
  },

  getManualGradingNeeds: async (resultId: string): Promise<QuestionGrade[]> => {
    const { data } = await apiClient.get<QuestionGrade[]>(`/api/v1/results/${resultId}/manual-grading`);
    return data;
  },

  gradeQuestion: async (
    resultId: string,
    questionId: string,
    score: number,
    comments?: string,
  ): Promise<{ success: boolean }> => {
    const { data } = await apiClient.put<{ success: boolean }>(
      `/api/v1/results/${resultId}/questions/${questionId}/grade`,
      { score, comments },
    );
    return data;
  },

  overrideGrade: async (
    resultId: string,
    questionId: string,
    newScore: number,
    reason: string,
  ): Promise<{ success: boolean }> => {
    const { data } = await apiClient.post<{ success: boolean }>(
      `/api/v1/results/${resultId}/questions/${questionId}/override`,
      { newScore, reason },
    );
    return data;
  },

  exportCsv: async (filters?: { examId?: string }): Promise<Blob> => {
    const { data } = await apiClient.post<Blob>('/api/v1/results/export/csv', filters ?? {}, {
      responseType: 'blob',
    });
    return data;
  },

  // Queries
  getUserResults: async (userId: string): Promise<ExamResult[]> => {
    const { data } = await apiClient.get<ExamResult[]>(`/api/v1/queries/users/${userId}/results`);
    return data;
  },

  getUserCertificates: async (userId: string): Promise<Certificate[]> => {
    const { data } = await apiClient.get<Certificate[]>(`/api/v1/queries/users/${userId}/certificates`);
    return data;
  },

  getExamResults: async (examId: string): Promise<ExamResult[]> => {
    const { data } = await apiClient.get<ExamResult[]>(`/api/v1/queries/exams/${examId}/results`);
    return data;
  },

  getAttemptResult: async (attemptId: string): Promise<ExamResult | null> => {
    const { data } = await apiClient.get<ExamResult | null>(`/api/v1/queries/attempts/${attemptId}/result`);
    return data;
  },

  getMyRanks: async (): Promise<MyRanksOverviewResponse> => {
    const { data } = await apiClient.get<MyRanksOverviewResponse>('/api/v1/queries/my-ranks');
    return data;
  },

  getStaffExamsSummary: async (): Promise<StaffExamResultSummary[]> => {
    const { data } = await apiClient.get<StaffExamResultSummary[]>('/api/v1/queries/staff-exams-summary');
    return data;
  },

  getExamSubmissions: async (examId: string): Promise<StaffExamSubmissionsResponse> => {
    const { data } = await apiClient.get<StaffExamSubmissionsResponse>(`/api/v1/queries/exams/${examId}/submissions`);
    return data;
  },

  getExamLeaderboard: async (examId: string, top = 15): Promise<ExamLeaderboardResponse> => {
    const { data } = await apiClient.get<ExamLeaderboardResponse>(
      `/api/v1/queries/exams/${examId}/leaderboard`,
      { params: { top } },
    );
    return data;
  },

  getResultRank: async (resultId: string): Promise<{ rank: number; totalStudents: number; percentile: number }> => {
    const { data } = await apiClient.get<{ rank: number; totalStudents: number; percentile: number }>(
      `/api/v1/results/${resultId}/rank`,
    );
    return data;
  },

  // Certificates
  getAllCertificates: async (): Promise<Certificate[]> => {
    const { data } = await apiClient.get<Certificate[]>('/api/v1/certificates');
    return data;
  },

  generateCertificate: async (resultId: string): Promise<Certificate> => {
    const { data } = await apiClient.post<Certificate>('/api/v1/certificates/generate', { resultId });
    return data;
  },

  downloadCertificate: async (certificateId: string): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>(`/api/v1/certificates/${certificateId}/download`, {
      responseType: 'blob',
    });
    return data;
  },

  verifyCertificate: async (certificateCode: string): Promise<CertificateVerificationResponse> => {
    const { data } = await apiClient.get<CertificateVerificationResponse>(
      `/api/v1/certificates/${encodeURIComponent(certificateCode)}/verify`,
    );
    return data;
  },
};

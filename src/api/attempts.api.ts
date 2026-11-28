import { apiClient } from '@/lib/apiClient';
import type { AttemptDto, ExamAttempt, SubmitAnswerRequest } from '@/types/exam.types';
import type { MessageResponse } from '@/types/common.types';

export const attemptsApi = {
  startAttempt: async (examId: string): Promise<{ message: string; attempt: ExamAttempt }> => {
    const { data } = await apiClient.post<{ message: string; attempt: ExamAttempt }>('/api/v1/attempts', { examId });
    return data;
  },

  getById: async (attemptId: string): Promise<ExamAttempt> => {
    const { data } = await apiClient.get<ExamAttempt>(`/api/v1/attempts/${attemptId}`);
    return data;
  },

  saveAnswer: async (
    attemptId: string,
    questionId: string,
    payload: SubmitAnswerRequest,
  ): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(
      `/api/v1/attempts/${attemptId}/questions/${questionId}/answer`,
      payload,
    );
    return data;
  },

  markReview: async (attemptId: string, questionId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(
      `/api/v1/attempts/${attemptId}/questions/${questionId}/mark-review`,
    );
    return data;
  },

  unmarkReview: async (attemptId: string, questionId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(
      `/api/v1/attempts/${attemptId}/questions/${questionId}/unmark-review`,
    );
    return data;
  },

  submitAttempt: async (attemptId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/attempts/${attemptId}/submit`);
    return data;
  },

  forceSubmitAttempt: async (attemptId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/attempts/${attemptId}/force-submit`);
    return data;
  },

  logActivity: async (attemptId: string, activity: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/attempts/${attemptId}/log`, { activity });
    return data;
  },

  getUserAttempts: async (userId: string): Promise<AttemptDto[]> => {
    const { data } = await apiClient.get<AttemptDto[]>(`/api/v1/users/${userId}/attempts`);
    return data;
  },

  getExamAttempts: async (examId: string): Promise<AttemptDto[]> => {
    const { data } = await apiClient.get<AttemptDto[]>(`/api/v1/exams/${examId}/attempts`);
    return data;
  },
};

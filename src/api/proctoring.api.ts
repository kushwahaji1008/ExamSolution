import { apiClient } from '@/lib/apiClient';
import type {
  AIAnalysis,
  ProctoringSession,
  ReportViolationRequest,
  StartProctoringRequest,
  SubmitSnapshotRequest,
  Violation,
} from '@/types/proctoring.types';
import type { MessageResponse } from '@/types/common.types';

export const proctoringApi = {
  startSession: async (payload: StartProctoringRequest): Promise<{ message: string; session: ProctoringSession }> => {
    const { data } = await apiClient.post<{ message: string; session: ProctoringSession }>(
      '/api/v1/proctoring/start',
      payload,
    );
    return data;
  },

  getSession: async (sessionId: string): Promise<ProctoringSession> => {
    const { data } = await apiClient.get<ProctoringSession>(`/api/v1/proctoring/session/${sessionId}`);
    return data;
  },

  getSessionByAttempt: async (attemptId: string): Promise<ProctoringSession> => {
    const { data } = await apiClient.get<ProctoringSession>(`/api/v1/proctoring/attempt/${attemptId}`);
    return data;
  },

  getExamSessions: async (examId: string): Promise<ProctoringSession[]> => {
    const { data } = await apiClient.get<ProctoringSession[]>(`/api/v1/proctoring/exam/${examId}/sessions`);
    return data;
  },

  reportViolation: async (payload: ReportViolationRequest): Promise<{ message: string; violation: Violation }> => {
    const { data } = await apiClient.post<{ message: string; violation: Violation }>(
      '/api/v1/proctoring/violation',
      payload,
    );
    return data;
  },

  submitSnapshot: async (
    payload: SubmitSnapshotRequest,
  ): Promise<{ message: string; snapshotId: string; analysis?: AIAnalysis | null }> => {
    const { data } = await apiClient.post<{ message: string; snapshotId: string; analysis?: AIAnalysis | null }>(
      '/api/v1/proctoring/snapshot',
      payload,
    );
    return data;
  },

  endSession: async (sessionId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/proctoring/session/${sessionId}/end`);
    return data;
  },
};

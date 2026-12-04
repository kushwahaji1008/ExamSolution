import { apiClient } from '@/lib/apiClient';
import type {
  AttemptDto,
  AttemptTimerResponse,
  ExamAttempt,
  SaveResponseResult,
  SubmitAnswerRequest,
} from '@/types/exam.types';
import type { MessageResponse } from '@/types/common.types';
import { QuestionStatus, QuestionType, type QuestionDto, type QuestionOption } from '@/types/question.types';

interface AttemptQuestionApiItem {
  id: string;
  displayQuestionId?: string;
  questionText: string;
  type: QuestionType | string;
  options: QuestionOption[];
  imageUrl?: string | null;
  codeSnippet?: string | null;
}

const QUESTION_TYPE_NAME_MAP: Record<string, QuestionType> = {
  mcq: QuestionType.MCQ,
  multiplecorrect: QuestionType.MultipleCorrect,
  truefalse: QuestionType.TrueFalse,
  subjective: QuestionType.Subjective,
  longanswer: QuestionType.LongAnswer,
  codeevaluation: QuestionType.CodeEvaluation,
  fillintheblanks: QuestionType.FillInTheBlanks,
};

function normalizeQuestionType(raw: QuestionType | string): QuestionType {
  if (typeof raw === 'number' && raw in QuestionType) return raw;
  const trimmed = String(raw).trim();
  const numeric = Number(trimmed);
  if (!Number.isNaN(numeric) && numeric in QuestionType) return numeric as QuestionType;
  return QUESTION_TYPE_NAME_MAP[trimmed.toLowerCase()] ?? QuestionType.MCQ;
}

export const attemptsApi = {
  startAttempt: async (examId: string): Promise<{ message: string; attempt: ExamAttempt }> => {
    const { data } = await apiClient.post<{ message: string; attempt: ExamAttempt }>('/api/v1/attempts', { examId });
    return data;
  },

  getById: async (attemptId: string): Promise<ExamAttempt> => {
    const { data } = await apiClient.get<ExamAttempt>(`/api/v1/attempts/${attemptId}`);
    return data;
  },

  getQuestions: async (attemptId: string): Promise<QuestionDto[]> => {
    const { data } = await apiClient.get<AttemptQuestionApiItem[]>(`/api/v1/attempts/${attemptId}/questions`);
    return data.map((q) => ({
      id: q.id,
      displayQuestionId: q.displayQuestionId,
      questionText: q.questionText,
      type: normalizeQuestionType(q.type),
      options: q.options ?? [],
      difficultyId: '',
      imageUrl: q.imageUrl ?? null,
      codeSnippet: q.codeSnippet ?? null,
      status: QuestionStatus.Published,
      version: 1,
      createdAt: '',
    }));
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

  saveResponse: async (
    attemptId: string,
    questionId: string,
    payload: SubmitAnswerRequest,
  ): Promise<SaveResponseResult> => {
    const { data } = await apiClient.put<SaveResponseResult>(
      `/api/v1/attempts/${attemptId}/responses/${questionId}`,
      payload,
    );
    return data;
  },

  getTimer: async (attemptId: string): Promise<AttemptTimerResponse> => {
    const { data } = await apiClient.get<AttemptTimerResponse>(`/api/v1/attempts/${attemptId}/timer`);
    return data;
  },

  syncAttempt: async (
    attemptId: string,
    answers: Array<{ questionId: string } & SubmitAnswerRequest>,
    currentQuestionId?: string,
  ): Promise<{ message: string; syncedCount: number; timeRemainingSeconds: number; serverUtcNow: string }> => {
    const { data } = await apiClient.post<{
      message: string;
      syncedCount: number;
      timeRemainingSeconds: number;
      serverUtcNow: string;
    }>(`/api/v1/attempts/${attemptId}/sync`, { answers, currentQuestionId });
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

import { apiClient } from '@/lib/apiClient';
import type {
  AutoCreateExamRequest,
  AutoGenerateExamQuestionsRequest,
  AutoGenerateExamQuestionsResponse,
  CreateExamRequest,
  CreateExamSeriesRequest,
  Exam,
  ExamCsvImportResponse,
  ExamDto,
  ExamSeries,
} from '@/types/exam.types';
import type { QuestionDto } from '@/types/question.types';
import type { MessageResponse } from '@/types/common.types';

export const examsApi = {
  getAll: async (): Promise<ExamDto[]> => {
    const { data } = await apiClient.get<ExamDto[]>('/api/v1/exams');
    return data;
  },

  getActive: async (): Promise<ExamDto[]> => {
    const { data } = await apiClient.get<ExamDto[]>('/api/v1/exams/active');
    return data;
  },

  getUpcoming: async (): Promise<ExamDto[]> => {
    const { data } = await apiClient.get<ExamDto[]>('/api/v1/exams/upcoming');
    return data;
  },

  getById: async (examId: string): Promise<Exam> => {
    const { data } = await apiClient.get<Exam>(`/api/v1/exams/${examId}`);
    return data;
  },

  create: async (payload: CreateExamRequest): Promise<{ message: string; exam: ExamDto }> => {
    const { data } = await apiClient.post<{ message: string; exam: ExamDto }>('/api/v1/exams', payload);
    return data;
  },

  update: async (examId: string, payload: Exam): Promise<MessageResponse> => {
    const { data } = await apiClient.put<MessageResponse>(`/api/v1/exams/${examId}`, payload);
    return data;
  },

  delete: async (examId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/exams/${examId}`);
    return data;
  },

  complete: async (examId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/exams/${examId}/complete`);
    return data;
  },

  getQuestions: async (
    examId: string,
  ): Promise<{ questionIds: string[]; questions: QuestionDto[] }> => {
    const { data } = await apiClient.get<{ questionIds: string[]; questions: QuestionDto[] }>(
      `/api/v1/exams/${examId}/questions`,
    );
    return data;
  },

  downloadExamCsvTemplate: async (): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>('/api/v1/exams/import-questions-template', {
      responseType: 'blob',
    });
    return data;
  },

  importExamCsv: async (
    file: File,
    options?: {
      examId?: string;
      targetSectionTitle?: string;
      dryRun?: boolean;
      skipInvalidRows?: boolean;
      attachToExam?: boolean;
    },
  ): Promise<ExamCsvImportResponse> => {
    const formData = new FormData();
    formData.append('file', file);

    const params: Record<string, string | boolean> = {};
    if (options?.examId) params.examId = options.examId;
    if (options?.targetSectionTitle) params.targetSectionTitle = options.targetSectionTitle;
    if (options?.dryRun !== undefined) params.dryRun = options.dryRun;
    if (options?.skipInvalidRows !== undefined) params.skipInvalidRows = options.skipInvalidRows;
    if (options?.attachToExam !== undefined) params.attachToExam = options.attachToExam;

    const { data } = await apiClient.post<ExamCsvImportResponse>(
      '/api/v1/exams/import-questions-csv',
      formData,
      { params },
    );
    return data;
  },

  autoGenerateQuestions: async (
    payload: AutoGenerateExamQuestionsRequest,
  ): Promise<AutoGenerateExamQuestionsResponse> => {
    const { data } = await apiClient.post<AutoGenerateExamQuestionsResponse>(
      '/api/v1/exams/auto-generate-questions',
      payload,
    );
    return data;
  },

  autoCreateExam: async (
    payload: AutoCreateExamRequest,
  ): Promise<{ message: string; exam: ExamDto; generation: AutoGenerateExamQuestionsResponse }> => {
    const { data } = await apiClient.post<{
      message: string;
      exam: ExamDto;
      generation: AutoGenerateExamQuestionsResponse;
    }>('/api/v1/exams/auto-create', payload);
    return data;
  },

  // Exam Series
  getAllSeries: async (): Promise<ExamSeries[]> => {
    const { data } = await apiClient.get<ExamSeries[]>('/api/v1/exam-series');
    return data;
  },

  getSeriesById: async (seriesId: string): Promise<ExamSeries> => {
    const { data } = await apiClient.get<ExamSeries>(`/api/v1/exam-series/${seriesId}`);
    return data;
  },

  createSeries: async (payload: CreateExamSeriesRequest): Promise<{ message: string; data: ExamSeries }> => {
    const { data } = await apiClient.post<{ message: string; data: ExamSeries }>('/api/v1/exam-series', payload);
    return data;
  },

  addExamToSeries: async (seriesId: string, examId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/exam-series/${seriesId}/add-exam`, { examId });
    return data;
  },
};

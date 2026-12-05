import { apiClient } from '@/lib/apiClient';
import type {
  AnswerKeyWorkspace,
  AutoCreateExamRequest,
  AutoGenerateExamQuestionsRequest,
  AutoGenerateExamQuestionsResponse,
  CreateExamRequest,
  CreateExamSeriesRequest,
  Exam,
  ExamAnswerKeyCsvImportResult,
  ExamAnswerKeyEvaluationSummary,
  ExamAnswerKeyItem,
  ExamCsvImportResponse,
  ExamDto,
  ExamSeries,
  SaveExamAnswerKeyRequest,
  UpdateExamSeriesRequest,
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

  // Post-Exam Answer Key & Auto Evaluation
  getAnswerKeyWorkspace: async (examId: string): Promise<AnswerKeyWorkspace> => {
    const { data } = await apiClient.get<AnswerKeyWorkspace>(`/api/v1/exams/${examId}/answer-key`);
    return data;
  },

  saveAnswerKey: async (
    examId: string,
    payload: SaveExamAnswerKeyRequest,
  ): Promise<{
    message: string;
    savedEntries: ExamAnswerKeyItem[];
    evaluation?: ExamAnswerKeyEvaluationSummary | null;
  }> => {
    const { data } = await apiClient.put<{
      message: string;
      savedEntries: ExamAnswerKeyItem[];
      evaluation?: ExamAnswerKeyEvaluationSummary | null;
    }>(`/api/v1/exams/${examId}/answer-key`, payload);
    return data;
  },

  downloadAnswerKeyTemplate: async (examId: string): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>(`/api/v1/exams/${examId}/answer-key/template`, {
      responseType: 'blob',
    });
    return data;
  },

  importAnswerKeyCsv: async (
    examId: string,
    file: File,
    options?: { autoEvaluate?: boolean; publishResults?: boolean },
  ): Promise<ExamAnswerKeyCsvImportResult> => {
    const formData = new FormData();
    formData.append('file', file);
    const params: Record<string, boolean> = {};
    if (options?.autoEvaluate !== undefined) params.autoEvaluate = options.autoEvaluate;
    if (options?.publishResults !== undefined) params.publishResults = options.publishResults;

    const { data } = await apiClient.post<ExamAnswerKeyCsvImportResult>(
      `/api/v1/exams/${examId}/answer-key/import-csv`,
      formData,
      { params },
    );
    return data;
  },

  evaluateAllAttempts: async (
    examId: string,
    publishResults = false,
  ): Promise<ExamAnswerKeyEvaluationSummary> => {
    const { data } = await apiClient.post<ExamAnswerKeyEvaluationSummary>(
      `/api/v1/exams/${examId}/evaluate-all`,
      { publishResults },
    );
    return data;
  },

  getByCourse: async (courseId: string): Promise<ExamDto[]> => {
    const { data } = await apiClient.get<ExamDto[]>(`/api/v1/exams/by-course/${encodeURIComponent(courseId)}`);
    return data;
  },

  linkCourse: async (examId: string, courseId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/exams/${examId}/course`, { courseId });
    return data;
  },

  // Exam Series
  searchSeries: async (search?: string): Promise<ExamSeries[]> => {
    const trimmed = search?.trim();
    const { data } = await apiClient.get<ExamSeries[]>('/api/v1/exam-series', {
      params: trimmed ? { search: trimmed } : undefined,
    });
    return data;
  },

  getAllSeries: async (): Promise<ExamSeries[]> => examsApi.searchSeries(),

  getSeriesExams: async (seriesId: string): Promise<{ series: ExamSeries; exams: ExamDto[] }> => {
    const { data } = await apiClient.get<{ series: ExamSeries; exams: ExamDto[] }>(
      `/api/v1/exam-series/${encodeURIComponent(seriesId)}/exams`,
    );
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

  updateSeries: async (seriesId: string, payload: UpdateExamSeriesRequest): Promise<MessageResponse> => {
    const { data } = await apiClient.put<MessageResponse>(`/api/v1/exam-series/${seriesId}`, payload);
    return data;
  },

  publishSeries: async (seriesId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/exam-series/${seriesId}/publish`);
    return data;
  },

  unpublishSeries: async (seriesId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/exam-series/${seriesId}/unpublish`);
    return data;
  },

  deleteSeries: async (seriesId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/exam-series/${seriesId}`);
    return data;
  },

  addExamToSeries: async (seriesId: string, examId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/exam-series/${seriesId}/add-exam`, { examId });
    return data;
  },

  removeExamFromSeries: async (seriesId: string, examId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/exam-series/${seriesId}/exams/${examId}`);
    return data;
  },

  createExamInsideSeries: async (seriesId: string, payload: CreateExamRequest): Promise<{ message: string; exam: ExamDto }> => {
    const { data } = await apiClient.post<{ message: string; exam: ExamDto }>(
      `/api/v1/exam-series/${encodeURIComponent(seriesId)}/exams`,
      payload,
    );
    return data;
  },

  archiveSeries: async (seriesId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/exam-series/${encodeURIComponent(seriesId)}/archive`);
    return data;
  },

  restoreSeries: async (seriesId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/exam-series/${encodeURIComponent(seriesId)}/restore`);
    return data;
  },

  getSeriesMaterials: async (seriesId: string) => {
    const { data } = await apiClient.get<{
      hasAccess: boolean;
      materials: Array<{
        id: string;
        title: string;
        description: string;
        type: 'Note' | 'Pdf' | 'Video' | 'StudyMaterial';
        durationSeconds: number;
        orderIndex: number;
        isFreePreview: boolean;
        isLocked: boolean;
        contentHtml: string;
        hasResourceUrl: boolean;
      }>;
    }>(`/api/v1/exam-series/${encodeURIComponent(seriesId)}/materials`);
    return data;
  },

  addSeriesMaterial: async (
    seriesId: string,
    payload: {
      title: string;
      description?: string;
      type: 'Note' | 'Pdf' | 'Video' | 'StudyMaterial';
      contentUrl?: string;
      contentHtml?: string;
      durationSeconds?: number;
      orderIndex?: number;
      isFreePreview?: boolean;
    },
  ) => {
    const { data } = await apiClient.post(`/api/v1/exam-series/${encodeURIComponent(seriesId)}/materials`, payload);
    return data;
  },

  deleteSeriesMaterial: async (seriesId: string, materialId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(
      `/api/v1/exam-series/${encodeURIComponent(seriesId)}/materials/${encodeURIComponent(materialId)}`,
    );
    return data;
  },

  getSeriesMaterialMediaAccess: async (seriesId: string, materialId: string) => {
    const { data } = await apiClient.post<{
      streamUrl?: string;
      contentHtml?: string;
      materialType: string;
      title: string;
      watermarkText?: string;
      provider?: string;
    }>(`/api/v1/exam-series/${encodeURIComponent(seriesId)}/materials/${encodeURIComponent(materialId)}/media-access`);
    return data;
  },

  getSeriesAnalytics: async (seriesId: string) => {
    const { data } = await apiClient.get(`/api/v1/exam-series/${encodeURIComponent(seriesId)}/analytics`);
    return data.analytics;
  },

  getSeriesPracticeCatalog: async (seriesId: string) => {
    const { data } = await apiClient.get(`/api/v1/exam-series/${encodeURIComponent(seriesId)}/practice/catalog`);
    return data;
  },

  startSeriesPractice: async (
    seriesId: string,
    payload: { subjectId?: string; topicId?: string; difficultyId?: string; questionCount?: number },
  ) => {
    const { data } = await apiClient.post(`/api/v1/exam-series/${encodeURIComponent(seriesId)}/practice/start`, payload);
    return data.session;
  },

  submitSeriesPractice: async (
    seriesId: string,
    sessionId: string,
    payload: { answers: Array<{ questionId: string; selectedOption?: string; selectedOptions?: string[]; textAnswer?: string }> },
  ) => {
    const { data } = await apiClient.post(
      `/api/v1/exam-series/${encodeURIComponent(seriesId)}/practice/${encodeURIComponent(sessionId)}/submit`,
      payload,
    );
    return data.session;
  },

  getSeriesPracticeHistory: async (seriesId: string) => {
    const { data } = await apiClient.get(`/api/v1/exam-series/${encodeURIComponent(seriesId)}/practice/history`);
    return data;
  },
};

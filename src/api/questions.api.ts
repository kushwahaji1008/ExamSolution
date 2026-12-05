import { apiClient } from '@/lib/apiClient';
import type {
  BulkQuestionImportResult,
  Category,
  CreateQuestionRequest,
  CsvImportOptions,
  QuestionDto,
  QuestionEntity,
  QuestionWithAnswer,
  Subject,
  Topic,
} from '@/types/question.types';
import type { MessageResponse } from '@/types/common.types';

export const questionsApi = {
  getAll: async (
    categoryId?: string,
    difficultyId?: string,
    subjectId?: string,
    topicId?: string,
  ): Promise<QuestionDto[]> => {
    const { data } = await apiClient.get<QuestionDto[]>('/api/v1/questions', {
      params: {
        ...(categoryId ? { categoryId } : {}),
        ...(difficultyId ? { difficultyId } : {}),
        ...(subjectId ? { subjectId } : {}),
        ...(topicId ? { topicId } : {}),
      },
    });
    return data;
  },

  getById: async (questionId: string): Promise<QuestionWithAnswer> => {
    const { data } = await apiClient.get<QuestionWithAnswer>(`/api/v1/questions/${questionId}`);
    return data;
  },

  getBulkByIds: async (questionIds: string[]): Promise<Array<QuestionDto | QuestionWithAnswer>> => {
    const { data } = await apiClient.post<Array<QuestionDto | QuestionWithAnswer>>(
      '/api/v1/questions/bulk',
      questionIds,
    );
    return data;
  },

  create: async (payload: CreateQuestionRequest): Promise<{ message: string; question: QuestionDto }> => {
    const { data } = await apiClient.post<{ message: string; question: QuestionDto }>('/api/v1/questions', payload);
    return data;
  },

  update: async (questionId: string, payload: Partial<QuestionEntity>): Promise<MessageResponse> => {
    const { data } = await apiClient.put<MessageResponse>(`/api/v1/questions/${questionId}`, payload);
    return data;
  },

  delete: async (questionId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/questions/${questionId}`);
    return data;
  },

  publish: async (questionId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/questions/${questionId}/publish`);
    return data;
  },

  unpublish: async (questionId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/questions/${questionId}/unpublish`);
    return data;
  },

  getCategories: async (): Promise<Category[]> => {
    const { data } = await apiClient.get<Category[]>('/api/v1/question-categories');
    return data;
  },

  createCategory: async (payload: { name: string; description?: string }): Promise<{ message: string; category: Category }> => {
    const { data } = await apiClient.post<{ message: string; category: Category }>(
      '/api/v1/question-categories',
      payload,
    );
    return data;
  },

  deleteCategory: async (categoryId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/question-categories/${categoryId}`);
    return data;
  },

  getSubjects: async (categoryId?: string): Promise<Subject[]> => {
    const { data } = await apiClient.get<Subject[]>('/api/v1/subjects', {
      params: categoryId ? { categoryId } : undefined,
    });
    return data;
  },

  createSubject: async (payload: { name: string; categoryId: string }): Promise<{ message: string; subject: Subject }> => {
    const { data } = await apiClient.post<{ message: string; subject: Subject }>(
      '/api/v1/subjects',
      payload,
    );
    return data;
  },

  deleteSubject: async (subjectId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/subjects/${subjectId}`);
    return data;
  },

  getTopics: async (subjectId?: string): Promise<Topic[]> => {
    const { data } = await apiClient.get<Topic[]>('/api/v1/topics', {
      params: subjectId ? { subjectId } : undefined,
    });
    return data;
  },

  createTopic: async (payload: { name: string; subjectId: string }): Promise<{ message: string; topic: Topic }> => {
    const { data } = await apiClient.post<{ message: string; topic: Topic }>(
      '/api/v1/topics',
      payload,
    );
    return data;
  },

  deleteTopic: async (topicId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/topics/${topicId}`);
    return data;
  },

  downloadCsvTemplate: async (): Promise<Blob> => {
    const { data } = await apiClient.get<Blob>('/api/v1/questions/import/template', {
      responseType: 'blob',
    });
    return data;
  },

  importCsv: async (file: File, options?: CsvImportOptions): Promise<BulkQuestionImportResult> => {
    const formData = new FormData();
    formData.append('file', file);

    const params: Record<string, string | boolean | number> = {};
    if (options?.dryRun !== undefined) params.dryRun = options.dryRun;
    if (options?.skipInvalidRows !== undefined) params.skipInvalidRows = options.skipInvalidRows;
    if (options?.defaultCategoryId) params.defaultCategoryId = options.defaultCategoryId;
    if (options?.defaultSubjectId) params.defaultSubjectId = options.defaultSubjectId;
    if (options?.defaultTopicId) params.defaultTopicId = options.defaultTopicId;
    if (options?.defaultStatus !== undefined) params.defaultStatus = options.defaultStatus;

    const { data } = await apiClient.post<BulkQuestionImportResult>(
      '/api/v1/questions/import/csv',
      formData,
      { params },
    );
    return data;
  },

  getPaged: async (params?: {
    page?: number;
    pageSize?: number;
    categoryId?: string;
    subjectId?: string;
    topicId?: string;
    subtopicId?: string;
    chapterId?: string;
    type?: number;
    language?: string;
    search?: string;
  }) => {
    const { data } = await apiClient.get<{
      items: QuestionDto[];
      totalCount: number;
      page: number;
      pageSize: number;
    }>('/api/v1/questions/paged', { params });
    return data;
  },

  checkDuplicate: async (questionText: string) => {
    const { data } = await apiClient.post<{
      isDuplicate: boolean;
      matches: Array<{ id: string; questionText: string }>;
    }>('/api/v1/questions/check-duplicate', { questionText });
    return data;
  },

  getPartitions: async () => {
    const { data } = await apiClient.get('/api/v1/questions/partitions');
    return data;
  },

  getSubtopics: async (topicId?: string) => {
    const { data } = await apiClient.get<Array<{ id: string; topicId: string; name: string }>>('/api/v1/subtopics', {
      params: topicId ? { topicId } : undefined,
    });
    return data;
  },

  createSubtopic: async (payload: { name: string; topicId: string }) => {
    const { data } = await apiClient.post('/api/v1/subtopics', payload);
    return data;
  },

  deleteSubtopic: async (id: string) => {
    const { data } = await apiClient.delete(`/api/v1/subtopics/${id}`);
    return data;
  },

  getChapters: async (subjectId?: string) => {
    const { data } = await apiClient.get<Array<{ id: string; subjectId: string; name: string }>>('/api/v1/chapters', {
      params: subjectId ? { subjectId } : undefined,
    });
    return data;
  },

  createChapter: async (payload: { name: string; subjectId: string }) => {
    const { data } = await apiClient.post('/api/v1/chapters', payload);
    return data;
  },

  deleteChapter: async (id: string) => {
    const { data } = await apiClient.delete(`/api/v1/chapters/${id}`);
    return data;
  },
};

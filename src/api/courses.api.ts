import { apiClient } from '@/lib/apiClient';
import type {
  Course,
  CoursePracticeHistoryItem,
  CoursePracticeSession,
  CourseSection,
  CreateCourseRequest,
  CreateCurriculumItemRequest,
  CreateSectionRequest,
  CurriculumItem,
  MediaAccessResponse,
  PracticeBankCatalog,
} from '@/types/course.types';
import type { MessageResponse } from '@/types/common.types';

export const coursesApi = {
  search: async (search?: string): Promise<Course[]> => {
    const trimmed = search?.trim();
    const { data } = await apiClient.get<Course[]>('/api/v1/courses', {
      params: trimmed ? { search: trimmed } : undefined,
    });
    return data;
  },

  getAll: async (): Promise<Course[]> => coursesApi.search(),

  getById: async (courseId: string): Promise<Course> => {
    const { data } = await apiClient.get<Course>(`/api/v1/courses/${courseId}`);
    return data;
  },

  create: async (payload: CreateCourseRequest): Promise<Course> => {
    const { data } = await apiClient.post<Course>('/api/v1/courses', payload);
    return data;
  },

  patch: async (courseId: string, payload: Record<string, unknown>): Promise<MessageResponse> => {
    const { data } = await apiClient.patch<MessageResponse>(`/api/v1/courses/${courseId}`, payload);
    return data;
  },

  delete: async (courseId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/courses/${courseId}`);
    return data;
  },

  publish: async (courseId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/courses/${courseId}/publish`);
    return data;
  },

  unpublish: async (courseId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/courses/${courseId}/unpublish`);
    return data;
  },

  // Sections
  getSections: async (courseId: string): Promise<CourseSection[]> => {
    const { data } = await apiClient.get<CourseSection[]>(`/api/v1/courses/${courseId}/sections`);
    return data;
  },

  addSection: async (courseId: string, payload: CreateSectionRequest): Promise<{ message: string; sectionId: string }> => {
    const { data } = await apiClient.post<{ message: string; sectionId: string }>(
      `/api/v1/courses/${courseId}/sections`,
      payload,
    );
    return data;
  },

  deleteSection: async (courseId: string, sectionId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/courses/${courseId}/sections/${sectionId}`);
    return data;
  },

  reorderSections: async (courseId: string, orderedIds: string[]): Promise<MessageResponse> => {
    const { data } = await apiClient.patch<MessageResponse>(`/api/v1/courses/${courseId}/sections/reorder`, {
      orderedIds,
    });
    return data;
  },

  // Curriculum Items
  getItems: async (courseId: string, sectionId: string): Promise<CurriculumItem[]> => {
    const { data } = await apiClient.get<CurriculumItem[]>(
      `/api/v1/courses/${courseId}/sections/${sectionId}/items`,
    );
    return data;
  },

  addItem: async (
    courseId: string,
    sectionId: string,
    payload: CreateCurriculumItemRequest,
  ): Promise<{ message: string; itemId: string }> => {
    const { data } = await apiClient.post<{ message: string; itemId: string }>(
      `/api/v1/courses/${courseId}/sections/${sectionId}/items`,
      payload,
    );
    return data;
  },

  deleteItem: async (courseId: string, sectionId: string, itemId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(
      `/api/v1/courses/${courseId}/sections/${sectionId}/items/${itemId}`,
    );
    return data;
  },

  getItemMediaAccess: async (courseId: string, itemId: string): Promise<MediaAccessResponse> => {
    const { data } = await apiClient.post<MediaAccessResponse>(
      `/api/v1/courses/${courseId}/items/${itemId}/media-access`,
    );
    return data;
  },

  reorderItems: async (courseId: string, sectionId: string, orderedIds: string[]): Promise<MessageResponse> => {
    const { data } = await apiClient.patch<MessageResponse>(
      `/api/v1/courses/${courseId}/sections/${sectionId}/items/reorder`,
      { orderedIds },
    );
    return data;
  },

  // Instructors
  getInstructors: async (courseId: string): Promise<{ instructorIds: string[] }> => {
    const { data } = await apiClient.get<{ instructorIds: string[] }>(`/api/v1/courses/${courseId}/instructors`);
    return data;
  },

  addInstructor: async (courseId: string, instructorId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/courses/${courseId}/instructors`, { instructorId });
    return data;
  },

  removeInstructor: async (courseId: string, instructorId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(
      `/api/v1/courses/${courseId}/instructors/${instructorId}`,
    );
    return data;
  },

  // Practice Tests (Topic / Subject Auto-Generated)
  getPracticeCatalog: async (courseId: string): Promise<PracticeBankCatalog> => {
    const { data } = await apiClient.get<PracticeBankCatalog>(`/api/v1/courses/${courseId}/practice/catalog`);
    return data;
  },

  startPracticeTest: async (
    courseId: string,
    payload: { subjectId?: string; topicId?: string; difficultyId?: string; questionCount?: number },
  ): Promise<{ message: string; session: CoursePracticeSession }> => {
    const { data } = await apiClient.post<{ message: string; session: CoursePracticeSession }>(
      `/api/v1/courses/${courseId}/practice/start`,
      payload,
    );
    return data;
  },

  getPracticeSession: async (courseId: string, sessionId: string): Promise<CoursePracticeSession> => {
    const { data } = await apiClient.get<CoursePracticeSession>(
      `/api/v1/courses/${courseId}/practice/${sessionId}`,
    );
    return data;
  },

  submitPracticeTest: async (
    courseId: string,
    sessionId: string,
    answers: Array<{
      questionId: string;
      selectedOption?: string | null;
      selectedOptions?: string[];
      textAnswer?: string | null;
    }>,
  ): Promise<{ message: string; session: CoursePracticeSession }> => {
    const { data } = await apiClient.post<{ message: string; session: CoursePracticeSession }>(
      `/api/v1/courses/${courseId}/practice/${sessionId}/submit`,
      { answers },
    );
    return data;
  },

  getPracticeHistory: async (courseId: string): Promise<CoursePracticeHistoryItem[]> => {
    const { data } = await apiClient.get<CoursePracticeHistoryItem[]>(
      `/api/v1/courses/${courseId}/practice/history`,
    );
    return data;
  },
};

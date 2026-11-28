import { apiClient } from '@/lib/apiClient';
import type { MediaAccessResponse } from '@/types/course.types';
import type {
  Chapter,
  Lesson,
  LiveClass,
  Note,
  StudentProgress,
  VideoComment,
  VideoCourse,
} from '@/types/video.types';
import type { MessageResponse } from '@/types/common.types';

export const videosApi = {
  // Video Courses
  getCourses: async (status?: number, category?: number): Promise<VideoCourse[]> => {
    const { data } = await apiClient.get<VideoCourse[]>('/api/v1/videos/courses', {
      params: {
        ...(status !== undefined ? { status } : {}),
        ...(category !== undefined ? { category } : {}),
      },
    });
    return data;
  },

  searchCourses: async (query: string): Promise<VideoCourse[]> => {
    const { data } = await apiClient.get<VideoCourse[]>('/api/v1/videos/courses/search', {
      params: { query },
    });
    return data;
  },

  getCourse: async (courseId: string): Promise<VideoCourse> => {
    const { data } = await apiClient.get<VideoCourse>(`/api/v1/videos/courses/${courseId}`);
    return data;
  },

  createCourse: async (payload: Partial<VideoCourse>): Promise<{ message: string; course: VideoCourse }> => {
    const { data } = await apiClient.post<{ message: string; course: VideoCourse }>(
      '/api/v1/videos/courses',
      payload,
    );
    return data;
  },

  publishCourse: async (courseId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/videos/courses/${courseId}/publish`);
    return data;
  },

  deleteCourse: async (courseId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/videos/courses/${courseId}`);
    return data;
  },

  enrollCourse: async (courseId: string): Promise<{ message: string; progress: StudentProgress }> => {
    const { data } = await apiClient.post<{ message: string; progress: StudentProgress }>(
      `/api/v1/videos/courses/${courseId}/enroll`,
    );
    return data;
  },

  getChapters: async (courseId: string): Promise<Chapter[]> => {
    const { data } = await apiClient.get<Chapter[]>(`/api/v1/videos/courses/${courseId}/chapters`);
    return data;
  },

  createChapter: async (courseId: string, payload: Partial<Chapter>): Promise<{ message: string; chapter: Chapter }> => {
    const { data } = await apiClient.post<{ message: string; chapter: Chapter }>(
      `/api/v1/videos/courses/${courseId}/chapters`,
      payload,
    );
    return data;
  },

  // Lessons
  createLesson: async (payload: Partial<Lesson>): Promise<{ message: string; lesson: Lesson }> => {
    const { data } = await apiClient.post<{ message: string; lesson: Lesson }>('/api/v1/videos/lessons', payload);
    return data;
  },

  getLesson: async (lessonId: string): Promise<Lesson> => {
    const { data } = await apiClient.get<Lesson>(`/api/v1/videos/lessons/${lessonId}`);
    return data;
  },

  getLessonMediaAccess: async (lessonId: string): Promise<MediaAccessResponse> => {
    const { data } = await apiClient.post<MediaAccessResponse>(
      `/api/v1/videos/lessons/${lessonId}/media-access`,
    );
    return data;
  },

  updateProgress: async (
    lessonId: string,
    payload: { courseId: string; watchedSeconds: number; totalSeconds: number },
  ): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/videos/lessons/${lessonId}/progress`, payload);
    return data;
  },

  addNote: async (
    lessonId: string,
    payload: { courseId: string; timestamp: number; content: string },
  ): Promise<{ message: string; note: Note }> => {
    const { data } = await apiClient.post<{ message: string; note: Note }>(
      `/api/v1/videos/lessons/${lessonId}/notes`,
      payload,
    );
    return data;
  },

  addBookmark: async (
    lessonId: string,
    payload: { courseId: string; timestamp: number },
  ): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/videos/lessons/${lessonId}/bookmarks`, payload);
    return data;
  },

  getComments: async (lessonId: string): Promise<VideoComment[]> => {
    const { data } = await apiClient.get<VideoComment[]>(`/api/v1/videos/lessons/${lessonId}/comments`);
    return data;
  },

  addComment: async (
    lessonId: string,
    payload: { content: string; timestamp?: number; parentCommentId?: string },
  ): Promise<{ message: string; comment: VideoComment }> => {
    const { data } = await apiClient.post<{ message: string; comment: VideoComment }>(
      `/api/v1/videos/lessons/${lessonId}/comments`,
      payload,
    );
    return data;
  },

  // Progress
  getMyProgress: async (): Promise<StudentProgress[]> => {
    const { data } = await apiClient.get<StudentProgress[]>('/api/v1/videos/progress/my-courses');
    return data;
  },

  getCourseProgress: async (courseId: string): Promise<StudentProgress> => {
    const { data } = await apiClient.get<StudentProgress>(`/api/v1/videos/progress/course/${courseId}`);
    return data;
  },

  rateCourse: async (courseId: string, rating: number, review?: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/videos/progress/course/${courseId}/rate`, {
      rating,
      review,
    });
    return data;
  },

  // Live Classes
  createLiveClass: async (payload: Partial<LiveClass>): Promise<{ message: string; liveClass: LiveClass }> => {
    const { data } = await apiClient.post<{ message: string; liveClass: LiveClass }>('/api/v1/videos/live', payload);
    return data;
  },

  getLiveClass: async (liveClassId: string): Promise<LiveClass> => {
    const { data } = await apiClient.get<LiveClass>(`/api/v1/videos/live/${liveClassId}`);
    return data;
  },

  getUpcomingLiveClasses: async (): Promise<LiveClass[]> => {
    const { data } = await apiClient.get<LiveClass[]>('/api/v1/videos/live/upcoming');
    return data;
  },

  getActiveLiveClasses: async (): Promise<LiveClass[]> => {
    const { data } = await apiClient.get<LiveClass[]>('/api/v1/videos/live/active');
    return data;
  },

  startLiveClass: async (liveClassId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/videos/live/${liveClassId}/start`);
    return data;
  },

  endLiveClass: async (liveClassId: string, recordingUrl?: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/videos/live/${liveClassId}/end`, {
      recordingUrl,
    });
    return data;
  },

  joinLiveClass: async (liveClassId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/videos/live/${liveClassId}/join`);
    return data;
  },
};

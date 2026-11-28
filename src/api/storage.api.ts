import { apiClient } from '@/lib/apiClient';
import type { MessageResponse } from '@/types/common.types';

export const storageApi = {
  uploadProfileImage: async (file: File): Promise<{ url: string; message: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<{ url: string; message: string }>(
      '/api/v1/Files/upload-profile-image',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return data;
  },

  uploadCoursePdf: async (file: File): Promise<{ url: string; message: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<{ url: string; message: string }>(
      '/api/v1/Files/upload-course-pdf',
      formData,
    );
    return data;
  },

  uploadCourseVideo: async (
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<{ url: string; message: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<{ url: string; message: string }>(
      '/api/v1/Files/upload-course-video',
      formData,
      {
        timeout: 300_000,
        onUploadProgress: (evt) => {
          if (evt.total && onProgress) {
            onProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      },
    );
    return data;
  },

  deleteFile: async (fileUrl: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>('/api/v1/Files/delete-file', {
      data: { fileUrl },
    });
    return data;
  },
};

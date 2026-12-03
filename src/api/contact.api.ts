import { apiClient } from '@/lib/apiClient';
import type {
  CreateSupportRequestPayload,
  SupportRequestItem,
  SupportRequestStatus,
  SupportRequestType,
  SupportRequestsPageResponse,
} from '@/types/contact.types';

export const contactApi = {
  submitRequest: async (
    payload: CreateSupportRequestPayload,
  ): Promise<{ message: string; ticket: SupportRequestItem }> => {
    const { data } = await apiClient.post<{ message: string; ticket: SupportRequestItem }>(
      '/api/v1/contact',
      payload,
    );
    return data;
  },

  getMyRequests: async (): Promise<SupportRequestItem[]> => {
    const { data } = await apiClient.get<SupportRequestItem[]>('/api/v1/contact/my');
    return data;
  },

  getAllRequests: async (params?: {
    type?: SupportRequestType;
    status?: SupportRequestStatus;
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<SupportRequestsPageResponse> => {
    const { data } = await apiClient.get<SupportRequestsPageResponse>('/api/v1/contact', { params });
    return data;
  },

  updateStatus: async (
    id: string,
    payload: { status: SupportRequestStatus; adminNote?: string },
  ): Promise<{ message: string; ticket: SupportRequestItem }> => {
    const { data } = await apiClient.patch<{ message: string; ticket: SupportRequestItem }>(
      `/api/v1/contact/${encodeURIComponent(id)}/status`,
      payload,
    );
    return data;
  },
};

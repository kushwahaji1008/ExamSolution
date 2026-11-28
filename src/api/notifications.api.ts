import { apiClient } from '@/lib/apiClient';
import type {
  Notification,
  SendNotificationRequest,
  UserNotificationPreferences,
} from '@/types/notification.types';
import type { MessageResponse } from '@/types/common.types';

export const notificationsApi = {
  getMyNotifications: async (unreadOnly = false, limit = 50): Promise<Notification[]> => {
    const { data } = await apiClient.get<Notification[]>('/api/v1/notifications/my-notifications', {
      params: { unreadOnly, limit },
    });
    return data;
  },

  getUnreadCount: async (): Promise<{ count: number }> => {
    const { data } = await apiClient.get<{ count: number }>('/api/v1/notifications/unread-count');
    return data;
  },

  markAsRead: async (notificationId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/notifications/${notificationId}/read`);
    return data;
  },

  markAllAsRead: async (): Promise<{ message: string; success: boolean }> => {
    const { data } = await apiClient.post<{ message: string; success: boolean }>('/api/v1/notifications/mark-all-read');
    return data;
  },

  deleteNotification: async (notificationId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/notifications/${notificationId}`);
    return data;
  },

  deleteAll: async (): Promise<{ message: string; success: boolean }> => {
    const { data } = await apiClient.delete<{ message: string; success: boolean }>('/api/v1/notifications/delete-all');
    return data;
  },

  send: async (payload: SendNotificationRequest): Promise<{ message: string; notification: Notification }> => {
    const { data } = await apiClient.post<{ message: string; notification: Notification }>(
      '/api/v1/notifications',
      payload,
    );
    return data;
  },

  sendBulk: async (payload: SendNotificationRequest): Promise<{ message: string; result: { totalSent: number; totalFailed: number } }> => {
    const { data } = await apiClient.post<{ message: string; result: { totalSent: number; totalFailed: number } }>(
      '/api/v1/notifications/bulk',
      payload,
    );
    return data;
  },

  getPreferences: async (): Promise<UserNotificationPreferences> => {
    const { data } = await apiClient.get<UserNotificationPreferences>('/api/v1/notifications/preferences');
    return data;
  },

  updatePreferences: async (preferences: UserNotificationPreferences): Promise<MessageResponse> => {
    const { data } = await apiClient.put<MessageResponse>('/api/v1/notifications/preferences', preferences);
    return data;
  },
};

import { apiClient } from '@/lib/apiClient';
import type {
  ActiveSession,
  AdminUserDetail,
  AuditLog,
  CreateUserAdminRequest,
  PaginatedUsersResponse,
  Permission,
  Role,
  SecurityEvent,
  UpdateUserAdminRequest,
  UserFilterRequest,
} from '@/types/auth.types';
import type { MessageResponse } from '@/types/common.types';

export const adminUsersApi = {
  getUsers: async (filter: UserFilterRequest): Promise<PaginatedUsersResponse> => {
    const { data } = await apiClient.get<PaginatedUsersResponse>('/api/v1/users', { params: filter });
    return data;
  },

  getUserById: async (userId: string): Promise<AdminUserDetail> => {
    const { data } = await apiClient.get<AdminUserDetail>(`/api/v1/users/${userId}`);
    return data;
  },

  createUser: async (payload: CreateUserAdminRequest): Promise<{ message: string; userId: string }> => {
    const { data } = await apiClient.post<{ message: string; userId: string }>('/api/v1/users', payload);
    return data;
  },

  updateUser: async (userId: string, payload: UpdateUserAdminRequest): Promise<MessageResponse> => {
    const { data } = await apiClient.put<MessageResponse>(`/api/v1/users/${userId}`, payload);
    return data;
  },

  deleteUser: async (userId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/users/${userId}`);
    return data;
  },

  approveUser: async (userId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/users/${userId}/approve`);
    return data;
  },

  activateUser: async (userId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/users/${userId}/activate`);
    return data;
  },

  deactivateUser: async (userId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/users/${userId}/deactivate`);
    return data;
  },

  lockUser: async (userId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/users/${userId}/lock`);
    return data;
  },

  unlockUser: async (userId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/users/${userId}/unlock`);
    return data;
  },

  forcePasswordReset: async (userId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/users/${userId}/force-password-reset`);
    return data;
  },

  verifyUserEmail: async (userId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/users/${userId}/verify-email`);
    return data;
  },

  resetUserMfa: async (userId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/users/${userId}/reset-mfa`);
    return data;
  },

  revokeUserSessions: async (userId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/users/${userId}/revoke-sessions`);
    return data;
  },

  getUserSessions: async (userId: string): Promise<{ sessions: ActiveSession[] }> => {
    const { data } = await apiClient.get<{ sessions: ActiveSession[] }>(`/api/v1/users/${userId}/sessions`);
    return data;
  },

  getUserActivity: async (userId: string): Promise<{ activities: Array<{ action: string; timestamp: string; ipAddress: string }> }> => {
    const { data } = await apiClient.get<{ activities: Array<{ action: string; timestamp: string; ipAddress: string }> }>(
      `/api/v1/users/${userId}/activity`,
    );
    return data;
  },

  // Roles, Permissions & Audit Security (Note: DI registration check handled gracefully in UI)
  getRoles: async (): Promise<Role[]> => {
    const { data } = await apiClient.get<Role[]>('/api/v1/roles');
    return data;
  },

  createRole: async (payload: { name: string; description?: string }): Promise<{ message: string; roleId: string }> => {
    const { data } = await apiClient.post<{ message: string; roleId: string }>('/api/v1/roles', payload);
    return data;
  },

  deleteRole: async (roleId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/roles/${roleId}`);
    return data;
  },

  getPermissions: async (): Promise<Permission[]> => {
    const { data } = await apiClient.get<Permission[]>('/api/v1/permissions');
    return data;
  },

  getAuditLogs: async (page = 1, pageSize = 20): Promise<{ data: AuditLog[]; totalRecords: number }> => {
    const { data } = await apiClient.get<{ data: AuditLog[]; totalRecords: number }>(
      '/api/v1/audit-security/audit-logs',
      { params: { page, pageSize } },
    );
    return data;
  },

  getSecurityEvents: async (page = 1, pageSize = 20): Promise<{ data: SecurityEvent[]; totalRecords: number }> => {
    const { data } = await apiClient.get<{ data: SecurityEvent[]; totalRecords: number }>(
      '/api/v1/audit-security/security-events',
      { params: { page, pageSize } },
    );
    return data;
  },
};

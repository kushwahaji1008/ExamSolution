import { apiClient } from '@/lib/apiClient';

export interface ConnectionUserSummary {
  userId: string;
  fullName: string;
  email: string;
  role: string;
  profilePicture?: string | null;
  isActive: boolean;
}

export interface ConnectionSearchCandidate {
  userId: string;
  fullName: string;
  email: string;
  role: string;
  profilePicture?: string | null;
  connectionStatus: 'None' | 'Pending' | 'Accepted';
  activeConnectionId?: string | null;
  initiatedBy?: string | null;
}

export interface TeacherAdminConnection {
  id: string;
  teacherUserId: string;
  adminUserId: string;
  initiatedBy: 'Teacher' | 'Admin';
  status: 'Pending' | 'Accepted' | 'Rejected' | 'Cancelled' | 'Revoked';
  requestNote?: string | null;
  responseNote?: string | null;
  requestedAtUtc: string;
  respondedAtUtc?: string | null;
  revokedAtUtc?: string | null;
  revokedByUserId?: string | null;
  teacher?: ConnectionUserSummary | null;
  admin?: ConnectionUserSummary | null;
}

export interface MyConnectionsPayload {
  incomingPending: TeacherAdminConnection[];
  outgoingPending: TeacherAdminConnection[];
  activeAccepted: TeacherAdminConnection[];
  pastRecords: TeacherAdminConnection[];
  history: Array<{
    id: string;
    connectionId: string;
    actorUserId: string;
    fromStatus: string;
    toStatus: string;
    note?: string | null;
    createdAtUtc: string;
  }>;
}

export const connectionsApi = {
  searchAdmins: async (search?: string): Promise<ConnectionSearchCandidate[]> => {
    const { data } = await apiClient.get<{ candidates: ConnectionSearchCandidate[] }>(
      '/api/v1/connections/admins/search',
      { params: search ? { search } : undefined },
    );
    return data.candidates;
  },

  searchTeachers: async (search?: string): Promise<ConnectionSearchCandidate[]> => {
    const { data } = await apiClient.get<{ candidates: ConnectionSearchCandidate[] }>(
      '/api/v1/connections/teachers/search',
      { params: search ? { search } : undefined },
    );
    return data.candidates;
  },

  requestAdmin: async (targetUserId: string, note?: string) => {
    const { data } = await apiClient.post('/api/v1/connections/request-admin', { targetUserId, note });
    return data;
  },

  requestTeacher: async (targetUserId: string, note?: string) => {
    const { data } = await apiClient.post('/api/v1/connections/request-teacher', { targetUserId, note });
    return data;
  },

  respond: async (connectionId: string, accept: boolean, note?: string) => {
    const { data } = await apiClient.post(`/api/v1/connections/${connectionId}/respond`, { accept, note });
    return data;
  },

  cancel: async (connectionId: string) => {
    const { data } = await apiClient.post(`/api/v1/connections/${connectionId}/cancel`);
    return data;
  },

  revoke: async (connectionId: string, reason?: string) => {
    const { data } = await apiClient.post(`/api/v1/connections/${connectionId}/revoke`, { reason });
    return data;
  },

  getMy: async (): Promise<MyConnectionsPayload> => {
    const { data } = await apiClient.get<{ data: MyConnectionsPayload }>('/api/v1/connections/my');
    return data.data;
  },

  getAllForSuperAdmin: async (status?: string): Promise<TeacherAdminConnection[]> => {
    const { data } = await apiClient.get<{ connections: TeacherAdminConnection[] }>('/api/v1/connections/all', {
      params: status ? { status } : undefined,
    });
    return data.connections;
  },
};

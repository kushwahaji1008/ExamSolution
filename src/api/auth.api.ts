import { apiClient } from '@/lib/apiClient';
import type {
  ActiveSession,
  ChangePasswordRequest,
  DeviceInfo,
  LoginRequest,
  LoginResponse,
  MfaInfoDto,
  MfaSetupResponse,
  RefreshTokenRequest,
  RegisterRequest,
  ResetPasswordRequest,
  SecuritySettingsDto,
  UpdateProfileRequest,
  UserDto,
  VerifyOtpRequest,
} from '@/types/auth.types';
import type { MessageResponse } from '@/types/common.types';

export const authApi = {
  register: async (payload: RegisterRequest): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/auth/register', payload);
    return data;
  },

  login: async (payload: LoginRequest): Promise<LoginResponse> => {
    const { data } = await apiClient.post<LoginResponse>('/api/v1/auth/login', payload);
    return data;
  },

  logout: async (): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/auth/logout');
    return data;
  },

  refreshToken: async (payload: RefreshTokenRequest): Promise<LoginResponse> => {
    const { data } = await apiClient.post<LoginResponse>('/api/v1/auth/refresh-token', payload);
    return data;
  },

  verifyEmail: async (payload: VerifyOtpRequest): Promise<LoginResponse> => {
    const { data } = await apiClient.post<LoginResponse>('/api/v1/auth/verify-email', payload);
    return data;
  },

  resendOtp: async (email: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/auth/resend-otp', { email });
    return data;
  },

  forgotPassword: async (email: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/auth/forgot-password', { email });
    return data;
  },

  resetPassword: async (payload: ResetPasswordRequest): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/auth/reset-password', payload);
    return data;
  },

  changePassword: async (payload: ChangePasswordRequest): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/auth/change-password', payload);
    return data;
  },

  checkEmailAvailability: async (value: string): Promise<{ available: boolean }> => {
    const { data } = await apiClient.post<{ available: boolean }>('/api/v1/auth/check-email', { value });
    return data;
  },

  checkUsernameAvailability: async (value: string): Promise<{ available: boolean }> => {
    const { data } = await apiClient.post<{ available: boolean }>('/api/v1/auth/check-username', { value });
    return data;
  },

  validateToken: async (token: string): Promise<{ valid: boolean }> => {
    const { data } = await apiClient.post<{ valid: boolean }>('/api/v1/auth/validate-token', { token });
    return data;
  },

  getMe: async (): Promise<UserDto> => {
    const { data } = await apiClient.get<UserDto>('/api/v1/auth/me');
    return data;
  },

  updateMe: async (payload: UpdateProfileRequest): Promise<MessageResponse> => {
    const { data } = await apiClient.put<MessageResponse>('/api/v1/auth/me', payload);
    return data;
  },

  patchMe: async (payload: { fullName?: string; phone?: string }): Promise<MessageResponse> => {
    const { data } = await apiClient.patch<MessageResponse>('/api/v1/auth/me', payload);
    return data;
  },

  deleteMe: async (): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>('/api/v1/auth/me');
    return data;
  },

  getMySecurity: async (): Promise<SecuritySettingsDto> => {
    const { data } = await apiClient.get<SecuritySettingsDto>('/api/v1/auth/me/security');
    return data;
  },

  getMyActivity: async (page = 1, pageSize = 10): Promise<{ activities: ActiveSession[] }> => {
    const { data } = await apiClient.get<{ activities: ActiveSession[] }>('/api/v1/auth/me/activity', {
      params: { page, pageSize },
    });
    return data;
  },

  changeEmail: async (newEmail: string, password: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/auth/email/change', { newEmail, password });
    return data;
  },

  addPhone: async (phoneNumber: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/auth/phone/add', { phoneNumber });
    return data;
  },

  verifyPhone: async (email: string, otp: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/auth/phone/verify', { email, otp });
    return data;
  },

  removePhone: async (): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>('/api/v1/auth/phone');
    return data;
  },

  getMfaInfo: async (): Promise<MfaInfoDto> => {
    const { data } = await apiClient.get<MfaInfoDto>('/api/v1/auth/mfa');
    return data;
  },

  setupMfa: async (method = 'Authenticator'): Promise<MfaSetupResponse> => {
    const { data } = await apiClient.post<MfaSetupResponse>('/api/v1/auth/mfa/setup', { method });
    return data;
  },

  enableMfa: async (code: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/auth/mfa/enable', { code });
    return data;
  },

  disableMfa: async (code: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/auth/mfa/disable', { code });
    return data;
  },

  mfaChallenge: async (userId: string, code: string, mfaChallengeToken?: string): Promise<LoginResponse> => {
    const { data } = await apiClient.post<LoginResponse>('/api/v1/auth/mfa/challenge', {
      userId,
      code,
      mfaChallengeToken,
    });
    return data;
  },

  getRecoveryCodes: async (): Promise<{ codes: string[] }> => {
    const { data } = await apiClient.post<{ codes: string[] }>('/api/v1/auth/mfa/recovery-codes');
    return data;
  },

  regenerateRecoveryCodes: async (): Promise<{ codes: string[] }> => {
    const { data } = await apiClient.post<{ codes: string[] }>('/api/v1/auth/mfa/recovery-codes/regenerate');
    return data;
  },

  verifyRecoveryCode: async (
    userId: string,
    code: string,
    mfaChallengeToken?: string,
  ): Promise<LoginResponse> => {
    const { data } = await apiClient.post<LoginResponse>('/api/v1/auth/mfa/recovery-codes/verify', {
      userId,
      code,
      mfaChallengeToken,
    });
    return data;
  },

  getSessions: async (): Promise<{ sessions: ActiveSession[] }> => {
    const { data } = await apiClient.get<{ sessions: ActiveSession[] }>('/api/v1/auth/sessions');
    return data;
  },

  revokeSession: async (sessionId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>(`/api/v1/auth/sessions/${sessionId}/revoke`);
    return data;
  },

  revokeAllSessions: async (): Promise<MessageResponse> => {
    const { data } = await apiClient.post<MessageResponse>('/api/v1/auth/sessions/revoke-all');
    return data;
  },

  getDevices: async (): Promise<{ devices: DeviceInfo[] }> => {
    const { data } = await apiClient.get<{ devices: DeviceInfo[] }>('/api/v1/auth/devices');
    return data;
  },

  removeDevice: async (deviceId: string): Promise<MessageResponse> => {
    const { data } = await apiClient.delete<MessageResponse>(`/api/v1/auth/devices/${deviceId}`);
    return data;
  },
};

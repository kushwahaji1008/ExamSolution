export enum UserRole {
  Student = 0,
  Teacher = 1,
  Admin = 2,
  SuperAdmin = 3,
}

export enum UserBadge {
  Bronze = 0,
  Silver = 1,
  Gold = 2,
  Diamond = 3,
  Heroic = 4,
  GrandMaster = 5,
}

export interface UserDto {
  userId: string;
  email: string;
  userName: string;
  fullName: string;
  phone?: string | null;
  role: UserRole;
  createdAt: string;
  lastLoginAt?: string | null;
  profilePicture?: string | null;
  isEmailVerified: boolean;
  mfaEnabled: boolean;
  referralCode?: string | null;
  referredByCode?: string | null;
  referralRewarded?: boolean;
}

export interface ActiveSession {
  id: string;
  ip?: string | null;
  device?: string | null;
  createdAt: string;
  expiry: string;
}

export interface DeviceInfo {
  deviceId: string;
  name: string;
  lastIp?: string | null;
  lastActive: string;
}

export interface AdminUserDetail {
  id: string;
  userId: string;
  email: string;
  userName: string;
  fullName: string;
  phone?: string | null;
  role: UserRole;
  assignedRoleIds: string[];
  permissions: string[];
  createdAt: string;
  lastLoginAt?: string | null;
  isApproved: boolean;
  isActive: boolean;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  isDeleted: boolean;
  isLocked: boolean;
  failedLoginAttempts: number;
  lockoutEnd?: string | null;
  requiresPasswordReset: boolean;
  mfaEnabled: boolean;
  gender: string;
  dateOfBirth?: string | null;
  profilePicture?: string | null;
  totalPoints: number;
  currentStreak: number;
  badge: UserBadge;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  referralCode?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  refreshToken: string;
  user: UserDto;
  requiresMfa: boolean;
  mfaChallengeToken?: string;
}

export interface RefreshTokenRequest {
  token: string;
  refreshToken: string;
}

export interface VerifyOtpRequest {
  email: string;
  otp: string;
}

export interface ResetPasswordRequest {
  email: string;
  otp: string;
  newPassword: string;
}

export interface ChangePasswordRequest {
  oldPassword: string;
  newPassword: string;
}

export interface UpdateProfileRequest {
  fullName: string;
  phone?: string | null;
  gender: string;
  dateOfBirth?: string | null;
  profilePicture?: string | null;
}

export interface SecuritySettingsDto {
  mfaEnabled: boolean;
  emailVerified: boolean;
  isActive: boolean;
  isLocked: boolean;
  lastLoginAt?: string | null;
}

export interface MfaInfoDto {
  enabled: boolean;
  methods: string[];
}

export interface MfaSetupResponse {
  secret: string;
  qrCodeUrl: string;
  method: string;
}

export interface UserFilterRequest {
  page?: number;
  pageSize?: number;
  searchQuery?: string;
  role?: UserRole;
  isActive?: boolean;
}

export interface PaginatedUsersResponse {
  totalRecords: number;
  page: number;
  pageSize: number;
  totalPages: number;
  data: UserDto[];
}

export interface CreateUserAdminRequest {
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  isEmailVerified: boolean;
}

export interface UpdateUserAdminRequest {
  fullName: string;
  role: UserRole;
  isActive: boolean;
  isEmailVerified: boolean;
}

export interface Role {
  id: string;
  name: string;
  description?: string | null;
  permissionIds: string[];
}

export interface Permission {
  id: string;
  name: string;
  description?: string | null;
}

export interface AuditLog {
  id: string;
  userId: string;
  actionType: string;
  details: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  timestamp: string;
}

export interface SecurityEvent {
  id: string;
  userId: string;
  eventType: string;
  eventLevel: string;
  details: string;
  ipAddress?: string | null;
  timestamp: string;
}

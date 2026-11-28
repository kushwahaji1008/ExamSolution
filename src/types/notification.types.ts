export enum NotificationType {
  Info = 0,
  Success = 1,
  Warning = 2,
  Error = 3,
  Reminder = 4,
}

export enum NotificationCategory {
  General = 0,
  ExamScheduled = 1,
  ExamStarting = 2,
  ExamCompleted = 3,
  ResultPublished = 4,
  CourseEnrolled = 5,
  NewLesson = 6,
  LiveClassScheduled = 7,
  LiveClassStarting = 8,
  Assignment = 9,
  Message = 10,
  System = 11,
  Violation = 12,
  Achievement = 13,
}

export enum NotificationPriority {
  Low = 0,
  Normal = 1,
  High = 2,
  Urgent = 3,
}

export enum NotificationChannel {
  InApp = 0,
  Email = 1,
  SMS = 2,
  Push = 3,
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  category: NotificationCategory;
  createdAt: string;
  isRead: boolean;
  readAt?: string | null;
  priority: NotificationPriority;
  data?: Record<string, unknown>;
  actionUrl?: string | null;
  imageUrl?: string | null;
  channels: NotificationChannel[];
}

export interface UserNotificationPreferences {
  id: string;
  userId: string;
  emailEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  categoryPreferences: Record<string, boolean>;
  mutedCategories: string[];
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  timeZoneId: string;
  updatedAt: string;
}

export interface SendNotificationRequest {
  userId?: string;
  userIds?: string[];
  role?: string;
  title: string;
  message: string;
  type: NotificationType;
  category: NotificationCategory;
  priority: NotificationPriority;
  channels: NotificationChannel[];
  actionUrl?: string;
}

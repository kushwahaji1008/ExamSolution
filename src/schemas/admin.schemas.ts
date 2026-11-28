import { z } from 'zod';
import { UserRole } from '@/types/auth.types';
import { NotificationCategory, NotificationPriority, NotificationType } from '@/types/notification.types';

export const createUserAdminSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  fullName: z.string().trim().min(2, 'Full name is required'),
  role: z.nativeEnum(UserRole),
  isActive: z.boolean(),
  isEmailVerified: z.boolean(),
});

export const updateUserAdminSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  role: z.nativeEnum(UserRole),
  isActive: z.boolean(),
  isEmailVerified: z.boolean(),
});

export const sendNotificationSchema = z.object({
  targetMode: z.enum(['user', 'role']),
  userId: z.string().trim().optional(),
  role: z.string().trim().optional(),
  title: z.string().trim().min(2, 'Title is required'),
  message: z.string().trim().min(3, 'Message is required'),
  type: z.nativeEnum(NotificationType),
  category: z.nativeEnum(NotificationCategory),
  priority: z.nativeEnum(NotificationPriority),
  actionUrl: z.string().trim().optional(),
});

export type CreateUserAdminValues = z.infer<typeof createUserAdminSchema>;
export type UpdateUserAdminValues = z.infer<typeof updateUserAdminSchema>;
export type SendNotificationValues = z.infer<typeof sendNotificationSchema>;

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Bell, Check, CheckCheck, Send, Settings, Trash2 } from 'lucide-react';
import { notificationsApi } from '@/api/notifications.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatRelativeTime, isAdminRole, isStaffRole } from '@/lib/utils';
import { sendNotificationSchema, type SendNotificationValues } from '@/schemas/admin.schemas';
import {
  NotificationCategory,
  NotificationChannel,
  NotificationPriority,
  NotificationType,
  type UserNotificationPreferences,
} from '@/types/notification.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { Switch } from '@/components/ui/Switch';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorBanner } from '@/components/ui/ErrorBanner';

export function NotificationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const staff = isStaffRole(user?.role);
  const admin = isAdminRole(user?.role);

  const [tab, setTab] = useState<'all' | 'unread' | 'preferences'>('all');
  const [composeOpen, setComposeOpen] = useState(false);
  const [prefsState, setPrefsState] = useState<UserNotificationPreferences | null>(null);

  const notificationsQuery = useQuery({
    queryKey: queryKeys.notifications.list(tab === 'unread'),
    queryFn: () => notificationsApi.getMyNotifications(tab === 'unread', 50),
    enabled: tab !== 'preferences',
  });

  const prefsQuery = useQuery({
    queryKey: queryKeys.notifications.preferences,
    queryFn: notificationsApi.getPreferences,
    enabled: tab === 'preferences',
  });

  useEffect(() => {
    if (prefsQuery.data) {
      setPrefsState(prefsQuery.data);
    }
  }, [prefsQuery.data]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const markReadMutation = useMutation({
    mutationFn: notificationsApi.markAsRead,
    onSuccess: invalidate,
  });

  const markAllMutation = useMutation({
    mutationFn: notificationsApi.markAllAsRead,
    onSuccess: () => {
      toast.success('All notifications marked as read');
      invalidate();
    },
  });

  const deleteOneMutation = useMutation({
    mutationFn: notificationsApi.deleteNotification,
    onSuccess: invalidate,
  });

  const deleteAllMutation = useMutation({
    mutationFn: notificationsApi.deleteAll,
    onSuccess: () => {
      toast.success('Inbox cleared');
      invalidate();
    },
  });

  const savePrefsMutation = useMutation({
    mutationFn: (prefs: UserNotificationPreferences) => notificationsApi.updatePreferences(prefs),
    onSuccess: () => {
      toast.success('Preferences saved');
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.preferences });
    },
    onError: (err) => toast.error('Failed to save preferences', extractApiError(err).message),
  });

  const composeForm = useForm<SendNotificationValues>({
    resolver: zodResolver(sendNotificationSchema),
    defaultValues: {
      targetMode: 'user',
      userId: user?.userId ?? '',
      role: 'Student',
      title: '',
      message: '',
      type: NotificationType.Info,
      category: NotificationCategory.General,
      priority: NotificationPriority.Normal,
      actionUrl: '',
    },
  });

  const targetMode = composeForm.watch('targetMode');

  const sendMutation = useMutation({
    mutationFn: async (vals: SendNotificationValues) => {
      const payload = {
        title: vals.title,
        message: vals.message,
        type: vals.type,
        category: vals.category,
        priority: vals.priority,
        channels: [NotificationChannel.InApp],
        actionUrl: vals.actionUrl || undefined,
      };
      if (vals.targetMode === 'role' && staff) {
        return notificationsApi.sendBulk({ ...payload, role: vals.role || 'Student' });
      }
      return notificationsApi.send({ ...payload, userId: vals.userId || user?.userId });
    },
    onSuccess: () => {
      toast.success('Notification dispatched');
      composeForm.reset();
      setComposeOpen(false);
      invalidate();
    },
    onError: (err) => toast.error('Failed to send notification', extractApiError(err).message),
  });

  const notifications = notificationsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications & Preferences"
        description="Real-time alerts, announcements, and delivery preferences."
        actions={
          <>
            {staff && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setComposeOpen(true)}
                leftIcon={<Send className="h-4 w-4" />}
              >
                Send / Broadcast
              </Button>
            )}
            {tab !== 'preferences' && notifications.length > 0 && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => markAllMutation.mutate()}
                  leftIcon={<CheckCheck className="h-4 w-4" />}
                >
                  Mark All Read
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => deleteAllMutation.mutate()}
                  leftIcon={<Trash2 className="h-4 w-4 text-rose-500" />}
                >
                  Clear All
                </Button>
              </>
            )}
          </>
        }
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'all', label: 'All Notifications', icon: <Bell className="h-4 w-4" /> },
          { id: 'unread', label: 'Unread Only' },
          { id: 'preferences', label: 'Preferences', icon: <Settings className="h-4 w-4" /> },
        ]}
      />

      {tab !== 'preferences' ? (
        <Card>
          {notificationsQuery.isError ? (
            <div className="p-4">
              <ErrorBanner error={notificationsQuery.error} onRetry={() => notificationsQuery.refetch()} />
            </div>
          ) : notificationsQuery.isLoading ? (
            <div className="p-5">
              <Skeleton className="h-48 w-full" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Bell className="h-6 w-6" />}
                title="No notifications"
                description={tab === 'unread' ? 'You have no unread notifications.' : 'Your notification inbox is empty.'}
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={
                    n.isRead
                      ? 'flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-5 sm:py-4'
                      : 'flex flex-col gap-2.5 bg-indigo-50/40 px-3.5 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-5 sm:py-4 dark:bg-indigo-950/20'
                  }
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-600" />}
                      <p className="break-words text-sm font-semibold text-slate-900 dark:text-white">{n.title}</p>
                      <Badge variant="neutral">{NotificationCategory[n.category]}</Badge>
                    </div>
                    <p className="mt-1 break-words text-sm text-slate-600 dark:text-slate-300">{n.message}</p>
                    <p className="mt-1 text-xs text-slate-400">{formatRelativeTime(n.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 items-center justify-end gap-1">
                    {!n.isRead && (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => markReadMutation.mutate(n.id)}
                        leftIcon={<Check className="h-3.5 w-3.5" />}
                      >
                        Read
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => deleteOneMutation.mutate(n.id)}
                      aria-label="Delete notification"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <Card>
          <CardHeader title="Delivery Channels & Quiet Hours" />
          <CardBody className="space-y-5">
            {prefsQuery.isLoading || !prefsState ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <>
                <div className="space-y-4">
                  <Switch
                    label="In-App Notifications"
                    description="Show live notifications inside the workspace."
                    checked={prefsState.inAppEnabled}
                    onChange={(v) => setPrefsState({ ...prefsState, inAppEnabled: v })}
                  />
                  <Switch
                    label="Email Notifications"
                    description="Receive exam reminders and results via email."
                    checked={prefsState.emailEnabled}
                    onChange={(v) => setPrefsState({ ...prefsState, emailEnabled: v })}
                  />
                  <Switch
                    label="Push Notifications"
                    checked={prefsState.pushEnabled}
                    onChange={(v) => setPrefsState({ ...prefsState, pushEnabled: v })}
                  />
                  <Switch
                    label="SMS Notifications"
                    checked={prefsState.smsEnabled}
                    onChange={(v) => setPrefsState({ ...prefsState, smsEnabled: v })}
                  />
                </div>

                <div className="border-t border-slate-100 pt-4 dark:border-slate-800 space-y-4">
                  <Switch
                    label="Enable Quiet Hours"
                    description="Suppress non-urgent notifications during rest hours."
                    checked={prefsState.quietHoursEnabled}
                    onChange={(v) => setPrefsState({ ...prefsState, quietHoursEnabled: v })}
                  />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Input
                      label="Time Zone (IANA)"
                      value={prefsState.timeZoneId}
                      onChange={(e) => setPrefsState({ ...prefsState, timeZoneId: e.target.value })}
                    />
                    <Input
                      label="Quiet Start (HH:MM:SS)"
                      value={prefsState.quietHoursStart}
                      onChange={(e) => setPrefsState({ ...prefsState, quietHoursStart: e.target.value })}
                    />
                    <Input
                      label="Quiet End (HH:MM:SS)"
                      value={prefsState.quietHoursEnd}
                      onChange={(e) => setPrefsState({ ...prefsState, quietHoursEnd: e.target.value })}
                    />
                  </div>
                </div>

                <Button
                  isLoading={savePrefsMutation.isPending}
                  onClick={() => savePrefsMutation.mutate(prefsState)}
                >
                  Save Preferences
                </Button>
              </>
            )}
          </CardBody>
        </Card>
      )}

      {staff && (
        <Modal
          open={composeOpen}
          onClose={() => setComposeOpen(false)}
          title="Send Notification"
          footer={
            <>
              <Button variant="outline" onClick={() => setComposeOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" form="send-notif-form" isLoading={sendMutation.isPending}>
                Send
              </Button>
            </>
          }
        >
          <form
            id="send-notif-form"
            onSubmit={composeForm.handleSubmit((vals) => sendMutation.mutate(vals))}
            className="space-y-4"
          >
          {staff && (
            <Select
              label="Target Audience"
              options={[
                { label: 'Specific User ID', value: 'user' },
                { label: 'Broadcast to Role / All', value: 'role' },
              ]}
              {...composeForm.register('targetMode')}
            />
          )}
          {targetMode === 'role' && staff ? (
            <Select
              label="Audience"
              options={[
                { label: 'All Users', value: 'All' },
                { label: 'All Students', value: 'Student' },
                { label: 'All Teachers', value: 'Teacher' },
                ...(admin ? [{ label: 'Admins Only', value: 'Admin' }] : []),
              ]}
              {...composeForm.register('role')}
            />
          ) : (
            <Input
              label="Recipient 9-Digit User ID"
              {...composeForm.register('userId')}
            />
          )}
          <Input
            label="Title"
            error={composeForm.formState.errors.title?.message}
            {...composeForm.register('title')}
          />
          <Textarea
            label="Message"
            rows={3}
            error={composeForm.formState.errors.message?.message}
            {...composeForm.register('message')}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Type"
              options={[
                { label: 'Info', value: NotificationType.Info },
                { label: 'Success', value: NotificationType.Success },
                { label: 'Warning', value: NotificationType.Warning },
                { label: 'Reminder', value: NotificationType.Reminder },
              ]}
              {...composeForm.register('type', { valueAsNumber: true })}
            />
            <Select
              label="Priority"
              options={[
                { label: 'Normal', value: NotificationPriority.Normal },
                { label: 'High', value: NotificationPriority.High },
                { label: 'Urgent', value: NotificationPriority.Urgent },
              ]}
              {...composeForm.register('priority', { valueAsNumber: true })}
            />
          </div>
        </form>
        </Modal>
      )}
    </div>
  );
}

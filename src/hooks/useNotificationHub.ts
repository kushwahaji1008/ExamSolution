import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { useSignalR } from './useSignalR';

export function useNotificationHub() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { connection, status } = useSignalR('/hubs/notifications', isAuthenticated);

  useEffect(() => {
    if (!connection) return;

    const handleNotification = (payload: { title?: string; message?: string }) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.unreadCount });
      if (payload?.title) {
        toast.info(payload.title, payload.message);
      }
    };

    connection.on('ReceiveNotification', handleNotification);
    connection.on('NotificationReceived', handleNotification);

    return () => {
      connection.off('ReceiveNotification', handleNotification);
      connection.off('NotificationReceived', handleNotification);
    };
  }, [connection, queryClient, toast]);

  return { status };
}

import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types/auth.types';
import { monitoringApi } from '@/api/monitoring.api';
import { useSignalR } from './useSignalR';

function resolveActivity(pathname: string, role?: UserRole | number | null): string {
  if (pathname.startsWith('/exam-attempt/')) return 'ExamAttempt';
  if (
    pathname.startsWith('/courses/') ||
    pathname.startsWith('/student/courses/') ||
    pathname.startsWith('/exams/series/') ||
    pathname.startsWith('/student/exam-series/') ||
    pathname.startsWith('/video-classes/') ||
    pathname.startsWith('/student/videos/')
  ) {
    return role === UserRole.Student ? 'Studying' : 'Teaching';
  }
  if (Number(role) === UserRole.Teacher) return 'Teaching';
  if (Number(role) === UserRole.Admin || Number(role) === UserRole.SuperAdmin) return 'Administering';
  return 'Online';
}

export function usePresenceHeartbeat() {
  const { isAuthenticated, user } = useAuth();
  const { pathname } = useLocation();
  const lastActivityRef = useRef(0);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  const { connection, status } = useSignalR('/hubs/presence', isAuthenticated);

  useEffect(() => {
    if (!isAuthenticated) return;

    const markActive = () => {
      lastActivityRef.current = Date.now();
    };
    markActive();

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, markActive, { passive: true }));

    const sendBeat = async (forceTabState?: boolean) => {
      const visible = forceTabState ?? (document.visibilityState === 'visible');
      const recentlyInteracted = Date.now() - lastActivityRef.current < 120_000;
      const isActive = visible && (recentlyInteracted || forceTabState === true);
      const activity = resolveActivity(pathname, user?.role);

      const courseMatch = pathname.match(/\/courses\/([^/]+)/);
      const seriesMatch = pathname.match(/\/(?:exams\/series|exam-series)\/([^/]+)/);
      const examMatch = pathname.match(/\/exam-attempt\/([^/]+)/);

      const payload = {
        currentActivity: activity,
        activeCourseId: courseMatch?.[1],
        activeSeriesId: seriesMatch?.[1],
        activeExamId: examMatch?.[1],
        isTabActive: isActive,
        timeZoneId: tz,
      };

      if (connection && status === 'connected') {
        try {
          await connection.invoke('SendHeartbeat', payload);
        } catch {
          // Fall back to HTTP heartbeat below if hub call fails
        }
      }

      try {
        await monitoringApi.heartbeat(payload);
      } catch {
        // Silent resilience if background network blips
      }
    };

    void sendBeat(document.visibilityState === 'visible');
    const interval = window.setInterval(() => {
      void sendBeat();
    }, 30_000);

    const onVisibility = () => {
      void sendBeat(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      events.forEach((evt) => window.removeEventListener(evt, markActive));
    };
  }, [isAuthenticated, pathname, user?.role, tz, connection, status]);

  return { connection, status };
}

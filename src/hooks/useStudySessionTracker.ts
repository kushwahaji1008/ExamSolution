import { useEffect, useRef } from 'react';
import { studyApi } from '@/api/study.api';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types/auth.types';

export function useStudySessionTracker(opts: {
  enabled: boolean;
  courseId?: string;
  examSeriesId?: string;
  contentType?: string;
  resourceId?: string;
}) {
  const { isAuthenticated, user } = useAuth();
  const sessionIdRef = useRef<string | null>(null);
  const lastInteractionRef = useRef<number>(Date.now());
  const lastBeatAtRef = useRef<number>(Date.now());
  const isStudent = Number(user?.role) === UserRole.Student;

  useEffect(() => {
    if (!opts.enabled || !isAuthenticated || !isStudent) return;

    let cancelled = false;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const nonce = `${opts.courseId ?? opts.examSeriesId ?? 'gen'}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const onInteract = () => {
      lastInteractionRef.current = Date.now();
    };
    const interactionEvents = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    interactionEvents.forEach((ev) => window.addEventListener(ev, onInteract, { passive: true }));

    void (async () => {
      try {
        const s = await studyApi.startSession({
          courseId: opts.courseId,
          examSeriesId: opts.examSeriesId,
          contentType: opts.contentType ?? (opts.examSeriesId ? 'ExamSeries' : 'CourseLesson'),
          resourceId: opts.resourceId,
          clientSessionNonce: nonce,
          timeZoneId: tz,
        });
        if (!cancelled) {
          sessionIdRef.current = s.sessionId;
          lastBeatAtRef.current = Date.now();
        }
      } catch {
        // Non-blocking
      }
    })();

    const beatTimer = window.setInterval(() => {
      const sid = sessionIdRef.current;
      if (!sid) return;
      const now = Date.now();
      const elapsed = Math.min(90, Math.max(1, Math.round((now - lastBeatAtRef.current) / 1000)));
      lastBeatAtRef.current = now;

      const isVisible = document.visibilityState === 'visible';
      const isUserActive = now - lastInteractionRef.current < 120_000;

      void studyApi
        .heartbeatSession(sid, {
          isTabVisible: isVisible,
          isUserActive,
          clientElapsedSeconds: elapsed,
          timeZoneId: tz,
        })
        .catch(() => undefined);
    }, 30_000);

    return () => {
      cancelled = true;
      window.clearInterval(beatTimer);
      interactionEvents.forEach((ev) => window.removeEventListener(ev, onInteract));
      const sid = sessionIdRef.current;
      sessionIdRef.current = null;
      if (sid) {
        const finalSec = Math.min(60, Math.max(0, Math.round((Date.now() - lastBeatAtRef.current) / 1000)));
        void studyApi.endSession(sid, finalSec).catch(() => undefined);
      }
    };
  }, [opts.enabled, opts.courseId, opts.examSeriesId, opts.contentType, opts.resourceId, isAuthenticated, isStudent]);
}

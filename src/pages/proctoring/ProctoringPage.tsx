import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Ban, Camera, Eye, MessageSquareWarning } from 'lucide-react';
import { examsApi } from '@/api/exams.api';
import { proctoringApi } from '@/api/proctoring.api';
import { resolvePlatformMediaUrl } from '@/components/media/ProtectedMediaViewer';
import { useToast } from '@/context/ToastContext';
import { useSignalR } from '@/hooks/useSignalR';
import { queryKeys } from '@/lib/queryClient';
import { formatDate, formatRelativeTime } from '@/lib/utils';
import {
  RiskLevel,
  SessionStatus,
  ViolationSeverity,
  ViolationType,
  type ProctoringSession,
} from '@/types/proctoring.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';

interface LiveFeedEvent {
  id: string;
  sessionId: string;
  studentId: string;
  kind: 'violation' | 'frame';
  detail: string;
  frame?: string;
  timestamp: string;
}

const riskBadge = (level: RiskLevel) => {
  switch (level) {
    case RiskLevel.Critical:
      return <Badge variant="danger">Critical</Badge>;
    case RiskLevel.High:
      return <Badge variant="warning">High</Badge>;
    case RiskLevel.Medium:
      return <Badge variant="info">Medium</Badge>;
    default:
      return <Badge variant="success">Low</Badge>;
  }
};

export function ProctoringPage() {
  const toast = useToast();
  const [selectedExamId, setSelectedExamId] = useState('');
  const [selectedSession, setSelectedSession] = useState<ProctoringSession | null>(null);
  const [alertMessage, setAlertMessage] = useState('');
  const [liveFeed, setLiveFeed] = useState<LiveFeedEvent[]>([]);

  const examsQuery = useQuery({
    queryKey: queryKeys.exams.all,
    queryFn: examsApi.getAll,
  });

  const activeExamId = selectedExamId || examsQuery.data?.[0]?.examId || '';

  const sessionsQuery = useQuery({
    queryKey: queryKeys.proctoring.examSessions(activeExamId),
    queryFn: () => proctoringApi.getExamSessions(activeExamId),
    enabled: Boolean(activeExamId),
  });

  const { connection, status: hubStatus } = useSignalR('/hubs/proctoring', true);

  useEffect(() => {
    if (!connection) return;

    const onViolation = (payload: {
      sessionId: string;
      studentId: string;
      violationType: string;
      description: string;
      timestamp: string;
    }) => {
      setLiveFeed((prev) => [
        {
          id: `${Date.now()}-${Math.random()}`,
          sessionId: payload.sessionId,
          studentId: payload.studentId,
          kind: 'violation',
          detail: `${payload.violationType}: ${payload.description}`,
          timestamp: payload.timestamp,
        },
        ...prev.slice(0, 24),
      ]);
      sessionsQuery.refetch();
    };

    const onLiveFrame = (payload: {
      sessionId: string;
      studentId: string;
      frame: string;
      timestamp: string;
    }) => {
      setLiveFeed((prev) => [
        {
          id: `${Date.now()}-${Math.random()}`,
          sessionId: payload.sessionId,
          studentId: payload.studentId,
          kind: 'frame',
          detail: 'Live webcam snapshot received',
          frame: payload.frame,
          timestamp: payload.timestamp,
        },
        ...prev.slice(0, 24),
      ]);
    };

    connection.on('ViolationReported', onViolation);
    connection.on('LiveFrame', onLiveFrame);

    return () => {
      connection.off('ViolationReported', onViolation);
      connection.off('LiveFrame', onLiveFrame);
    };
  }, [connection, sessionsQuery]);

  useEffect(() => {
    if (!connection || hubStatus !== 'connected' || !selectedSession?.id) return;
    const sessionId = selectedSession.id;
    connection.invoke('MonitorStudent', sessionId).catch(() => undefined);
    return () => {
      connection.invoke('StopMonitoring', sessionId).catch(() => undefined);
    };
  }, [connection, hubStatus, selectedSession?.id]);

  const sendAlertToStudent = async (studentId: string) => {
    if (!connection || !alertMessage.trim()) return;
    try {
      await connection.invoke('SendAlertToStudent', studentId, alertMessage.trim());
      toast.success('Warning sent', `Delivered to student ${studentId}`);
      setAlertMessage('');
    } catch {
      toast.error('Failed to send alert');
    }
  };

  const suspendStudent = async (sessionId: string, studentId: string) => {
    if (!connection) return;
    try {
      await connection.invoke('SuspendStudent', sessionId, studentId, 'Suspended by proctor for policy violation.');
      toast.warning('Suspension signal sent', `Student ${studentId} notified.`);
    } catch {
      toast.error('Failed to send suspension');
    }
  };

  const sessions = sessionsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Proctoring Command Center"
        description={`Monitor active and historical proctored exam sessions · Hub status: ${hubStatus}`}
        actions={
          <div className="w-full sm:w-64">
            <Select
              value={activeExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              placeholder="Select Exam"
              options={(examsQuery.data ?? []).map((e) => ({
                label: `${e.examId} — ${e.title}`,
                value: e.examId,
              }))}
            />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Sessions List */}
        <Card className="lg:col-span-2">
          <CardHeader
            title={`Proctoring Sessions ${activeExamId ? `(${activeExamId})` : ''}`}
            description={`${sessions.length} session(s) recorded`}
          />
          <CardBody className="space-y-3">
            {sessionsQuery.isLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : sessions.length === 0 ? (
              <EmptyState
                icon={<Eye className="h-6 w-6" />}
                title="No proctoring sessions for this exam"
                description="Proctoring sessions appear automatically when students start a proctored exam attempt."
              />
            ) : (
              sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        Student {s.studentId}
                      </span>
                      <Badge variant={s.status === SessionStatus.Flagged ? 'danger' : 'neutral'}>
                        {SessionStatus[s.status]}
                      </Badge>
                      {riskBadge(s.riskLevel)}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Started {formatDate(s.startedAt, true)} · Violations: {s.totalViolations} (Tab switches: {s.tabSwitchCount}) · Risk Score: {s.riskScore}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setSelectedSession(s)}>
                    Inspect
                  </Button>
                </div>
              ))
            )}
          </CardBody>
        </Card>

        {/* Live SignalR Feed */}
        <Card>
          <CardHeader
            title="Live SignalR Feed"
            description="Real-time alerts & frames"
            action={<Badge variant={hubStatus === 'connected' ? 'success' : 'warning'}>{hubStatus}</Badge>}
          />
          <CardBody className="max-h-[460px] space-y-3 overflow-y-auto">
            {liveFeed.length === 0 ? (
              <p className="text-center text-xs text-slate-500">
                Waiting for live violations or webcam frames from active examinees...
              </p>
            ) : (
              liveFeed.map((ev) => (
                <div key={ev.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold">
                      {ev.kind === 'violation' ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                      ) : (
                        <Camera className="h-3.5 w-3.5 text-indigo-500" />
                      )}
                      Student {ev.studentId}
                    </span>
                    <span className="text-slate-400">{formatRelativeTime(ev.timestamp)}</span>
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{ev.detail}</p>
                  {ev.frame && (
                    <img
                      src={ev.frame}
                      alt="Live student snapshot"
                      className="mt-2 h-28 w-full rounded-lg object-cover"
                    />
                  )}
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      {/* Session Inspector Modal */}
      <Modal
        open={Boolean(selectedSession)}
        onClose={() => setSelectedSession(null)}
        title={`Proctoring Session · Student ${selectedSession?.studentId ?? ''}`}
        size="lg"
      >
        {selectedSession && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
              <span>Attempt: {selectedSession.attemptId}</span>
              <span>Risk Score: {selectedSession.riskScore}/100</span>
              <span>Snapshots: {selectedSession.snapshots.length}</span>
            </div>

            {/* Proctor Live Actions */}
            <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row dark:border-slate-700">
              <Input
                placeholder="Send warning alert to student..."
                value={alertMessage}
                onChange={(e) => setAlertMessage(e.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => sendAlertToStudent(selectedSession.studentId)}
                leftIcon={<MessageSquareWarning className="h-4 w-4" />}
              >
                Send Alert
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => suspendStudent(selectedSession.id, selectedSession.studentId)}
                leftIcon={<Ban className="h-4 w-4" />}
              >
                Suspend
              </Button>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Violations ({selectedSession.violations.length})
              </h4>
              {selectedSession.violations.length === 0 ? (
                <p className="text-xs text-slate-400">No violations logged in this session.</p>
              ) : (
                <div className="max-h-48 space-y-2 overflow-y-auto">
                  {selectedSession.violations.map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                      <div>
                        <span className="font-semibold">{ViolationType[v.type]}:</span>{' '}
                        <span className="text-slate-600 dark:text-slate-300">{v.description}</span>
                      </div>
                      <Badge variant={v.severity >= ViolationSeverity.High ? 'danger' : 'warning'}>
                        {ViolationSeverity[v.severity]}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedSession.snapshots.length > 0 && (
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Recent Snapshots
                </h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {selectedSession.snapshots.slice(-6).map((snap) => {
                    const snapSrc = snap.storageUrl
                      ? resolvePlatformMediaUrl(snap.storageUrl)
                      : snap.imageBase64
                        ? snap.imageBase64.startsWith('data:')
                          ? snap.imageBase64
                          : `data:image/jpeg;base64,${snap.imageBase64}`
                        : '';
                    return (
                      <div key={snap.id} className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                        {snapSrc ? (
                          <img
                            src={snapSrc}
                            alt="Snapshot"
                            className="h-24 w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-24 w-full items-center justify-center bg-slate-100 text-[11px] text-slate-400 dark:bg-slate-800">
                            Offloaded snapshot
                          </div>
                        )}
                        <div className="p-2 text-[11px]">
                          <p className="font-medium">
                            {snap.analysis?.faceDetected ? 'Face OK' : 'No face'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

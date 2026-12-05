import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, BookOpen, Eye, Layers, Radio, RefreshCw, Users } from 'lucide-react';
import { monitoringApi } from '@/api/monitoring.api';
import { coursesApi } from '@/api/courses.api';
import { examsApi } from '@/api/exams.api';
import { useSignalR } from '@/hooks/useSignalR';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Avatar } from '@/components/ui/Avatar';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatRelativeTime } from '@/lib/utils';

export function AdminLiveMonitoringPage() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [courseFilter, setCourseFilter] = useState('');
  const [seriesFilter, setSeriesFilter] = useState('');

  const { connection, status: hubStatus } = useSignalR('/hubs/presence', isAuthenticated);

  const liveQuery = useQuery({
    queryKey: ['monitoring', 'live', courseFilter, seriesFilter],
    queryFn: () =>
      monitoringApi.getLive({
        courseId: courseFilter || undefined,
        seriesId: seriesFilter || undefined,
      }),
    refetchInterval: 30_000,
  });

  const coursesQuery = useQuery({ queryKey: ['courses', 'all'], queryFn: coursesApi.getAll });
  const seriesQuery = useQuery({ queryKey: ['exam-series', 'all'], queryFn: () => examsApi.searchSeries() });

  useEffect(() => {
    if (!connection) return;
    const onPresence = () => {
      queryClient.invalidateQueries({ queryKey: ['monitoring', 'live'] });
    };
    connection.on('PresenceUpdated', onPresence);
    return () => {
      connection.off('PresenceUpdated', onPresence);
    };
  }, [connection, queryClient]);

  const data = liveQuery.data;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Live Presence & Monitoring"
        description={`Real-time heartbeat detection (expires after ${data?.heartbeatWindowSeconds ?? 90}s inactive). Scope: ${data?.scope ?? 'Scoped'}`}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={hubStatus === 'connected' ? 'success' : 'warning'}>
              <Radio className="h-3 w-3" /> {hubStatus}
            </Badge>
            <Button size="xs" variant="outline" onClick={() => liveQuery.refetch()} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
              Refresh
            </Button>
          </div>
        }
      />

      {liveQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardBody className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Students Online / Total</p>
                  <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                    {data.overview.activeStudentsNow}{' '}
                    <span className="text-xs font-normal text-slate-400">/ {data.overview.totalRegisteredStudents}</span>
                  </p>
                  <p className="text-[11px] text-slate-500">Studying: {data.overview.studentsCurrentlyStudying}</p>
                </div>
                <Users className="h-6 w-6 shrink-0 text-emerald-500" />
              </CardBody>
            </Card>
            <Card>
              <CardBody className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Teachers Online / Scoped</p>
                  <p className="text-xl font-bold text-indigo-600 dark:text-indigo-400">
                    {data.overview.activeTeachersNow}{' '}
                    <span className="text-xs font-normal text-slate-400">/ {data.overview.totalRegisteredTeachers}</span>
                  </p>
                  <p className="text-[11px] text-slate-500">Admins Online: {data.overview.activeAdminsNow}</p>
                </div>
                <Activity className="h-6 w-6 shrink-0 text-indigo-500" />
              </CardBody>
            </Card>
            <Card>
              <CardBody className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Attempting Exams Now</p>
                  <p className="text-xl font-bold text-amber-600 dark:text-amber-400">{data.overview.studentsCurrentlyAttemptingExams}</p>
                  <p className="text-[11px] text-slate-500">Total Online Users: {data.overview.totalOnlineNow}</p>
                </div>
                <Eye className="h-6 w-6 shrink-0 text-amber-500" />
              </CardBody>
            </Card>
            <Card>
              <CardBody className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">DAU / WAU / MAU</p>
                  <p className="text-lg font-bold text-slate-900 dark:text-white">
                    {data.overview.dau} / {data.overview.wau} / {data.overview.mau}
                  </p>
                  <p className="text-[11px] text-slate-500">{data.overview.totalEnrollments} active enrollments</p>
                </div>
                <Layers className="h-6 w-6 shrink-0 text-violet-500" />
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader
              title={`Active Users Online Now (${data.liveUsers.length})`}
              action={
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
                  <div className="w-full sm:w-52">
                    <Select
                      value={courseFilter}
                      onChange={(e) => setCourseFilter(e.target.value)}
                      options={[
                        { label: 'All Scoped Courses', value: '' },
                        ...(coursesQuery.data ?? []).map((c) => ({ label: c.title, value: c.courseId })),
                      ]}
                    />
                  </div>
                  <div className="w-full sm:w-52">
                    <Select
                      value={seriesFilter}
                      onChange={(e) => setSeriesFilter(e.target.value)}
                      options={[
                        { label: 'All Scoped Series', value: '' },
                        ...(seriesQuery.data ?? []).map((s) => ({ label: s.title, value: s.seriesId })),
                      ]}
                    />
                  </div>
                </div>
              }
            />
            <CardBody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.liveUsers.length === 0 ? (
                <EmptyState
                  icon={<BookOpen className="h-6 w-6" />}
                  title="No active sessions right now"
                  description="Only users with an active tab heartbeat inside the last 90 seconds appear here."
                />
              ) : (
                data.liveUsers.map((u) => (
                  <div key={u.userId} className="flex flex-col gap-2 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={u.fullName} src={u.profilePicture} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-white">{u.fullName}</p>
                        <p className="truncate text-xs text-slate-500">
                          {u.role} · {u.email} {u.activeCourseId ? `· Course ${u.activeCourseId}` : ''} {u.activeExamId ? `· Exam ${u.activeExamId}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-xs">
                      <Badge variant="success">{u.currentActivity}</Badge>
                      <span className="text-slate-400">{formatRelativeTime(u.lastHeartbeatAtUtc)}</span>
                    </div>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
        </>
      ) : null}
    </div>
  );
}

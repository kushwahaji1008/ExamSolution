import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Activity, Cpu, Database, Link2, Shield, Users } from 'lucide-react';
import { monitoringApi } from '@/api/monitoring.api';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDurationSeconds } from '@/lib/utils';

export function SuperAdminDashboardPage() {
  const query = useQuery({
    queryKey: ['super-admin', 'overview'],
    queryFn: monitoringApi.getSuperAdminOverview,
    refetchInterval: 30_000,
  });

  const data = query.data;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Super Admin Command Center"
        description="Full platform telemetry, relational + MongoDB health, connections governance, and configurable gamification rules."
        actions={
          <div className="flex gap-2">
            <Link to="/super-admin/database">
              <Button size="xs" variant="outline" leftIcon={<Database className="h-3.5 w-3.5" />}>DB Health</Button>
            </Link>
            <Link to="/super-admin/settings">
              <Button size="xs" leftIcon={<Shield className="h-3.5 w-3.5" />}>Point Rules</Button>
            </Link>
          </div>
        }
      />

      {query.isLoading ? (
        <Skeleton className="h-44" />
      ) : data ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardBody className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Global Online Now</p>
                  <p className="text-xl font-bold text-emerald-600">{data.live?.overview?.totalOnlineNow ?? 0}</p>
                  <p className="text-[11px] text-slate-500">Sockets: {data.signalRConnections?.activePresenceSockets ?? 0}</p>
                </div>
                <Activity className="h-6 w-6 shrink-0 text-emerald-500" />
              </CardBody>
            </Card>
            <Card>
              <CardBody className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Registered Users</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white">{data.mongo?.usersCount ?? 0}</p>
                  <p className="text-[11px] text-slate-500">DAU: {data.live?.overview?.dau ?? 0} · MAU: {data.live?.overview?.mau ?? 0}</p>
                </div>
                <Users className="h-6 w-6 shrink-0 text-indigo-500" />
              </CardBody>
            </Card>
            <Card>
              <CardBody className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Teacher-Admin Links</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white">{data.connectionsSummary?.activeConnections ?? 0} Active</p>
                  <p className="text-[11px] text-slate-500">{data.connectionsSummary?.pendingConnections ?? 0} Pending</p>
                </div>
                <Link2 className="h-6 w-6 shrink-0 text-violet-500" />
              </CardBody>
            </Card>
            <Card>
              <CardBody className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Host Process</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white">{data.processMemoryMb} MB</p>
                  <p className="text-[11px] text-slate-500">Up {formatDurationSeconds(data.uptimeSeconds)}</p>
                </div>
                <Cpu className="h-6 w-6 shrink-0 text-amber-500" />
              </CardBody>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="MongoDB Collections" action={<Badge variant={data.mongo?.reachable ? 'success' : 'danger'}>{data.mongo?.reachable ? `Ping ${data.mongo.pingLatencyMs}ms` : 'Down'}</Badge>} />
              <CardBody className="grid grid-cols-2 gap-3 text-sm">
                <div>Courses: <strong>{data.mongo?.coursesCount ?? 0}</strong></div>
                <div>Exam Series: <strong>{data.mongo?.examSeriesCount ?? 0}</strong></div>
                <div>Exams: <strong>{data.mongo?.examsCount ?? 0}</strong></div>
                <div>Questions: <strong>{data.mongo?.questionsCount ?? 0}</strong></div>
                <div>Attempts: <strong>{data.mongo?.attemptsCount ?? 0}</strong></div>
                <div>Results: <strong>{data.mongo?.resultsCount ?? 0}</strong></div>
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Relational Engagement Ledger" />
              <CardBody className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Verified Study Hours</span>
                  <strong>{data.engagementSummary?.totalStudyHours ?? 0} hrs</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Server-Side Point Transactions</span>
                  <strong>{data.engagementSummary?.totalPointTransactions ?? 0}</strong>
                </div>
              </CardBody>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}

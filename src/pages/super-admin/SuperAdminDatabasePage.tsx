import { useQuery } from '@tanstack/react-query';
import { Database, RefreshCw } from 'lucide-react';
import { monitoringApi } from '@/api/monitoring.api';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';

export function SuperAdminDatabasePage() {
  const query = useQuery({
    queryKey: ['super-admin', 'db-health'],
    queryFn: monitoringApi.getSuperAdminDbHealth,
  });

  const data = query.data;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Hybrid Database Architecture Health"
        description="Live status & table row telemetry across PostgreSQL/SQL Relational Store, MongoDB, and Redis."
        actions={
          <Button size="xs" variant="outline" onClick={() => query.refetch()} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
            Recheck
          </Button>
        }
      />

      {query.isLoading ? (
        <Skeleton className="h-44" />
      ) : data ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="PostgreSQL / Relational Engine"
              description={`Provider: ${data.relationalDatabase?.provider}`}
              action={<Badge variant={data.relationalDatabase?.ready ? 'success' : 'danger'}>{data.relationalDatabase?.ready ? `Ready · ${data.relationalDatabase?.pingLatencyMs}ms` : 'Offline'}</Badge>}
            />
            <CardBody className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {Object.entries(data.relationalDatabase?.tableCounts ?? {}).map(([tbl, count]) => (
                <div key={tbl} className="flex items-center justify-between py-2">
                  <span className="font-mono text-slate-700 dark:text-slate-300">{tbl}</span>
                  <strong>{String(count)} rows</strong>
                </div>
              ))}
            </CardBody>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader
                title="MongoDB Document Store"
                action={<Badge variant={data.mongodb?.reachable ? 'success' : 'danger'}>{data.mongodb?.reachable ? `${data.mongodb?.pingLatencyMs}ms` : 'Offline'}</Badge>}
              />
              <CardBody className="grid grid-cols-2 gap-2.5 text-xs">
                <div>Users: <strong>{data.mongodb?.usersCount ?? 0}</strong></div>
                <div>Courses: <strong>{data.mongodb?.coursesCount ?? 0}</strong></div>
                <div>Exam Series: <strong>{data.mongodb?.examSeriesCount ?? 0}</strong></div>
                <div>Exams: <strong>{data.mongodb?.examsCount ?? 0}</strong></div>
                <div>Questions: <strong>{data.mongodb?.questionsCount ?? 0}</strong></div>
                <div>Attempts: <strong>{data.mongodb?.attemptsCount ?? 0}</strong></div>
                <div>Results: <strong>{data.mongodb?.resultsCount ?? 0}</strong></div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Redis Feature & Presence Store"
                action={<Badge variant={data.redis?.enabled ? 'success' : 'warning'}>{data.redis?.enabled ? 'Connected' : 'In-Memory Fallback Active'}</Badge>}
              />
              <CardBody className="flex items-center gap-2 text-xs text-slate-500">
                <Database className="h-4 w-4 text-indigo-500" />
                Sorted-set leaderboard acceleration, heartbeat presence keys, and JTI blacklist cache.
              </CardBody>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}

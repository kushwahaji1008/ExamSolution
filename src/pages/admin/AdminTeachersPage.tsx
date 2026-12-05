import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Link2, UserCheck } from 'lucide-react';
import { monitoringApi } from '@/api/monitoring.api';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatRelativeTime } from '@/lib/utils';

export function AdminTeachersPage() {
  const query = useQuery({
    queryKey: ['monitoring', 'teachers'],
    queryFn: monitoringApi.getTeachers,
    refetchInterval: 30_000,
  });

  const teachers = query.data?.teachers ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Connected Teachers"
        description={`Scope: ${query.data?.scope ?? 'AcceptedConnectionsOnly'}. Manage Teacher-Admin links on the Connections page.`}
        actions={
          <Link to="/admin/connections">
            <Button size="sm" leftIcon={<Link2 className="h-4 w-4" />}>
              Manage Connections
            </Button>
          </Link>
        }
      />

      <Card>
        <CardHeader title={`Teachers (${teachers.length})`} />
        <CardBody className="divide-y divide-slate-100 dark:divide-slate-800">
          {query.isLoading ? (
            <Skeleton className="h-40" />
          ) : teachers.length === 0 ? (
            <EmptyState
              icon={<UserCheck className="h-6 w-6" />}
              title="No connected teachers yet"
              description="Send invitations or accept incoming requests from Teachers in Connections to monitor their metrics."
              action={
                <Link to="/admin/connections">
                  <Button size="sm">Open Connections</Button>
                </Link>
              }
            />
          ) : (
            teachers.map((t) => (
              <div key={t.teacherUserId} className="flex flex-col gap-2 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={t.fullName} src={t.profilePicture} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900 dark:text-white">{t.fullName}</p>
                    <p className="truncate text-xs text-slate-500">
                      {t.email} · {t.teacherUserId}
                      {t.lastHeartbeatAtUtc ? ` · Seen ${formatRelativeTime(t.lastHeartbeatAtUtc)}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                  <Badge variant={t.isOnline ? 'success' : 'neutral'}>
                    {t.isOnline ? t.currentActivity : 'Offline'}
                  </Badge>
                  <span>{t.coursesCount} courses</span>
                  <span>{t.examSeriesCount} series</span>
                  <span>{t.examsCount} exams</span>
                  <span>{t.uniqueStudentsCount} students</span>
                </div>
              </div>
            ))
          )}
        </CardBody>
      </Card>
    </div>
  );
}

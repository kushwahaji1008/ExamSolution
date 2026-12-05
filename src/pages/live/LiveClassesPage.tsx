import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Play, Plus, Radio, Users } from 'lucide-react';
import { videosApi } from '@/api/videos.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import { extractApiError, formatDate, isStaffRole } from '@/lib/utils';
import { LiveClassStatus } from '@/types/video.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Tabs } from '@/components/ui/Tabs';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ThumbnailImage } from '@/components/ui/ThumbnailImage';

export function LiveClassesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const staff = isStaffRole(user?.role);

  const [tab, setTab] = useState<'active' | 'upcoming'>('active');
  const [createOpen, setCreateOpen] = useState(false);
  const [lessonId, setLessonId] = useState('');
  const [scheduledStartTime, setScheduledStartTime] = useState('');
  const [maxAttendees, setMaxAttendees] = useState(100);

  const activeQuery = useQuery({
    queryKey: queryKeys.videos.liveActive,
    queryFn: videosApi.getActiveLiveClasses,
  });

  const upcomingQuery = useQuery({
    queryKey: queryKeys.videos.liveUpcoming,
    queryFn: videosApi.getUpcomingLiveClasses,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      videosApi.createLiveClass({
        lessonId: lessonId.trim() || `LESSON-${Date.now()}`,
        scheduledStartTime: new Date(scheduledStartTime || Date.now() + 3600_000).toISOString(),
        maxAttendees,
        enableChat: true,
        enableQA: true,
      }),
    onSuccess: (res) => {
      toast.success('Live class scheduled');
      setCreateOpen(false);
      setLessonId('');
      queryClient.invalidateQueries({ queryKey: ['videos', 'live'] });
      navigate(`/live-classes/${res.liveClass.id}`);
    },
    onError: (err) => toast.error('Scheduling failed', extractApiError(err).message),
  });

  const startMutation = useMutation({
    mutationFn: (id: string) => videosApi.startLiveClass(id),
    onSuccess: (_, id) => {
      toast.success('Live class started!');
      queryClient.invalidateQueries({ queryKey: ['videos', 'live'] });
      navigate(`/live-classes/${id}`);
    },
    onError: (err) => toast.error('Failed to start', extractApiError(err).message),
  });

  const list = tab === 'active' ? activeQuery.data ?? [] : upcomingQuery.data ?? [];
  const isLoading = tab === 'active' ? activeQuery.isLoading : upcomingQuery.isLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Classes"
        description="Join real-time interactive classes powered by SignalR chat, raised hands, and live polls."
        actions={
          staff && (
            <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              Schedule Live Class
            </Button>
          )
        }
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'active', label: 'Live Now', count: activeQuery.data?.length ?? 0 },
          { id: 'upcoming', label: 'Upcoming', count: upcomingQuery.data?.length ?? 0 },
        ]}
      />

      {isLoading ? (
        <CardGridSkeleton count={3} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={<Radio className="h-6 w-6" />}
          title={tab === 'active' ? 'No live classes running right now' : 'No upcoming live classes'}
          description="Scheduled live sessions will appear here."
          action={
            staff && (
              <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                Schedule Live Class
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((lc) => (
            <Card key={lc.id} className="flex flex-col overflow-hidden">
              <div className="h-32 w-full shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-800">
                <ThumbnailImage src={undefined} alt={lc.lessonId} kind="live" />
              </div>
              <CardBody className="flex flex-1 flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={lc.status === LiveClassStatus.Live ? 'danger' : 'primary'}>
                      {lc.status === LiveClassStatus.Live ? 'LIVE NOW' : LiveClassStatus[lc.status]}
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Users className="h-3.5 w-3.5" />
                      {lc.attendeeIds.length}/{lc.maxAttendees}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                    Session · {lc.lessonId}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">Instructor: {lc.instructorName}</p>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDate(lc.scheduledStartTime, true)}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {staff && lc.status === LiveClassStatus.Scheduled && (
                    <Button
                      size="sm"
                      variant="success"
                      className="flex-1"
                      onClick={() => startMutation.mutate(lc.id)}
                      leftIcon={<Play className="h-3.5 w-3.5" />}
                    >
                      Go Live
                    </Button>
                  )}
                  <Link to={`/live-classes/${lc.id}`} className="flex-1">
                    <Button size="sm" variant="primary" className="w-full">
                      Enter Classroom
                    </Button>
                  </Link>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule Live Class"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button isLoading={createMutation.isPending} onClick={() => createMutation.mutate()}>
              Schedule
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Topic / Lesson ID"
            placeholder="e.g. Algorithms Live Q&A"
            value={lessonId}
            onChange={(e) => setLessonId(e.target.value)}
          />
          <Input
            label="Start Date & Time"
            type="datetime-local"
            value={scheduledStartTime}
            onChange={(e) => setScheduledStartTime(e.target.value)}
          />
          <Input
            label="Max Attendees"
            type="number"
            min={1}
            value={maxAttendees}
            onChange={(e) => setMaxAttendees(Number(e.target.value))}
          />
        </div>
      </Modal>
    </div>
  );
}

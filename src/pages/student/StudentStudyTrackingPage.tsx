import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Calendar, CheckCircle2, Clock, Flame, Target, Trophy } from 'lucide-react';
import { studyApi } from '@/api/study.api';
import { useToast } from '@/context/ToastContext';
import { extractApiError, formatRelativeTime } from '@/lib/utils';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorBanner } from '@/components/ui/ErrorBanner';

const TIMEZONE_OPTIONS = [
  { label: 'UTC', value: 'UTC' },
  { label: 'India (Asia/Kolkata)', value: 'Asia/Kolkata' },
  { label: 'US Eastern (America/New_York)', value: 'America/New_York' },
  { label: 'US Pacific (America/Los_Angeles)', value: 'America/Los_Angeles' },
  { label: 'Europe London (Europe/London)', value: 'Europe/London' },
  { label: 'Singapore (Asia/Singapore)', value: 'Asia/Singapore' },
];

export function StudentStudyTrackingPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [days, setDays] = useState(30);

  const dashQuery = useQuery({
    queryKey: ['study', 'dashboard', days],
    queryFn: () => studyApi.getDashboard(days),
  });

  const [goalMinutes, setGoalMinutes] = useState(30);
  const [minStreakMins, setMinStreakMins] = useState(15);
  const [tzId, setTzId] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');

  useEffect(() => {
    if (dashQuery.data?.profile) {
      setGoalMinutes(dashQuery.data.profile.dailyGoalMinutes);
      setMinStreakMins(dashQuery.data.profile.minStreakMinutes);
      setTzId(dashQuery.data.profile.timeZoneId || 'UTC');
    }
  }, [dashQuery.data]);

  const updateGoalMutation = useMutation({
    mutationFn: () =>
      studyApi.updateGoals({
        dailyGoalMinutes: Number(goalMinutes) || 30,
        minStreakMinutes: Number(minStreakMins) || 15,
        timeZoneId: tzId,
      }),
    onSuccess: () => {
      toast.success('Study goal updated', 'Timezone-safe streak target saved.');
      queryClient.invalidateQueries({ queryKey: ['study', 'dashboard'] });
    },
    onError: (err) => toast.error('Failed to save goals', extractApiError(err).message),
  });

  const data = dashQuery.data;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Daily Study Tracker & Streaks"
        description="Server-verified active learning time, timezone-aware streaks, daily goals, and course progress."
        actions={
          <Select
            aria-label="History range"
            value={String(days)}
            onChange={(e) => setDays(Number(e.target.value))}
            options={[
              { label: 'Last 14 Days', value: '14' },
              { label: 'Last 30 Days', value: '30' },
              { label: 'Last 60 Days', value: '60' },
            ]}
          />
        }
      />

      {dashQuery.isError && <ErrorBanner error={dashQuery.error} />}

      {dashQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : data ? (
        <>
          {/* Compact KPI Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardBody className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Today</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white">{data.totals.todayStudyMinutes}m</p>
                  <p className="text-[11px] text-slate-500">Goal: {data.profile.dailyGoalMinutes}m</p>
                </div>
                <Clock className="h-6 w-6 shrink-0 text-indigo-500" />
              </CardBody>
            </Card>
            <Card>
              <CardBody className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Current Streak</p>
                  <p className="text-xl font-bold text-amber-600 dark:text-amber-400">{data.profile.currentStreak} days</p>
                  <p className="text-[11px] text-slate-500">Best: {data.profile.longestStreak} days</p>
                </div>
                <Flame className="h-6 w-6 shrink-0 text-amber-500" />
              </CardBody>
            </Card>
            <Card>
              <CardBody className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Weekly / Monthly</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white">
                    {data.totals.weeklyStudyMinutes}m <span className="text-xs font-normal text-slate-400">/ {data.totals.monthlyStudyMinutes}m</span>
                  </p>
                  <p className="text-[11px] text-slate-500">Consistency: {data.totals.weeklyConsistencyPercentage}%</p>
                </div>
                <Calendar className="h-6 w-6 shrink-0 text-emerald-500" />
              </CardBody>
            </Card>
            <Card>
              <CardBody className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Total Study / Days</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white">
                    {Math.round(data.totals.totalStudyMinutes / 60)}h {data.totals.totalStudyMinutes % 60}m
                  </p>
                  <p className="text-[11px] text-slate-500">{data.profile.totalActiveDays} active days</p>
                </div>
                <Trophy className="h-6 w-6 shrink-0 text-violet-500" />
              </CardBody>
            </Card>
          </div>

          {/* Today Activity Breakdown & Goal Settings */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Activity Calendar & Consistency"
                description={`Local Timezone: ${data.profile.timeZoneId}`}
                action={
                  data.totals.todayGoalMet ? (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" /> Today Goal Met
                    </Badge>
                  ) : (
                    <Badge variant="info">In Progress</Badge>
                  )
                }
              />
              <CardBody className="space-y-4">
                <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-7 md:grid-cols-10">
                  {data.calendar.map((day) => {
                    const intensity =
                      day.goalMet
                        ? 'bg-emerald-500 text-white'
                        : day.streakQualified
                          ? 'bg-emerald-300 text-slate-900 dark:bg-emerald-700 dark:text-white'
                          : day.studyMinutes > 0
                            ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200'
                            : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500';
                    return (
                      <div
                        key={day.localDate}
                        title={`${day.localDate}: ${day.studyMinutes} mins · ${day.lessonsCompleted} lessons · ${day.testsAttempted} tests`}
                        className={`flex flex-col items-center justify-center rounded-lg px-1 py-1.5 text-[10px] font-medium ${intensity}`}
                      >
                        <span>{day.localDate.slice(5)}</span>
                        <span className="font-bold">{Math.round(day.studyMinutes)}m</span>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-5 dark:border-slate-800">
                  <div>
                    <span className="text-slate-500">Sessions Today:</span> <strong>{data.totals.todaySessions}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Lessons:</span> <strong>{data.totals.todayLessonsCompleted}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Videos:</span> <strong>{data.totals.todayVideosWatched}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Tests:</span> <strong>{data.totals.todayTestsAttempted}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Practiced Qs:</span> <strong>{data.totals.todayQuestionsPracticed}</strong>
                  </div>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Daily Goal & Milestones" description="Configure timezone-safe streak rules" />
              <CardBody className="space-y-3">
                <Input
                  label="Daily Goal (minutes)"
                  type="number"
                  min={5}
                  max={720}
                  value={goalMinutes}
                  onChange={(e) => setGoalMinutes(Number(e.target.value))}
                />
                <Input
                  label="Streak Minimum (minutes)"
                  type="number"
                  min={1}
                  max={240}
                  value={minStreakMins}
                  onChange={(e) => setMinStreakMins(Number(e.target.value))}
                />
                <Select
                  label="Time Zone"
                  value={tzId}
                  onChange={(e) => setTzId(e.target.value)}
                  options={
                    TIMEZONE_OPTIONS.some((o) => o.value === tzId)
                      ? TIMEZONE_OPTIONS
                      : [{ label: tzId, value: tzId }, ...TIMEZONE_OPTIONS]
                  }
                />
                <Button
                  size="sm"
                  className="w-full"
                  isLoading={updateGoalMutation.isPending}
                  onClick={() => updateGoalMutation.mutate()}
                  leftIcon={<Target className="h-4 w-4" />}
                >
                  Save Study Preferences
                </Button>

                <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                  <p className="mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">Streak Milestones</p>
                  <div className="flex flex-wrap gap-1.5">
                    {[3, 7, 14, 30, 60, 100].map((m) => {
                      const unlocked = data.profile.milestonesUnlocked.includes(m);
                      return (
                        <Badge key={m} variant={unlocked ? 'success' : 'neutral'}>
                          {m}d
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              </CardBody>
            </Card>
          </div>

          {/* Course Progress & Activity Ledger */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="Course-wise Progress" description="Curriculum item completions and time invested" />
              <CardBody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.courseProgress.length === 0 ? (
                  <p className="py-4 text-xs text-slate-500">Enroll in a course and mark lessons completed to track progress.</p>
                ) : (
                  data.courseProgress.map((cp) => (
                    <div key={cp.courseId} className="flex flex-col gap-2 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-900 dark:text-white">{cp.courseTitle}</p>
                        <p className="text-xs text-slate-500">
                          {cp.completedItems}/{cp.totalItems} items · {cp.watchedMinutes}m watched
                        </p>
                      </div>
                      <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 sm:w-24 sm:flex-none dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-indigo-600"
                            style={{ width: `${Math.min(100, cp.completionPercentage)}%` }}
                          />
                        </div>
                        <span className="w-10 shrink-0 text-right text-xs font-semibold">{cp.completionPercentage}%</span>
                      </div>
                    </div>
                  ))
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Recent Learning Activity" description="Idempotent server-verified study events" />
              <CardBody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.recentActivities.length === 0 ? (
                  <p className="py-4 text-xs text-slate-500">No study activities recorded yet.</p>
                ) : (
                  data.recentActivities.slice(0, 10).map((ev) => (
                    <div key={ev.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">{ev.eventType}</span>
                        {ev.courseId && <Badge variant="info">{ev.courseId}</Badge>}
                      </div>
                      <span className="shrink-0 text-slate-400">{formatRelativeTime(ev.occurredAtUtc)}</span>
                    </div>
                  ))
                )}
              </CardBody>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}

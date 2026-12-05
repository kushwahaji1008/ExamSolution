import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Award,
  Bell,
  BookOpen,
  ClipboardCheck,
  Coins,
  Layers,
  Plus,
  Radio,
  Trophy,
  Users,
} from 'lucide-react';
import { analyticsApi } from '@/api/analytics.api';
import { attemptsApi } from '@/api/attempts.api';
import { coursesApi } from '@/api/courses.api';
import { enrollmentApi } from '@/api/enrollment.api';
import { examsApi } from '@/api/exams.api';
import { notificationsApi } from '@/api/notifications.api';
import { resultsApi } from '@/api/results.api';
import { adminUsersApi } from '@/api/adminUsers.api';
import { videosApi } from '@/api/videos.api';
import { walletApi } from '@/api/wallet.api';
import { useAuth } from '@/context/AuthContext';
import { queryKeys } from '@/lib/queryClient';
import { formatDate, formatRelativeTime, getRoleLabel, isAdminRole, isStaffRole } from '@/lib/utils';
import { UserRole } from '@/types/auth.types';
import { ExamStatus } from '@/types/exam.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { BarChart, DonutChart } from '@/components/ui/Charts';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';

export function DashboardPage() {
  const { user } = useAuth();
  const isStudent = user?.role === UserRole.Student;
  const isStaff = isStaffRole(user?.role);
  const isAdmin = isAdminRole(user?.role);

  const coursesQuery = useQuery({
    queryKey: queryKeys.courses.all,
    queryFn: coursesApi.getAll,
  });

  const examsQuery = useQuery({
    queryKey: queryKeys.exams.all,
    queryFn: examsApi.getAll,
    enabled: isStaff,
  });

  const activeExamsQuery = useQuery({
    queryKey: queryKeys.exams.active,
    queryFn: examsApi.getActive,
    enabled: isStaff,
  });

  const upcomingExamsQuery = useQuery({
    queryKey: queryKeys.exams.upcoming,
    queryFn: examsApi.getUpcoming,
    enabled: isStaff,
  });

  const allSeriesQuery = useQuery({
    queryKey: queryKeys.exams.series,
    queryFn: () => examsApi.getAllSeries(),
  });

  const mySeriesQuery = useQuery({
    queryKey: queryKeys.exams.mySeries,
    queryFn: enrollmentApi.getMySeries,
    enabled: isStudent,
  });

  const walletQuery = useQuery({
    queryKey: queryKeys.wallet.balance,
    queryFn: walletApi.getBalance,
  });

  const notificationsQuery = useQuery({
    queryKey: queryKeys.notifications.list(false),
    queryFn: () => notificationsApi.getMyNotifications(false, 6),
  });

  const liveActiveQuery = useQuery({
    queryKey: queryKeys.videos.liveActive,
    queryFn: videosApi.getActiveLiveClasses,
  });

  const studentAttemptsQuery = useQuery({
    queryKey: queryKeys.exams.userAttempts(user?.userId ?? ''),
    queryFn: () => attemptsApi.getUserAttempts(user!.userId),
    enabled: Boolean(user?.userId) && isStudent,
  });

  const studentResultsQuery = useQuery({
    queryKey: queryKeys.results.userResults(user?.userId ?? ''),
    queryFn: () => resultsApi.getUserResults(user!.userId),
    enabled: Boolean(user?.userId) && isStudent,
  });

  const enrollmentsQuery = useQuery({
    queryKey: queryKeys.courses.myEnrollments,
    queryFn: enrollmentApi.getMyCourses,
    enabled: isStudent,
  });

  const allResultsQuery = useQuery({
    queryKey: queryKeys.results.all,
    queryFn: resultsApi.getAll,
    enabled: isStaff,
  });

  const adminUsersQuery = useQuery({
    queryKey: queryKeys.users.list({ page: 1, pageSize: 5 }),
    queryFn: () => adminUsersApi.getUsers({ page: 1, pageSize: 5 }),
    enabled: isAdmin,
  });

  const platformAnalyticsQuery = useQuery({
    queryKey: queryKeys.analytics.platform,
    queryFn: analyticsApi.getPlatformOverview,
    enabled: isAdmin,
  });

  const courses = coursesQuery.data ?? [];
  const exams = examsQuery.data ?? [];
  const activeExams = activeExamsQuery.data ?? [];
  const upcomingExams = upcomingExamsQuery.data ?? [];
  const allSeries = allSeriesQuery.data ?? [];
  const mySeries = mySeriesQuery.data ?? [];
  const notifications = notificationsQuery.data ?? [];
  const liveClasses = liveActiveQuery.data ?? [];
  const studentResults = studentResultsQuery.data ?? [];
  const studentAttempts = studentAttemptsQuery.data ?? [];
  const allResults = allResultsQuery.data ?? [];

  const avgStudentScore =
    studentResults.length > 0
      ? Math.round(studentResults.reduce((sum, r) => sum + r.percentage, 0) / studentResults.length)
      : 0;

  const examStatusCounts = [
    {
      label: 'Active',
      value: exams.filter((e) => e.status === ExamStatus.Active).length,
      color: '#10b981',
    },
    {
      label: 'Scheduled',
      value: exams.filter((e) => e.status === ExamStatus.Scheduled).length,
      color: '#6366f1',
    },
    {
      label: 'Draft',
      value: exams.filter((e) => e.status === ExamStatus.Draft).length,
      color: '#94a3b8',
    },
    {
      label: 'Completed',
      value: exams.filter((e) => e.status === ExamStatus.Completed).length,
      color: '#0ea5e9',
    },
  ];

  const recentScoresChart = (isStudent ? studentResults : allResults)
    .slice(0, 7)
    .map((r, i) => ({
      label: r.examId || `R-${i + 1}`,
      value: Math.round(r.percentage),
      color: r.isPassed ? '#10b981' : '#f43f5e',
    }));

  const isLoadingStats = coursesQuery.isLoading || (isStaff ? examsQuery.isLoading : allSeriesQuery.isLoading);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.fullName ?? 'User'}`}
        description={`${getRoleLabel(user?.role ?? UserRole.Student)} workspace · User ID ${user?.userId}`}
        actions={
          <>
            {isStaff && (
              <Link to="/exams/new">
                <Button leftIcon={<Plus className="h-4 w-4" />} size="sm">
                  Create Exam
                </Button>
              </Link>
            )}
            <Link to="/exams">
              <Button variant="outline" size="sm" leftIcon={<Layers className="h-4 w-4" />}>
                {isStaff ? 'Exam Series' : 'Browse Exam Series'}
              </Button>
            </Link>
            <Link to="/courses">
              <Button variant="outline" size="sm" leftIcon={<BookOpen className="h-4 w-4" />}>
                Courses
              </Button>
            </Link>
            {isStudent && (
              <Link to="/ranks">
                <Button variant="outline" size="sm" leftIcon={<Trophy className="h-4 w-4 text-amber-500" />}>
                  My Ranks
                </Button>
              </Link>
            )}
          </>
        }
      />

      {/* KPI Cards */}
      {isLoadingStats ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : isAdmin ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Registered Users"
            value={adminUsersQuery.data?.totalRecords ?? '—'}
            subtitle="Live users in exam_auth_db"
            icon={<Users className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Total Exams"
            value={exams.length}
            subtitle={`${activeExams.length} active · ${upcomingExams.length} upcoming`}
            icon={<ClipboardCheck className="h-5 w-5" />}
            accent="emerald"
          />
          <StatCard
            label="Courses Catalog"
            value={courses.length}
            subtitle={`${liveClasses.length} live classes running`}
            icon={<BookOpen className="h-5 w-5" />}
            accent="sky"
          />
          <StatCard
            label="System Uptime"
            value={platformAnalyticsQuery.data?.uptime ?? 'Healthy'}
            subtitle={`${allResults.length} evaluated results`}
            icon={<Activity className="h-5 w-5" />}
            accent="amber"
          />
        </div>
      ) : isStaff ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Managed Exams"
            value={exams.length}
            subtitle={`${activeExams.length} active now`}
            icon={<ClipboardCheck className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Courses"
            value={courses.length}
            subtitle="Published & draft courses"
            icon={<BookOpen className="h-5 w-5" />}
            accent="sky"
          />
          <StatCard
            label="Evaluated Results"
            value={allResults.length}
            subtitle={`${allResults.filter((r) => r.breakdown.some((b) => b.needsManualGrading)).length} needing manual grade`}
            icon={<Award className="h-5 w-5" />}
            accent="emerald"
          />
          <StatCard
            label="Live Classes"
            value={liveClasses.length}
            subtitle="Currently live sessions"
            icon={<Radio className="h-5 w-5" />}
            accent="amber"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Enrolled Exam Series"
            value={mySeries.length}
            subtitle={`${allSeries.length} published exam series`}
            icon={<Layers className="h-5 w-5" />}
            accent="indigo"
          />
          <StatCard
            label="Enrolled Courses"
            value={enrollmentsQuery.data?.length ?? 0}
            subtitle={`${courses.length} total courses available`}
            icon={<BookOpen className="h-5 w-5" />}
            accent="sky"
          />
          <StatCard
            label="My Attempts & Avg"
            value={`${studentAttempts.length} · ${avgStudentScore}%`}
            subtitle={`${studentResults.filter((r) => r.isPassed).length} passed results`}
            icon={<Award className="h-5 w-5" />}
            accent="emerald"
          />
          <StatCard
            label="Wallet Balance"
            value={`${walletQuery.data?.balance ?? 0} Coins`}
            subtitle="Use coins for courses & series"
            icon={<Coins className="h-5 w-5" />}
            accent="amber"
          />
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={isStudent ? 'Recent Result Percentages' : 'Recent Evaluation Scores'}
            description={
              recentScoresChart.length > 0
                ? 'Calculated directly from persisted ExamResult records'
                : 'Scores will appear once exam results are evaluated'
            }
            action={
              <Link to="/results" className="text-xs font-semibold text-indigo-600 hover:text-indigo-500">
                View all results →
              </Link>
            }
          />
          <CardBody>
            {recentScoresChart.length > 0 ? (
              <BarChart data={recentScoresChart} unit="%" height={200} />
            ) : (
              <EmptyState
                title="No evaluated results yet"
                description="Complete an exam attempt or publish results to visualize score distribution."
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Exam Pipeline" description="Status breakdown across visible exams" />
          <CardBody>
            <DonutChart
              segments={examStatusCounts}
              centerValue={exams.length}
              centerLabel="Exams"
            />
          </CardBody>
        </Card>
      </div>

      {/* Lists Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title={isStaff ? 'Active & Upcoming Exams' : 'Exam Series & Track Access'}
            description={
              isStaff
                ? 'Ready to launch or scheduled soon'
                : 'Open any Exam Series to access the exams inside it'
            }
            action={
              <Link to="/exams" className="text-xs font-semibold text-indigo-600 hover:text-indigo-500">
                {isStaff ? 'Manage exams →' : 'All exam series →'}
              </Link>
            }
          />
          <CardBody className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
            {isStaff ? (
              [...activeExams, ...upcomingExams].slice(0, 5).length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    title="No active or upcoming exams"
                    description="Exams activated or scheduled by instructors will appear here."
                  />
                </div>
              ) : (
                [...activeExams, ...upcomingExams].slice(0, 5).map((exam) => (
                  <Link
                    key={exam.examId}
                    to={`/exams/${exam.examId}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:flex-nowrap sm:px-5 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {exam.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {exam.durationMinutes} min · {exam.totalMarks} marks ·{' '}
                        {exam.scheduledStartTime ? formatDate(exam.scheduledStartTime, true) : 'Open now'}
                      </p>
                    </div>
                    <Badge variant={exam.status === ExamStatus.Active ? 'success' : 'primary'}>
                      {exam.status === ExamStatus.Active ? 'Active' : 'Scheduled'}
                    </Badge>
                  </Link>
                ))
              )
            ) : allSeries.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No exam series published yet"
                  description="Enroll in Courses or Exam Series to access linked exams."
                />
              </div>
            ) : (
              allSeries.slice(0, 5).map((series) => (
                <Link
                  key={series.seriesId}
                  to={`/exams/series/${series.seriesId}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:flex-nowrap sm:px-5 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {series.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {series.seriesId} · {series.examIds.length} exam(s) inside
                    </p>
                  </div>
                  <Badge variant={mySeries.some((m) => m.seriesId === series.seriesId) ? 'success' : 'info'}>
                    {mySeries.some((m) => m.seriesId === series.seriesId) ? 'Enrolled' : 'Series'}
                  </Badge>
                </Link>
              ))
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Recent Notifications"
            description="Real-time alerts from NotificationService"
            action={
              <Link to="/notifications" className="text-xs font-semibold text-indigo-600 hover:text-indigo-500">
                Inbox →
              </Link>
            }
          />
          <CardBody className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
            {notifications.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Bell className="h-5 w-5" />}
                  title="You're all caught up"
                  description="New exam reminders, results, and announcements will arrive here in real time."
                />
              </div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {n.title}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                      {n.message}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {formatRelativeTime(n.createdAt)}
                  </span>
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

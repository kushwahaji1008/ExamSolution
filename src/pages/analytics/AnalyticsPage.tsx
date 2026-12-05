import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Coins,
  Download,
  FilePlus2,
  Layers,
  Play,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { analyticsApi } from '@/api/analytics.api';
import { examsApi } from '@/api/exams.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { queryKeys } from '@/lib/queryClient';
import {
  downloadBlob,
  extractApiError,
  formatCoins,
  formatDate,
  isAdminRole,
  isStaffRole,
} from '@/lib/utils';
import { ReportStatus } from '@/types/analytics.types';
import { PageHeader } from '@/components/layouts/PageHeader';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { BarChart, DonutChart } from '@/components/ui/Charts';
import { StatCard } from '@/components/ui/StatCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorBanner } from '@/components/ui/ErrorBanner';

export function AnalyticsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const staff = isStaffRole(user?.role);
  const admin = isAdminRole(user?.role);

  const [selectedExamId, setSelectedExamId] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportName, setReportName] = useState('');
  const [reportType, setReportType] = useState('ExamPerformance');

  const userAnalyticsQuery = useQuery({
    queryKey: queryKeys.analytics.user(user?.userId ?? ''),
    queryFn: () => analyticsApi.getUserAnalytics(user!.userId),
    enabled: Boolean(user?.userId) && !staff,
  });

  const teacherAdvancedQuery = useQuery({
    queryKey: ['analytics', 'teacher-advanced', admin ? selectedTeacherId : user?.userId ?? ''],
    queryFn: () => analyticsApi.getTeacherAdvanced(admin && selectedTeacherId ? selectedTeacherId : undefined),
    enabled: staff && (!admin || Boolean(selectedTeacherId)),
  });

  const adminAdvancedQuery = useQuery({
    queryKey: ['analytics', 'admin-advanced'],
    queryFn: analyticsApi.getAdminAdvanced,
    enabled: admin,
  });

  const examsQuery = useQuery({
    queryKey: queryKeys.exams.all,
    queryFn: examsApi.getAll,
    enabled: admin,
  });

  const examOptions = admin
    ? (examsQuery.data ?? []).map((ex) => ({
        examId: ex.examId,
        title: ex.title,
      }))
    : (teacherAdvancedQuery.data?.exams ?? []).map((ex) => ({
        examId: ex.examId,
        title: ex.title,
      }));

  const activeExamId = selectedExamId || examOptions[0]?.examId || '';

  const examAdvancedQuery = useQuery({
    queryKey: ['analytics', 'exam-advanced', activeExamId],
    queryFn: () => analyticsApi.getExamAdvanced(activeExamId),
    enabled: staff && Boolean(activeExamId),
  });

  const reportsQuery = useQuery({
    queryKey: queryKeys.analytics.reports,
    queryFn: analyticsApi.getReports,
    enabled: staff,
  });

  const createReportMutation = useMutation({
    mutationFn: () =>
      analyticsApi.createReport({
        name: reportName.trim(),
        type: reportType,
        filters: activeExamId ? { examId: activeExamId } : {},
      }),
    onSuccess: () => {
      toast.success('Report created');
      setReportName('');
      setReportModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.reports });
    },
    onError: (err) => toast.error('Failed to create report', extractApiError(err).message),
  });

  const generateReportMutation = useMutation({
    mutationFn: (reportId: string) => analyticsApi.generateReport(reportId),
    onSuccess: () => {
      toast.success('Report generated');
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.reports });
    },
    onError: (err) => toast.error('Generation failed', extractApiError(err).message),
  });

  const deleteReportMutation = useMutation({
    mutationFn: (reportId: string) => analyticsApi.deleteReport(reportId),
    onSuccess: () => {
      toast.success('Report deleted');
      queryClient.invalidateQueries({ queryKey: queryKeys.analytics.reports });
    },
    onError: (err) => toast.error('Delete failed', extractApiError(err).message),
  });

  const ua = userAnalyticsQuery.data;
  const adminAdv = adminAdvancedQuery.data;
  const teacherAdv = teacherAdvancedQuery.data;
  const examAdv = examAdvancedQuery.data;

  const bellCurveData = (examAdv?.scoreDistributionBuckets ?? []).map((val, i) => ({
    label: ['0-20%', '21-40%', '41-60%', '61-80%', '81-100%'][i] ?? `Band ${i + 1}`,
    value: val,
  }));

  const trendSource = admin && !selectedTeacherId ? adminAdv?.trend14Days ?? [] : teacherAdv?.trend14Days ?? [];
  const attemptsTrendData = trendSource.map((d) => ({
    label: d.date.slice(5),
    value: d.attempts,
    color: '#4f46e5',
  }));
  const enrollmentTrendData = trendSource.map((d) => ({
    label: d.date.slice(5),
    value: d.enrollments,
    color: '#059669',
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={admin ? 'Platform & Executive Analytics' : staff ? 'Instructor Advanced Analytics' : 'My Learning Analytics'}
        description={
          admin
            ? 'Live platform intelligence across students, teachers, revenue, attempts, proctoring, and exam difficulty.'
            : staff
              ? 'Deep-dive insights across your courses, exam series, student outcomes, section accuracy, and integrity alerts.'
              : 'Review your personal accuracy, topic strengths, and study progress.'
        }
        actions={
          staff && (
            <Button onClick={() => setReportModalOpen(true)} leftIcon={<FilePlus2 className="h-4 w-4" />}>
              Create Report
            </Button>
          )
        }
      />

      {/* Student Personal Analytics */}
      {!staff && ua && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Accuracy"
              value={ua.accuracy.overallAccuracy}
              subtitle={`Percentile: ${ua.performance.percentile}th`}
              icon={<BarChart3 className="h-5 w-5" />}
              accent="indigo"
            />
            <StatCard
              label="Course Completion"
              value={ua.progress.courseCompletionRate}
              subtitle={`GPA: ${ua.performance.gpa}`}
              icon={<BookOpen className="h-5 w-5" />}
              accent="emerald"
            />
            <StatCard
              label="Attempts & Pass"
              value={`${ua.attempts.passed} / ${ua.attempts.totalAttempts}`}
              subtitle={`Total Score: ${ua.summary.totalScore}`}
              icon={<Award className="h-5 w-5" />}
              accent="sky"
            />
            <StatCard
              label="Study Time"
              value={`${ua.timeSpent.totalHours}h`}
              subtitle="Tracked learning time"
              icon={<Activity className="h-5 w-5" />}
              accent="amber"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card>
              <CardHeader title="Top Strengths" />
              <CardBody className="flex flex-wrap gap-2">
                {ua.strengths.topTopics.length === 0 ? (
                  <p className="text-sm text-slate-500">Complete evaluated exams to surface strong topics.</p>
                ) : (
                  ua.strengths.topTopics.map((t) => (
                    <Badge key={t} variant="success">
                      {t}
                    </Badge>
                  ))
                )}
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Focus Areas (Weaknesses)" />
              <CardBody className="flex flex-wrap gap-2">
                {ua.weaknesses.weakTopics.length === 0 ? (
                  <p className="text-sm text-slate-500">No weak areas detected yet.</p>
                ) : (
                  ua.weaknesses.weakTopics.map((t) => (
                    <Badge key={t} variant="warning">
                      {t}
                    </Badge>
                  ))
                )}
              </CardBody>
            </Card>
          </div>
        </>
      )}

      {/* Admin Platform-Wide Executive Dashboard */}
      {admin && (
        <>
          {adminAdvancedQuery.isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : adminAdvancedQuery.isError ? (
            <ErrorBanner error={adminAdvancedQuery.error} onRetry={() => adminAdvancedQuery.refetch()} />
          ) : adminAdv ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Total Users"
                  value={adminAdv.totalUsers}
                  subtitle={`${adminAdv.studentsCount} Students · ${adminAdv.teachersCount} Teachers · ${adminAdv.activeToday} Active Today`}
                  icon={<Users className="h-5 w-5" />}
                  accent="indigo"
                />
                <StatCard
                  label="Total Coin Revenue"
                  value={formatCoins(adminAdv.courseRevenueCoins + adminAdv.seriesRevenueCoins)}
                  subtitle={`Courses ${formatCoins(adminAdv.courseRevenueCoins)} · Series ${formatCoins(adminAdv.seriesRevenueCoins)}`}
                  icon={<Coins className="h-5 w-5" />}
                  accent="emerald"
                />
                <StatCard
                  label="Attempts & Pass Rate"
                  value={`${adminAdv.overallPassRatePercentage}%`}
                  subtitle={`${adminAdv.totalAttempts} attempts · Avg ${adminAdv.averageScorePercentage}%`}
                  icon={<TrendingUp className="h-5 w-5" />}
                  accent="sky"
                />
                <StatCard
                  label="Proctoring Alerts"
                  value={adminAdv.totalProctoringViolations}
                  subtitle={`${adminAdv.flaggedProctoringSessions} flagged / ${adminAdv.totalProctoringSessions} sessions`}
                  icon={<ShieldAlert className="h-5 w-5" />}
                  accent="amber"
                />
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Card>
                  <CardHeader title="User Composition" description={`${adminAdv.newUsersLast7Days} new signup(s) in last 7 days`} />
                  <CardBody>
                    <DonutChart
                      centerValue={adminAdv.totalUsers}
                      centerLabel="Active Users"
                      segments={[
                        { label: 'Students', value: adminAdv.studentsCount, color: '#4f46e5' },
                        { label: 'Teachers', value: adminAdv.teachersCount, color: '#059669' },
                        { label: 'Admins', value: adminAdv.adminsCount, color: '#f59e0b' },
                      ]}
                    />
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader title="Attempt Funnel" description={`${adminAdv.certificatesIssued} certificate(s) issued`} />
                  <CardBody>
                    <DonutChart
                      centerValue={adminAdv.totalAttempts}
                      centerLabel="Attempts"
                      segments={[
                        { label: 'Submitted / Evaluated', value: adminAdv.submittedAttempts, color: '#10b981' },
                        { label: 'In Progress', value: adminAdv.inProgressAttempts, color: '#3b82f6' },
                        { label: 'Expired / Terminated', value: adminAdv.droppedAttempts, color: '#ef4444' },
                      ]}
                    />
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader title="Catalog & Wallet Health" description={`${adminAdv.totalQuestions} active bank questions`} />
                  <CardBody className="space-y-3 text-sm">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-slate-500">Courses (Published / Total)</span>
                      <span className="font-semibold">{adminAdv.publishedCourses} / {adminAdv.totalCourses}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-slate-500">Exam Series</span>
                      <span className="font-semibold">{adminAdv.totalSeries}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-slate-500">Exams (Active / Total)</span>
                      <span className="font-semibold">{adminAdv.activeExams} / {adminAdv.totalExams}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-slate-500">Paid + Active Enrollments</span>
                      <span className="font-semibold">{adminAdv.totalEnrollments}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-slate-500">Wallet Credits Issued</span>
                      <span className="font-semibold text-emerald-600">{formatCoins(adminAdv.totalWalletCredits)}</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-slate-500">Wallet Coins Spent</span>
                      <span className="font-semibold text-indigo-600">{formatCoins(adminAdv.totalWalletDebits)}</span>
                    </div>
                  </CardBody>
                </Card>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader title="14-Day Attempt Volume" description="Daily started exam attempts across platform" />
                  <CardBody>
                    <BarChart data={attemptsTrendData} height={190} />
                  </CardBody>
                </Card>
                <Card>
                  <CardHeader title="14-Day Enrollments" description="Daily course & series enrollments" />
                  <CardBody>
                    <BarChart data={enrollmentTrendData} height={190} />
                  </CardBody>
                </Card>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader
                    title="Teacher Performance Leaderboard"
                    description="Click any teacher to inspect their scoped analytics"
                    action={
                      selectedTeacherId && (
                        <Button size="xs" variant="outline" onClick={() => setSelectedTeacherId('')}>
                          Clear Teacher Filter
                        </Button>
                      )
                    }
                  />
                  <CardBody className="overflow-x-auto p-0">
                    {adminAdv.teacherBreakdown.length === 0 ? (
                      <p className="p-5 text-sm text-slate-500">No teacher records found.</p>
                    ) : (
                      <table className="w-full min-w-[520px] text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                          <tr>
                            <th className="px-4 py-2.5">Teacher</th>
                            <th className="px-3 py-2.5 text-right">Courses</th>
                            <th className="px-3 py-2.5 text-right">Exams</th>
                            <th className="px-3 py-2.5 text-right">Attempts</th>
                            <th className="px-4 py-2.5 text-right">Pass %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {adminAdv.teacherBreakdown.map((t) => (
                            <tr
                              key={t.teacherId}
                              onClick={() => setSelectedTeacherId(t.teacherId)}
                              className="cursor-pointer hover:bg-indigo-50/40 dark:hover:bg-slate-800/40"
                            >
                              <td className="px-4 py-2.5">
                                <p className="font-semibold text-slate-900 dark:text-white">{t.teacherName}</p>
                                <p className="font-mono text-[11px] text-slate-400">{t.teacherId}</p>
                              </td>
                              <td className="px-3 py-2.5 text-right">{t.coursesCount}</td>
                              <td className="px-3 py-2.5 text-right">{t.examsCount}</td>
                              <td className="px-3 py-2.5 text-right">{t.totalAttempts}</td>
                              <td className="px-4 py-2.5 text-right font-semibold">{t.averagePassRatePercentage}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader title="Top Courses & Series Revenue" description="Highest enrolling paid/free bundles" />
                  <CardBody className="space-y-4">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Courses</p>
                      {adminAdv.topCourses.slice(0, 5).map((c) => (
                        <div key={c.courseId} className="flex items-center justify-between gap-2 text-xs">
                          <span className="min-w-0 truncate font-medium text-slate-800 dark:text-slate-200">
                            <span className="mr-1.5 font-mono text-indigo-600">{c.courseId}</span>
                            {c.title}
                          </span>
                          <span className="shrink-0 font-semibold">
                            {c.enrollments} enr · {formatCoins(c.revenueCoins)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Exam Series</p>
                      {adminAdv.topSeries.slice(0, 5).map((s) => (
                        <div key={s.seriesId} className="flex items-center justify-between gap-2 text-xs">
                          <span className="min-w-0 truncate font-medium text-slate-800 dark:text-slate-200">
                            <span className="mr-1.5 font-mono text-sky-600">{s.seriesId}</span>
                            {s.title}
                          </span>
                          <span className="shrink-0 font-semibold">
                            {s.enrollments} enr · {formatCoins(s.revenueCoins)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </CardBody>
                </Card>
              </div>
            </div>
          ) : null}
        </>
      )}

      {/* Teacher Scoped Analytics (or Admin Drilling Into One Teacher) */}
      {staff && (!admin || Boolean(selectedTeacherId)) && (
        <>
          {teacherAdvancedQuery.isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : teacherAdvancedQuery.isError ? (
            <ErrorBanner error={teacherAdvancedQuery.error} onRetry={() => teacherAdvancedQuery.refetch()} />
          ) : teacherAdv ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="My Content"
                  value={`${teacherAdv.totalCourses} Courses`}
                  subtitle={`${teacherAdv.totalSeries} Series · ${teacherAdv.totalExams} Exams (${teacherAdv.activeExams} active)`}
                  icon={<Layers className="h-5 w-5" />}
                  accent="indigo"
                />
                <StatCard
                  label="Enrollments & Revenue"
                  value={teacherAdv.totalEnrollments}
                  subtitle={`${formatCoins(teacherAdv.totalRevenueCoins)} earned`}
                  icon={<Coins className="h-5 w-5" />}
                  accent="emerald"
                />
                <StatCard
                  label="Cohort Pass Rate"
                  value={`${teacherAdv.overallPassRatePercentage}%`}
                  subtitle={`${teacherAdv.totalAttempts} attempts · Avg ${teacherAdv.averageScorePercentage}%`}
                  icon={<Award className="h-5 w-5" />}
                  accent="sky"
                />
                <StatCard
                  label="Certificates & Alerts"
                  value={`${teacherAdv.certificatesIssued} Certs`}
                  subtitle={`${teacherAdv.totalProctoringAlerts} flagged session(s)`}
                  icon={<ShieldAlert className="h-5 w-5" />}
                  accent="amber"
                />
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader title="14-Day Attempt Activity" description="Student attempts on your assessments" />
                  <CardBody>
                    <BarChart data={attemptsTrendData} height={180} />
                  </CardBody>
                </Card>
                <Card>
                  <CardHeader title="Course & Series Performance" />
                  <CardBody className="space-y-3 text-xs">
                    {teacherAdv.courses.length === 0 && teacherAdv.series.length === 0 ? (
                      <p className="text-sm text-slate-500">Create courses or exam series to view metrics here.</p>
                    ) : (
                      <>
                        {teacherAdv.courses.map((c) => (
                          <div key={c.courseId} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800">
                            <span className="truncate font-medium">
                              <span className="mr-1.5 font-mono text-indigo-600">{c.courseId}</span>
                              {c.title}
                            </span>
                            <span className="shrink-0 font-semibold">
                              {c.enrollments} enr · {formatCoins(c.revenueCoins)}
                            </span>
                          </div>
                        ))}
                        {teacherAdv.series.map((s) => (
                          <div key={s.seriesId} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800">
                            <span className="truncate font-medium">
                              <span className="mr-1.5 font-mono text-sky-600">{s.seriesId}</span>
                              {s.title}
                            </span>
                            <span className="shrink-0 font-semibold">
                              {s.enrollments} enr · {formatCoins(s.revenueCoins)}
                            </span>
                          </div>
                        ))}
                      </>
                    )}
                  </CardBody>
                </Card>
              </div>
            </div>
          ) : null}
        </>
      )}

      {/* Deep-Dive Exam Analytics (Section Breakdown, 9-Digit Question Performance, Proctoring) */}
      {staff && (
        <Card>
          <CardHeader
            title="Deep-Dive Exam Analytics"
            description="Section accuracy, 9-digit question difficulty, attempt funnel, and proctoring telemetry"
            action={
              <div className="w-full sm:w-64">
                <Select
                  value={activeExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  placeholder="Select Exam"
                  options={examOptions.map((ex) => ({
                    label: `${ex.examId} — ${ex.title}`,
                    value: ex.examId,
                  }))}
                />
              </div>
            }
          />
          <CardBody className="space-y-6">
            {examAdvancedQuery.isLoading ? (
              <Skeleton className="h-52 w-full" />
            ) : !examAdv ? (
              <p className="text-sm text-slate-500">Select an exam above to inspect section and question analytics.</p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                    <p className="text-xs text-slate-500">Attempts</p>
                    <p className="mt-1 text-base font-bold">{examAdv.totalAttempts}</p>
                    <p className="text-[11px] text-slate-400">{examAdv.inProgressAttempts} active</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                    <p className="text-xs text-slate-500">Pass Rate</p>
                    <p className="mt-1 text-base font-bold text-emerald-600">{examAdv.passRatePercentage}%</p>
                    <p className="text-[11px] text-slate-400">{examAdv.passedCount} pass / {examAdv.failedCount} fail</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                    <p className="text-xs text-slate-500">Avg / Median</p>
                    <p className="mt-1 text-base font-bold">{examAdv.averagePercentage}%</p>
                    <p className="text-[11px] text-slate-400">Median {examAdv.medianPercentage}%</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                    <p className="text-xs text-slate-500">Completion / Drop</p>
                    <p className="mt-1 text-base font-bold">{examAdv.completionRatePercentage}%</p>
                    <p className="text-[11px] text-rose-500">Drop {examAdv.dropoutRatePercentage}%</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                    <p className="text-xs text-slate-500">Avg Time</p>
                    <p className="mt-1 text-base font-bold">{examAdv.averageCompletionTimeMinutes}m</p>
                    <p className="text-[11px] text-slate-400">{examAdv.questionCount} questions</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                    <p className="text-xs text-slate-500">Proctor Violations</p>
                    <p className="mt-1 text-base font-bold text-amber-600">{examAdv.proctoring.totalViolations}</p>
                    <p className="text-[11px] text-slate-400">Avg risk {examAdv.proctoring.averageRiskScore}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <div>
                    <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Score Distribution</h4>
                    <BarChart data={bellCurveData} height={170} />
                  </div>
                  <div>
                    <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Section-Wise Accuracy</h4>
                    {examAdv.sectionBreakdown.length === 0 ? (
                      <p className="text-xs text-slate-500">No evaluated section breakdown recorded yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {examAdv.sectionBreakdown.map((sec) => (
                          <div
                            key={sec.sectionId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                          >
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white">{sec.sectionTitle}</p>
                              <p className="text-slate-500">
                                {sec.questionCount} Qs · {sec.correctAnswers} correct · {sec.wrongAnswers} wrong · {sec.unattemptedCount} skipped
                              </p>
                            </div>
                            <div className="text-right">
                              <Badge variant={sec.accuracyPercentage >= 60 ? 'success' : 'warning'}>
                                {sec.accuracyPercentage}% acc
                              </Badge>
                              <p className="mt-0.5 text-[11px] text-slate-400">
                                Avg {sec.averageMarksEarned}m{sec.totalNegativeDeductions > 0 ? ` · -${sec.totalNegativeDeductions} pen` : ''}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                    Question Difficulty &amp; Skip Analysis (9-Digit Question IDs)
                  </h4>
                  {examAdv.questionBreakdown.length === 0 ? (
                    <p className="text-xs text-slate-500">No question evaluations recorded for this exam yet.</p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                      <table className="w-full min-w-[680px] text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/60">
                          <tr>
                            <th className="px-3.5 py-2.5">Question ID</th>
                            <th className="px-3 py-2.5">Section</th>
                            <th className="px-3 py-2.5 text-right">Attempts</th>
                            <th className="px-3 py-2.5 text-right">Correct</th>
                            <th className="px-3 py-2.5 text-right">Wrong</th>
                            <th className="px-3 py-2.5 text-right">Skipped</th>
                            <th className="px-3 py-2.5 text-right">Accuracy</th>
                            <th className="px-3.5 py-2.5 text-right">Penalty</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {examAdv.questionBreakdown.map((q) => (
                            <tr key={q.questionId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="px-3.5 py-2 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                #{q.displayQuestionId}
                              </td>
                              <td className="px-3 py-2">{q.sectionTitle}</td>
                              <td className="px-3 py-2 text-right">{q.appearances}</td>
                              <td className="px-3 py-2 text-right text-emerald-600">{q.correctCount}</td>
                              <td className="px-3 py-2 text-right text-rose-600">{q.wrongCount}</td>
                              <td className="px-3 py-2 text-right text-slate-500">
                                {q.skippedCount} ({q.skipRatePercentage}%)
                              </td>
                              <td className="px-3 py-2 text-right">
                                <Badge
                                  variant={
                                    q.accuracyPercentage >= 70
                                      ? 'success'
                                      : q.accuracyPercentage >= 40
                                        ? 'warning'
                                        : 'danger'
                                  }
                                >
                                  {q.accuracyPercentage}%
                                </Badge>
                              </td>
                              <td className="px-3.5 py-2 text-right text-rose-600">
                                {q.negativeDeductions > 0 ? `-${q.negativeDeductions}` : '0'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </CardBody>
        </Card>
      )}

      {/* Offline PDF Reports */}
      {staff && (
        <Card>
          <CardHeader title="Offline Reports" description="MongoDB-persisted PDF analytics report jobs" />
          <CardBody className="space-y-3">
            {(reportsQuery.data ?? []).length === 0 ? (
              <EmptyState
                title="No reports created"
                description="Generate an exam performance or revenue PDF report."
                action={
                  <Button size="sm" onClick={() => setReportModalOpen(true)}>
                    Create Report
                  </Button>
                }
              />
            ) : (
              (reportsQuery.data ?? []).map((rep) => (
                <div
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800"
                >
                  <div>
                    <p className="font-semibold">{rep.name}</p>
                    <p className="text-xs text-slate-500">
                      {rep.type} · {formatDate(rep.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={rep.status === ReportStatus.Completed ? 'success' : 'warning'}>
                      {ReportStatus[rep.status]}
                    </Badge>
                    {rep.status !== ReportStatus.Completed ? (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => generateReportMutation.mutate(rep.id)}
                        leftIcon={<Play className="h-3.5 w-3.5" />}
                      >
                        Generate
                      </Button>
                    ) : (
                      <Button
                        size="xs"
                        onClick={async () => {
                          try {
                            const blob = await analyticsApi.downloadReport(rep.id);
                            downloadBlob(blob, `${rep.name}.pdf`);
                          } catch (err) {
                            toast.error('Download failed', extractApiError(err).message);
                          }
                        }}
                        leftIcon={<Download className="h-3.5 w-3.5" />}
                      >
                        PDF
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => deleteReportMutation.mutate(rep.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardBody>
        </Card>
      )}

      <Modal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        title="Create Analytics Report"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setReportModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!reportName.trim()}
              isLoading={createReportMutation.isPending}
              onClick={() => createReportMutation.mutate()}
            >
              Create Report
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Report Name"
            placeholder="e.g. Q4 Midterm Summary"
            value={reportName}
            onChange={(e) => setReportName(e.target.value)}
          />
          <Select
            label="Report Type"
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            options={[
              { label: 'Exam Performance', value: 'ExamPerformance' },
              { label: 'Student Progress', value: 'StudentProgress' },
              { label: 'Revenue Summary', value: 'Revenue' },
            ]}
          />
        </div>
      </Modal>
    </div>
  );
}
